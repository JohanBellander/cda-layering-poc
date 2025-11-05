#!/usr/bin/env node
/**
 * CDA Layering PoC CLI Entrypoint
 * Spec Refs: §1, §7 (overall flow), §11 (exit codes)
 * 
 * Responsibilities:
 * - Parse CLI arguments (--root, --config, --human, --debug)
 * - Orchestrate analysis workflow
 * - Output JSON envelope to stdout
 * - Output human summary to stderr when --human flag is used
 * - Exit with appropriate code (0, 1, 2, 3)
 * 
 * Exit Codes:
 * - 0: No error findings
 * - 1: One or more error findings
 * - 2: Config/schema invalid
 * - 3: Internal/runtime failure
 */

import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { loadConfig, ConfigValidationError } from '../core/config.js';
import { scanFiles } from '../core/scan.js';
import { evaluateLayeringRules } from '../core/rules/layering.js';
import { generateLayerStats } from '../core/rules/layerStats.js';
import { computeToolDigest } from '../core/digest.js';
import { 
  buildEnvelope, 
  buildErrorEnvelope,
  serializeEnvelope,
  type ToolInfo,
  type EnvelopeMeta,
  type Envelope
} from '../core/report.js';
import type { Finding } from '../types/finding.js';

/**
 * CLI arguments parsed from process.argv
 */
interface CliArgs {
  root: string;
  config: string;
  human: boolean;
  debug: boolean;
}

/**
 * Parse command line arguments
 * 
 * Expected format:
 * - --root <path>: Root directory to analyze
 * - --config <path>: Path to config YAML file
 * - --human: Enable human-readable summary to stderr
 * - --debug: Include debug messages in output
 * 
 * @param argv - Process arguments (typically process.argv)
 * @returns Parsed CLI arguments
 * @throws Error if required arguments are missing
 */
