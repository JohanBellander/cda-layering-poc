/**
 * TypeScript import parser module
 * Spec Refs: §6.1, §7 step 3, §22 item 9
 * 
 * Responsibilities:
 * - Parse ES module import statements via regex
 * - Support value imports and type-only imports
 * - Extract import sources (module specifiers)
 * - Count total imports for telemetry
 * - Handle single and double quotes
 * 
 * Limitations (documented):
 * - Regex-based (no AST parsing)
 * - Single-line imports only
 * - Dynamic imports ignored
 * - Re-exports ignored
 */

/**
 * Represents a parsed import statement
 */
export interface ImportEdge {
  /**
   * The module specifier (e.g., './module', '@pkg/lib')
   */
  source: string;
  
  /**
   * Line number in source file (1-based)
   */
  line: number;
  
  /**
   * Import kind: value import or type-only import
   */
  kind: 'value' | 'type';
}

/**
 * Result of parsing imports from a file
 */
export interface ParseResult {
  /**
   * List of discovered imports
   */
  imports: ImportEdge[];
  
  /**
   * Total count of imports (for telemetry)
   */
  importCount: number;
}

/**
 * Parse TypeScript imports from file content
 * 
 * @param content - File content to parse
 * @param _filePath - Path to the file (for context/debugging, unused in regex mode)
 * @returns Parsed import edges and count
 * 
 * Implementation Notes:
 * - Processes content line by line for accurate line numbers
 * - Applies regex patterns to detect import statements
 * - Type imports take precedence over value imports
 * - External packages and local files are both captured
 * - Dynamic imports (import()) are not detected (documented limitation)
 * 
 * Regex patterns used:
 * - Type-only: import type ... from "source"
 * - Value: import ... from "source" (excludes type-only)
 */
export function parseImports(content: string, _filePath: string): ParseResult {
  const imports: ImportEdge[] = [];
  const lines = content.split('\n');
  
  // Process each line for imports
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNumber = i + 1;
    
    // Check for type-only imports first
    const typeMatch = line.match(/^\s*import\s+type\s+(?:.*?\s+)?from\s+['"](.+?)['"]/);
    if (typeMatch) {
      imports.push({
        source: typeMatch[1],
        line: lineNumber,
        kind: 'type'
      });
      continue;
    }
    
    // Check for value imports
    const valueMatch = line.match(/^\s*import\s+(?!type\s)(?:.*?\s+from\s+)?['"](.+?)['"]/);
    if (valueMatch) {
      imports.push({
        source: valueMatch[1],
        line: lineNumber,
        kind: 'value'
      });
    }
  }
  
  return {
    imports,
    importCount: imports.length
  };
}

/**
 * Determine if an import source is an external package
 * 
 * @param source - Import module specifier
 * @returns true if external package, false if local file
 * 
 * External packages:
 * - Do not start with '.' or '..'
 * - Examples: 'react', '@types/node', 'lodash'
 * 
 * Local files:
 * - Start with './' or '../'
 * - Examples: './utils', '../types/config'
 */
export function isExternalPackage(source: string): boolean {
  return !source.startsWith('.') && !source.startsWith('..');
}

/**
 * Filter imports to only local file imports (non-external packages)
 * 
 * @param imports - List of import edges
 * @returns Filtered list containing only local imports
 * 
 * Per Spec §6.1: External packages are ignored for layer mapping
 */
export function filterLocalImports(imports: ImportEdge[]): ImportEdge[] {
  return imports.filter(imp => !isExternalPackage(imp.source));
}
