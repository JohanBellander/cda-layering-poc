/**
 * Tests for layer statistics rule
 * Spec Refs: §6.2, §22 item 12
 * 
 * Test Coverage:
 * - Single info finding always emitted
 * - Correct count format per layer
 * - Deterministic ordering (config order)
 * - Empty layers show 0 files
 * - Multiple layers with various counts
 */

import { describe, it, expect } from 'vitest';
import { generateLayerStats } from '../src/core/rules/layerStats.js';
import type { Config } from '../src/types/config.js';

describe('generateLayerStats', () => {
  // Standard test configuration
  const standardConfig: Config = {
    version: 1,
    layers: {
      domain: 'src/domain',
      app: 'src/app',
      infra: 'src/infra',
    },
    rules: {
      layering: {
        deny: [
          { from: 'domain', to: 'app' },
          { from: 'domain', to: 'infra' },
          { from: 'app', to: 'infra' },
        ],
      },
    },
  };

  it('should emit exactly one info finding', () => {
    const files = [
      'src/domain/user.ts',
      'src/app/main.ts',
      'src/infra/db.ts',
    ];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings).toHaveLength(1);
    expect(findings[0].severity).toBe('info');
    expect(findings[0].ruleId).toBe('layering.layer-stats');
  });

  it('should include correct file counts per layer', () => {
    const files = [
      'src/domain/user.ts',
      'src/domain/order.ts',
      'src/app/main.ts',
      'src/infra/db.ts',
    ];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings[0].message).toBe(
      'layers: domain(2 files), app(1 files), infra(1 files)'
    );
  });

  it('should maintain deterministic ordering based on config declaration order', () => {
    // Config with different layer order
    const reorderedConfig: Config = {
      version: 1,
      layers: {
        infra: 'src/infra',
        domain: 'src/domain',
        app: 'src/app',
      },
      rules: {
        layering: {
          deny: [],
        },
      },
    };

    const files = [
      'src/domain/user.ts',
      'src/app/main.ts',
      'src/infra/db.ts',
    ];

    const findings = generateLayerStats(files, reorderedConfig);

    // Should follow reordered config: infra, domain, app
    expect(findings[0].message).toBe(
      'layers: infra(1 files), domain(1 files), app(1 files)'
    );
  });

  it('should show 0 files for empty layers', () => {
    const files = [
      'src/domain/user.ts',
      'src/domain/order.ts',
    ];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings[0].message).toBe(
      'layers: domain(2 files), app(0 files), infra(0 files)'
    );
  });

  it('should handle no files', () => {
    const files: string[] = [];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings).toHaveLength(1);
    expect(findings[0].message).toBe(
      'layers: domain(0 files), app(0 files), infra(0 files)'
    );
  });

  it('should handle single layer with all files', () => {
    const files = [
      'src/domain/user.ts',
      'src/domain/order.ts',
      'src/domain/product.ts',
      'src/domain/cart.ts',
      'src/domain/payment.ts',
      'src/domain/shipping.ts',
      'src/domain/invoice.ts',
    ];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings[0].message).toBe(
      'layers: domain(7 files), app(0 files), infra(0 files)'
    );
  });

  it('should include layering tag', () => {
    const files = ['src/domain/user.ts'];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings[0].tags).toEqual(['layering']);
  });

  it('should not include location (global stats)', () => {
    const files = ['src/domain/user.ts'];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings[0].location).toBeUndefined();
  });

  it('should handle files not in any layer (ignored in counts)', () => {
    const files = [
      'src/domain/user.ts',
      'test/user.spec.ts',  // Not in any layer
      'src/app/main.ts',
      'scripts/build.ts',   // Not in any layer
    ];

    const findings = generateLayerStats(files, standardConfig);

    expect(findings[0].message).toBe(
      'layers: domain(1 files), app(1 files), infra(0 files)'
    );
  });

  it('should produce same result across multiple calls (idempotency)', () => {
    const files = [
      'src/domain/user.ts',
      'src/app/main.ts',
      'src/infra/db.ts',
    ];

    const findings1 = generateLayerStats(files, standardConfig);
    const findings2 = generateLayerStats(files, standardConfig);
    const findings3 = generateLayerStats(files, standardConfig);

    expect(findings1[0].message).toBe(findings2[0].message);
    expect(findings2[0].message).toBe(findings3[0].message);
  });

  it('should handle large number of files', () => {
    const files: string[] = [];
    for (let i = 0; i < 100; i++) {
      files.push(`src/domain/file${i}.ts`);
    }
    for (let i = 0; i < 50; i++) {
      files.push(`src/app/file${i}.ts`);
    }
    for (let i = 0; i < 25; i++) {
      files.push(`src/infra/file${i}.ts`);
    }

    const findings = generateLayerStats(files, standardConfig);

    expect(findings[0].message).toBe(
      'layers: domain(100 files), app(50 files), infra(25 files)'
    );
  });

  it('should work with minimal config (single layer)', () => {
    const minimalConfig: Config = {
      version: 1,
      layers: {
        main: 'src',
      },
      rules: {
        layering: {
          deny: [],
        },
      },
    };

    const files = [
      'src/main.ts',
      'src/helper.ts',
    ];

    const findings = generateLayerStats(files, minimalConfig);

    expect(findings).toHaveLength(1);
    expect(findings[0].message).toBe('layers: main(2 files)');
  });
});