function parseArgs(argv: string[]): CliArgs {
  const args: Partial<CliArgs> = {
    human: false,
    debug: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    
    switch (arg) {
      case '--root':
        if (i + 1 >= argv.length) {
          throw new Error('--root requires a path argument');
        }
        args.root = argv[++i];
        break;
        
      case '--config':
        if (i + 1 >= argv.length) {
          throw new Error('--config requires a path argument');
        }
        args.config = argv[++i];
        break;
        
      case '--human':
        args.human = true;
        break;
        
      case '--debug':
        args.debug = true;
        break;
        
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  // Validate required arguments
  if (!args.root) {
    throw new Error('--root argument is required');
  }
  if (!args.config) {
    throw new Error('--config argument is required');
  }

  return args as CliArgs;
}

/**
 * Get tool information from package.json
 * 
 * @returns Tool name and version
 */
function getToolInfo(): ToolInfo {
  try {
    // Get the directory of the current module
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    
    // Read package.json from project root (two levels up from src/bin)
    const packagePath = resolve(__dirname, '..', '..', 'package.json');
    const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
    
    return {
      name: packageJson.name || 'cda-layering-poc',
      version: packageJson.version || '0.0.0',
    };
  } catch (error) {
    // Fallback if package.json can't be read
    return {
      name: 'cda-layering-poc',
      version: '0.1.0',
    };
  }
}

/**
 * Format human-readable summary for stderr output
 * 
 * Format:
 * ```
 * cda-layering-poc v0.1.0 (183ms)
 * Errors: 1  Warnings: 0  Info: 1
 * 
 * [ERROR] layering.forbid-imports
 *   src/domain/order.ts:3 imports src/app/ui/page.ts (domain→app forbidden)
 *   Suggest: Move orchestration code into app layer or inject interface.
 * 
 * [INFO] layering.layer-stats
 *   layers: domain(7 files), app(4 files), infra(2 files)
 * ```
 * 
 * @param envelope - Complete envelope with findings
 * @param tool - Tool information
 * @returns Formatted human-readable string
 */
function formatHumanSummary(envelope: Envelope, tool: ToolInfo): string {
  const lines: string[] = [];
  
  // Header with tool info and duration
  lines.push(`${tool.name} v${tool.version} (${envelope.meta.durationMs}ms)`);
  
  // Count findings by severity
  let errorCount = 0;
  let warnCount = 0;
  let infoCount = 0;
  
  for (const finding of envelope.findings) {
    switch (finding.severity) {
      case 'error':
        errorCount++;
        break;
      case 'warn':
        warnCount++;
        break;
      case 'info':
        infoCount++;
        break;
    }
  }
  
  lines.push(`Errors: ${errorCount}  Warnings: ${warnCount}  Info: ${infoCount}`);
  lines.push('');
  
  // Output each finding
  for (const finding of envelope.findings) {
    const severity = finding.severity.toUpperCase();
    lines.push(`[${severity}] ${finding.ruleId}`);
    
    // Format location and message
    if (finding.location) {
      const locationStr = finding.location.line 
        ? `${finding.location.path}:${finding.location.line}`
        : finding.location.path;
      lines.push(`  ${locationStr} ${finding.message}`);
    } else {
      lines.push(`  ${finding.message}`);
    }
    
    // Add suggestion if present
    if (finding.suggest) {
      lines.push(`  Suggest: ${finding.suggest}`);
    }
    
    lines.push('');
  }
  
  return lines.join('\n');
}

/**
 * Main CLI execution function
 * 
 * Workflow:
 * 1. Parse CLI arguments
 * 2. Load and validate config
 * 3. Scan for TypeScript files
 * 4. Run layering rules
 * 5. Run stats rule
 * 6. Build envelope
 * 7. Output JSON to stdout
 * 8. Output human summary to stderr (if --human)
 * 9. Exit with appropriate code
 * 
 * Error Handling:
 * - Config errors → exit 2 with error envelope
 * - Runtime errors → exit 3 with error envelope
 * - Findings with error severity → exit 1
 * - No errors → exit 0
 */
async function main(): Promise<void> {
  const startTime = performance.now();
  const debug: string[] = [];
  
  try {
    // Parse CLI arguments
    const args = parseArgs(process.argv);
    
    if (args.debug) {
      debug.push(`CLI args: root=${args.root}, config=${args.config}, human=${args.human}, debug=${args.debug}`);
    }
    
    // Resolve absolute paths
    const rootPath = resolve(process.cwd(), args.root);
    const configPath = resolve(process.cwd(), args.config);
    
    if (args.debug) {
      debug.push(`Resolved paths: root=${rootPath}, config=${configPath}`);
    }
    
    // Validate root directory exists and is accessible
    if (!existsSync(rootPath)) {
      throw new Error(`Root directory does not exist: ${rootPath}`);
    }
    
    const rootStat = statSync(rootPath);
    if (!rootStat.isDirectory()) {
      throw new Error(`Root path is not a directory: ${rootPath}`);
    }
    
    // Get tool information
    const tool = getToolInfo();
    
    // Get schema path (relative to current module)
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const schemaPath = resolve(__dirname, '..', '..', 'schemas', 'config.schema.json');
    
    // Load and validate configuration
    let configResult;
    try {
      configResult = loadConfig(configPath, schemaPath);
      if (args.debug) {
        debug.push(`Config loaded successfully, hash=${configResult.configHash}`);
      }
    } catch (error) {
      // Config validation error → exit 2
      if (error instanceof ConfigValidationError) {
        const endTime = performance.now();
        const durationMs = Math.round(endTime - startTime);
        
        const meta: EnvelopeMeta = {
          root: rootPath,
          generatedAt: new Date().toISOString(),
          durationMs,
          configHash: 'unknown',
          pathStyle: 'posix',
        };
        
        const errorEnvelope = buildErrorEnvelope(
          tool,
          meta,
          {
            code: error.code,
            message: error.message,
          },
          args.debug ? debug : undefined,
          args.debug
        );
        
        // Output error envelope to stdout
        console.log(serializeEnvelope(errorEnvelope));
        
        // Exit with code 2
        process.exit(2);
      }
      
      // Re-throw other errors
      throw error;
    }
    
    const { config, configHash } = configResult;
    
    // Scan for TypeScript files
    const scanResult = scanFiles(rootPath);
    
    if (args.debug) {
      debug.push(`Scan completed: ${scanResult.fileCount} files in ${scanResult.durationMs}ms`);
    }
    
    // Run layering rules
    const layeringFindings = evaluateLayeringRules(scanResult.files, rootPath, config);
    
    if (args.debug) {
      debug.push(`Layering rule: ${layeringFindings.length} findings`);
    }
    
    // Run stats rule
    const statsFindings = generateLayerStats(scanResult.files, config);
    
    if (args.debug) {
      debug.push(`Stats rule: ${statsFindings.length} findings`);
    }
    
    // Combine all findings
    const allFindings: Finding[] = [...layeringFindings, ...statsFindings];
    
    // Count imports (for telemetry)
    // Note: This is a simplified count - could be enhanced to parse all files
    let importCount = 0;
    for (const finding of allFindings) {
      if (finding.ruleId === 'layering.forbid-imports') {
        importCount++;
      }
    }
    
    // Build envelope metadata
    const endTime = performance.now();
    const durationMs = Math.round(endTime - startTime);
    
    const meta: EnvelopeMeta = {
      root: rootPath,
      generatedAt: new Date().toISOString(),
      durationMs,
      fileCount: scanResult.fileCount,
      importCount: importCount > 0 ? importCount : undefined,
      scanMode: 'regex',
      configHash,
      pathStyle: 'posix',
    };
    
    // Compute toolDigest for provenance (based on project root, not analysis root)
    // toolDigest should be computed from the tool's source directory
    const projectRoot = resolve(__dirname, '..', '..');
    const toolDigest = computeToolDigest(projectRoot);
    
    // Build final envelope
    const envelope = buildEnvelope({
      tool,
      meta,
      findings: allFindings,
      provenance: {
        toolDigest,
        policy: 'no-network',
      },
      debug: args.debug ? debug : undefined,
      includeDebug: args.debug,
    });
    
    // Output JSON envelope to stdout
    console.log(serializeEnvelope(envelope));
    
    // Output human summary to stderr if --human flag is set
    if (args.human) {
      console.error(formatHumanSummary(envelope, tool));
    }
    
    // Determine exit code based on findings
    const hasErrors = allFindings.some(f => f.severity === 'error');
    process.exit(hasErrors ? 1 : 0);
    
  } catch (error) {
    // Internal/runtime error → exit 3
    const endTime = performance.now();
    const durationMs = Math.round(endTime - startTime);
    
    const tool = getToolInfo();
    const meta: EnvelopeMeta = {
      root: process.cwd(),
      generatedAt: new Date().toISOString(),
      durationMs,
      configHash: 'unknown',
      pathStyle: 'posix',
    };
    
    const errorMessage = error instanceof Error ? error.message : String(error);
    debug.push(`Runtime error: ${errorMessage}`);
    
    const errorEnvelope = buildErrorEnvelope(
      tool,
      meta,
      {
        code: 'RUNTIME_FAILURE',
        message: errorMessage,
      },
      debug.length > 0 ? debug : undefined,
      debug.length > 0
    );
    
    // Output error envelope to stdout
    console.log(serializeEnvelope(errorEnvelope));
    
    // Exit with code 3
    process.exit(3);
  }
}

// Run main function
main();
