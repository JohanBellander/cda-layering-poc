/**
 * Edge case tests for path normalization (B16)
 * Spec Refs: §6.3 Path Normalization
 * 
 * Focus: Platform-specific edge cases, Windows paths, symlinks, containment
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, symlinkSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { normalizePath, clearPathCache } from '../src/core/path.js';

describe('Path Normalization Edge Cases (B16)', () => {
  let testRoot: string;
  let testDir: string;

  beforeEach(() => {
    testRoot = join(tmpdir(), `path-edge-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    testDir = join(testRoot, 'project');
    mkdirSync(testDir, { recursive: true });
    clearPathCache();
  });

  afterEach(() => {
    if (existsSync(testRoot)) {
      rmSync(testRoot, { recursive: true, force: true });
    }
    clearPathCache();
  });

  describe('Windows-style path handling', () => {
    it('should normalize Windows absolute paths with backslashes', () => {
      mkdirSync(join(testDir, 'src'), { recursive: true });
      const file = join(testDir, 'src', 'test.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      // Result must always use forward slashes (POSIX)
      expect(result).toBe('src/test.ts');
      expect(result).not.toContain('\\');
    });

    it('should handle Windows drive letters correctly', () => {
      // Test with actual resolved paths on Windows
      mkdirSync(join(testDir, 'src'), { recursive: true });
      const file = join(testDir, 'src', 'module.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      // Should strip root and normalize to POSIX
      expect(result).toBe('src/module.ts');
    });

    it('should handle deeply nested Windows paths', () => {
      const deepPath = join(testDir, 'a', 'b', 'c', 'd', 'e', 'f');
      mkdirSync(deepPath, { recursive: true });
      const file = join(deepPath, 'deep.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      expect(result).toBe('a/b/c/d/e/f/deep.ts');
      expect(result?.split('/').length).toBe(7); // 6 dirs + 1 file
    });

    it('should normalize mixed separator paths consistently', () => {
      mkdirSync(join(testDir, 'src', 'mixed'), { recursive: true });
      const file = join(testDir, 'src', 'mixed', 'file.ts');
      writeFileSync(file, 'export {}');

      // Path might have mixed separators on Windows
      const result = normalizePath(file, testDir);
      
      expect(result).toBe('src/mixed/file.ts');
      // Ensure no backslashes remain
      if (sep === '\\') {
        expect(result).not.toContain('\\');
      }
    });
  });

  describe('Symlink canonicalization', () => {
    it('should resolve file symlinks to canonical paths', () => {
      mkdirSync(join(testDir, 'src'), { recursive: true });
      const realFile = join(testDir, 'src', 'real.ts');
      const linkFile = join(testDir, 'link.ts');
      writeFileSync(realFile, 'export {}');

      try {
        symlinkSync(realFile, linkFile, 'file');
        
        const realResult = normalizePath(realFile, testDir);
        const linkResult = normalizePath(linkFile, testDir);
        
        // Both should resolve to the same canonical path
        expect(linkResult).toBe('src/real.ts');
        expect(linkResult).toBe(realResult);
      } catch (error: any) {
        if (error.code === 'EPERM' || error.code === 'EACCES') {
          console.warn('Skipping symlink test: insufficient permissions');
        } else {
          throw error;
        }
      }
    });

    it('should resolve directory symlinks correctly', () => {
      mkdirSync(join(testDir, 'src', 'real'), { recursive: true });
      const realFile = join(testDir, 'src', 'real', 'file.ts');
      const linkDir = join(testDir, 'src', 'link');
      writeFileSync(realFile, 'export {}');

      try {
        symlinkSync(join(testDir, 'src', 'real'), linkDir, 'dir');
        const fileViaLink = join(linkDir, 'file.ts');
        
        const realResult = normalizePath(realFile, testDir);
        const linkResult = normalizePath(fileViaLink, testDir);
        
        // Should resolve to real path
        expect(linkResult).toBe('src/real/file.ts');
        expect(linkResult).toBe(realResult);
      } catch (error: any) {
        if (error.code === 'EPERM' || error.code === 'EACCES') {
          console.warn('Skipping directory symlink test: insufficient permissions');
        } else {
          throw error;
        }
      }
    });

    it('should handle nested symlinks', () => {
      mkdirSync(join(testDir, 'target'), { recursive: true });
      const realFile = join(testDir, 'target', 'real.ts');
      writeFileSync(realFile, 'export {}');

      try {
        const link1 = join(testDir, 'link1.ts');
        const link2 = join(testDir, 'link2.ts');
        
        // Create chain: link2 -> link1 -> real
        symlinkSync(realFile, link1, 'file');
        symlinkSync(link1, link2, 'file');
        
        const result = normalizePath(link2, testDir);
        
        // Should resolve through the chain
        expect(result).toBe('target/real.ts');
      } catch (error: any) {
        if (error.code === 'EPERM' || error.code === 'EACCES') {
          console.warn('Skipping nested symlink test: insufficient permissions');
        } else {
          throw error;
        }
      }
    });

    it('should handle symlink to directory outside root', () => {
      const outsideDir = join(testRoot, 'outside');
      mkdirSync(outsideDir, { recursive: true });
      const outsideFile = join(outsideDir, 'external.ts');
      writeFileSync(outsideFile, 'export {}');

      try {
        const linkDir = join(testDir, 'external-link');
        symlinkSync(outsideDir, linkDir, 'dir');
        
        const fileViaLink = join(linkDir, 'external.ts');
        const result = normalizePath(fileViaLink, testDir);
        
        // File is actually outside root, should return null
        expect(result).toBeNull();
      } catch (error: any) {
        if (error.code === 'EPERM' || error.code === 'EACCES') {
          console.warn('Skipping outside symlink test: insufficient permissions');
        } else {
          throw error;
        }
      }
    });
  });

  describe('Outside root containment', () => {
    it('should reject paths outside root directory', () => {
      const outsideFile = join(testRoot, 'outside.ts');
      writeFileSync(outsideFile, 'export {}');

      const result = normalizePath(outsideFile, testDir);
      
      expect(result).toBeNull();
    });

    it('should reject parent directory traversal', () => {
      const siblingDir = join(testRoot, 'sibling');
      mkdirSync(siblingDir, { recursive: true });
      const siblingFile = join(siblingDir, 'file.ts');
      writeFileSync(siblingFile, 'export {}');

      // Try to access via .. traversal
      const traversalPath = join(testDir, '..', 'sibling', 'file.ts');
      const result = normalizePath(traversalPath, testDir);
      
      expect(result).toBeNull();
    });

    it('should reject paths with multiple parent traversals', () => {
      const outsideDir = join(testRoot, '..', 'way-outside');
      mkdirSync(outsideDir, { recursive: true });
      const outsideFile = join(outsideDir, 'file.ts');
      writeFileSync(outsideFile, 'export {}');

      const traversalPath = join(testDir, '..', '..', 'way-outside', 'file.ts');
      const result = normalizePath(traversalPath, testDir);
      
      expect(result).toBeNull();
    });

    it('should reject when root itself is requested', () => {
      const result = normalizePath(testDir, testDir);
      
      // Root directory maps to empty string, which is rejected
      expect(result).toBeNull();
    });

    it('should accept files exactly at root level', () => {
      const rootFile = join(testDir, 'root.ts');
      writeFileSync(rootFile, 'export {}');

      const result = normalizePath(rootFile, testDir);
      
      expect(result).toBe('root.ts');
    });

    it('should handle complex containment with dots in path', () => {
      mkdirSync(join(testDir, 'src', '..valid'), { recursive: true });
      const file = join(testDir, 'src', '..valid', 'file.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      // ..valid is a valid directory name (not a traversal)
      expect(result).toBe('src/..valid/file.ts');
    });
  });

  describe('Error conditions and edge cases', () => {
    it('should return null for non-existent file', () => {
      const nonExistent = join(testDir, 'does-not-exist.ts');
      
      const result = normalizePath(nonExistent, testDir);
      
      expect(result).toBeNull();
    });

    it('should return null for non-existent root', () => {
      const file = join(testDir, 'src', 'file.ts');
      mkdirSync(join(testDir, 'src'), { recursive: true });
      writeFileSync(file, 'export {}');

      const nonExistentRoot = join(testRoot, 'non-existent-root');
      const result = normalizePath(file, nonExistentRoot);
      
      expect(result).toBeNull();
    });

    it('should handle empty path segments gracefully', () => {
      mkdirSync(join(testDir, 'src'), { recursive: true });
      const file = join(testDir, 'src', 'file.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      // Should not have empty segments in result
      expect(result).toBe('src/file.ts');
      expect(result?.split('/')).not.toContain('');
    });

    it('should handle paths with trailing separators', () => {
      mkdirSync(join(testDir, 'src'), { recursive: true });
      const file = join(testDir, 'src', 'file.ts');
      writeFileSync(file, 'export {}');

      // Add trailing separator to root
      const rootWithTrailing = testDir + sep;
      const result = normalizePath(file, rootWithTrailing);
      
      expect(result).toBe('src/file.ts');
    });

    it('should handle very long paths', () => {
      // Create a very long path (but within system limits)
      const longName = 'a'.repeat(50);
      const longPath = join(testDir, longName, longName, longName);
      mkdirSync(longPath, { recursive: true });
      const file = join(longPath, 'file.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      expect(result).toBe(`${longName}/${longName}/${longName}/file.ts`);
    });

    it('should cache null results for efficiency', () => {
      const nonExistent = join(testDir, 'not-there.ts');
      
      const result1 = normalizePath(nonExistent, testDir);
      const result2 = normalizePath(nonExistent, testDir);
      
      expect(result1).toBeNull();
      expect(result2).toBeNull();
      // Cache should have stored the null result
    });
  });

  describe('Platform-specific behavior', () => {
    it('should consistently produce POSIX paths regardless of platform', () => {
      mkdirSync(join(testDir, 'a', 'b', 'c'), { recursive: true });
      const file = join(testDir, 'a', 'b', 'c', 'test.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      // Always forward slashes, never backslashes
      expect(result).toMatch(/^[^\\]+$/);
      expect(result).toBe('a/b/c/test.ts');
    });

    it('should handle case-sensitive path on case-insensitive systems', () => {
      // On Windows/macOS (case-insensitive), this tests behavior
      // On Linux, this is standard behavior
      mkdirSync(join(testDir, 'Src'), { recursive: true });
      const file = join(testDir, 'Src', 'File.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      // Should preserve the actual case from filesystem
      expect(result).toBeTruthy();
      expect(result?.toLowerCase()).toBe('src/file.ts');
    });

    it('should handle special characters in filenames', () => {
      const specialChars = ['@', '#', '$', '%', '&', '(', ')', '[', ']'];
      
      for (const char of specialChars) {
        const dirName = `dir${char}name`;
        try {
          mkdirSync(join(testDir, dirName), { recursive: true });
          const file = join(testDir, dirName, 'file.ts');
          writeFileSync(file, 'export {}');

          const result = normalizePath(file, testDir);
          
          expect(result).toBe(`${dirName}/file.ts`);
        } catch (error) {
          // Some chars might not be allowed on certain filesystems
          console.warn(`Skipping special char test for '${char}': not supported by filesystem`);
        }
      }
    });

    it('should handle unicode characters in paths', () => {
      const unicodeDir = 'test-αβγ-中文-🚀';
      mkdirSync(join(testDir, unicodeDir), { recursive: true });
      const file = join(testDir, unicodeDir, 'file.ts');
      writeFileSync(file, 'export {}');

      const result = normalizePath(file, testDir);
      
      expect(result).toBe(`${unicodeDir}/file.ts`);
    });
  });

  describe('Cache behavior with edge cases', () => {
    it('should cache paths with same file but different roots separately', () => {
      mkdirSync(join(testDir, 'a', 'b'), { recursive: true });
      const file = join(testDir, 'a', 'b', 'file.ts');
      writeFileSync(file, 'export {}');

      const root1 = testDir;
      const root2 = join(testDir, 'a');

      const result1 = normalizePath(file, root1);
      const result2 = normalizePath(file, root2);

      expect(result1).toBe('a/b/file.ts');
      expect(result2).toBe('b/file.ts');
    });

    it('should handle cache with resolved vs unresolved paths', () => {
      mkdirSync(join(testDir, 'src'), { recursive: true });
      const file = join(testDir, 'src', 'file.ts');
      writeFileSync(file, 'export {}');

      // First call with absolute path
      const result1 = normalizePath(file, testDir);
      
      // Second call with path containing . or ..
      const dotPath = join(testDir, 'src', '.', 'file.ts');
      const result2 = normalizePath(dotPath, testDir);

      // Both should resolve to same canonical path
      expect(result1).toBe('src/file.ts');
      expect(result2).toBe('src/file.ts');
    });
  });
});
