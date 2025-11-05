/**
 * Layer mapping module
 * Spec Refs: §5 (layer configuration), §6.1 (layer references)
 * 
 * Responsibilities:
 * - Map file paths to layer keys based on configured prefixes
 * - Handle unassigned paths (files not under any layer prefix)
 * - Ensure deterministic prefix matching (no ambiguity)
 */

import type { Config } from '../types/config.js';

/**
 * Maps a normalized file path to its layer key
 * 
 * Algorithm:
 * - Check if path starts with any configured layer prefix
 * - Return the layer key if match found
 * - Return null if path doesn't match any layer prefix
 * 
 * Prefix matching:
 * - Exact prefix match using startsWith()
 * - Handles case where multiple prefixes could match (longest match wins)
 * - Deterministic: always returns same result for same input
 * 
 * @param normalizedPath - Normalized relative path (POSIX style with forward slashes)
 * @param config - Configuration with layer definitions
 * @returns Layer key (e.g., "domain", "app") or null if unassigned
 * 
 * @example
 * const config = {
 *   layers: {
 *     domain: "src/domain",
 *     app: "src/app",
 *     infra: "src/infra"
 *   },
 *   ...
 * };
 * 
 * getFileLayer("src/domain/user.ts", config) // => "domain"
 * getFileLayer("src/app/main.ts", config)    // => "app"
 * getFileLayer("test/utils.ts", config)      // => null
 */
export function getFileLayer(normalizedPath: string, config: Config): string | null {
  // Collect all matching layers with their prefix lengths
  const matches: Array<{ key: string; prefixLength: number }> = [];
  
  for (const [layerKey, layerPrefix] of Object.entries(config.layers)) {
    // Check if path starts with this layer's prefix
    // Must match either exactly or with a path separator after
    if (normalizedPath === layerPrefix || 
        normalizedPath.startsWith(layerPrefix + '/')) {
      matches.push({ key: layerKey, prefixLength: layerPrefix.length });
    }
  }
  
  // No matches found
  if (matches.length === 0) {
    return null;
  }
  
  // Single match - return it
  if (matches.length === 1) {
    return matches[0].key;
  }
  
  // Multiple matches - use longest prefix (most specific)
  // This handles nested layer prefixes deterministically
  matches.sort((a, b) => b.prefixLength - a.prefixLength);
  return matches[0].key;
}

/**
 * Get all files that belong to a specific layer
 * 
 * @param filePaths - Array of normalized file paths
 * @param layerKey - Layer key to filter by
 * @param config - Configuration with layer definitions
 * @returns Array of file paths belonging to the specified layer
 */
export function getLayerFiles(
  filePaths: string[], 
  layerKey: string, 
  config: Config
): string[] {
  return filePaths.filter(path => getFileLayer(path, config) === layerKey);
}

/**
 * Get count of files per layer
 * 
 * @param filePaths - Array of normalized file paths
 * @param config - Configuration with layer definitions
 * @returns Map of layer key to file count
 */
export function getLayerFileCounts(
  filePaths: string[], 
  config: Config
): Map<string, number> {
  const counts = new Map<string, number>();
  
  // Initialize all layers with zero count
  for (const layerKey of Object.keys(config.layers)) {
    counts.set(layerKey, 0);
  }
  
  // Count files per layer
  for (const filePath of filePaths) {
    const layer = getFileLayer(filePath, config);
    if (layer !== null) {
      counts.set(layer, (counts.get(layer) ?? 0) + 1);
    }
  }
  
  return counts;
}
