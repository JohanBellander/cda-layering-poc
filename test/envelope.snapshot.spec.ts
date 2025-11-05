/**
 * Snapshot test for envelope output
 * Verifies deterministic JSON structure and field presence
 */

import { describe, it, expect } from 'vitest';
import { buildEnvelope, serializeEnvelope } from '../src/core/report.js';
import type { Finding } from '../src/types/finding.js';

describe('envelope snapshot', () => {
  it('should produce expected JSON structure for success case', () => {
    const findings: Finding[] = [
      {
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'src/domain/order.ts imports src/app/ui/page.ts (domain→app forbidden)',
        location: { path: 'src/domain/order.ts', line: 3 },
        suggest: 'Move orchestration code into app layer or inject interface.',
        tags: ['arch', 'layering'],
      },
      {
        ruleId: 'layering.layer-stats',
        severity: 'info',
        message: 'layers: domain(7 files), app(4 files), infra(2 files)',
        tags: ['layering'],
      },
    ];

    const envelope = buildEnvelope({
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 183,
        fileCount: 42,
        importCount: 128,
        scanMode: 'regex',
        configHash: 'sha256:abc123def456789',
        pathStyle: 'posix',
      },
      findings,
      provenance: {
        toolDigest: 'sha256:fedcba987654321',
        policy: 'no-network',
      },
    });

    const json = serializeEnvelope(envelope);
    
    // Verify structure matches spec expectations
    expect(json).toMatchSnapshot();
  });

  it('should produce expected JSON structure for error case', () => {
    const envelope = buildEnvelope({
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 15,
        configHash: 'sha256:abc123',
        pathStyle: 'posix',
      },
      findings: [],
      error: {
        code: 'CONFIG_INVALID',
        message: 'Missing layer key "app"',
      },
      debug: ['config validation failed at rules.layering.deny[0].from'],
      includeDebug: true,
    });

    const json = serializeEnvelope(envelope);
    
    // Verify error envelope structure
    expect(json).toMatchSnapshot();
  });

  it('should produce expected JSON structure without optional fields', () => {
    const envelope = buildEnvelope({
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:minimal',
        pathStyle: 'posix',
      },
      findings: [
        {
          ruleId: 'layering.layer-stats',
          severity: 'info',
          message: 'layers: domain(0 files)',
          tags: ['layering'],
        },
      ],
    });

    const json = serializeEnvelope(envelope);
    
    // Verify minimal envelope (no provenance, error, or debug)
    expect(json).toMatchSnapshot();
  });
});
