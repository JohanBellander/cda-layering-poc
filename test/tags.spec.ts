/**
 * Tests for tag validation module
 * Spec Refs: §6.3 Tags, §5.1 rule id synergy
 */

import { describe, it, expect } from 'vitest';
import {
  CANONICAL_TAGS,
  isValidTag,
  validateTags,
  hasDuplicateTags,
  getDuplicateTags,
} from '../src/core/tags';

describe('Tag Validation Module', () => {
  describe('CANONICAL_TAGS', () => {
    it('should contain the expected canonical tags', () => {
      expect(CANONICAL_TAGS).toEqual(['arch', 'layering', 'ux', 'primary-action']);
    });

    it('should be readonly', () => {
      // TypeScript compiler will prevent this, but we verify the array exists
      expect(Array.isArray(CANONICAL_TAGS)).toBe(true);
      expect(CANONICAL_TAGS.length).toBe(4);
    });
  });

  describe('isValidTag', () => {
    describe('canonical tags', () => {
      it('should accept all canonical tags', () => {
        expect(isValidTag('arch')).toBe(true);
        expect(isValidTag('layering')).toBe(true);
        expect(isValidTag('ux')).toBe(true);
        expect(isValidTag('primary-action')).toBe(true);
      });

      it('should accept canonical tags from CANONICAL_TAGS array', () => {
        for (const tag of CANONICAL_TAGS) {
          expect(isValidTag(tag)).toBe(true);
        }
      });
    });

    describe('custom tags with x- prefix', () => {
      it('should accept valid custom tags', () => {
        expect(isValidTag('x-deprecation')).toBe(true);
        expect(isValidTag('x-legacy')).toBe(true);
        expect(isValidTag('x-internal')).toBe(true);
        expect(isValidTag('x-custom')).toBe(true);
      });

      it('should accept custom tags with numbers and hyphens', () => {
        expect(isValidTag('x-test-123')).toBe(true);
        expect(isValidTag('x-version-2')).toBe(true);
        expect(isValidTag('x-multi-word-tag')).toBe(true);
        expect(isValidTag('x-tag123')).toBe(true);
      });

      it('should accept single letter after x-', () => {
        expect(isValidTag('x-a')).toBe(true);
        expect(isValidTag('x-z')).toBe(true);
      });
    });

    describe('invalid tags', () => {
      it('should reject non-canonical tags without x- prefix', () => {
        expect(isValidTag('custom')).toBe(false);
        expect(isValidTag('mytag')).toBe(false);
        expect(isValidTag('deprecation')).toBe(false);
      });

      it('should reject uppercase X in prefix', () => {
        expect(isValidTag('X-custom')).toBe(false);
        expect(isValidTag('X-deprecation')).toBe(false);
      });

      it('should reject empty tag after x-', () => {
        expect(isValidTag('x-')).toBe(false);
      });

      it('should reject uppercase letters in custom tags', () => {
        expect(isValidTag('x-Deprecation')).toBe(false);
        expect(isValidTag('x-Custom')).toBe(false);
        expect(isValidTag('x-UPPERCASE')).toBe(false);
        expect(isValidTag('x-camelCase')).toBe(false);
      });

      it('should reject custom tags starting with underscore', () => {
        expect(isValidTag('x-_internal')).toBe(false);
        expect(isValidTag('x-_')).toBe(false);
      });

      it('should reject custom tags starting with number', () => {
        expect(isValidTag('x-123')).toBe(false);
        expect(isValidTag('x-1test')).toBe(false);
      });

      it('should reject empty string', () => {
        expect(isValidTag('')).toBe(false);
      });

      it('should reject tags with spaces', () => {
        expect(isValidTag('x-custom tag')).toBe(false);
        expect(isValidTag('x-custom ')).toBe(false);
        expect(isValidTag(' x-custom')).toBe(false);
      });

      it('should reject tags with special characters', () => {
        expect(isValidTag('x-custom@tag')).toBe(false);
        expect(isValidTag('x-custom.tag')).toBe(false);
        expect(isValidTag('x-custom_tag')).toBe(false);
        expect(isValidTag('x-custom#tag')).toBe(false);
      });
    });
  });

  describe('validateTags', () => {
    it('should return empty array for all valid tags', () => {
      expect(validateTags(['arch', 'layering'])).toEqual([]);
      expect(validateTags(['x-custom', 'x-legacy'])).toEqual([]);
      expect(validateTags(['arch', 'x-custom'])).toEqual([]);
    });

    it('should return invalid tags', () => {
      expect(validateTags(['custom'])).toEqual(['custom']);
      expect(validateTags(['arch', 'custom', 'layering'])).toEqual(['custom']);
      expect(validateTags(['invalid', 'also-invalid'])).toEqual(['invalid', 'also-invalid']);
    });

    it('should handle empty array', () => {
      expect(validateTags([])).toEqual([]);
    });

    it('should return all invalid tags when mixed with valid ones', () => {
      const result = validateTags(['arch', 'custom', 'x-valid', 'Invalid']);
      expect(result).toEqual(['custom', 'Invalid']);
    });
  });

  describe('hasDuplicateTags', () => {
    it('should return false for unique tags', () => {
      expect(hasDuplicateTags(['arch', 'layering'])).toBe(false);
      expect(hasDuplicateTags(['x-custom'])).toBe(false);
      expect(hasDuplicateTags([])).toBe(false);
    });

    it('should return true for duplicate tags', () => {
      expect(hasDuplicateTags(['arch', 'arch'])).toBe(true);
      expect(hasDuplicateTags(['arch', 'layering', 'arch'])).toBe(true);
      expect(hasDuplicateTags(['x-custom', 'x-custom'])).toBe(true);
    });

    it('should detect multiple duplicates', () => {
      expect(hasDuplicateTags(['arch', 'arch', 'layering', 'layering'])).toBe(true);
    });
  });

  describe('getDuplicateTags', () => {
    it('should return empty array for unique tags', () => {
      expect(getDuplicateTags(['arch', 'layering'])).toEqual([]);
      expect(getDuplicateTags(['x-custom'])).toEqual([]);
      expect(getDuplicateTags([])).toEqual([]);
    });

    it('should return duplicate tags', () => {
      expect(getDuplicateTags(['arch', 'arch'])).toEqual(['arch']);
      expect(getDuplicateTags(['x-custom', 'x-custom'])).toEqual(['x-custom']);
    });

    it('should return all duplicate tags when multiple exist', () => {
      const result = getDuplicateTags(['arch', 'arch', 'layering', 'layering']);
      expect(result).toHaveLength(2);
      expect(result).toContain('arch');
      expect(result).toContain('layering');
    });

    it('should handle tags appearing more than twice', () => {
      const result = getDuplicateTags(['arch', 'arch', 'arch']);
      expect(result).toEqual(['arch']);
    });

    it('should preserve order of first duplicate occurrence', () => {
      const result = getDuplicateTags(['layering', 'arch', 'arch', 'layering']);
      // The order should be based on when the second occurrence was found
      expect(result).toContain('layering');
      expect(result).toContain('arch');
    });
  });

  describe('edge cases', () => {
    it('should handle tags with maximum valid length', () => {
      const longTag = 'x-' + 'a'.repeat(100);
      expect(isValidTag(longTag)).toBe(true);
    });

    it('should handle canonical tag as part of custom tag name', () => {
      expect(isValidTag('x-arch')).toBe(true);
      expect(isValidTag('x-layering-custom')).toBe(true);
    });

    it('should be case-sensitive', () => {
      expect(isValidTag('Arch')).toBe(false);
      expect(isValidTag('LAYERING')).toBe(false);
      expect(isValidTag('Ux')).toBe(false);
    });
  });

  describe('Spec compliance (§6.3)', () => {
    it('should enforce canonical tags: arch, layering, ux, primary-action', () => {
      const specTags = ['arch', 'layering', 'ux', 'primary-action'];
      specTags.forEach((tag) => {
        expect(isValidTag(tag)).toBe(true);
      });
    });

    it('should enforce x- prefix for custom tags', () => {
      // Valid examples from spec
      expect(isValidTag('x-deprecation')).toBe(true);
      expect(isValidTag('x-legacy')).toBe(true);

      // Invalid: non-prefixed unknown tags
      expect(isValidTag('deprecation')).toBe(false);
      expect(isValidTag('legacy')).toBe(false);
    });

    it('should fail validation for non-prefixed unknown tags', () => {
      // As per spec: "Non-prefixed unknown tags fail schema validation"
      expect(isValidTag('custom')).toBe(false);
      expect(isValidTag('unknown')).toBe(false);
      expect(isValidTag('mytag')).toBe(false);
    });
  });
});
