# CDA Layering PoC

A proof-of-concept tool for enforcing architecture layering rules in TypeScript codebases.

## 1. Overview

This tool analyzes TypeScript source code to detect layering violations based on configured architectural boundaries. It scans your codebase for imports that violate defined layer dependencies, helping maintain clean architecture by preventing unwanted coupling between layers.

**Key Features:**
- Enforces architectural layering rules (e.g., domain layer cannot import from app layer)
- Provides statistics about layer composition
- Fast analysis (<500ms for typical small codebases)
- Deterministic, reproducible results
- JSON output for CI/CD integration
- Human-readable summary output

## 2. Install

**Requirements:**
- Node.js >= 20.0.0

**Installation:**

```bash
npm install cda-layering-poc
```

**One-liner (Windows PowerShell):**

```powershell
git clone https://github.com/JohanBellander/cda-layering-poc.git; cd cda-layering-poc; npm install; npm run build; npm link
```

**From Source:**

```bash
git clone <repository-url>
cd CDAPoC
npm install
npm run build
```

## 3. Run Example

**Basic Usage:**

```bash
cda-layering-poc --root ./src --config ./cda.config.yaml
```

**With Human-Readable Output:**

```bash
cda-layering-poc --root ./src --config ./cda.config.yaml --human
```

**Example Output (Clean Project):**

```json
{
  "version": "cda.findings.v1",
  "tool": {
    "name": "cda-layering-poc",
    "version": "0.1.0"
  },
  "meta": {
    "root": "/path/to/project",
    "generatedAt": "2025-11-05T09:38:01.088Z",
    "durationMs": 27,
    "fileCount": 3,
    "scanMode": "regex",
    "configHash": "sha256:9c1aa498bd99fa352116aa874cba91dbca2e2e0d3c2b2d25067a9a674ade6009",
    "pathStyle": "posix"
  },
  "findings": [
    {
      "ruleId": "layering.layer-stats",
      "severity": "info",
      "message": "layers: domain(1 files), app(1 files), infra(1 files)",
      "tags": ["layering"]
    }
  ],
  "provenance": {
    "toolDigest": "sha256:573ba08ba236814bb49495d6250cd3f2866d889876c625e819c8bfcc9004f057",
    "policy": "no-network"
  }
}
```

**Example Output (With Violations):**

```json
{
  "version": "cda.findings.v1",
  "tool": {
    "name": "cda-layering-poc",
    "version": "0.1.0"
  },
  "meta": {
    "root": "/path/to/project",
    "generatedAt": "2025-11-05T09:43:02.973Z",
    "durationMs": 26,
    "fileCount": 2,
    "importCount": 1,
    "scanMode": "regex",
    "configHash": "sha256:7117b9dca3d9d9c33fb50bdeb7068701bd93de925905da62a6d97535629c8729",
    "pathStyle": "posix"
  },
  "findings": [
    {
      "ruleId": "layering.forbid-imports",
      "severity": "error",
      "message": "src/domain imports src/app (domain→app forbidden)",
      "location": {
        "path": "src/domain/order.ts",
        "line": 1
      },
      "suggest": "Move orchestration code into app layer or inject interface.",
      "tags": ["arch", "layering"]
    },
    {
      "ruleId": "layering.layer-stats",
      "severity": "info",
      "message": "layers: domain(1 files), app(1 files)",
      "tags": ["layering"]
    }
  ],
  "provenance": {
    "toolDigest": "sha256:573ba08ba236814bb49495d6250cd3f2866d889876c625e819c8bfcc9004f057",
    "policy": "no-network"
  }
}
```

## 4. Configuration

Create a `cda.config.yaml` file in your project root:

```yaml
version: 1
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
```

**Configuration Fields:**

- **`version`**: Configuration schema version (currently `1`)
- **`layers`**: Map of layer names to directory paths (relative to root)
- **`rules.layering.deny`**: List of forbidden import relationships
  - **`from`**: Source layer that cannot import
  - **`to`**: Target layer that cannot be imported

**Layer Semantics:**

Typical architectural layering follows a dependency flow:
- **Domain**: Core business logic (no external dependencies)
- **App**: Application/orchestration layer (depends on domain)
- **Infra**: Infrastructure/implementation layer (depends on domain and app)

The configuration above enforces that domain cannot depend on app or infra, and app cannot depend on infra.

## 5. Rules

### layering.forbid-imports

Detects imports that violate configured layer boundaries.

**Severity**: `error`

**Example Finding:**

```json
{
  "ruleId": "layering.forbid-imports",
  "severity": "error",
  "message": "src/domain imports src/app (domain→app forbidden)",
  "location": {
    "path": "src/domain/order.ts",
    "line": 1
  },
  "suggest": "Move orchestration code into app layer or inject interface.",
  "tags": ["arch", "layering"]
}
```

### layering.layer-stats

Provides statistics about file distribution across layers. Always emitted.

**Severity**: `info`

**Example Finding:**

```json
{
  "ruleId": "layering.layer-stats",
  "severity": "info",
  "message": "layers: domain(3 files), app(2 files), infra(1 files)",
  "tags": ["layering"]
}
```

## 6. Output Formats

### JSON Envelope (Default)

All output is emitted to stdout as a JSON envelope conforming to the `cda.findings.v1` schema.

