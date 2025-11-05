/**
 * Tests for envelope builder
 * Spec Refs: §7 steps 6-9, §20, §23.4
 */

import { describe, it, expect } from 'vitest';
import {
  buildEnvelope,
  buildErrorEnvelope,
  serializeEnvelope,
  type EnvelopeOptions,
  type ToolInfo,
  type EnvelopeMeta,
} from '../src/core/report.js';
import type { Finding } from '../src/types/finding.js';

describe('buildEnvelope', () => {
  const mockTool: ToolInfo = {
    name: 'cda-poc',
    version: '0.1.0',
  };

  const mockMeta: EnvelopeMeta = {
    root: './sample',
    generatedAt: '2025-11-04T12:00:00Z',
    durationMs: 183,
    fileCount: 42,
    importCount: 128,
    scanMode: 'regex',
    configHash: 'sha256:abc123',
    pathStyle: 'posix',
  };

  it('should build envelope with required fields', () => {
    const findings: Finding[] = [
      {
        ruleId: 'layering.layer-stats',
        severity: 'info',
        message: 'layers: domain(7 files), app(4 files), infra(2 files)',
        tags: ['layering'],
      },
    ];

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings,
    });

    expect(envelope.version).toBe('cda.findings.v1');
    expect(envelope.tool).toEqual(mockTool);
    expect(envelope.meta).toEqual(mockMeta);
    expect(envelope.findings).toHaveLength(1);
    expect(envelope.findings[0]).toEqual(findings[0]);
    expect(envelope.provenance).toBeUndefined();
    expect(envelope.error).toBeUndefined();
    expect(envelope.debug).toBeUndefined();
  });

  it('should include provenance when provided', () => {
    const provenance = {
      toolDigest: 'sha256:def456',
      policy: 'no-network',
    };

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings: [],
      provenance,
    });

    expect(envelope.provenance).toEqual(provenance);
  });

  it('should include error when provided', () => {
    const error = {
      code: 'CONFIG_INVALID' as const,
      message: 'Missing layer key "app"',
    };

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings: [],
      error,
    });

    expect(envelope.error).toEqual(error);
  });

  it('should include debug array when includeDebug is true and debug is not empty', () => {
    const debug = ['config validation failed', 'debug message 2'];

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings: [],
      debug,
      includeDebug: true,
    });

    expect(envelope.debug).toEqual(debug);
  });

  it('should omit debug array when includeDebug is false', () => {
    const debug = ['some debug message'];

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings: [],
      debug,
      includeDebug: false,
    });

    expect(envelope.debug).toBeUndefined();
  });

  it('should omit debug array when debug is empty even if includeDebug is true', () => {
    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings: [],
      debug: [],
      includeDebug: true,
    });

    expect(envelope.debug).toBeUndefined();
  });

  it('should omit debug array when debug is undefined', () => {
    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings: [],
      includeDebug: true,
    });

    expect(envelope.debug).toBeUndefined();
  });

  it('should sort findings using canonical comparator', () => {
    const findings: Finding[] = [
      // Info finding (should be last)
      {
        ruleId: 'layering.layer-stats',
        severity: 'info',
        message: 'layers: domain(7 files)',
        tags: ['layering'],
      },
      // Error finding in file z (should be second)
      {
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'violation in z',
        location: { path: 'src/z.ts', line: 5 },
        tags: ['layering'],
      },
      // Error finding in file a (should be first)
      {
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'violation in a',
        location: { path: 'src/a.ts', line: 3 },
        tags: ['layering'],
      },
    ];

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings,
    });

    // Should be sorted: error severity first, then by path (a before z), then info
    expect(envelope.findings).toHaveLength(3);
    expect(envelope.findings[0].location?.path).toBe('src/a.ts');
    expect(envelope.findings[1].location?.path).toBe('src/z.ts');
    expect(envelope.findings[2].ruleId).toBe('layering.layer-stats');
    expect(envelope.findings[2].severity).toBe('info');
  });

  it('should sort findings by ruleId when severity and path are equal', () => {
    const findings: Finding[] = [
      {
        ruleId: 'layering.rule-z',
        severity: 'error',
        message: 'rule z',
        location: { path: 'src/file.ts', line: 1 },
      },
      {
        ruleId: 'layering.rule-a',
        severity: 'error',
        message: 'rule a',
        location: { path: 'src/file.ts', line: 1 },
      },
    ];

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings,
    });

    expect(envelope.findings[0].ruleId).toBe('layering.rule-a');
    expect(envelope.findings[1].ruleId).toBe('layering.rule-z');
  });

  it('should sort findings by line number when severity, ruleId, and path are equal', () => {
    const findings: Finding[] = [
      {
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'line 10',
        location: { path: 'src/file.ts', line: 10 },
      },
      {
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'line 3',
        location: { path: 'src/file.ts', line: 3 },
      },
      {
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'no line',
        location: { path: 'src/file.ts' },
      },
    ];

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings,
    });

    // Missing line treated as 0, so should be first
    expect(envelope.findings[0].location?.line).toBeUndefined();
    expect(envelope.findings[1].location?.line).toBe(3);
    expect(envelope.findings[2].location?.line).toBe(10);
  });

  it('should handle empty findings array', () => {
    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings: [],
    });

    expect(envelope.findings).toEqual([]);
  });

  it('should not mutate original findings array', () => {
    const findings: Finding[] = [
      {
        ruleId: 'layering.rule-z',
        severity: 'error',
        message: 'second',
      },
      {
        ruleId: 'layering.rule-a',
        severity: 'error',
        message: 'first',
      },
    ];

    const originalOrder = [...findings];
    const envelope = buildEnvelope({
      tool: mockTool,
      meta: mockMeta,
      findings,
    });

    // Original array should be unchanged
    expect(findings).toEqual(originalOrder);
    expect(findings[0].ruleId).toBe('layering.rule-z');
    
    // Envelope findings should be sorted
    expect(envelope.findings[0].ruleId).toBe('layering.rule-a');
  });

  it('should handle minimal meta fields', () => {
    const minimalMeta: EnvelopeMeta = {
      root: './sample',
      generatedAt: '2025-11-04T12:00:00Z',
      durationMs: 15,
      configHash: 'sha256:abc123',
      pathStyle: 'posix',
    };

    const envelope = buildEnvelope({
      tool: mockTool,
      meta: minimalMeta,
      findings: [],
    });

    expect(envelope.meta).toEqual(minimalMeta);
    expect(envelope.meta.fileCount).toBeUndefined();
    expect(envelope.meta.importCount).toBeUndefined();
    expect(envelope.meta.scanMode).toBeUndefined();
  });
});

