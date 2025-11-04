/**
 * Tests for rule type definitions
 * Spec Refs: §5.1, §6, §23.4
 */

import { describe, it, expect } from 'vitest';
import type {
  Rule,
  RuleMetadata,
  RuleContext,
  RuleResult,
} from '../src/types/rule';

describe('Rule Types', () => {
  describe('Rule interface contract', () => {
    it('should define a valid rule with metadata and execute method', () => {
      const mockRule: Rule = {
        metadata: {
          id: 'layering.forbid-imports',
          domain: 'layering',
          name: 'Forbid Layer Imports',
          description: 'Prevents imports between forbidden layers',
          defaultTags: ['arch', 'layering'],
        },
        execute: (context: RuleContext): RuleResult => {
          return {
            findings: [],
            debug: context.debug ? ['Debug enabled'] : undefined,
          };
        },
      };

      expect(mockRule.metadata.id).toBe('layering.forbid-imports');
      expect(mockRule.metadata.domain).toBe('layering');
      expect(mockRule.execute).toBeDefined();
    });

    it('should support async execute method', async () => {
      const asyncRule: Rule = {
        metadata: {
          id: 'layering.layer-stats',
          domain: 'layering',
          name: 'Layer Statistics',
          description: 'Provides layer file count statistics',
        },
        execute: async (context: RuleContext): Promise<RuleResult> => {
          // Simulate async operation
          await Promise.resolve();
          return {
            findings: [],
          };
        },
      };

      const result = await asyncRule.execute({
        root: '/test',
        config: {},
        files: [],
      });

      expect(result).toEqual({ findings: [] });
    });
  });

  describe('RuleMetadata', () => {
    it('should contain required metadata fields', () => {
      const metadata: RuleMetadata = {
        id: 'layering.forbid-imports',
        domain: 'layering',
        name: 'Forbid Layer Imports',
        description: 'Test description',
      };

      expect(metadata.id).toBe('layering.forbid-imports');
      expect(metadata.domain).toBe('layering');
      expect(metadata.name).toBe('Forbid Layer Imports');
      expect(metadata.description).toBe('Test description');
    });

    it('should support optional defaultTags', () => {
      const metadataWithTags: RuleMetadata = {
        id: 'layering.forbid-imports',
        domain: 'layering',
        name: 'Forbid Layer Imports',
        description: 'Test',
        defaultTags: ['arch', 'layering'],
      };

      expect(metadataWithTags.defaultTags).toEqual(['arch', 'layering']);
    });

    it('should support different rule domains', () => {
      const domains: Array<RuleMetadata['domain']> = [
        'layering',
        'fileSize',
        'naming',
        'luma',
      ];

      for (const domain of domains) {
        const metadata: RuleMetadata = {
          id: `${domain}.test`,
          domain,
          name: 'Test Rule',
          description: 'Test',
        };
        expect(metadata.domain).toBe(domain);
      }
    });
  });

  describe('RuleContext', () => {
    it('should provide required context fields', () => {
      const context: RuleContext = {
        root: '/project/root',
        config: {
          version: 1,
          layers: { domain: 'src/domain' },
          rules: {},
        },
        files: ['src/domain/order.ts', 'src/app/ui/page.ts'],
      };

      expect(context.root).toBe('/project/root');
      expect(context.config).toBeDefined();
      expect(context.files).toHaveLength(2);
    });

    it('should support optional debug flag', () => {
      const contextWithDebug: RuleContext = {
        root: '/test',
        config: {},
        files: [],
        debug: true,
      };

      expect(contextWithDebug.debug).toBe(true);
    });
  });

  describe('RuleResult', () => {
    it('should contain findings array', () => {
      const result: RuleResult = {
        findings: [
          {
            ruleId: 'layering.forbid-imports',
            severity: 'error',
            message: 'Test violation',
          },
        ],
      };

      expect(result.findings).toHaveLength(1);
      expect(result.findings[0].ruleId).toBe('layering.forbid-imports');
    });

    it('should support optional debug information', () => {
      const result: RuleResult = {
        findings: [],
        debug: ['Debug entry 1', 'Debug entry 2'],
      };

      expect(result.debug).toEqual(['Debug entry 1', 'Debug entry 2']);
    });

    it('should allow empty findings', () => {
      const result: RuleResult = {
        findings: [],
      };

      expect(result.findings).toHaveLength(0);
    });
  });
});
