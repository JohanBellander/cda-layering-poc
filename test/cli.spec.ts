/**
 * CLI integration tests
 * Spec Refs: §11 (exit codes), §7 (overall flow), B12 acceptance criteria
 * 
 * Test Coverage:
 * - CLI argument parsing
 * - Exit codes (0, 1, 2, 3)
 * - Human output format
 * - Debug output
 * - Error handling
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';

// Get paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, '..');

// CLI command (run via ts-node or compiled version)
const CLI_PATH = resolve(projectRoot, 'dist', 'bin', 'cda-layering-poc.js');

/**
 * Helper to run CLI and capture output and exit code
 */
function runCLI(args: string[]): { stdout: string; stderr: string; exitCode: number } {
  try {
    const stdout = execSync(`node ${CLI_PATH} ${args.join(' ')}`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    return { stdout, stderr: '', exitCode: 0 };
  } catch (error: any) {
    return {
      stdout: error.stdout?.toString() || '',
      stderr: error.stderr?.toString() || '',
      exitCode: error.status || 1,
    };
  }
}

/**
 * Create a temporary test project
 */
function createTestProject(name: string, files: Record<string, string>, config: string): string {
  const testDir = resolve(projectRoot, 'test', 'fixtures', name);
  
  // Clean up if exists
  try {
    rmSync(testDir, { recursive: true, force: true });
  } catch {}
  
  // Create directories
  mkdirSync(testDir, { recursive: true });
  
  // Write config
  writeFileSync(resolve(testDir, 'cda.config.yaml'), config);
  
  // Write source files
  for (const [filePath, content] of Object.entries(files)) {
    const fullPath = resolve(testDir, filePath);
    const dirPath = dirname(fullPath);
    mkdirSync(dirPath, { recursive: true });
    writeFileSync(fullPath, content);
  }
  
  return testDir;
}

describe('CLI Integration Tests', () => {
  beforeAll(() => {
    // Ensure dist is built
    try {
      execSync('npm run build', { cwd: projectRoot, stdio: 'inherit' });
    } catch (error) {
      console.error('Build failed - tests may not run correctly');
    }
  });

  describe('Argument Parsing', () => {
    it('should require --root argument', () => {
      const result = runCLI(['--config', 'test.yaml']);
      expect(result.exitCode).toBe(3); // Runtime failure
      expect(result.stdout).toContain('RUNTIME_FAILURE');
      expect(result.stdout).toContain('--root argument is required');
    });

    it('should require --config argument', () => {
      const result = runCLI(['--root', '.']);
      expect(result.exitCode).toBe(3); // Runtime failure
      expect(result.stdout).toContain('RUNTIME_FAILURE');
      expect(result.stdout).toContain('--config argument is required');
    });

    it('should reject unknown arguments', () => {
      const result = runCLI(['--root', '.', '--config', 'test.yaml', '--unknown']);
      expect(result.exitCode).toBe(3); // Runtime failure
      expect(result.stdout).toContain('RUNTIME_FAILURE');
      expect(result.stdout).toContain('Unknown argument: --unknown');
    });
  });

  describe('Exit Code 0 - No Errors', () => {
    it('should exit 0 when no violations found', () => {
      // Create clean project with no violations
      const testDir = createTestProject(
        'clean-project',
        {
          'src/domain/user.ts': 'export class User {}',
          'src/app/service.ts': 'import { User } from "../domain/user";',
          'src/infra/db.ts': 'export class Database {}',
        },
        `version: 1
layers:
  domain: "src/domain"
  app: "src/app"
  infra: "src/infra"
rules:
  layering:
    deny:
      - { from: domain, to: app }
      - { from: domain, to: infra }
      - { from: app, to: infra }
`
      );

      const result = runCLI(['--root', testDir, '--config', resolve(testDir, 'cda.config.yaml')]);
      expect(result.exitCode).toBe(0);
      
      // Should have JSON output
      const envelope = JSON.parse(result.stdout);
      expect(envelope.version).toBe('cda.findings.v1');
      expect(envelope.findings).toBeDefined();
      
      // Should have stats finding but no errors
      expect(envelope.findings.some((f: any) => f.severity === 'error')).toBe(false);
      expect(envelope.findings.some((f: any) => f.ruleId === 'layering.layer-stats')).toBe(true);
    });
  });

  describe('Exit Code 1 - Error Findings', () => {
    it('should exit 1 when layering violation found', () => {
      // Create project with violation
      const testDir = createTestProject(
        'violation-project',
        {
          'src/domain/order.ts': 'import { UI } from "../app/ui";',
          'src/app/ui.ts': 'export class UI {}',
        },
        `version: 1
layers:
  domain: "src/domain"
  app: "src/app"
rules:
  layering:
    deny:
      - { from: domain, to: app }
`
      );

      const result = runCLI(['--root', testDir, '--config', resolve(testDir, 'cda.config.yaml')]);
      expect(result.exitCode).toBe(1);
      
      const envelope = JSON.parse(result.stdout);
      expect(envelope.findings.some((f: any) => f.severity === 'error')).toBe(true);
      expect(envelope.findings.some((f: any) => f.ruleId === 'layering.forbid-imports')).toBe(true);
    });
  });

  describe('Exit Code 2 - Config Invalid', () => {
    it('should exit 2 when config file is invalid YAML', () => {
      const testDir = createTestProject(
        'invalid-yaml',
        { 'src/test.ts': 'export {}' },
        'invalid: yaml: syntax: ['
      );

      const result = runCLI(['--root', testDir, '--config', resolve(testDir, 'cda.config.yaml')]);
      expect(result.exitCode).toBe(2);
      
      const envelope = JSON.parse(result.stdout);
      expect(envelope.error).toBeDefined();
      expect(envelope.error.code).toBe('CONFIG_INVALID');
    });

    it('should exit 2 when config schema validation fails', () => {
      const testDir = createTestProject(
        'invalid-schema',
        { 'src/test.ts': 'export {}' },
        `version: 1
layers:
  domain: "src/domain"
rules:
  # Missing layering.deny array
  layering: {}
`
      );

      const result = runCLI(['--root', testDir, '--config', resolve(testDir, 'cda.config.yaml')]);
      expect(result.exitCode).toBe(2);
      
      const envelope = JSON.parse(result.stdout);
      expect(envelope.error).toBeDefined();
      expect(['CONFIG_INVALID', 'SCHEMA_MISMATCH']).toContain(envelope.error.code);
    });
  });

  describe('Exit Code 3 - Runtime Failure', () => {
    it('should exit 3 when config file does not exist', () => {
      const result = runCLI(['--root', '.', '--config', 'nonexistent.yaml']);
      expect(result.exitCode).toBe(3);
      
      const envelope = JSON.parse(result.stdout);
      expect(envelope.error).toBeDefined();
      expect(envelope.error.code).toBe('RUNTIME_FAILURE');
    });

    it('should exit 3 with error envelope when internal error occurs during processing', () => {
      // Create a test project with valid config but trigger internal error
      // by using a path that will cause issues during processing
      const testDir = createTestProject(
        'internal-error',
        { 'src/test.ts': 'export {}' },
        `version: 1
layers:
  domain: "src"
rules:
  layering:
    deny: []
`
      );

      // Use a non-existent root path to trigger runtime error during scanning
      const nonExistentRoot = resolve(testDir, 'non-existent-directory');
      const result = runCLI([
        '--root', nonExistentRoot,
        '--config', resolve(testDir, 'cda.config.yaml')
      ]);
      
      expect(result.exitCode).toBe(3);
      
      // Should produce error envelope
      const envelope = JSON.parse(result.stdout);
      expect(envelope.version).toBe('cda.findings.v1');
      expect(envelope.error).toBeDefined();
      expect(envelope.error.code).toBe('RUNTIME_FAILURE');
      expect(envelope.error.message).toBeDefined();
      
      // Error envelope should still have tool and meta fields
      expect(envelope.tool).toBeDefined();
      expect(envelope.tool.name).toBe('cda-layering-poc');
      expect(envelope.meta).toBeDefined();
      expect(envelope.meta.durationMs).toBeTypeOf('number');
    });
  });

  describe('Human Output', () => {
    it('should output human summary to stderr when --human flag is used', () => {
      const testDir = createTestProject(
        'human-output',
        {
          'src/domain/order.ts': 'import { UI } from "../app/ui";',
          'src/app/ui.ts': 'export class UI {}',
        },
        `version: 1
layers:
  domain: "src/domain"
  app: "src/app"
rules:
  layering:
    deny:
      - { from: domain, to: app }
`
      );

      const result = runCLI([
        '--root', testDir, 
        '--config', resolve(testDir, 'cda.config.yaml'),
        '--human'
      ]);
      
      expect(result.exitCode).toBe(1);
      
      // JSON should be in stdout
      const envelope = JSON.parse(result.stdout);
      expect(envelope.version).toBe('cda.findings.v1');
      
      // Human summary should be in stderr
      expect(result.stderr).toContain('cda-layering-poc');
      expect(result.stderr).toContain('Errors:');
      expect(result.stderr).toContain('[ERROR]');
    });

    it('should not output to stderr when --human flag is not used', () => {
      const testDir = createTestProject(
        'no-human-output',
        { 'src/test.ts': 'export {}' },
        `version: 1
layers:
  domain: "src"
rules:
  layering:
    deny: []
`
      );

      const result = runCLI([
        '--root', testDir,
        '--config', resolve(testDir, 'cda.config.yaml')
      ]);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
    });
  });

  describe('Debug Output', () => {
    it('should include debug array when --debug flag is used', () => {
      const testDir = createTestProject(
        'debug-output',
        { 'src/test.ts': 'export {}' },
        `version: 1
layers:
  domain: "src"
rules:
  layering:
    deny: []
`
      );

      const result = runCLI([
        '--root', testDir,
        '--config', resolve(testDir, 'cda.config.yaml'),
        '--debug'
      ]);
      
      expect(result.exitCode).toBe(0);
      
      const envelope = JSON.parse(result.stdout);
      expect(envelope.debug).toBeDefined();
      expect(Array.isArray(envelope.debug)).toBe(true);
      expect(envelope.debug.length).toBeGreaterThan(0);
    });

    it('should not include debug array when --debug flag is not used', () => {
      const testDir = createTestProject(
        'no-debug-output',
        { 'src/test.ts': 'export {}' },
        `version: 1
layers:
  domain: "src"
rules:
  layering:
    deny: []
`
      );

      const result = runCLI([
        '--root', testDir,
        '--config', resolve(testDir, 'cda.config.yaml')
      ]);
      
      expect(result.exitCode).toBe(0);
      
      const envelope = JSON.parse(result.stdout);
      expect(envelope.debug).toBeUndefined();
    });
  });

  describe('Envelope Structure', () => {
    it('should produce valid envelope with all required fields', () => {
      const testDir = createTestProject(
        'valid-envelope',
        { 'src/test.ts': 'export {}' },
        `version: 1
layers:
  domain: "src"
rules:
  layering:
    deny: []
`
      );

      const result = runCLI([
        '--root', testDir,
        '--config', resolve(testDir, 'cda.config.yaml')
      ]);
      
      expect(result.exitCode).toBe(0);
      
      const envelope = JSON.parse(result.stdout);
      
      // Check required top-level fields
      expect(envelope.version).toBe('cda.findings.v1');
      expect(envelope.tool).toBeDefined();
      expect(envelope.tool.name).toBe('cda-layering-poc');
      expect(envelope.tool.version).toBeDefined();
      
      // Check meta fields
      expect(envelope.meta).toBeDefined();
      expect(envelope.meta.root).toBeDefined();
      expect(envelope.meta.generatedAt).toBeDefined();
      expect(envelope.meta.durationMs).toBeTypeOf('number');
      expect(envelope.meta.fileCount).toBeTypeOf('number');
      expect(envelope.meta.scanMode).toBe('regex');
      expect(envelope.meta.configHash).toContain('sha256:');
      expect(envelope.meta.pathStyle).toBe('posix');
      
      // Check findings array
      expect(envelope.findings).toBeDefined();
      expect(Array.isArray(envelope.findings)).toBe(true);
      
      // Check provenance
      expect(envelope.provenance).toBeDefined();
      expect(envelope.provenance.policy).toBe('no-network');
    });

    it('should always include layer-stats finding', () => {
      const testDir = createTestProject(
        'stats-finding',
        {
          'src/domain/user.ts': 'export class User {}',
          'src/app/service.ts': 'export class Service {}',
        },
        `version: 1
layers:
  domain: "src/domain"
  app: "src/app"
rules:
  layering:
    deny: []
`
      );

      const result = runCLI([
        '--root', testDir,
        '--config', resolve(testDir, 'cda.config.yaml')
      ]);
      
      expect(result.exitCode).toBe(0);
      
      const envelope = JSON.parse(result.stdout);
      const statsFinding = envelope.findings.find((f: any) => f.ruleId === 'layering.layer-stats');
      
      expect(statsFinding).toBeDefined();
      expect(statsFinding.severity).toBe('info');
      expect(statsFinding.message).toContain('layers:');
      expect(statsFinding.message).toContain('domain');
      expect(statsFinding.message).toContain('app');
    });
  });
});