describe('buildErrorEnvelope', () => {
  const mockTool: ToolInfo = {
    name: 'cda-poc',
    version: '0.1.0',
  };

  const mockMeta: EnvelopeMeta = {
    root: './sample',
    generatedAt: '2025-11-04T12:00:00Z',
    durationMs: 15,
    configHash: 'sha256:abc123',
    pathStyle: 'posix',
  };

  it('should build error envelope with required fields', () => {
    const error = {
      code: 'CONFIG_INVALID' as const,
      message: 'Missing layer key "app"',
    };

    const envelope = buildErrorEnvelope(mockTool, mockMeta, error);

    expect(envelope.version).toBe('cda.findings.v1');
    expect(envelope.tool).toEqual(mockTool);
    expect(envelope.meta).toEqual(mockMeta);
    expect(envelope.error).toEqual(error);
    expect(envelope.findings).toEqual([]);
    expect(envelope.debug).toBeUndefined();
  });

  it('should include debug when includeDebug is true', () => {
    const error = {
      code: 'CONFIG_INVALID' as const,
      message: 'Invalid config',
    };
    const debug = ['validation failed at rules.layering'];

    const envelope = buildErrorEnvelope(mockTool, mockMeta, error, debug, true);

    expect(envelope.debug).toEqual(debug);
  });

  it('should omit debug when includeDebug is false', () => {
    const error = {
      code: 'RUNTIME_FAILURE' as const,
      message: 'File not found',
    };
    const debug = ['some debug info'];

    const envelope = buildErrorEnvelope(mockTool, mockMeta, error, debug, false);

    expect(envelope.debug).toBeUndefined();
  });

  it('should handle all error code types', () => {
    const errorCodes = [
      'CONFIG_INVALID',
      'SCHEMA_MISMATCH',
      'RUNTIME_FAILURE',
      'INTERNAL_ERROR',
    ] as const;

    errorCodes.forEach(code => {
      const error = { code, message: `Test ${code}` };
      const envelope = buildErrorEnvelope(mockTool, mockMeta, error);
      
      expect(envelope.error?.code).toBe(code);
      expect(envelope.error?.message).toBe(`Test ${code}`);
    });
  });
});

