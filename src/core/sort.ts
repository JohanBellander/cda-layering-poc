/**
 * Sorting comparator for findings
 * Spec Refs: §6.3 sorting, §23.4 comparator (canonical implementation)
 * 
 * This is the CANONICAL comparator implementation.
 * NEVER duplicate this logic elsewhere in the codebase.
 */

import { Finding } from '../types/finding.js';

/**
 * Severity ranking for deterministic sorting
 * Lower rank = higher priority (appears first)
 */
const severityRank: Record<string, number> = { 
  error: 0, 
  warn: 1, 
  info: 2 
};

/**
 * Canonical comparator for findings
 * 
 * Sorting order:
 * 1. By severity (error < warn < info)
 * 2. By ruleId (lexicographic)
 * 3. By location.path (lexicographic)
 * 4. By location.line (numeric, undefined treated as 0)
 * 
 * This ensures deterministic, stable sorting across all runs.
 * 
 * @param a - First finding to compare
 * @param b - Second finding to compare
 * @returns Negative if a < b, positive if a > b, zero if equal
 */
export function compareFindings(a: Finding, b: Finding): number {
  // 1. Compare by severity
  const r = severityRank[a.severity] - severityRank[b.severity];
  if (r !== 0) return r;

  // 2. Compare by ruleId
  if (a.ruleId !== b.ruleId) {
    return a.ruleId < b.ruleId ? -1 : 1;
  }

  // 3. Compare by path (use empty string for undefined location)
  const pathA = a.location?.path ?? '';
  const pathB = b.location?.path ?? '';
  if (pathA !== pathB) {
    return pathA < pathB ? -1 : 1;
  }

  // 4. Compare by line (treat undefined as 0)
  const lineA = a.location?.line ?? 0;
  const lineB = b.location?.line ?? 0;
  return lineA - lineB;
}

/**
 * Sort findings array in-place using the canonical comparator
 * 
 * @param findings - Array of findings to sort
 * @returns The same array, sorted
 */
export function sortFindings(findings: Finding[]): Finding[] {
  return findings.sort(compareFindings);
}