**Schema Files:**
- `schemas/envelope.schema.json` - Top-level envelope structure
- `schemas/finding.schema.json` - Individual finding structure
- `schemas/config.schema.json` - Configuration file structure

**Envelope Structure:**

```jsonc
{
  "version": "cda.findings.v1",
  "tool": {
    "name": "cda-layering-poc",
    "version": "0.1.0"
  },
  "meta": {
    "root": "/absolute/path/to/analyzed/directory",
    "generatedAt": "2025-11-05T09:38:01.088Z",
    "durationMs": 27,
    "fileCount": 3,
    "importCount": 5,           // Optional: number of imports found
    "scanMode": "regex",
    "configHash": "sha256:...",  // SHA-256 of config file
    "pathStyle": "posix"
  },
  "findings": [
    // Array of Finding objects
  ],
  "provenance": {
    "toolDigest": "sha256:...",  // SHA-256 digest of tool sources
    "policy": "no-network"
  },
  "error": {                      // Optional: present only on errors
    "code": "CONFIG_INVALID",
    "message": "Error description"
  },
  "debug": [                      // Optional: present with --debug flag
    "Debug message 1",
    "Debug message 2"
  ]
}
```

### Human-Readable Output (Optional)

Use the `--human` flag to emit a summary to stderr:

```bash
cda-layering-poc --root ./src --config ./cda.config.yaml --human
```

Human output includes violation summary and statistics, making it easier to review results during development.

### Debug Output

Use the `--debug` flag to include diagnostic information in the envelope's `debug` array:

```bash
cda-layering-poc --root ./src --config ./cda.config.yaml --debug
```

## 7. Exit Codes

The tool uses standardized exit codes for CI/CD integration:

| Code | Meaning | Description |
|------|---------|-------------|
| 0 | Success | No error-level findings detected |
| 1 | Violations Found | One or more error-level findings detected |
| 2 | Configuration Error | Invalid config file or schema validation failure |
| 3 | Runtime Failure | Internal error or unexpected runtime failure |

**CI/CD Integration Example:**

```bash
#!/bin/bash
cda-layering-poc --root ./src --config ./cda.config.yaml
EXIT_CODE=$?

if [ $EXIT_CODE -eq 0 ]; then
  echo "✓ No layering violations found"
elif [ $EXIT_CODE -eq 1 ]; then
  echo "✗ Layering violations detected - blocking merge"
  exit 1
elif [ $EXIT_CODE -eq 2 ]; then
  echo "✗ Invalid configuration"
  exit 1
else
  echo "✗ Tool error"
  exit 1
fi
```

## 8. Limitations & Next Steps

### Current Limitations

| Area | Limitation | Future Path |
|------|------------|-------------|
| **Import Parsing** | Only single-line ES module syntax; no dynamic imports or re-exports | AST parser (TypeScript Compiler API / swc) |
| **Language Support** | TypeScript only | Introduce parser adapters for Python, Go, Java |
| **Rule Diversity** | Single architectural rule + stats | Add naming conventions, file size rules (Phase 2) |
| **Dynamic Imports** | `import()` expressions are ignored | AST + semantic resolution phase |
| **Re-exports** | `export * from` statements are ignored | AST + symbol graph |
| **Performance** | Full scan on each run | File graph cache + differential mode |
| **Auto-fix** | Not implemented | Optional codemod phase |
| **Encoding** | UTF-8 only | Reject or normalize other encodings |

### Import Pattern Coverage

**Supported:**
```typescript
import { foo } from './module';
import type { Bar } from './types';
import * as utils from './utils';
```

**Not Supported:**
```typescript
import('./dynamic');           // Dynamic imports
export * from './module';      // Re-exports
const mod = require('./mod');  // CommonJS
```

### Performance Characteristics

- **Baseline:** ~350ms for 45 files, 3 layers
- **Target:** <500ms for codebases with <50 files (cold run)
- **Regression Threshold:** PRs showing >25% performance degradation require justification

### Next Steps

1. **AST-based parsing** for complete import detection
2. **Multi-language support** (Python, Go, Java adapters)
3. **Additional rules** (naming conventions, file size limits)
4. **Caching layer** for incremental analysis
5. **Auto-fix capabilities** for common violations
6. **Watch mode** for continuous feedback during development

## 9. Contributing

This is a proof-of-concept project. Contributions should align with the documented specifications in `SPEC_POC_TOOL.md`.

**Development Setup:**

```bash
git clone <repository-url>
cd CDAPoC
npm install
npm run build
npm test
```

**Running Tests:**

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run lint          # Type checking
```

**Project Structure:**

```
src/
  bin/              CLI entrypoint
  core/             Core analysis logic
    rules/          Rule implementations
  types/            TypeScript type definitions
schemas/            JSON schemas
test/               Test suites
  fixtures/         Test fixtures
```

**Before Submitting Changes:**

1. Ensure all tests pass (`npm test`)
2. Run type checking (`npm run lint`)
3. Update relevant documentation
4. Follow existing code style and patterns
5. Keep changes focused and minimal

For detailed implementation guidance, see `IMPLEMENTOR_GUIDE.md`.

---

**License:** MIT

**Version:** 0.1.0

**Node.js Required:** >= 20.0.0
