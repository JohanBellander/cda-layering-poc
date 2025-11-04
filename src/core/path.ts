/**
 * Path normalization module
 * Spec Refs: §6.3 (Path Normalization), §7 step 2, §22 item 2
 * 
 * Responsibilities:
 * - Resolve realpath and ensure containment within root
 * - Convert Windows backslashes to forward slashes
 * - Strip absolute root prefix to produce relative paths
 * - Cache normalized realpaths for performance
 */

import { realpathSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';

/**
 * Cache for normalized paths to avoid repeated filesystem calls
 * Key: original path, Value: normalized relative path
 */
const pathCache = new Map<string, string>();

/**
 * Normalize a path according to spec requirements:
 * 1. Resolve realpath (follows symlinks)
 * 2. Ensure path is within root directory
 * 3. Convert backslashes to forward slashes (POSIX style)
 * 4. Strip root prefix to get relative path
 * 
 * @param filePath - Absolute or relative path to normalize
 * @param root - Root directory (must be absolute)
 * @returns Normalized relative path with forward slashes, or null if outside root
 * 
 * @example
 * // Windows
 * normalizePath('C:\\project\\src\\file.ts', 'C:\\project')
 * // => 'src/file.ts'
 * 
 * // Unix
 * normalizePath('/project/src/file.ts', '/project')
 * // => 'src/file.ts'
 * 
 * // Outside root
 * normalizePath('/outside/file.ts', '/project')
 * // => null
 */
export function normalizePath(filePath: string, root: string): string | null {
  // Check cache first
  const cacheKey = `${filePath}::${root}`;
  const cached = pathCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  try {
    // Resolve both paths to absolute realpaths
    const absoluteFile = realpathSync(resolve(filePath));
    const absoluteRoot = realpathSync(resolve(root));

    // Get relative path from root to file
    const relativePath = relative(absoluteRoot, absoluteFile);

    // Check if file is outside root
    // relative() returns '..' if target is outside root
    if (relativePath.startsWith('..') || relativePath === '') {
      pathCache.set(cacheKey, null as any);
      return null;
    }

    // Convert backslashes to forward slashes (POSIX style)
    const normalizedPath = relativePath.split(sep).join('/');

    // Cache and return
    pathCache.set(cacheKey, normalizedPath);
    return normalizedPath;
  } catch (error) {
    // File doesn't exist or other filesystem error
    // Return null to indicate path cannot be normalized
    pathCache.set(cacheKey, null as any);
    return null;
  }
}

/**
 * Clear the path normalization cache
 * Useful for testing or when filesystem state changes
 */
export function clearPathCache(): void {
  pathCache.clear();
}

/**
 * Get the current size of the path cache
 * Useful for testing cache effectiveness
 */
export function getPathCacheSize(): number {
  return pathCache.size;
}
