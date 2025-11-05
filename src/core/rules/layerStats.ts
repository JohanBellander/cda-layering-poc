/**
 * Layer statistics rule implementation
 * Spec Refs: §6.2, §22 item 12
 * 
 * Responsibilities:
 * - Always emit exactly one info finding with layer file counts
 * - Deterministic message ordering using config declaration order
 * - Emit even when layering violations exist
 */

import type { Config } from '../../types/config.js';
import type { Finding } from '../../types/finding.js';
import { getLayerFileCounts } from '../layers.js';

/**
 * Generate layer statistics finding
 * 
 * Algorithm:
 * 1. Count files per layer using getLayerFileCounts
 * 2. Build message with layers in config declaration order
 * 3. Format: "layers: domain(7 files), app(4 files), infra(2 files)"
 * 4. Return single info finding
 * 
 * Determinism:
 * - Layer order follows config.layers object key iteration order
 * - JavaScript object key order is preserved (insertion order)
 * - Same config always produces same message
 * 
 * @param files - Array of normalized file paths
 * @param config - Configuration with layer definitions
 * @returns Array containing single info finding with layer statistics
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
 * const files = ["src/domain/user.ts", "src/app/main.ts"];
 * const findings = generateLayerStats(files, config);
 * // findings[0].message => "layers: domain(1 files), app(1 files), infra(0 files)"
 */
export function generateLayerStats(
  files: string[],
  config: Config
): Finding[] {
  // Get file counts per layer
  const counts = getLayerFileCounts(files, config);
  
  // Build message parts in config order
  const layerParts: string[] = [];
  for (const layerKey of Object.keys(config.layers)) {
    const count = counts.get(layerKey) ?? 0;
    layerParts.push(`${layerKey}(${count} files)`);
  }
  
  // Join with commas and space
  const message = `layers: ${layerParts.join(', ')}`;
  
  // Create single info finding
  const finding: Finding = {
    ruleId: 'layering.layer-stats',
    severity: 'info',
    message,
    tags: ['layering'],
  };
  
  return [finding];
}
