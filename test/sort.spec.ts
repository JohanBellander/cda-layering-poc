/**
 * Tests for sorting comparator
 * Spec Refs: §6.3 sorting, §23.4 comparator
 * 
 * Test Coverage:
 * - Severity ordering (error < warn < info)
 * - RuleId tie-breaking
 * - Path tie-breaking
 * - Line number tie-breaking
 * - Stability (two passes produce identical results)
 */

import { describe, it, expect } from 'vitest';
import { compareFindings, sortFindings } from '../src/core/sort.js';
import { Finding } from '../src/types/finding.js';

describe('compareFindings', () => {
  it('should sort by severity first (error < warn < info)', () => {
    const error: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Error finding',
    };
    const warn: Finding = {
      ruleId: 'test.rule',
      severity: 'warn',
      message: 'Warning finding',
    };
    const info: Finding = {
      ruleId: 'test.rule',
      severity: 'info',
      message: 'Info finding',
    };

    expect(compareFindings(error, warn)).toBeLessThan(0);
    expect(compareFindings(warn, info)).toBeLessThan(0);
    expect(compareFindings(error, info)).toBeLessThan(0);
    expect(compareFindings(warn, error)).toBeGreaterThan(0);
    expect(compareFindings(info, warn)).toBeGreaterThan(0);
  });

  it('should sort by ruleId when severity is equal', () => {
    const findingA: Finding = {
      ruleId: 'aaa.rule',
      severity: 'error',
      message: 'Finding A',
    };
    const findingB: Finding = {
      ruleId: 'bbb.rule',
      severity: 'error',
      message: 'Finding B',
    };
    const findingZ: Finding = {
      ruleId: 'zzz.rule',
      severity: 'error',
      message: 'Finding Z',
    };

    expect(compareFindings(findingA, findingB)).toBeLessThan(0);
    expect(compareFindings(findingB, findingZ)).toBeLessThan(0);
    expect(compareFindings(findingZ, findingA)).toBeGreaterThan(0);
  });

  it('should sort by path when severity and ruleId are equal', () => {
    const findingA: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Finding A',
      location: { path: 'src/aaa.ts' },
    };
    const findingB: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Finding B',
      location: { path: 'src/bbb.ts' },
    };
    const findingZ: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Finding Z',
      location: { path: 'src/zzz.ts' },
    };

    expect(compareFindings(findingA, findingB)).toBeLessThan(0);
    expect(compareFindings(findingB, findingZ)).toBeLessThan(0);
    expect(compareFindings(findingZ, findingA)).toBeGreaterThan(0);
  });

  it('should sort by line number when severity, ruleId, and path are equal', () => {
    const finding1: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Line 1',
      location: { path: 'src/file.ts', line: 1 },
    };
    const finding5: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Line 5',
      location: { path: 'src/file.ts', line: 5 },
    };
    const finding10: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Line 10',
      location: { path: 'src/file.ts', line: 10 },
    };

    expect(compareFindings(finding1, finding5)).toBeLessThan(0);
    expect(compareFindings(finding5, finding10)).toBeLessThan(0);
    expect(compareFindings(finding10, finding1)).toBeGreaterThan(0);
  });

  it('should treat undefined line as 0', () => {
    const withLine: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'With line',
      location: { path: 'src/file.ts', line: 5 },
    };
    const noLine: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'No line',
      location: { path: 'src/file.ts' },
    };

    // undefined line (treated as 0) should come before line 5
    expect(compareFindings(noLine, withLine)).toBeLessThan(0);
    expect(compareFindings(withLine, noLine)).toBeGreaterThan(0);
  });

  it('should treat undefined location as empty path', () => {
    const withLocation: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'With location',
      location: { path: 'src/file.ts' },
    };
    const noLocation: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'No location',
    };

    // Empty path (from undefined location) should come before any actual path
    expect(compareFindings(noLocation, withLocation)).toBeLessThan(0);
    expect(compareFindings(withLocation, noLocation)).toBeGreaterThan(0);
  });

  it('should return 0 for identical findings', () => {
    const finding1: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Test',
      location: { path: 'src/file.ts', line: 5 },
    };
    const finding2: Finding = {
      ruleId: 'test.rule',
      severity: 'error',
      message: 'Test',
      location: { path: 'src/file.ts', line: 5 },
    };

    expect(compareFindings(finding1, finding2)).toBe(0);
  });
});

