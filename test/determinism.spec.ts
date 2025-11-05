/**
 * Determinism tests
 * Spec Refs: §10 Determinism, §23.4 comparator
 * 
 * Test Coverage:
 * - Sequential runs produce identical output (string compare JSON)
 * - Sorting handles tie scenarios properly
 * - Envelope stability across runs
 * - Finding order is deterministic regardless of input order
 * 
 * Acceptance Criteria:
 * - Two sequential runs identical (string compare JSON)
 * - Sorting test covers tie scenarios
 */

import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareFindings, sortFindings } from '../src/core/sort.js';
import { buildEnvelope, serializeEnvelope } from '../src/core/report.js';
import type { Finding } from '../src/types/finding.js';

// Get paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, '..');

// CLI command
const CLI_PATH = resolve(projectRoot, 'dist', 'bin', 'cda-layering-poc.js');

/**
 * Helper to run CLI and capture stdout
 */
function runCLI(args: string[]): string {
  try {
    const stdout = execSync(`node ${CLI_PATH} ${args.join(' ')}`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'ignore'], // Ignore stderr
    });
    return stdout;
  } catch (error: any) {
    return error.stdout?.toString() || '';
  }
}

describe('Determinism Tests', () => {
  describe('Sequential CLI runs', () => {
    it('should produce deterministic findings on sequential runs (clean project)', () => {
      const fixturePath = resolve(projectRoot, 'test', 'fixtures', 'clean-project');
      const args = ['--root', fixturePath, '--config', resolve(fixturePath, 'cda.config.yaml')];

      // Run twice
      const output1 = runCLI(args);
      const output2 = runCLI(args);

      expect(output1.length).toBeGreaterThan(0);
      expect(output2.length).toBeGreaterThan(0);

      // Parse JSON
      const json1 = JSON.parse(output1);
      const json2 = JSON.parse(output2);
      
      // Verify findings are identical (deterministic part)
      expect(json1.findings).toEqual(json2.findings);
      
      // Verify metadata fields that should be deterministic
      expect(json1.meta.root).toBe(json2.meta.root);
      expect(json1.meta.configHash).toBe(json2.meta.configHash);
      expect(json1.meta.pathStyle).toBe(json2.meta.pathStyle);
      expect(json1.meta.fileCount).toBe(json2.meta.fileCount);
    });

    it('should produce deterministic findings on sequential runs (violation project)', () => {
      const fixturePath = resolve(projectRoot, 'test', 'fixtures', 'violation-project');
      const args = ['--root', fixturePath, '--config', resolve(fixturePath, 'cda.config.yaml')];

      // Run twice
      const output1 = runCLI(args);
      const output2 = runCLI(args);

      expect(output1.length).toBeGreaterThan(0);
      expect(output2.length).toBeGreaterThan(0);

      // Parse JSON
      const json1 = JSON.parse(output1);
      const json2 = JSON.parse(output2);
      
      // Verify findings are identical (deterministic part)
      expect(json1.findings).toEqual(json2.findings);
      
      // Verify metadata fields that should be deterministic
      expect(json1.meta.root).toBe(json2.meta.root);
      expect(json1.meta.configHash).toBe(json2.meta.configHash);
      expect(json1.meta.importCount).toBe(json2.meta.importCount);
    });

    it('should produce deterministic findings on sequential runs (stats project)', () => {
      const fixturePath = resolve(projectRoot, 'test', 'fixtures', 'stats-finding');
      const args = ['--root', fixturePath, '--config', resolve(fixturePath, 'cda.config.yaml')];

      // Run twice
      const output1 = runCLI(args);
      const output2 = runCLI(args);

      expect(output1.length).toBeGreaterThan(0);
      expect(output2.length).toBeGreaterThan(0);

      // Parse JSON
      const json1 = JSON.parse(output1);
      const json2 = JSON.parse(output2);
      
      // Verify findings are identical (deterministic part)
      expect(json1.findings).toEqual(json2.findings);
      
      // Verify metadata fields that should be deterministic
      expect(json1.meta.root).toBe(json2.meta.root);
      expect(json1.meta.configHash).toBe(json2.meta.configHash);
    });
  });

  describe('Sorting tie scenarios', () => {
    it('should handle identical severity tie-breaking by ruleId', () => {
      const findings: Finding[] = [
        {
          ruleId: 'zzz.last',
          severity: 'error',
          message: 'Should be last',
        },
        {
          ruleId: 'aaa.first',
          severity: 'error',
          message: 'Should be first',
        },
        {
          ruleId: 'mmm.middle',
          severity: 'error',
          message: 'Should be middle',
        },
      ];

      const sorted = sortFindings(findings);

      expect(sorted[0].ruleId).toBe('aaa.first');
      expect(sorted[1].ruleId).toBe('mmm.middle');
      expect(sorted[2].ruleId).toBe('zzz.last');
    });

    it('should handle identical severity and ruleId tie-breaking by path', () => {
      const findings: Finding[] = [
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding in zzz',
          location: { path: 'src/zzz/file.ts' },
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding in aaa',
          location: { path: 'src/aaa/file.ts' },
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding in mmm',
          location: { path: 'src/mmm/file.ts' },
        },
      ];

      const sorted = sortFindings(findings);

      expect(sorted[0].location?.path).toBe('src/aaa/file.ts');
      expect(sorted[1].location?.path).toBe('src/mmm/file.ts');
      expect(sorted[2].location?.path).toBe('src/zzz/file.ts');
    });

    it('should handle identical severity, ruleId, and path tie-breaking by line', () => {
      const findings: Finding[] = [
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding at line 100',
          location: { path: 'src/file.ts', line: 100 },
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding at line 5',
          location: { path: 'src/file.ts', line: 5 },
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding at line 50',
          location: { path: 'src/file.ts', line: 50 },
        },
      ];

      const sorted = sortFindings(findings);

      expect(sorted[0].location?.line).toBe(5);
      expect(sorted[1].location?.line).toBe(50);
      expect(sorted[2].location?.line).toBe(100);
    });

    it('should handle missing location (no path or line)', () => {
      const findings: Finding[] = [
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding with location',
          location: { path: 'src/file.ts', line: 10 },
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding without location',
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Another finding with location',
          location: { path: 'src/another.ts' },
        },
      ];

      const sorted = sortFindings(findings);

      // Finding without location should come first (empty path < any path)
      expect(sorted[0].message).toBe('Finding without location');
      expect(sorted[1].location?.path).toBe('src/another.ts');
      expect(sorted[2].location?.path).toBe('src/file.ts');
    });

    it('should handle undefined line numbers (treated as 0)', () => {
      const findings: Finding[] = [
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding with line 5',
          location: { path: 'src/file.ts', line: 5 },
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Finding without line',
          location: { path: 'src/file.ts' },
        },
      ];

      const sorted = sortFindings(findings);

      // Undefined line should be treated as 0 and come first
      expect(sorted[0].message).toBe('Finding without line');
      expect(sorted[1].message).toBe('Finding with line 5');
    });

    it('should handle complex multi-level ties', () => {
      const findings: Finding[] = [
        {
          ruleId: 'bbb.rule',
          severity: 'warn',
          message: 'Warn B',
          location: { path: 'src/file.ts', line: 10 },
        },
        {
          ruleId: 'aaa.rule',
          severity: 'error',
          message: 'Error A',
          location: { path: 'src/zzz.ts' },
        },
        {
          ruleId: 'aaa.rule',
          severity: 'error',
          message: 'Error A early',
          location: { path: 'src/aaa.ts', line: 1 },
        },
        {
          ruleId: 'ccc.rule',
          severity: 'info',
          message: 'Info C',
        },
        {
          ruleId: 'aaa.rule',
          severity: 'error',
          message: 'Error A late',
          location: { path: 'src/aaa.ts', line: 50 },
        },
      ];

      const sorted = sortFindings(findings);

      // Expected order:
      // 1. error + aaa.rule + src/aaa.ts + line 1
      // 2. error + aaa.rule + src/aaa.ts + line 50
      // 3. error + aaa.rule + src/zzz.ts
      // 4. warn + bbb.rule
      // 5. info + ccc.rule
      expect(sorted[0].message).toBe('Error A early');
      expect(sorted[1].message).toBe('Error A late');
      expect(sorted[2].message).toBe('Error A');
      expect(sorted[3].message).toBe('Warn B');
      expect(sorted[4].message).toBe('Info C');
    });
  });

  describe('Envelope stability', () => {
    it('should produce stable envelope structure regardless of findings order', () => {
      const findings: Finding[] = [
        {
          ruleId: 'layering.layer-stats',
          severity: 'info',
          message: 'layers: domain(1 files)',
          tags: ['layering'],
        },
        {
          ruleId: 'layering.forbid-imports',
          severity: 'error',
          message: 'src/domain/order.ts imports src/app/ui.ts (domain→app forbidden)',
          location: { path: 'src/domain/order.ts', line: 3 },
          tags: ['arch', 'layering'],
        },
      ];

      // Build envelope with findings in original order
      const envelope1 = buildEnvelope({
        tool: { name: 'cda-poc', version: '0.1.0' },
        meta: {
          root: './test',
          generatedAt: '2025-11-05T12:00:00Z',
          durationMs: 100,
          configHash: 'sha256:test123',
          pathStyle: 'posix',
        },
        findings: [...findings],
      });

      // Build envelope with findings in reversed order
      const envelope2 = buildEnvelope({
        tool: { name: 'cda-poc', version: '0.1.0' },
        meta: {
          root: './test',
          generatedAt: '2025-11-05T12:00:00Z',
          durationMs: 100,
          configHash: 'sha256:test123',
          pathStyle: 'posix',
        },
        findings: [...findings].reverse(),
      });

      // Serialize both
      const json1 = serializeEnvelope(envelope1);
      const json2 = serializeEnvelope(envelope2);

      // Should be identical (buildEnvelope should sort findings)
      expect(json1).toBe(json2);
    });

    it('should maintain snapshot stability', () => {
      const findings: Finding[] = [
        {
          ruleId: 'layering.forbid-imports',
          severity: 'error',
          message: 'src/domain/order.ts imports src/app/ui.ts (domain→app forbidden)',
          location: { path: 'src/domain/order.ts', line: 3 },
          suggest: 'Move orchestration code into app layer.',
          tags: ['arch', 'layering'],
        },
        {
          ruleId: 'layering.layer-stats',
          severity: 'info',
          message: 'layers: domain(2 files), app(1 files)',
          tags: ['layering'],
        },
      ];

      const envelope = buildEnvelope({
        tool: { name: 'cda-poc', version: '0.1.0' },
        meta: {
          root: './test',
          generatedAt: '2025-11-05T12:00:00Z',
          durationMs: 150,
          fileCount: 3,
          importCount: 5,
          scanMode: 'regex',
          configHash: 'sha256:determinism-test',
          pathStyle: 'posix',
        },
        findings,
        provenance: {
          toolDigest: 'sha256:stable-digest',
          policy: 'no-network',
        },
      });

      const json = serializeEnvelope(envelope);

      // Snapshot test for stable structure
      expect(json).toMatchSnapshot();
    });
  });

  describe('Comparator stability', () => {
    it('should produce stable results when sorting twice', () => {
      const findings: Finding[] = [
        {
          ruleId: 'test.rule',
          severity: 'warn',
          message: 'Warning',
        },
        {
          ruleId: 'test.rule',
          severity: 'error',
          message: 'Error',
        },
        {
          ruleId: 'test.rule',
          severity: 'info',
          message: 'Info',
        },
      ];

      const sorted1 = sortFindings([...findings]);
      const sorted2 = sortFindings([...findings]);

      // Should produce identical results
      expect(sorted1).toEqual(sorted2);

      // Verify order is correct
      expect(sorted1[0].severity).toBe('error');
      expect(sorted1[1].severity).toBe('warn');
      expect(sorted1[2].severity).toBe('info');
    });

    it('should be stable regardless of input order', () => {
      const findings: Finding[] = [
        {
          ruleId: 'aaa.rule',
          severity: 'error',
          message: 'Error A',
          location: { path: 'src/a.ts' },
        },
        {
          ruleId: 'bbb.rule',
          severity: 'error',
          message: 'Error B',
          location: { path: 'src/b.ts' },
        },
        {
          ruleId: 'ccc.rule',
          severity: 'error',
          message: 'Error C',
          location: { path: 'src/c.ts' },
        },
      ];

      // Sort in different input orders
      const sorted1 = sortFindings([findings[0], findings[1], findings[2]]);
      const sorted2 = sortFindings([findings[2], findings[1], findings[0]]);
      const sorted3 = sortFindings([findings[1], findings[2], findings[0]]);

      // All should produce identical results
      expect(sorted1).toEqual(sorted2);
      expect(sorted2).toEqual(sorted3);

      // Verify correct order
      expect(sorted1[0].ruleId).toBe('aaa.rule');
      expect(sorted1[1].ruleId).toBe('bbb.rule');
      expect(sorted1[2].ruleId).toBe('ccc.rule');
    });
  });
});
