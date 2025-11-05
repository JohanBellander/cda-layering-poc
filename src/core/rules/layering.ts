/**
 * Layering rule implementation
 * Spec Refs: §6.1, §7 steps 4-5, §22 item 9
 * 
 * Responsibilities:
 * - Evaluate deny edges for layer violations
 * - Emit error findings for forbidden layer imports
 * - Ignore external packages
 * - Resolve local import paths to target files
 * - Handle unresolved imports gracefully
 */

import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Config } from '../../types/config.js';
import type { Finding } from '../../types/finding.js';
import { parseImports, isExternalPackage, filterLocalImports } from '../imports.js';
import { getFileLayer } from '../layers.js';
import { normalizePath } from '../path.js';

/**
 * Represents a resolved import edge with layer information
 */
interface ResolvedEdge {
  sourceFile: string;          // Normalized path of importing file
  sourceLine: number;           // Line number of import statement
  targetFile: string;           // Normalized path of imported file
  sourceLayer: string;          // Layer of source file
  targetLayer: string;          // Layer of target file
}

/**
 * Resolve an import source to a normalized file path
 * 
 * Algorithm:
 * 1. Ignore external packages (return null)
 * 2. Resolve relative path from source file directory
 * 3. Try exact path, then with .ts, .tsx extensions
 * 4. Normalize the resolved path
 * 5. Return null if file not found or outside root
 * 
 * @param importSource - Import module specifier (e.g., './module', '../types/config')
 * @param sourceFile - Normalized path of the file containing the import
 * @param root - Absolute root directory
 * @returns Normalized path to target file, or null if unresolved
 */
function resolveImportPath(
  importSource: string,
  sourceFile: string,
  root: string
): string | null {
  // Skip external packages
  if (isExternalPackage(importSource)) {
    return null;
  }

  // Get absolute path of source file's directory
  const sourceAbsolute = resolve(root, sourceFile);
  const sourceDir = dirname(sourceAbsolute);

  // Resolve the import relative to source directory
  const resolvedAbsolute = resolve(sourceDir, importSource);

  // Try to find the file with various extensions
  const candidatePaths = [
    resolvedAbsolute,
    resolvedAbsolute + '.ts',
    resolvedAbsolute + '.tsx',
  ];

  for (const candidatePath of candidatePaths) {
    if (existsSync(candidatePath)) {
      // Normalize to relative POSIX path
      const normalized = normalizePath(candidatePath, root);
      return normalized;
    }
  }

  // File not found - return null (unresolved)
  return null;
}

/**
 * Check if a layer transition violates any deny rules
 * 
 * @param sourceLayer - Layer of the importing file
 * @param targetLayer - Layer of the imported file
 * @param config - Configuration with deny rules
 * @returns true if the transition is forbidden
 */
function isLayerViolation(
  sourceLayer: string,
  targetLayer: string,
  config: Config
): boolean {
  return config.rules.layering.deny.some(
    rule => rule.from === sourceLayer && rule.to === targetLayer
  );
}

/**
 * Create a finding for a layering violation
 * 
 * Message format: "src/<layerPath> imports src/<layerPath> (<source>→<target> forbidden)"
 * 
 * @param edge - Resolved import edge with violation
 * @param config - Configuration for layer prefix lookup
 * @returns Error finding
 */
function createViolationFinding(edge: ResolvedEdge, config: Config): Finding {
  const sourcePrefix = config.layers[edge.sourceLayer];
  const targetPrefix = config.layers[edge.targetLayer];

  return {
    ruleId: 'layering.forbid-imports',
    severity: 'error',
    message: `${sourcePrefix} imports ${targetPrefix} (${edge.sourceLayer}→${edge.targetLayer} forbidden)`,
    location: {
      path: edge.sourceFile,
      line: edge.sourceLine,
    },
    suggest: 'Move orchestration code into app layer or inject interface.',
    tags: ['arch', 'layering'],
  };
}

/**
 * Evaluate layering rules for all files
 * 
 * Algorithm:
 * 1. For each TypeScript file:
 *    a. Parse imports
 *    b. Filter to local imports only
 *    c. Resolve each import to target file
 *    d. Map source and target to layers
 *    e. Check against deny rules
 *    f. Emit finding if violation detected
 * 2. Return all violation findings
 * 
 * @param files - Array of normalized file paths
 * @param root - Absolute root directory
 * @param config - Configuration with layer mappings and deny rules
 * @returns Array of error findings for layering violations
 */
export function evaluateLayeringRules(
  files: string[],
  root: string,
  config: Config
): Finding[] {
  const findings: Finding[] = [];

  for (const sourceFile of files) {
    // Determine source file's layer
    const sourceLayer = getFileLayer(sourceFile, config);
    
    // Skip files not in any layer
    if (sourceLayer === null) {
      continue;
    }

    // Read file content and parse imports
    const sourceAbsolute = resolve(root, sourceFile);
    let content: string;
    
    try {
      content = readFileSync(sourceAbsolute, 'utf-8');
    } catch (error) {
      // Skip files that can't be read
      continue;
    }

    const parseResult = parseImports(content, sourceFile);
    const localImports = filterLocalImports(parseResult.imports);

    // Process each local import
    for (const imp of localImports) {
      // Resolve import to target file
      const targetFile = resolveImportPath(imp.source, sourceFile, root);
      
      // Skip unresolved imports (missing files, etc.)
      if (targetFile === null) {
        continue;
      }

      // Determine target file's layer
      const targetLayer = getFileLayer(targetFile, config);
      
      // Skip if target is not in any layer
      if (targetLayer === null) {
        continue;
      }

      // Check for layering violation
      if (isLayerViolation(sourceLayer, targetLayer, config)) {
        const edge: ResolvedEdge = {
          sourceFile,
          sourceLine: imp.line,
          targetFile,
          sourceLayer,
          targetLayer,
        };
        
        findings.push(createViolationFinding(edge, config));
      }
    }
  }

  return findings;
}
