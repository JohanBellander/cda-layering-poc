/**
 * Configuration loader module
 * Spec Refs: §5, §7 step 1, §22 items 1,11
 * 
 * Responsibilities:
 * - Load YAML config file
 * - Strip BOM from UTF-8 content
 * - Validate against JSON schema
 * - Compute configHash (sha256 of raw bytes)
 * - Return error envelope on validation failure
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import Ajv from 'ajv';
import type { Config, ConfigResult } from '../types/config.js';

/**
 * Error thrown when config is invalid
 */
export class ConfigValidationError extends Error {
  constructor(
    message: string,
    public code: 'CONFIG_INVALID' | 'SCHEMA_MISMATCH' = 'CONFIG_INVALID'
  ) {
    super(message);
    this.name = 'ConfigValidationError';
  }
}

/**
 * Strip UTF-8 BOM (Byte Order Mark) from buffer
 * Spec Ref: §11, §22 item 11
 */
function stripBOM(buffer: Buffer): Buffer {
  // UTF-8 BOM is 0xEF 0xBB 0xBF
  if (buffer.length >= 3 && 
      buffer[0] === 0xEF && 
      buffer[1] === 0xBB && 
      buffer[2] === 0xBF) {
    return buffer.subarray(3);
  }
  return buffer;
}

/**
 * Compute SHA-256 hash of raw bytes with 'sha256:' prefix
 * Spec Ref: §22 item 1
 */
function computeHash(buffer: Buffer): string {
  const hash = createHash('sha256');
  hash.update(buffer);
  return `sha256:${hash.digest('hex')}`;
}

/**
 * Load and validate configuration file
 * 
 * @param configPath - Absolute path to config YAML file
 * @param schemaPath - Absolute path to config JSON schema
 * @returns ConfigResult with parsed config and hash
 * @throws ConfigValidationError if config is invalid
 * 
 * Exit code behavior:
 * - Invalid config should trigger exit code 2
 * - Missing required layer keys should trigger exit code 2
 * 
 * Spec Refs: §5, §7 step 1, §22 items 1,11
 */
export function loadConfig(configPath: string, schemaPath: string): ConfigResult {
  // Read raw config file bytes
  const rawBuffer = readFileSync(configPath);
  
  // Compute hash BEFORE stripping BOM (hash of actual file content)
  const configHash = computeHash(rawBuffer);
  
  // Strip BOM if present
  const cleanBuffer = stripBOM(rawBuffer);
  const configText = cleanBuffer.toString('utf-8');
  
  // Parse YAML
  let parsedConfig: unknown;
  try {
    parsedConfig = parseYaml(configText);
  } catch (err) {
    throw new ConfigValidationError(
      `Failed to parse YAML: ${err instanceof Error ? err.message : String(err)}`,
      'CONFIG_INVALID'
    );
  }
  
  // Load and validate schema
  const schemaBuffer = readFileSync(schemaPath);
  const schemaText = schemaBuffer.toString('utf-8');
  let schema: any;
  try {
    schema = JSON.parse(schemaText);
  } catch (err) {
    throw new ConfigValidationError(
      `Failed to parse schema JSON: ${err instanceof Error ? err.message : String(err)}`,
      'SCHEMA_MISMATCH'
    );
  }
  
  // Validate config against schema
  const ajv = new Ajv({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  const valid = validate(parsedConfig);
  
  if (!valid) {
    const errors = validate.errors || [];
    const errorMessages = errors.map(err => {
      const path = err.instancePath || '(root)';
      return `${path}: ${err.message}`;
    }).join('; ');
    
    throw new ConfigValidationError(
      `Config validation failed: ${errorMessages}`,
      'CONFIG_INVALID'
    );
  }
  
  // Type assertion after validation
  const config = parsedConfig as Config;
  
  // Additional validation: ensure all layer keys in deny rules exist
  const layerKeys = new Set(Object.keys(config.layers));
  for (const denyRule of config.rules.layering.deny) {
    if (!layerKeys.has(denyRule.from)) {
      throw new ConfigValidationError(
        `Missing layer key '${denyRule.from}' referenced in deny rule`,
        'CONFIG_INVALID'
      );
    }
    if (!layerKeys.has(denyRule.to)) {
      throw new ConfigValidationError(
        `Missing layer key '${denyRule.to}' referenced in deny rule`,
        'CONFIG_INVALID'
      );
    }
  }
  
  return {
    config,
    configHash
  };
}
