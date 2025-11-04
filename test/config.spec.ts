/**
 * Config loader tests
 * Spec Refs: §5, §7 step 1, §22 items 1,11
 */

import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import { loadConfig, ConfigValidationError } from '../src/core/config.js';

const fixturesDir = resolve(__dirname, 'fixtures');
const schemaPath = resolve(__dirname, '../schemas/config.schema.json');

describe('loadConfig', () => {
  it('should load valid config and compute hash', () => {
    const configPath = resolve(fixturesDir, 'valid.config.yaml');
    const result = loadConfig(configPath, schemaPath);
    
    expect(result.config.version).toBe(1);
    expect(result.config.layers).toEqual({
      domain: 'src/domain',
      app: 'src/app',
      infra: 'src/infra'
    });
    expect(result.config.rules.layering.deny).toHaveLength(3);
    expect(result.config.reporting?.human).toBe(false);
    
    // Hash should start with sha256: prefix
    expect(result.configHash).toMatch(/^sha256:[a-f0-9]{64}$/);
  });

  it('should throw CONFIG_INVALID when layer referenced in deny rule is missing', () => {
    const configPath = resolve(fixturesDir, 'invalid-missing-layer.config.yaml');
    
    expect(() => loadConfig(configPath, schemaPath)).toThrow(ConfigValidationError);
    
    try {
      loadConfig(configPath, schemaPath);
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigValidationError);
      expect((err as ConfigValidationError).code).toBe('CONFIG_INVALID');
      expect((err as ConfigValidationError).message).toContain("Missing layer key 'app'");
    }
  });

  it('should throw CONFIG_INVALID when config violates schema', () => {
    const configPath = resolve(fixturesDir, 'invalid-schema.config.yaml');
    
    expect(() => loadConfig(configPath, schemaPath)).toThrow(ConfigValidationError);
    
    try {
      loadConfig(configPath, schemaPath);
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigValidationError);
      expect((err as ConfigValidationError).code).toBe('CONFIG_INVALID');
      expect((err as ConfigValidationError).message).toContain('validation failed');
    }
  });

  it('should strip BOM and parse config correctly', () => {
    const configPath = resolve(fixturesDir, 'bom.config.yaml');
    
    // Should not throw, BOM should be stripped before parsing
    const result = loadConfig(configPath, schemaPath);
    
    expect(result.config.version).toBe(1);
    expect(result.config.layers.domain).toBe('src/domain');
    expect(result.configHash).toMatch(/^sha256:[a-f0-9]{64}$/);
  });

  it('should produce deterministic hash for same content', () => {
    const configPath = resolve(fixturesDir, 'valid.config.yaml');
    
    const result1 = loadConfig(configPath, schemaPath);
    const result2 = loadConfig(configPath, schemaPath);
    
    // Hash should be identical on repeated loads
    expect(result1.configHash).toBe(result2.configHash);
  });

  it('should validate that all deny rule layer keys exist', () => {
    const configPath = resolve(fixturesDir, 'invalid-missing-layer.config.yaml');
    
    try {
      loadConfig(configPath, schemaPath);
      expect.fail('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigValidationError);
      expect((err as ConfigValidationError).message).toMatch(/Missing layer key/);
    }
  });
});
