/**
 * Tests for finding type definitions
 * Spec Refs: §5.2, §6.3, §8, §20, §23.4
 */

import { describe, it, expect } from 'vitest';
import {
  FindingBuilder,
  isValidRuleId,
  CANONICAL_TAGS,
  SEVERITY_RANK,
  type Finding,
  type Severity,
} from '../src/types/finding';
import { isValidTag } from '../src/core/tags';

describe('Finding Types', () => {
  describe('SEVERITY_RANK', () => {
    it('should rank error highest (lowest number)', () => {
      expect(SEVERITY_RANK.error).toBe(0);
      expect(SEVERITY_RANK.warn).toBe(1);
      expect(SEVERITY_RANK.info).toBe(2);
    });

    it('should support sorting by severity', () => {
      const severities: Severity[] = ['info', 'error', 'warn'];
      const sorted = severities.sort(
        (a, b) => SEVERITY_RANK[a] - SEVERITY_RANK[b]
      );
      expect(sorted).toEqual(['error', 'warn', 'info']);
    });
  });

  describe('isValidRuleId', () => {
    it('should accept valid rule IDs', () => {
      expect(isValidRuleId('layering.forbid-imports')).toBe(true);
      expect(isValidRuleId('layering.layer-stats')).toBe(true);
      expect(isValidRuleId('naming.pattern')).toBe(true);
      expect(isValidRuleId('filesize.limit')).toBe(true);
    });

    it('should reject invalid rule IDs', () => {
      expect(isValidRuleId('Layering.forbid-imports')).toBe(false); // uppercase
      expect(isValidRuleId('layering')).toBe(false); // missing dot
      expect(isValidRuleId('layering.')).toBe(false); // missing action
      expect(isValidRuleId('.forbid-imports')).toBe(false); // missing domain
      expect(isValidRuleId('layering.forbid_imports')).toBe(false); // underscore
      expect(isValidRuleId('layering.forbid imports')).toBe(false); // space
      expect(isValidRuleId('')).toBe(false); // empty
    });
  });

  describe('isValidTag', () => {
    it('should accept canonical tags', () => {
      for (const tag of CANONICAL_TAGS) {
        expect(isValidTag(tag)).toBe(true);
      }
    });

    it('should accept custom tags with x- prefix', () => {
      expect(isValidTag('x-deprecation')).toBe(true);
      expect(isValidTag('x-legacy')).toBe(true);
      expect(isValidTag('x-internal')).toBe(true);
      expect(isValidTag('x-test-123')).toBe(true);
    });

    it('should reject invalid tags', () => {
      expect(isValidTag('custom')).toBe(false); // not canonical, no x-
      expect(isValidTag('X-deprecation')).toBe(false); // uppercase X
      expect(isValidTag('x-')).toBe(false); // no name after x-
      expect(isValidTag('x-Deprecation')).toBe(false); // uppercase letter
      expect(isValidTag('x-_internal')).toBe(false); // starts with underscore
      expect(isValidTag('x-123')).toBe(false); // starts with number
      expect(isValidTag('')).toBe(false); // empty
    });
  });

  describe('FindingBuilder', () => {
    it('should build a valid minimal finding', () => {
      const finding = new FindingBuilder()
        .ruleId('layering.forbid-imports')
        .severity('error')
        .message('Test violation')
        .build();

      expect(finding).toEqual({
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'Test violation',
      });
    });

    it('should build a finding with all fields', () => {
      const finding = new FindingBuilder()
        .ruleId('layering.forbid-imports')
        .severity('error')
        .message('src/domain/order.ts imports src/app/ui/page.ts')
        .location({
          path: 'src/domain/order.ts',
          line: 3,
          column: 1,
        })
        .suggest('Move orchestration code into app layer')
        .tags(['arch', 'layering'])
        .build();

      expect(finding).toEqual({
        ruleId: 'layering.forbid-imports',
        severity: 'error',
        message: 'src/domain/order.ts imports src/app/ui/page.ts',
        location: {
          path: 'src/domain/order.ts',
          line: 3,
          column: 1,
        },
        suggest: 'Move orchestration code into app layer',
        tags: ['arch', 'layering'],
      });
    });

    it('should throw error for invalid ruleId', () => {
      expect(() => {
        new FindingBuilder().ruleId('Invalid.Rule').severity('error').message('msg').build();
      }).toThrow('Invalid ruleId');
    });

    it('should throw error for empty message', () => {
      expect(() => {
        new FindingBuilder()
          .ruleId('layering.forbid-imports')
          .severity('error')
          .message('')
          .build();
      }).toThrow('Message cannot be empty');

      expect(() => {
        new FindingBuilder()
          .ruleId('layering.forbid-imports')
          .severity('error')
          .message('   ')
          .build();
      }).toThrow('Message cannot be empty');
    });

    it('should throw error for invalid tags', () => {
      expect(() => {
        new FindingBuilder()
          .ruleId('layering.forbid-imports')
          .severity('error')
          .message('Test')
          .tags(['invalid-tag'])
          .build();
      }).toThrow('Invalid tags: invalid-tag');
    });

    it('should throw error for duplicate tags', () => {
      expect(() => {
        new FindingBuilder()
          .ruleId('layering.forbid-imports')
          .severity('error')
          .message('Test')
          .tags(['arch', 'layering', 'arch'])
          .build();
      }).toThrow('Duplicate tags are not allowed');
    });

    it('should throw error when required fields are missing', () => {
      expect(() => {
        new FindingBuilder().build();
      }).toThrow('ruleId is required');

      expect(() => {
        new FindingBuilder().ruleId('layering.forbid-imports').build();
      }).toThrow('severity is required');

      expect(() => {
        new FindingBuilder()
          .ruleId('layering.forbid-imports')
          .severity('error')
          .build();
      }).toThrow('message is required');
    });

    it('should accept custom tags with x- prefix', () => {
      const finding = new FindingBuilder()
        .ruleId('layering.forbid-imports')
        .severity('error')
        .message('Test')
        .tags(['x-custom', 'layering'])
        .build();

      expect(finding.tags).toEqual(['x-custom', 'layering']);
    });

    it('should handle info severity for stats', () => {
      const finding = new FindingBuilder()
        .ruleId('layering.layer-stats')
        .severity('info')
        .message('layers: domain(7 files), app(4 files), infra(2 files)')
        .tags(['layering'])
        .build();

      expect(finding.severity).toBe('info');
      expect(finding.ruleId).toBe('layering.layer-stats');
    });

    it('should allow location without line or column', () => {
      const finding = new FindingBuilder()
        .ruleId('layering.forbid-imports')
        .severity('error')
        .message('Test')
        .location({ path: 'src/test.ts' })
        .build();

      expect(finding.location).toEqual({ path: 'src/test.ts' });
    });
  });
});