describe('sortFindings', () => {
  it('should sort complex finding list correctly', () => {
    const findings: Finding[] = [
      {
        ruleId: 'layering.violation',
        severity: 'error',
        message: 'Error in zzz.ts line 10',
        location: { path: 'src/zzz.ts', line: 10 },
      },
      {
        ruleId: 'layering.violation',
        severity: 'error',
        message: 'Error in aaa.ts line 5',
        location: { path: 'src/aaa.ts', line: 5 },
      },
      {
        ruleId: 'layering.stats',
        severity: 'info',
        message: 'Stats',
      },
      {
        ruleId: 'layering.violation',
        severity: 'warn',
        message: 'Warning in bbb.ts',
        location: { path: 'src/bbb.ts' },
      },
      {
        ruleId: 'layering.violation',
        severity: 'error',
        message: 'Error in aaa.ts line 1',
        location: { path: 'src/aaa.ts', line: 1 },
      },
      {
        ruleId: 'arch.coupling',
        severity: 'error',
        message: 'Error in bbb.ts',
        location: { path: 'src/bbb.ts' },
      },
    ];

    const sorted = sortFindings([...findings]);

    // Expected order:
    // 1. error, arch.coupling, src/bbb.ts
    // 2. error, layering.violation, src/aaa.ts, line 1
    // 3. error, layering.violation, src/aaa.ts, line 5
    // 4. error, layering.violation, src/zzz.ts, line 10
    // 5. warn, layering.violation, src/bbb.ts
    // 6. info, layering.stats, (no location)

    expect(sorted).toHaveLength(6);
    expect(sorted[0]).toMatchObject({
      severity: 'error',
      ruleId: 'arch.coupling',
      location: { path: 'src/bbb.ts' },
    });
    expect(sorted[1]).toMatchObject({
      severity: 'error',
      ruleId: 'layering.violation',
      location: { path: 'src/aaa.ts', line: 1 },
    });
    expect(sorted[2]).toMatchObject({
      severity: 'error',
      ruleId: 'layering.violation',
      location: { path: 'src/aaa.ts', line: 5 },
    });
    expect(sorted[3]).toMatchObject({
      severity: 'error',
      ruleId: 'layering.violation',
      location: { path: 'src/zzz.ts', line: 10 },
    });
    expect(sorted[4]).toMatchObject({
      severity: 'warn',
      ruleId: 'layering.violation',
      location: { path: 'src/bbb.ts' },
    });
    expect(sorted[5]).toMatchObject({
      severity: 'info',
      ruleId: 'layering.stats',
    });
  });

  it('should be stable (two passes produce identical results)', () => {
    const findings: Finding[] = [
      {
        ruleId: 'test.rule-z',
        severity: 'info',
        message: 'Info Z',
      },
      {
        ruleId: 'test.rule-a',
        severity: 'error',
        message: 'Error A',
        location: { path: 'src/z.ts', line: 99 },
      },
      {
        ruleId: 'test.rule-b',
        severity: 'warn',
        message: 'Warn B',
        location: { path: 'src/a.ts', line: 1 },
      },
      {
        ruleId: 'test.rule-a',
        severity: 'error',
        message: 'Error A2',
        location: { path: 'src/a.ts', line: 10 },
      },
    ];

    // First pass
    const sorted1 = sortFindings([...findings]);
    // Second pass
    const sorted2 = sortFindings([...findings]);

    // Results should be identical
    expect(sorted1).toEqual(sorted2);

    // Verify deterministic order
    const json1 = JSON.stringify(sorted1);
    const json2 = JSON.stringify(sorted2);
    expect(json1).toBe(json2);
  });

  it('should handle empty array', () => {
    const findings: Finding[] = [];
    const sorted = sortFindings(findings);
    expect(sorted).toEqual([]);
  });

  it('should handle single finding', () => {
    const findings: Finding[] = [
      {
        ruleId: 'test.rule',
        severity: 'error',
        message: 'Single finding',
      },
    ];
    const sorted = sortFindings([...findings]);
    expect(sorted).toEqual(findings);
  });
});