describe('serializeEnvelope', () => {
  it('should serialize envelope to JSON string with indentation', () => {
    const envelope = buildEnvelope({
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 183,
        configHash: 'sha256:abc123',
        pathStyle: 'posix',
      },
      findings: [],
    });

    const json = serializeEnvelope(envelope);

    // Should be valid JSON
    expect(() => JSON.parse(json)).not.toThrow();
    
    // Should be pretty-printed with 2-space indentation
    expect(json).toContain('  ');
    expect(json).toContain('\n');
    
    // Should match the envelope when parsed
    const parsed = JSON.parse(json);
    expect(parsed).toEqual(envelope);
  });

  it('should serialize complex envelope correctly', () => {
    const envelope = buildEnvelope({
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 183,
        fileCount: 42,
        importCount: 128,
        scanMode: 'regex',
        configHash: 'sha256:abc123',
        pathStyle: 'posix',
      },
      findings: [
        {
          ruleId: 'layering.forbid-imports',
          severity: 'error',
          message: 'violation',
          location: { path: 'src/file.ts', line: 3 },
          tags: ['layering'],
        },
      ],
      provenance: {
        toolDigest: 'sha256:def456',
        policy: 'no-network',
      },
      debug: ['debug message'],
      includeDebug: true,
    });

    const json = serializeEnvelope(envelope);
    const parsed = JSON.parse(json);

    expect(parsed.version).toBe('cda.findings.v1');
    expect(parsed.tool.name).toBe('cda-poc');
    expect(parsed.findings).toHaveLength(1);
    expect(parsed.provenance.toolDigest).toBe('sha256:def456');
    expect(parsed.debug).toEqual(['debug message']);
  });
});

describe('envelope determinism', () => {
  it('should produce identical envelopes for identical inputs', () => {
    const options: EnvelopeOptions = {
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 183,
        fileCount: 42,
        importCount: 128,
        scanMode: 'regex',
        configHash: 'sha256:abc123',
        pathStyle: 'posix',
      },
      findings: [
        {
          ruleId: 'layering.layer-stats',
          severity: 'info',
          message: 'stats',
        },
        {
          ruleId: 'layering.forbid-imports',
          severity: 'error',
          message: 'violation',
          location: { path: 'src/file.ts', line: 3 },
        },
      ],
      provenance: {
        toolDigest: 'sha256:def456',
        policy: 'no-network',
      },
    };

    const envelope1 = buildEnvelope(options);
    const envelope2 = buildEnvelope(options);

    const json1 = serializeEnvelope(envelope1);
    const json2 = serializeEnvelope(envelope2);

    // Should be byte-for-byte identical
    expect(json1).toBe(json2);
  });

  it('should produce identical output for repeated runs with same unordered findings', () => {
    const getOptions = (): EnvelopeOptions => ({
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 183,
        configHash: 'sha256:abc123',
        pathStyle: 'posix',
      },
      findings: [
        { ruleId: 'layering.rule-c', severity: 'error', message: 'c' },
        { ruleId: 'layering.rule-a', severity: 'error', message: 'a' },
        { ruleId: 'layering.rule-b', severity: 'error', message: 'b' },
      ],
    });

    const json1 = serializeEnvelope(buildEnvelope(getOptions()));
    const json2 = serializeEnvelope(buildEnvelope(getOptions()));
    const json3 = serializeEnvelope(buildEnvelope(getOptions()));

    expect(json1).toBe(json2);
    expect(json2).toBe(json3);
  });
});
