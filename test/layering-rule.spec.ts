/**
 * Tests for layering rule engine
 * Spec Refs: §6.1, §7 steps 4-5, §22 item 9
 * 
 * Test Coverage:
 * - Basic layering violation (domain → app)
 * - Cyclic violations (mutual forbidden imports)
 * - External package imports (ignored)
 * - Unresolved imports (gracefully handled)
 * - Line number capture
 * - Files not in any layer (ignored)
 * - Valid imports (no violations)
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateLayeringRules } from '../src/core/rules/layering.js';
import type { Config } from '../src/types/config.js';
import { clearPathCache } from '../src/core/path.js';

describe('evaluateLayeringRules', () => {
  const testRoot = join(process.cwd(), 'test', 'fixtures', 'layering-test');

  // Test configuration with standard deny rules
  const testConfig: Config = {
    version: 1,
    layers: {
      domain: 'src/domain',
      app: 'src/app',
      infra: 'src/infra',
    },
    rules: {
      layering: {
        deny: [
          { from: 'domain', to: 'app' },
          { from: 'domain', to: 'infra' },
          { from: 'app', to: 'infra' },
        ],
      },
    },
  };

  beforeEach(() => {
    // Clean up and create test directory structure
    try {
      rmSync(testRoot, { recursive: true, force: true });
    } catch {
      // Ignore if doesn't exist
    }
    
    mkdirSync(join(testRoot, 'src', 'domain'), { recursive: true });
    mkdirSync(join(testRoot, 'src', 'app'), { recursive: true });
    mkdirSync(join(testRoot, 'src', 'infra'), { recursive: true });
    mkdirSync(join(testRoot, 'test'), { recursive: true });
  });

  afterEach(() => {
    // Clean up test files
    clearPathCache();
    try {
      rmSync(testRoot, { recursive: true, force: true });
    } catch {
      // Ignore errors
    }
  });

  it('should detect basic layering violation (domain → app)', () => {
    // Create domain file that imports from app
    writeFileSync(
      join(testRoot, 'src', 'domain', 'order.ts'),
      `import { UI } from '../app/ui';\n\nexport class Order {}`
    );
    
    // Create app file
    writeFileSync(
      join(testRoot, 'src', 'app', 'ui.ts'),
      `export const UI = {};`
    );

    const files = ['src/domain/order.ts', 'src/app/ui.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'layering.forbid-imports',
      severity: 'error',
      message: 'src/domain imports src/app (domain→app forbidden)',
      location: {
        path: 'src/domain/order.ts',
        line: 1,
      },
      tags: ['arch', 'layering'],
    });
    expect(findings[0].suggest).toBeDefined();
  });

  it('should detect cyclic layering violations (two findings)', () => {
    // Domain imports app
    writeFileSync(
      join(testRoot, 'src', 'domain', 'user.ts'),
      `import { AppService } from '../app/service';\n\nexport class User {}`
    );
    
    // App imports infra
    writeFileSync(
      join(testRoot, 'src', 'app', 'service.ts'),
      `import { Database } from '../infra/db';\n\nexport class AppService {}`
    );
    
    // Create infra file
    writeFileSync(
      join(testRoot, 'src', 'infra', 'db.ts'),
      `export const Database = {};`
    );

    const files = [
      'src/domain/user.ts',
      'src/app/service.ts',
      'src/infra/db.ts',
    ];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // Should find two violations: domain→app and app→infra
    expect(findings).toHaveLength(2);
    
    const domainToApp = findings.find(f => 
      f.location?.path === 'src/domain/user.ts'
    );
    const appToInfra = findings.find(f => 
      f.location?.path === 'src/app/service.ts'
    );

    expect(domainToApp).toBeDefined();
    expect(domainToApp?.message).toContain('domain→app forbidden');
    
    expect(appToInfra).toBeDefined();
    expect(appToInfra?.message).toContain('app→infra forbidden');
  });

  it('should ignore external package imports', () => {
    // Domain file imports external packages
    writeFileSync(
      join(testRoot, 'src', 'domain', 'user.ts'),
      `import React from 'react';\nimport { useState } from 'react';\nimport lodash from 'lodash';\n\nexport class User {}`
    );

    const files = ['src/domain/user.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // No violations for external packages
    expect(findings).toHaveLength(0);
  });

  it('should handle unresolved local imports gracefully', () => {
    // File imports a non-existent local file
    writeFileSync(
      join(testRoot, 'src', 'domain', 'user.ts'),
      `import { Missing } from './missing';\n\nexport class User {}`
    );

    const files = ['src/domain/user.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // No crash, no findings for unresolved imports
    expect(findings).toHaveLength(0);
  });

  it('should capture correct line numbers', () => {
    // File with import on line 5
    writeFileSync(
      join(testRoot, 'src', 'domain', 'order.ts'),
      `// Header comment\n// Another comment\n\nconst x = 1;\nimport { UI } from '../app/ui';\n\nexport class Order {}`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'app', 'ui.ts'),
      `export const UI = {};`
    );

    const files = ['src/domain/order.ts', 'src/app/ui.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    expect(findings).toHaveLength(1);
    expect(findings[0].location?.line).toBe(5);
  });

  it('should ignore files not in any layer', () => {
    // Test file not in any configured layer
    writeFileSync(
      join(testRoot, 'test', 'helper.ts'),
      `import { Order } from '../src/domain/order';\n\nexport const testHelper = {};`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'domain', 'order.ts'),
      `export class Order {}`
    );

    const files = ['test/helper.ts', 'src/domain/order.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // No violations because test files are not in any layer
    expect(findings).toHaveLength(0);
  });

  it('should allow valid imports (lower to higher layers)', () => {
    // App imports domain (allowed)
    writeFileSync(
      join(testRoot, 'src', 'app', 'service.ts'),
      `import { User } from '../domain/user';\n\nexport class UserService {}`
    );
    
    // Infra imports domain (allowed)
    writeFileSync(
      join(testRoot, 'src', 'infra', 'repo.ts'),
      `import { User } from '../domain/user';\n\nexport class UserRepository {}`
    );
    
    // Infra imports app (allowed)
    writeFileSync(
      join(testRoot, 'src', 'infra', 'adapter.ts'),
      `import { UserService } from '../app/service';\n\nexport class Adapter {}`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'domain', 'user.ts'),
      `export class User {}`
    );

    const files = [
      'src/app/service.ts',
      'src/infra/repo.ts',
      'src/infra/adapter.ts',
      'src/domain/user.ts',
    ];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // No violations
    expect(findings).toHaveLength(0);
  });

  it('should handle imports within the same layer', () => {
    // Domain imports domain (same layer, always allowed)
    writeFileSync(
      join(testRoot, 'src', 'domain', 'order.ts'),
      `import { User } from './user';\n\nexport class Order {}`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'domain', 'user.ts'),
      `export class User {}`
    );

    const files = ['src/domain/order.ts', 'src/domain/user.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // No violations for same-layer imports
    expect(findings).toHaveLength(0);
  });

  it('should detect violations with .tsx extension', () => {
    // Domain file imports app file with .tsx
    writeFileSync(
      join(testRoot, 'src', 'domain', 'model.ts'),
      `import { Component } from '../app/component';\n\nexport class Model {}`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'app', 'component.tsx'),
      `export const Component = () => null;`
    );

    const files = ['src/domain/model.ts', 'src/app/component.tsx'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    expect(findings).toHaveLength(1);
    expect(findings[0].message).toContain('domain→app forbidden');
  });

  it('should handle type-only imports as violations', () => {
    // Type imports should be treated as dependencies per spec
    writeFileSync(
      join(testRoot, 'src', 'domain', 'order.ts'),
      `import type { UIType } from '../app/ui';\n\nexport class Order {}`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'app', 'ui.ts'),
      `export type UIType = {};`
    );

    const files = ['src/domain/order.ts', 'src/app/ui.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // Type imports are dependencies and should trigger violation
    expect(findings).toHaveLength(1);
    expect(findings[0].message).toContain('domain→app forbidden');
  });

  it('should handle imports targeting files not in any layer', () => {
    // Domain imports a utility file not in any layer
    writeFileSync(
      join(testRoot, 'src', 'domain', 'order.ts'),
      `import { helper } from '../../utils/helper';\n\nexport class Order {}`
    );
    
    mkdirSync(join(testRoot, 'utils'), { recursive: true });
    writeFileSync(
      join(testRoot, 'utils', 'helper.ts'),
      `export const helper = {};`
    );

    const files = ['src/domain/order.ts', 'utils/helper.ts'];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // No violation because target is not in any layer
    expect(findings).toHaveLength(0);
  });

  it('should detect multiple violations in a single file', () => {
    // Domain file with multiple forbidden imports
    writeFileSync(
      join(testRoot, 'src', 'domain', 'order.ts'),
      `import { UI } from '../app/ui';\nimport { Database } from '../infra/db';\n\nexport class Order {}`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'app', 'ui.ts'),
      `export const UI = {};`
    );
    
    writeFileSync(
      join(testRoot, 'src', 'infra', 'db.ts'),
      `export const Database = {};`
    );

    const files = [
      'src/domain/order.ts',
      'src/app/ui.ts',
      'src/infra/db.ts',
    ];
    const findings = evaluateLayeringRules(files, testRoot, testConfig);

    // Two violations: domain→app and domain→infra
    expect(findings).toHaveLength(2);
    
    const domainToApp = findings.find(f => f.message.includes('domain→app'));
    const domainToInfra = findings.find(f => f.message.includes('domain→infra'));

    expect(domainToApp).toBeDefined();
    expect(domainToInfra).toBeDefined();
    expect(domainToApp?.location?.line).toBe(1);
    expect(domainToInfra?.location?.line).toBe(2);
  });
});
