/**
 * Tests for layer mapping module
 * Spec Refs: §5, §6.1 (layer references)
 */

import { describe, it, expect } from 'vitest';
import { getFileLayer, getLayerFiles, getLayerFileCounts } from '../src/core/layers.js';
import type { Config } from '../src/types/config.js';

describe('Layer Mapping (B08)', () => {
  // Standard test configuration
  const standardConfig: Config = {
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
          { from: 'domain', to: 'infra' },
          { from: 'app', to: 'infra' }
        ]
      }
    }
  };

  describe('getFileLayer - Basic prefix matching', () => {
    it('should map file in domain layer', () => {
      const result = getFileLayer('src/domain/user.ts', standardConfig);
      expect(result).toBe('domain');
    });

    it('should map file in app layer', () => {
      const result = getFileLayer('src/app/main.ts', standardConfig);
      expect(result).toBe('app');
    });

    it('should map file in infra layer', () => {
      const result = getFileLayer('src/infra/database.ts', standardConfig);
      expect(result).toBe('infra');
    });

    it('should map nested files correctly', () => {
      expect(getFileLayer('src/domain/models/user.ts', standardConfig)).toBe('domain');
      expect(getFileLayer('src/app/controllers/user-controller.ts', standardConfig)).toBe('app');
      expect(getFileLayer('src/infra/db/connection.ts', standardConfig)).toBe('infra');
    });

    it('should map deeply nested files correctly', () => {
      expect(getFileLayer('src/domain/a/b/c/d/file.ts', standardConfig)).toBe('domain');
      expect(getFileLayer('src/app/x/y/z/file.ts', standardConfig)).toBe('app');
    });
  });

  describe('getFileLayer - Unassigned paths', () => {
    it('should return null for file not under any layer prefix', () => {
      expect(getFileLayer('test/utils.ts', standardConfig)).toBeNull();
    });

    it('should return null for root-level files', () => {
      expect(getFileLayer('index.ts', standardConfig)).toBeNull();
      expect(getFileLayer('README.md', standardConfig)).toBeNull();
    });

    it('should return null for files in src but not in any layer', () => {
      expect(getFileLayer('src/utils.ts', standardConfig)).toBeNull();
      expect(getFileLayer('src/config.ts', standardConfig)).toBeNull();
    });

    it('should return null for files with similar but non-matching prefixes', () => {
      expect(getFileLayer('src/domain-test/file.ts', standardConfig)).toBeNull();
      expect(getFileLayer('src/application/file.ts', standardConfig)).toBeNull();
    });

    it('should return null for partial prefix matches', () => {
      // 'src/domai' is NOT a prefix of 'src/domain'
      expect(getFileLayer('src/domai/file.ts', standardConfig)).toBeNull();
    });
  });

  describe('getFileLayer - Exact prefix path', () => {
    it('should handle exact layer prefix path (no slash after)', () => {
      // Edge case: file is exactly at the layer prefix
      const config: Config = {
        ...standardConfig,
        layers: {
          root: 'src'
        }
      };
      expect(getFileLayer('src', config)).toBe('root');
    });

    it('should distinguish between prefix and prefix with path separator', () => {
      const result = getFileLayer('src/domain', standardConfig);
      // This is the exact prefix path for domain layer
      expect(result).toBe('domain');
    });
  });

  describe('getFileLayer - Overlapping prefixes (longest match)', () => {
    it('should use longest prefix when multiple matches exist', () => {
      const config: Config = {
        version: 1,
        layers: {
          root: 'src',
          domain: 'src/domain',
          core: 'src/domain/core'
        },
        rules: {
          layering: {
            deny: []
          }
        }
      };

      // Should match 'core' (longest), not 'domain' or 'root'
      expect(getFileLayer('src/domain/core/entity.ts', config)).toBe('core');
      
      // Should match 'domain' (longest that matches), not 'root'
      expect(getFileLayer('src/domain/user.ts', config)).toBe('domain');
      
      // Should match 'root' only
      expect(getFileLayer('src/utils.ts', config)).toBe('root');
    });

    it('should be deterministic with multiple overlapping prefixes', () => {
      const config: Config = {
        version: 1,
        layers: {
          a: 'src/a',
          ab: 'src/a/b',
          abc: 'src/a/b/c'
        },
        rules: {
          layering: {
            deny: []
          }
        }
      };

      // Run multiple times to ensure determinism
      for (let i = 0; i < 10; i++) {
        expect(getFileLayer('src/a/b/c/file.ts', config)).toBe('abc');
        expect(getFileLayer('src/a/b/file.ts', config)).toBe('ab');
        expect(getFileLayer('src/a/file.ts', config)).toBe('a');
      }
    });
  });

  describe('getFileLayer - Case sensitivity', () => {
    it('should be case-sensitive in prefix matching', () => {
      expect(getFileLayer('src/Domain/user.ts', standardConfig)).toBeNull();
      expect(getFileLayer('SRC/domain/user.ts', standardConfig)).toBeNull();
      expect(getFileLayer('src/DOMAIN/user.ts', standardConfig)).toBeNull();
    });
  });

  describe('getFileLayer - Empty and edge cases', () => {
    it('should return null for empty path', () => {
      expect(getFileLayer('', standardConfig)).toBeNull();
    });

    it('should handle config with no layers', () => {
      const emptyConfig: Config = {
        version: 1,
        layers: {},
        rules: {
          layering: {
            deny: []
          }
        }
      };
      expect(getFileLayer('src/domain/user.ts', emptyConfig)).toBeNull();
    });

    it('should handle single layer config', () => {
      const singleLayerConfig: Config = {
        version: 1,
        layers: {
          domain: 'src/domain'
        },
        rules: {
          layering: {
            deny: []
          }
        }
      };
      expect(getFileLayer('src/domain/user.ts', singleLayerConfig)).toBe('domain');
      expect(getFileLayer('src/app/main.ts', singleLayerConfig)).toBeNull();
    });
  });

  describe('getLayerFiles', () => {
    const files = [
      'src/domain/user.ts',
      'src/domain/order.ts',
      'src/app/main.ts',
      'src/app/routes.ts',
      'src/infra/db.ts',
      'test/utils.ts',
      'README.md'
    ];

    it('should filter files by domain layer', () => {
      const result = getLayerFiles(files, 'domain', standardConfig);
      expect(result).toEqual([
        'src/domain/user.ts',
        'src/domain/order.ts'
      ]);
    });

    it('should filter files by app layer', () => {
      const result = getLayerFiles(files, 'app', standardConfig);
      expect(result).toEqual([
        'src/app/main.ts',
        'src/app/routes.ts'
      ]);
    });

    it('should filter files by infra layer', () => {
      const result = getLayerFiles(files, 'infra', standardConfig);
      expect(result).toEqual([
        'src/infra/db.ts'
      ]);
    });

    it('should return empty array for layer with no files', () => {
      const config: Config = {
        ...standardConfig,
        layers: {
          ...standardConfig.layers,
          empty: 'src/empty'
        }
      };
      const result = getLayerFiles(files, 'empty', config);
      expect(result).toEqual([]);
    });

    it('should return empty array for non-existent layer', () => {
      const result = getLayerFiles(files, 'nonexistent', standardConfig);
      expect(result).toEqual([]);
    });
  });

  describe('getLayerFileCounts', () => {
    it('should count files per layer', () => {
      const files = [
        'src/domain/user.ts',
        'src/domain/order.ts',
        'src/domain/product.ts',
        'src/app/main.ts',
        'src/app/routes.ts',
        'src/infra/db.ts',
        'test/utils.ts'
      ];

      const counts = getLayerFileCounts(files, standardConfig);
      
      expect(counts.get('domain')).toBe(3);
      expect(counts.get('app')).toBe(2);
      expect(counts.get('infra')).toBe(1);
    });

    it('should initialize all layers with zero count', () => {
      const files: string[] = [];
      const counts = getLayerFileCounts(files, standardConfig);
      
      expect(counts.get('domain')).toBe(0);
      expect(counts.get('app')).toBe(0);
      expect(counts.get('infra')).toBe(0);
    });

    it('should not count unassigned files', () => {
      const files = [
        'src/domain/user.ts',
        'test/utils.ts',
        'README.md',
        'src/utils.ts'
      ];

      const counts = getLayerFileCounts(files, standardConfig);
      
      expect(counts.get('domain')).toBe(1);
      expect(counts.get('app')).toBe(0);
      expect(counts.get('infra')).toBe(0);
      
      // Total counted should be 1 (only src/domain/user.ts)
      const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
      expect(total).toBe(1);
    });

    it('should return map with all configured layers', () => {
      const files = ['src/domain/user.ts'];
      const counts = getLayerFileCounts(files, standardConfig);
      
      expect(counts.size).toBe(3);
      expect(counts.has('domain')).toBe(true);
      expect(counts.has('app')).toBe(true);
      expect(counts.has('infra')).toBe(true);
    });
  });

  describe('Determinism and stability', () => {
    it('should return consistent results across multiple calls', () => {
      const path = 'src/domain/user.ts';
      const results = Array.from({ length: 100 }, () => 
        getFileLayer(path, standardConfig)
      );
      
      // All results should be identical
      expect(new Set(results).size).toBe(1);
      expect(results[0]).toBe('domain');
    });

    it('should handle layer order independence', () => {
      // Create two configs with different layer order
      const config1: Config = {
        version: 1,
        layers: {
          domain: 'src/domain',
          app: 'src/app',
          infra: 'src/infra'
        },
        rules: {
          layering: {
            deny: []
          }
        }
      };

      const config2: Config = {
        version: 1,
        layers: {
          infra: 'src/infra',
          domain: 'src/domain',
          app: 'src/app'
        },
        rules: {
          layering: {
            deny: []
          }
        }
      };

      // Results should be the same regardless of layer declaration order
      expect(getFileLayer('src/domain/user.ts', config1)).toBe('domain');
      expect(getFileLayer('src/domain/user.ts', config2)).toBe('domain');
      expect(getFileLayer('src/app/main.ts', config1)).toBe('app');
      expect(getFileLayer('src/app/main.ts', config2)).toBe('app');
    });
  });
});
