/**
 * File discovery module
 * Spec Refs: §7 steps 2-3, §10 (performance), §20 (meta fields)
 * 
 * Responsibilities:
 * - Discover TypeScript files (.ts/.tsx) under root directory
 * - Return deterministically ordered file list
 * - Provide fileCount telemetry
 * - Performance target: <200ms for typical sample sets
 */

import { readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { normalizePath } from './path.js';

/**
 * Result of file discovery scan
 */
export interface ScanResult {
  /**
   * List of discovered TypeScript files (relative paths with forward slashes)
   * Sorted lexicographically for deterministic output
   */
  files: string[];
  
  /**
   * Total count of discovered files
   */
  fileCount: number;
  
  /**
   * Time taken to scan in milliseconds
   */
  durationMs: number;
}

/**
 * Valid TypeScript file extensions
 */
const TS_EXTENSIONS = new Set(['.ts', '.tsx']);

/**
 * Directories to ignore during scanning
 */
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.beads',
]);

/**
 * Recursively scan directory for TypeScript files
 * 
 * @param dir - Absolute directory path to scan
 * @param root - Absolute root path for normalization
 * @param files - Accumulator array for discovered files
 */
function scanDirectory(dir: string, root: string, files: string[]): void {
  let entries: string[];
  
  try {
    entries = readdirSync(dir);
  } catch (error) {
    // Skip directories that can't be read (permissions, etc.)
    return;
  }

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    
    let stats;
    try {
      stats = statSync(fullPath);
    } catch (error) {
      // Skip entries that can't be stat'd
      continue;
    }

    if (stats.isDirectory()) {
      // Skip ignored directories
      if (IGNORED_DIRS.has(entry)) {
        continue;
      }
      
      // Recurse into subdirectory
      scanDirectory(fullPath, root, files);
    } else if (stats.isFile()) {
      // Check if file has TypeScript extension
      const ext = extname(entry);
      if (TS_EXTENSIONS.has(ext)) {
        // Normalize path to relative POSIX format
        const normalized = normalizePath(fullPath, root);
        if (normalized !== null) {
          files.push(normalized);
        }
      }
    }
  }
}

/**
 * Discover all TypeScript files under the root directory
 * 
 * @param root - Absolute root directory path
 * @returns Scan result with discovered files and metadata
 * 
 * @example
 * const result = scanFiles('/path/to/project');
 * console.log(`Found ${result.fileCount} files in ${result.durationMs}ms`);
 * result.files.forEach(f => console.log(f));
 */
export function scanFiles(root: string): ScanResult {
  const startTime = performance.now();
  const files: string[] = [];

  scanDirectory(root, root, files);

  // Sort files lexicographically for deterministic output
  files.sort();

  const endTime = performance.now();
  const durationMs = Math.round((endTime - startTime) * 100) / 100; // Round to 2 decimals

  return {
    files,
    fileCount: files.length,
    durationMs,
  };
}
