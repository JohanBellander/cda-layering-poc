import { describe, test, expect } from 'vitest';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';

// Load schemas
const schemasDir = join(process.cwd(), 'schemas');
const configSchema = JSON.parse(readFileSync(join(schemasDir, 'config.schema.json'), 'utf-8'));
const findingSchema = JSON.parse(readFileSync(join(schemasDir, 'finding.schema.json'), 'utf-8'));
const envelopeSchema = JSON.parse(readFileSync(join(schemasDir, 'envelope.schema.json'), 'utf-8'));

// Initialize Ajv with formats support
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
ajv.addSchema(findingSchema);

const validateConfig = ajv.compile(configSchema);
const validateFinding = ajv.compile(findingSchema);
const validateEnvelope = ajv.compile(envelopeSchema);

describe('Config Schema Validation', () => {
  test('validates valid minimal config', () => {
    const config = {
      version: 1,
      layers: {
        domain: 'src/domain',
        app: 'src/app',
        infra: 'src/infra'
      },
      rules: {
        layering: {
          deny: [
            { from: 'domain', to: 'app' },
            { from: 'domain', to: 'infra' }
          ]
        }
      }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(true);
    expect(validateConfig.errors).toBeNull();
  });

  test('validates config with reporting section', () => {
    const config = {
      version: 1,
      layers: {
        domain: 'src/domain',
        app: 'src/app'
      },
      rules: {
        layering: {
          deny: [{ from: 'domain', to: 'app' }]
        }
      },
      reporting: {
        human: false
      }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(true);
  });

  test('rejects config without version', () => {
    const config = {
      layers: { domain: 'src/domain' },
      rules: { layering: { deny: [] } }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(false);
    expect(validateConfig.errors).toBeTruthy();
  });

  test('rejects config with wrong version', () => {
    const config = {
      version: 2,
      layers: { domain: 'src/domain' },
      rules: { layering: { deny: [] } }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(false);
  });

  test('rejects config without layers', () => {
    const config = {
      version: 1,
      rules: { layering: { deny: [] } }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(false);
  });

  test('rejects config without layering rule', () => {
    const config = {
      version: 1,
      layers: { domain: 'src/domain' },
      rules: {}
    };
    const valid = validateConfig(config);
    expect(valid).toBe(false);
  });

  test('rejects config with empty layers', () => {
    const config = {
      version: 1,
      layers: {},
      rules: { layering: { deny: [] } }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(false);
  });

  test('rejects deny edge without from field', () => {
    const config = {
      version: 1,
      layers: { domain: 'src/domain', app: 'src/app' },
      rules: {
        layering: {
          deny: [{ to: 'app' }]
        }
      }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(false);
  });

  test('rejects deny edge without to field', () => {
    const config = {
      version: 1,
      layers: { domain: 'src/domain', app: 'src/app' },
      rules: {
        layering: {
          deny: [{ from: 'domain' }]
        }
      }
    };
    const valid = validateConfig(config);
    expect(valid).toBe(false);
  });
});

describe('Finding Schema Validation', () => {
  test('validates layering violation finding from spec §8', () => {
    const finding = {
      ruleId: 'layering.forbid-imports',
      severity: 'error',
      message: 'src/domain/order.ts imports src/app/ui/page.ts (domain→app forbidden)',
      location: { path: 'src/domain/order.ts', line: 3 },
      suggest: 'Move orchestration code into app layer or inject interface.',
      tags: ['arch', 'layering']
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(true);
    expect(validateFinding.errors).toBeNull();
  });

  test('validates layer stats finding from spec §8', () => {
    const finding = {
      ruleId: 'layering.layer-stats',
      severity: 'info',
      message: 'layers: domain(7 files), app(4 files), infra(2 files)',
      tags: ['layering']
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(true);
  });

  test('validates finding without location', () => {
    const finding = {
      ruleId: 'layering.layer-stats',
      severity: 'info',
      message: 'Test message'
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(true);
  });

  test('rejects finding with invalid ruleId format', () => {
    const finding = {
      ruleId: 'INVALID_ID',
      severity: 'error',
      message: 'Test'
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });

  test('rejects finding with uppercase in ruleId', () => {
    const finding = {
      ruleId: 'Layering.forbid-imports',
      severity: 'error',
      message: 'Test'
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });

  test('rejects finding with invalid severity', () => {
    const finding = {
      ruleId: 'layering.test',
      severity: 'critical',
      message: 'Test'
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });

  test('rejects finding without message', () => {
    const finding = {
      ruleId: 'layering.test',
      severity: 'error'
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });

  test('rejects finding with empty message', () => {
    const finding = {
      ruleId: 'layering.test',
      severity: 'error',
      message: ''
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });

  test('validates finding with canonical tags', () => {
    const canonicalTags = ['arch', 'layering', 'ux', 'primary-action'];
    for (const tag of canonicalTags) {
      const finding = {
        ruleId: 'test.rule',
        severity: 'info',
        message: 'Test',
        tags: [tag]
      };
      const valid = validateFinding(finding);
      expect(valid).toBe(true);
    }
  });

  test('validates finding with custom x- prefixed tag', () => {
    const finding = {
      ruleId: 'test.rule',
      severity: 'info',
      message: 'Test',
      tags: ['x-custom', 'x-legacy']
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(true);
  });

  test('rejects finding with invalid custom tag (no x- prefix)', () => {
    const finding = {
      ruleId: 'test.rule',
      severity: 'info',
      message: 'Test',
      tags: ['custom']
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });

  test('rejects finding with tag starting with number', () => {
    const finding = {
      ruleId: 'test.rule',
      severity: 'info',
      message: 'Test',
      tags: ['1custom']
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });

  test('validates finding with location containing line and column', () => {
    const finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Test',
      location: { path: 'src/test.ts', line: 10, column: 5 }
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(true);
  });

  test('rejects finding with line number less than 1', () => {
    const finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Test',
      location: { path: 'src/test.ts', line: 0 }
    };
    const valid = validateFinding(finding);
    expect(valid).toBe(false);
  });
});

describe('Envelope Schema Validation', () => {
  test('validates success envelope from spec §20', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 183,
        fileCount: 42,
        importCount: 128,
        scanMode: 'regex',
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      provenance: {
        toolDigest: 'sha256:fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
        policy: 'no-network'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(true);
    expect(validateEnvelope.errors).toBeNull();
  });

  test('validates error envelope from spec §20', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 15,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      error: {
        code: 'CONFIG_INVALID',
        message: "Missing layer key 'app'"
      },
      findings: [],
      debug: ['config validation failed at rules.layering.deny[0].from']
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(true);
  });

  test('validates envelope with minimal required meta fields', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(true);
  });

  test('rejects envelope without version', () => {
    const envelope = {
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope with wrong version', () => {
    const envelope = {
      version: 'cda.findings.v2',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope without tool', () => {
    const envelope = {
      version: 'cda.findings.v1',
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope without findings array', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      }
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope with invalid configHash format', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'invalid-hash',
        pathStyle: 'posix'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope with invalid toolDigest format', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      provenance: {
        toolDigest: 'md5:invalid'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope with invalid pathStyle', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'mixed'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope with negative durationMs', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: -1,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('rejects envelope with invalid error code', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      error: {
        code: 'UNKNOWN_ERROR',
        message: 'Test'
      },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });

  test('validates envelope with all valid error codes', () => {
    const errorCodes = ['CONFIG_INVALID', 'SCHEMA_MISMATCH', 'RUNTIME_FAILURE', 'INTERNAL_ERROR'];
    for (const code of errorCodes) {
      const envelope = {
        version: 'cda.findings.v1',
        tool: { name: 'cda-poc', version: '0.1.0' },
        meta: {
          root: './sample',
          generatedAt: '2025-11-04T12:00:00Z',
          durationMs: 100,
          configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
          pathStyle: 'posix'
        },
        error: { code, message: 'Test error' },
        findings: []
      };
      const valid = validateEnvelope(envelope);
      expect(valid).toBe(true);
    }
  });

  test('rejects envelope with error missing message', () => {
    const envelope = {
      version: 'cda.findings.v1',
      tool: { name: 'cda-poc', version: '0.1.0' },
      meta: {
        root: './sample',
        generatedAt: '2025-11-04T12:00:00Z',
        durationMs: 100,
        configHash: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        pathStyle: 'posix'
      },
      error: { code: 'CONFIG_INVALID' },
      findings: []
    };
    const valid = validateEnvelope(envelope);
    expect(valid).toBe(false);
  });
});
