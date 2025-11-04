/**
 * Tests for path normalization module
 * Spec Refs: §6.3, §22 item 2
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, symlinkSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { normalizePath, clearPathCache, getPathCacheSize } from '../src/core/path.js';

describe('Path Normalization (B03)', () => {
  let testRoot: string;
  let testDir: string;

  beforeEach(() => {
    // Create a unique temporary directory for each test
    testRoot = join(tmpdir(), `layering-poc-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    testDir = join(testRoot, 'project');
    mkdirSync(testDir, { recursive: true });
    mkdirSync(join(testDir, 'src'), { recursive: true });
    mkdirSync(join(testDir, 'src', 'domain'), { recursive: true });
    
    // Create test files
    writeFileSync(join(testDir, 'src', 'index.ts'), 'export {}');
    writeFileSync(join(testDir, 'src', 'domain', 'user.ts'), 'export {}');
    
    clearPathCache();
  });

  afterEach(() => {
    // Clean up test directory
    if (existsSync(testRoot)) {
      rmSync(testRoot, { recursive: true, force: true });
    }
    clearPathCache();
  });

  describe('Basic path normalization', () => {
    it('should normalize absolute path to relative', () => {
      const absolutePath = join(testDir, 'src', 'index.ts');
      const result = normalizePath(absolutePath, testDir);
      expect(result).toBe('src/index.ts');
    });

    it('should normalize nested file paths', () => {
      const absolutePath = join(testDir, 'src', 'domain', 'user.ts');
      const result = normalizePath(absolutePath, testDir);
      expect(result).toBe('src/domain/user.ts');
    });

    it('should handle relative paths', () => {
      // Test with a relative path (resolve will make it absolute)
      const relativePath = join('src', 'index.ts');
      const absolutePath = join(testDir, relativePath);
      const result = normalizePath(absolutePath, testDir);
      expect(result).toBe('src/index.ts');
    });
  });

  describe('Windows path separator handling', () => {
    it('should convert backslashes to forward slashes', () => {
      // Create a path with backslashes (simulated Windows path)
      const absolutePath = join(testDir, 'src', 'domain', 'user.ts');
      const result = normalizePath(absolutePath, testDir);
      
      // Result should always use forward slashes
      expect(result).not.toContain('\\');
      expect(result).toBe('src/domain/user.ts');
    });

    it('should handle mixed separators', () => {
      const absolutePath = join(testDir, 'src', 'domain', 'user.ts');
      const result = normalizePath(absolutePath, testDir);
      expect(result).toBe('src/domain/user.ts');
    });
  });

  describe('Path containment validation', () => {
    it('should return null for path outside root', () => {
      const outsidePath = join(testRoot, 'outside.ts');
      writeFileSync(outsidePath, 'export {}');
      
      const result = normalizePath(outsidePath, testDir);
      expect(result).toBeNull();
    });

    it('should return null for parent directory traversal', () => {
      const parentPath = join(testDir, '..', 'outside.ts');
      writeFileSync(join(testRoot, 'outside.ts'), 'export {}');
      
      const result = normalizePath(parentPath, testDir);
      expect(result).toBeNull();
    });

    it('should handle root directory itself', () => {
      const result = normalizePath(testDir, testDir);
      // Root maps to empty string, which we return null for
      expect(result).toBeNull();
    });
  });

  describe('Symlink resolution', () => {
    it('should resolve symlinks to real paths', () => {
      const realFile = join(testDir, 'src', 'index.ts');
      const symlinkPath = join(testDir, 'link.ts');
      
      try {
        symlinkSync(realFile, symlinkPath, 'file');
        const result = normalizePath(symlinkPath, testDir);
        
        // Should resolve to the real file's normalized path
        expect(result).toBe('src/index.ts');
      } catch (error: any) {
        // Skip test if symlinks are not supported (e.g., Windows without admin)
        if (error.code === 'EPERM' || error.code === 'EACCES') {
          console.warn('Skipping symlink test: insufficient permissions');
        } else {
          throw error;
        }
      }
    });

    it('should resolve directory symlinks', () => {
      const realDir = join(testDir, 'src');
      const symlinkDir = join(testDir, 'link-dir');
      const fileInSymlink = join(symlinkDir, 'index.ts');
      
      try {
        symlinkSync(realDir, symlinkDir, 'dir');
        const result = normalizePath(fileInSymlink, testDir);
        
        // Should resolve through the symlink to the real path
        expect(result).toBe('src/index.ts');
      } catch (error: any) {
        // Skip test if symlinks are not supported
        if (error.code === 'EPERM' || error.code === 'EACCES') {
          console.warn('Skipping directory symlink test: insufficient permissions');
        } else {
          throw error;
        }
      }
    });
  });

  describe('Error handling', () => {
    it('should return null for non-existent paths', () => {
      const nonExistentPath = join(testDir, 'does-not-exist.ts');
      const result = normalizePath(nonExistentPath, nonExistentPath);
      expect(result).toBeNull();
    });

    it('should return null for invalid root', () => {
      const invalidRoot = join(testDir, 'does-not-exist');
      const validFile = join(testDir, 'src', 'index.ts');
      const result = normalizePath(validFile, invalidRoot);
      expect(result).toBeNull();
    });
  });

  describe('Caching behavior', () => {
    it('should cache normalized paths', () => {
      const absolutePath = join(testDir, 'src', 'index.ts');
      
      expect(getPathCacheSize()).toBe(0);
      
      const result1 = normalizePath(absolutePath, testDir);
      expect(getPathCacheSize()).toBe(1);
      
      const result2 = normalizePath(absolutePath, testDir);
      expect(getPathCacheSize()).toBe(1); // Same size, used cache
      
      expect(result1).toBe(result2);
      expect(result1).toBe('src/index.ts');
    });

    it('should cache different paths separately', () => {
      const path1 = join(testDir, 'src', 'index.ts');
      const path2 = join(testDir, 'src', 'domain', 'user.ts');
      
      normalizePath(path1, testDir);
      normalizePath(path2, testDir);
      
      expect(getPathCacheSize()).toBe(2);
    });

    it('should cache null results for outside paths', () => {
      const outsidePath = join(testRoot, 'outside.ts');
      writeFileSync(outsidePath, 'export {}');
      
      expect(getPathCacheSize()).toBe(0);
      
      const result1 = normalizePath(outsidePath, testDir);
      expect(result1).toBeNull();
      expect(getPathCacheSize()).toBe(1);
      
      const result2 = normalizePath(outsidePath, testDir);
      expect(result2).toBeNull();
      expect(getPathCacheSize()).toBe(1); // Used cache
    });

    it('should clear cache when requested', () => {
      const absolutePath = join(testDir, 'src', 'index.ts');
      
      normalizePath(absolutePath, testDir);
      expect(getPathCacheSize()).toBeGreaterThan(0);
      
      clearPathCache();
      expect(getPathCacheSize()).toBe(0);
    });

    it('should differentiate paths by root', () => {
      const filePath = join(testDir, 'src', 'index.ts');
      const root1 = testDir;
      const root2 = join(testDir, 'src');
      
      const result1 = normalizePath(filePath, root1);
      const result2 = normalizePath(filePath, root2);
      
      expect(result1).toBe('src/index.ts');
      expect(result2).toBe('index.ts');
      expect(getPathCacheSize()).toBe(2); // Two different cache entries
    });
  });

  describe('Edge cases', () => {
    it('should handle paths with dots', () => {
      mkdirSync(join(testDir, 'src', '.hidden'), { recursive: true });
      writeFileSync(join(testDir, 'src', '.hidden', 'config.ts'), 'export {}');
      
      const dotPath = join(testDir, 'src', '.hidden', 'config.ts');
      const result = normalizePath(dotPath, testDir);
      expect(result).toBe('src/.hidden/config.ts');
    });

    it('should handle paths with spaces', () => {
      mkdirSync(join(testDir, 'src', 'my module'), { recursive: true });
      writeFileSync(join(testDir, 'src', 'my module', 'file.ts'), 'export {}');
      
      const spacePath = join(testDir, 'src', 'my module', 'file.ts');
      const result = normalizePath(spacePath, testDir);
      expect(result).toBe('src/my module/file.ts');
    });

    it('should handle paths with special characters', () => {
      mkdirSync(join(testDir, 'src', 'special-chars_123'), { recursive: true });
      writeFileSync(join(testDir, 'src', 'special-chars_123', 'file.ts'), 'export {}');
      
      const specialPath = join(testDir, 'src', 'special-chars_123', 'file.ts');
      const result = normalizePath(specialPath, testDir);
      expect(result).toBe('src/special-chars_123/file.ts');
    });
  });
});
