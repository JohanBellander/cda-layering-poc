import { createHash } from 'crypto';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';

/**
 * Compute the tool digest per Spec §23.5.
 * 
 * Algorithm:
 * 1. Collect source file paths under src/ and schemas/ excluding tests & snapshots
 * 2. Sort paths lexicographically POSIX style
 * 3. Read raw UTF-8 bytes (strip BOM if present)
 * 4. Concatenate with single \n separator
 * 5. Hash using SHA-256; prefix with sha256:
 * 
 * @param rootDir - Absolute path to the project root
 * @returns Digest string in format "sha256:hex"
 */
export function computeToolDigest(rootDir: string): string {
  // Collect all source and schema files
  const files = collectDigestFiles(rootDir);
  
  // Sort paths lexicographically (POSIX style)
  files.sort();
  
  // Concatenate file contents
  const concatenated = files.map(file => {
    const fullPath = join(rootDir, file);
    let content = readFileSync(fullPath, 'utf8');
    
    // Strip BOM if present (UTF-8 BOM is EF BB BF)
    if (content.charCodeAt(0) === 0xFEFF) {
      content = content.slice(1);
    }
    
    return content;
  }).join('\n');
  
  // Compute SHA-256 hash
  const hash = createHash('sha256');
  hash.update(concatenated, 'utf8');
  
  return `sha256:${hash.digest('hex')}`;
}

/**
 * Collect all source and schema files that should be included in the digest.
 * 
 * Includes:
 * - All .ts files under src/ (excluding test files)
 * - All .json files under schemas/
 * 
 * Excludes:
 * - Test files (*.spec.ts, *.test.ts)
 * - Snapshot directories (__snapshots__)
 * - Fixture directories
 * 
 * @param rootDir - Absolute path to the project root
 * @returns Array of relative POSIX-style paths
 */
function collectDigestFiles(rootDir: string): string[] {
  const files: string[] = [];
  
  // Collect from src/
  collectFilesRecursive(rootDir, 'src', files, (file) => {
    // Include .ts files but exclude test files
    if (!file.endsWith('.ts')) return false;
    if (file.endsWith('.spec.ts')) return false;
    if (file.endsWith('.test.ts')) return false;
    if (file.includes('__snapshots__')) return false;
    if (file.includes('/fixtures/') || file.includes('\\fixtures\\')) return false;
    return true;
  });
  
  // Collect from schemas/
  collectFilesRecursive(rootDir, 'schemas', files, (file) => {
    // Include .json schema files
    return file.endsWith('.json');
  });
  
  // Convert all paths to POSIX style (forward slashes)
  return files.map(f => f.replace(/\\/g, '/'));
}

/**
 * Recursively collect files from a directory.
 * 
 * @param rootDir - Project root directory
 * @param relativeDir - Directory to scan (relative to rootDir)
 * @param files - Array to accumulate file paths
 * @param filter - Function to determine if a file should be included
 */
function collectFilesRecursive(
  rootDir: string,
  relativeDir: string,
  files: string[],
  filter: (file: string) => boolean
): void {
  const fullDir = join(rootDir, relativeDir);
  
  try {
    const entries = readdirSync(fullDir);
    
    for (const entry of entries) {
      const fullPath = join(fullDir, entry);
      const relativePath = relative(rootDir, fullPath);
      const stat = statSync(fullPath);
      
      if (stat.isDirectory()) {
        // Skip snapshot and fixture directories
        if (entry === '__snapshots__' || entry === 'fixtures') {
          continue;
        }
        // Recurse into subdirectories
        collectFilesRecursive(rootDir, relativePath, files, filter);
      } else if (stat.isFile()) {
        // Apply filter
        if (filter(relativePath)) {
          files.push(relativePath);
        }
      }
    }
  } catch (err) {
    // If directory doesn't exist or isn't accessible, skip silently
    // This allows the function to work even if schemas/ or src/ is missing
  }
}
