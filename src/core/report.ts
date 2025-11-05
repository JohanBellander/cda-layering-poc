/**
 * Envelope builder module
 * Spec Refs: §7 steps 6-9, §20, §23.4
 * 
 * Responsibilities:
 * - Construct JSON envelope with version and tool info
 * - Sort findings using canonical comparator
 * - Include meta fields (root, timestamp, duration, telemetry)
 * - Include provenance stub (toolDigest, policy)
 * - Conditionally include debug array based on flag
 * - Handle error envelopes for failures
 */

import type { Finding } from '../types/finding.js';
import { compareFindings } from './sort.js';

/**
 * Tool identification information
 */
export interface ToolInfo {
  name: string;
  version: string;
}

/**
 * Metadata about the analysis run
 */
export interface EnvelopeMeta {
  /** Root directory path for analysis */
  root: string;
  /** ISO 8601 timestamp */
  generatedAt: string;
  /** Execution duration in milliseconds */
  durationMs: number;
  /** Number of files scanned */
  fileCount?: number;
  /** Number of import statements parsed */
  importCount?: number;
  /** Parsing mode used (e.g., regex, ast) */
  scanMode?: string;
  /** SHA-256 hash of config file */
  configHash: string;
  /** Path normalization style applied */
  pathStyle: 'posix' | 'windows';
}

/**
 * Provenance information for reproducibility
 */
export interface Provenance {
  /** SHA-256 hash of tool source code (optional stub for now) */
  toolDigest?: string;
  /** Execution policy constraints */
  policy?: string;
}

/**
 * Error information for failed runs
 */
export interface EnvelopeError {
  /** Error code */
  code: 'CONFIG_INVALID' | 'SCHEMA_MISMATCH' | 'RUNTIME_FAILURE' | 'INTERNAL_ERROR';
  /** Error description */
  message: string;
}

/**
 * Complete output envelope structure
 */
export interface Envelope {
  /** Envelope format version */
  version: 'cda.findings.v1';
  /** Tool identification */
  tool: ToolInfo;
  /** Analysis metadata */
  meta: EnvelopeMeta;
  /** Provenance information (optional) */
  provenance?: Provenance;
  /** Sorted list of findings */
  findings: Finding[];
  /** Error information (only present on failures) */
  error?: EnvelopeError;
  /** Debug messages (only present with --debug flag) */
  debug?: string[];
}

/**
 * Options for building an envelope
 */
export interface EnvelopeOptions {
  /** Tool information */
  tool: ToolInfo;
  /** Metadata about the run */
  meta: EnvelopeMeta;
  /** Unsorted findings to include */
  findings: Finding[];
  /** Optional provenance information */
  provenance?: Provenance;
  /** Optional error information */
  error?: EnvelopeError;
  /** Debug messages (only included if not empty) */
  debug?: string[];
  /** Whether to include debug array (default: false) */
  includeDebug?: boolean;
}

/**
 * Build a complete output envelope
 * 
 * Algorithm:
 * 1. Sort findings using canonical comparator
 * 2. Construct envelope object with required fields
 * 3. Add optional provenance if provided
 * 4. Add optional error if provided
 * 5. Add debug array only if includeDebug is true and debug array is not empty
 * 
 * Determinism:
 * - Findings are sorted using the canonical compareFindings function
 * - Field order is consistent across all runs
 * - Version field is always "cda.findings.v1"
 * 
 * @param options - Configuration options for building the envelope
 * @returns Complete envelope object ready for JSON serialization
 * 
 * @example
 * const envelope = buildEnvelope({
 *   tool: { name: 'cda-poc', version: '0.1.0' },
 *   meta: {
 *     root: './sample',
 *     generatedAt: '2025-11-04T12:00:00Z',
 *     durationMs: 183,
 *     fileCount: 42,
 *     importCount: 128,
 *     scanMode: 'regex',
 *     configHash: 'sha256:abc...',
 *     pathStyle: 'posix'
 *   },
 *   findings: [finding1, finding2, finding3],
 *   provenance: { toolDigest: 'sha256:def...', policy: 'no-network' }
 * });
 * 
 * Spec Refs: §7 steps 6-9, §20
 */
export function buildEnvelope(options: EnvelopeOptions): Envelope {
  const {
    tool,
    meta,
    findings,
    provenance,
    error,
    debug,
    includeDebug = false,
  } = options;

  // Sort findings using canonical comparator (§23.4)
  const sortedFindings = [...findings].sort(compareFindings);

  // Build base envelope
  const envelope: Envelope = {
    version: 'cda.findings.v1',
    tool,
    meta,
    findings: sortedFindings,
  };

  // Add optional provenance if provided
  if (provenance) {
    envelope.provenance = provenance;
  }

  // Add optional error if provided
  if (error) {
    envelope.error = error;
  }

  // Add debug array only if flag is set and array is not empty
  if (includeDebug && debug && debug.length > 0) {
    envelope.debug = debug;
  }

  return envelope;
}

/**
 * Build an error envelope for failures
 * 
 * Used when config validation fails, schema mismatches occur,
 * or runtime/internal errors happen.
 * 
 * @param tool - Tool information
 * @param meta - Minimal metadata (at least root, timestamp, duration, configHash, pathStyle)
 * @param error - Error details
 * @param debug - Optional debug messages
 * @param includeDebug - Whether to include debug array (default: false)
 * @returns Error envelope with empty findings array
 * 
 * @example
 * const errorEnvelope = buildErrorEnvelope(
 *   { name: 'cda-poc', version: '0.1.0' },
 *   {
 *     root: './sample',
 *     generatedAt: '2025-11-04T12:00:00Z',
 *     durationMs: 15,
 *     configHash: 'sha256:abc...',
 *     pathStyle: 'posix'
 *   },
 *   { code: 'CONFIG_INVALID', message: 'Missing layer key "app"' },
 *   ['config validation failed at rules.layering.deny[0].from'],
 *   true
 * );
 * 
 * Spec Refs: §20 (error envelope example)
 */
export function buildErrorEnvelope(
  tool: ToolInfo,
  meta: EnvelopeMeta,
  error: EnvelopeError,
  debug?: string[],
  includeDebug: boolean = false
): Envelope {
  return buildEnvelope({
    tool,
    meta,
    findings: [],
    error,
    debug,
    includeDebug,
  });
}

/**
 * Serialize envelope to JSON string
 * 
 * Uses standard JSON.stringify with 2-space indentation
 * for human-readable output.
 * 
 * @param envelope - Envelope object to serialize
 * @returns JSON string representation
 */
export function serializeEnvelope(envelope: Envelope): string {
  return JSON.stringify(envelope, null, 2);
}
