/**
 * Tests for file discovery module
 * Spec Refs: §7 steps 2-3, §10 (performance)
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { scanFiles } from '../src/core/scan.js';

describe('scanFiles', () => {
  let testRoot: string;

  beforeEach(() => {
    // Create a unique temporary directory for each test
    testRoot = join(tmpdir(), `scan-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    mkdirSync(testRoot, { recursive: true });
  });

  afterEach(() => {
    // Clean up temporary directory
    try {
      rmSync(testRoot, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  it('should discover .ts files', () => {
    // Arrange
    writeFileSync(join(testRoot, 'file1.ts'), 'export const x = 1;');
    writeFileSync(join(testRoot, 'file2.ts'), 'export const y = 2;');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual(['file1.ts', 'file2.ts']);
    expect(result.fileCount).toBe(2);
  });

  it('should discover .tsx files', () => {
    // Arrange
    writeFileSync(join(testRoot, 'component.tsx'), 'export const Component = () => null;');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual(['component.tsx']);
    expect(result.fileCount).toBe(1);
  });

  it('should ignore non-TypeScript files', () => {
    // Arrange
    writeFileSync(join(testRoot, 'file.ts'), 'export const x = 1;');
    writeFileSync(join(testRoot, 'file.js'), 'export const y = 2;');
    writeFileSync(join(testRoot, 'file.json'), '{}');
    writeFileSync(join(testRoot, 'file.md'), '# README');
    writeFileSync(join(testRoot, 'file.txt'), 'text');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual(['file.ts']);
    expect(result.fileCount).toBe(1);
  });

  it('should scan subdirectories recursively', () => {
    // Arrange
    mkdirSync(join(testRoot, 'src'), { recursive: true });
    mkdirSync(join(testRoot, 'src/core'), { recursive: true });
    mkdirSync(join(testRoot, 'test'), { recursive: true });
    
    writeFileSync(join(testRoot, 'index.ts'), 'export {};');
    writeFileSync(join(testRoot, 'src/app.ts'), 'export {};');
    writeFileSync(join(testRoot, 'src/core/utils.ts'), 'export {};');
    writeFileSync(join(testRoot, 'test/app.spec.ts'), 'export {};');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual([
      'index.ts',
      'src/app.ts',
      'src/core/utils.ts',
      'test/app.spec.ts',
    ]);
    expect(result.fileCount).toBe(4);
  });

  it('should ignore node_modules directory', () => {
    // Arrange
    mkdirSync(join(testRoot, 'node_modules'), { recursive: true });
    writeFileSync(join(testRoot, 'app.ts'), 'export {};');
    writeFileSync(join(testRoot, 'node_modules/package.ts'), 'export {};');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual(['app.ts']);
    expect(result.fileCount).toBe(1);
  });

  it('should ignore .git directory', () => {
    // Arrange
    mkdirSync(join(testRoot, '.git'), { recursive: true });
    writeFileSync(join(testRoot, 'app.ts'), 'export {};');
    writeFileSync(join(testRoot, '.git/config.ts'), 'export {};');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual(['app.ts']);
    expect(result.fileCount).toBe(1);
  });

  it('should ignore build/dist/coverage directories', () => {
    // Arrange
    mkdirSync(join(testRoot, 'dist'), { recursive: true });
    mkdirSync(join(testRoot, 'build'), { recursive: true });
    mkdirSync(join(testRoot, 'coverage'), { recursive: true });
    
    writeFileSync(join(testRoot, 'app.ts'), 'export {};');
    writeFileSync(join(testRoot, 'dist/app.ts'), 'export {};');
    writeFileSync(join(testRoot, 'build/app.ts'), 'export {};');
    writeFileSync(join(testRoot, 'coverage/app.ts'), 'export {};');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual(['app.ts']);
    expect(result.fileCount).toBe(1);
  });

  it('should ignore .beads directory', () => {
    // Arrange
    mkdirSync(join(testRoot, '.beads'), { recursive: true });
    writeFileSync(join(testRoot, 'app.ts'), 'export {};');
    writeFileSync(join(testRoot, '.beads/issues.ts'), 'export {};');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual(['app.ts']);
    expect(result.fileCount).toBe(1);
  });

  it('should return files in deterministic lexicographic order', () => {
    // Arrange
    writeFileSync(join(testRoot, 'zebra.ts'), 'export {};');
    writeFileSync(join(testRoot, 'alpha.ts'), 'export {};');
    writeFileSync(join(testRoot, 'beta.ts'), 'export {};');

    // Act
    const result1 = scanFiles(testRoot);
    const result2 = scanFiles(testRoot);

    // Assert
    expect(result1.files).toEqual(['alpha.ts', 'beta.ts', 'zebra.ts']);
    expect(result2.files).toEqual(['alpha.ts', 'beta.ts', 'zebra.ts']);
    expect(result1.files).toEqual(result2.files);
  });

  it('should use forward slashes in paths on Windows', () => {
    // Arrange
    mkdirSync(join(testRoot, 'src'), { recursive: true });
    writeFileSync(join(testRoot, 'src/app.ts'), 'export {};');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files[0]).toBe('src/app.ts');
    expect(result.files[0]).not.toContain('\\');
  });

  it('should report duration in milliseconds', () => {
    // Arrange
    writeFileSync(join(testRoot, 'file.ts'), 'export {};');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(typeof result.durationMs).toBe('number');
  });

  it('should handle empty directory', () => {
    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual([]);
    expect(result.fileCount).toBe(0);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('should handle directory with only non-TS files', () => {
    // Arrange
    writeFileSync(join(testRoot, 'file.js'), 'export {};');
    writeFileSync(join(testRoot, 'file.json'), '{}');

    // Act
    const result = scanFiles(testRoot);

    // Assert
    expect(result.files).toEqual([]);
    expect(result.fileCount).toBe(0);
  });

  describe('performance', () => {
    it('should complete scan within 200ms for moderate file count', () => {
      // Arrange - Create 50 files across multiple directories
      for (let i = 0; i < 5; i++) {
        const dir = join(testRoot, `dir${i}`);
        mkdirSync(dir, { recursive: true });
        for (let j = 0; j < 10; j++) {
          writeFileSync(join(dir, `file${j}.ts`), `export const x${i}${j} = ${i}${j};`);
        }
      }

      // Act
      const result = scanFiles(testRoot);

      // Assert
      expect(result.fileCount).toBe(50);
      expect(result.durationMs).toBeLessThan(200);
    });

    it('should be fast for small projects', () => {
      // Arrange
      mkdirSync(join(testRoot, 'src'), { recursive: true });
      writeFileSync(join(testRoot, 'index.ts'), 'export {};');
      writeFileSync(join(testRoot, 'src/app.ts'), 'export {};');

      // Act
      const result = scanFiles(testRoot);

      // Assert
      expect(result.fileCount).toBe(2);
      expect(result.durationMs).toBeLessThan(50);
    });
  });

  describe('edge cases', () => {
    it('should handle nested subdirectories', () => {
      // Arrange
      const deepPath = join(testRoot, 'a/b/c/d/e');
      mkdirSync(deepPath, { recursive: true });
      writeFileSync(join(deepPath, 'deep.ts'), 'export {};');

      // Act
      const result = scanFiles(testRoot);

      // Assert
      expect(result.files).toEqual(['a/b/c/d/e/deep.ts']);
      expect(result.fileCount).toBe(1);
    });

    it('should handle files with similar names', () => {
      // Arrange
      writeFileSync(join(testRoot, 'file.ts'), 'export {};');
      writeFileSync(join(testRoot, 'file.tsx'), 'export {};');
      writeFileSync(join(testRoot, 'file.test.ts'), 'export {};');

      // Act
      const result = scanFiles(testRoot);

      // Assert
      expect(result.files).toEqual([
        'file.test.ts',
        'file.ts',
        'file.tsx',
      ]);
      expect(result.fileCount).toBe(3);
    });

    it('should handle mixed case filenames deterministically', () => {
      // Arrange
      writeFileSync(join(testRoot, 'Apple.ts'), 'export {};');
      writeFileSync(join(testRoot, 'banana.ts'), 'export {};');
      writeFileSync(join(testRoot, 'Cherry.ts'), 'export {};');

      // Act
      const result = scanFiles(testRoot);

      // Assert - Lexicographic sort is case-sensitive, uppercase comes before lowercase
      expect(result.files).toEqual([
        'Apple.ts',
        'Cherry.ts',
        'banana.ts',
      ]);
      expect(result.fileCount).toBe(3);
    });
  });
});
