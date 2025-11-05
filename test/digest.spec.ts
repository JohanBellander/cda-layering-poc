import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { computeToolDigest } from '../src/core/digest.js';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

describe('digest', () => {
  let testRoot: string;

  beforeEach(() => {
    // Create a unique temporary directory for each test
    testRoot = join(tmpdir(), `digest-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    mkdirSync(testRoot, { recursive: true });
  });

  afterEach(() => {
    // Clean up test directory
    if (existsSync(testRoot)) {
      rmSync(testRoot, { recursive: true, force: true });
    }
  });

  describe('computeToolDigest', () => {
    it('should compute a sha256 digest', () => {
      // Create minimal structure
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'test.ts'), 'export const x = 1;');

      const digest = computeToolDigest(testRoot);

      expect(digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    });

    it('should be deterministic - same files produce same digest', () => {
      // Create test structure
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      mkdirSync(join(testRoot, 'schemas'), { recursive: true });
      
      writeFileSync(join(testRoot, 'src', 'a.ts'), 'export const a = 1;');
      writeFileSync(join(testRoot, 'src', 'b.ts'), 'export const b = 2;');
      writeFileSync(join(testRoot, 'schemas', 'test.json'), '{"type":"object"}');

      const digest1 = computeToolDigest(testRoot);
      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });

    it('should change when a source file changes', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'test.ts'), 'export const x = 1;');

      const digest1 = computeToolDigest(testRoot);

      // Modify the file
      writeFileSync(join(testRoot, 'src', 'test.ts'), 'export const x = 2;');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).not.toBe(digest2);
    });

    it('should change when a schema file changes', () => {
      mkdirSync(join(testRoot, 'schemas'), { recursive: true });
      writeFileSync(join(testRoot, 'schemas', 'test.json'), '{"type":"object"}');

      const digest1 = computeToolDigest(testRoot);

      // Modify the schema
      writeFileSync(join(testRoot, 'schemas', 'test.json'), '{"type":"string"}');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).not.toBe(digest2);
    });

    it('should exclude test files from digest', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'code.ts'), 'export const x = 1;');
      writeFileSync(join(testRoot, 'src', 'code.spec.ts'), 'test spec');

      const digest1 = computeToolDigest(testRoot);

      // Modify test file - digest should not change
      writeFileSync(join(testRoot, 'src', 'code.spec.ts'), 'modified test spec');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });

    it('should exclude .test.ts files from digest', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'code.ts'), 'export const x = 1;');
      writeFileSync(join(testRoot, 'src', 'code.test.ts'), 'test file');

      const digest1 = computeToolDigest(testRoot);

      // Modify test file - digest should not change
      writeFileSync(join(testRoot, 'src', 'code.test.ts'), 'modified test file');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });

    it('should exclude __snapshots__ directories from digest', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      mkdirSync(join(testRoot, 'src', '__snapshots__'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'code.ts'), 'export const x = 1;');
      writeFileSync(join(testRoot, 'src', '__snapshots__', 'snap.txt'), 'snapshot');

      const digest1 = computeToolDigest(testRoot);

      // Modify snapshot file - digest should not change
      writeFileSync(join(testRoot, 'src', '__snapshots__', 'snap.txt'), 'modified snapshot');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });

    it('should exclude fixtures directories from digest', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      mkdirSync(join(testRoot, 'src', 'fixtures'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'code.ts'), 'export const x = 1;');
      writeFileSync(join(testRoot, 'src', 'fixtures', 'data.ts'), 'fixture data');

      const digest1 = computeToolDigest(testRoot);

      // Modify fixture file - digest should not change
      writeFileSync(join(testRoot, 'src', 'fixtures', 'data.ts'), 'modified fixture');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });

    it('should handle nested directory structures', () => {
      mkdirSync(join(testRoot, 'src', 'core', 'rules'), { recursive: true });
      mkdirSync(join(testRoot, 'src', 'types'), { recursive: true });
      
      writeFileSync(join(testRoot, 'src', 'index.ts'), 'export * from "./core"');
      writeFileSync(join(testRoot, 'src', 'core', 'config.ts'), 'export const config = {}');
      writeFileSync(join(testRoot, 'src', 'core', 'rules', 'layer.ts'), 'export const rule = {}');
      writeFileSync(join(testRoot, 'src', 'types', 'finding.ts'), 'export type Finding = {}');

      const digest = computeToolDigest(testRoot);

      expect(digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    });

    it('should sort files lexicographically', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      
      // Create files in non-alphabetical order
      writeFileSync(join(testRoot, 'src', 'z.ts'), 'z');
      writeFileSync(join(testRoot, 'src', 'a.ts'), 'a');
      writeFileSync(join(testRoot, 'src', 'm.ts'), 'm');

      const digest1 = computeToolDigest(testRoot);

      // Recreate in different order - should produce same digest
      rmSync(testRoot, { recursive: true });
      mkdirSync(testRoot, { recursive: true });
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      
      writeFileSync(join(testRoot, 'src', 'a.ts'), 'a');
      writeFileSync(join(testRoot, 'src', 'm.ts'), 'm');
      writeFileSync(join(testRoot, 'src', 'z.ts'), 'z');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });

    it('should handle files with UTF-8 BOM', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      
      // Write file without BOM
      writeFileSync(join(testRoot, 'src', 'no-bom.ts'), 'export const x = 1;', 'utf8');
      const digest1 = computeToolDigest(testRoot);

      // Write file with BOM (EF BB BF in UTF-8)
      const withBom = Buffer.concat([
        Buffer.from([0xEF, 0xBB, 0xBF]),
        Buffer.from('export const x = 1;', 'utf8')
      ]);
      writeFileSync(join(testRoot, 'src', 'no-bom.ts'), withBom);
      const digest2 = computeToolDigest(testRoot);

      // Digests should be the same since BOM is stripped
      expect(digest1).toBe(digest2);
    });

    it('should use POSIX-style paths regardless of platform', () => {
      mkdirSync(join(testRoot, 'src', 'subdir'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'subdir', 'file.ts'), 'content');

      const digest = computeToolDigest(testRoot);

      // Digest should be consistent regardless of path separators
      expect(digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    });

    it('should handle missing src/ directory gracefully', () => {
      // Only create schemas/
      mkdirSync(join(testRoot, 'schemas'), { recursive: true });
      writeFileSync(join(testRoot, 'schemas', 'test.json'), '{}');

      const digest = computeToolDigest(testRoot);

      expect(digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    });

    it('should handle missing schemas/ directory gracefully', () => {
      // Only create src/
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'test.ts'), 'export {}');

      const digest = computeToolDigest(testRoot);

      expect(digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    });

    it('should handle empty directories', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      mkdirSync(join(testRoot, 'schemas'), { recursive: true });

      const digest = computeToolDigest(testRoot);

      // Should compute digest even with no files (empty concatenation)
      expect(digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    });

    it('should change digest when adding a new file', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'a.ts'), 'a');

      const digest1 = computeToolDigest(testRoot);

      // Add a new file
      writeFileSync(join(testRoot, 'src', 'b.ts'), 'b');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).not.toBe(digest2);
    });

    it('should change digest when removing a file', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'a.ts'), 'a');
      writeFileSync(join(testRoot, 'src', 'b.ts'), 'b');

      const digest1 = computeToolDigest(testRoot);

      // Remove a file
      rmSync(join(testRoot, 'src', 'b.ts'));

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).not.toBe(digest2);
    });

    it('should include only .ts files from src/ (not .js, .json, etc)', () => {
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'src', 'code.ts'), 'ts file');
      writeFileSync(join(testRoot, 'src', 'code.js'), 'js file');
      writeFileSync(join(testRoot, 'src', 'data.json'), '{}');
      writeFileSync(join(testRoot, 'src', 'readme.md'), 'readme');

      const digest1 = computeToolDigest(testRoot);

      // Modify non-.ts files - digest should not change
      writeFileSync(join(testRoot, 'src', 'code.js'), 'modified js');
      writeFileSync(join(testRoot, 'src', 'data.json'), '{"modified":true}');
      writeFileSync(join(testRoot, 'src', 'readme.md'), 'modified readme');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });

    it('should include only .json files from schemas/', () => {
      mkdirSync(join(testRoot, 'schemas'), { recursive: true });
      writeFileSync(join(testRoot, 'schemas', 'schema.json'), '{}');
      writeFileSync(join(testRoot, 'schemas', 'readme.md'), 'readme');
      writeFileSync(join(testRoot, 'schemas', 'data.yaml'), 'key: value');

      const digest1 = computeToolDigest(testRoot);

      // Modify non-.json files - digest should not change
      writeFileSync(join(testRoot, 'schemas', 'readme.md'), 'modified');
      writeFileSync(join(testRoot, 'schemas', 'data.yaml'), 'modified: true');

      const digest2 = computeToolDigest(testRoot);

      expect(digest1).toBe(digest2);
    });
  });
});
