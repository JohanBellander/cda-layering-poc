# Compliance Checklist

This document provides a comprehensive checklist for verifying compliance with the CDA Layering PoC specification (SPEC_POC_TOOL.md). Use this checklist during development, code review, and before release.

## Table of Contents

- [Configuration & Schema Compliance](#configuration--schema-compliance)
- [Path Normalization & Handling](#path-normalization--handling)
- [Parsing & Scanning](#parsing--scanning)
- [Rule Implementation](#rule-implementation)
- [Output & Reporting](#output--reporting)
- [Determinism & Ordering](#determinism--ordering)
- [Performance Requirements](#performance-requirements)
- [Security & Safety](#security--safety)
- [Testing & Validation](#testing--validation)
- [Documentation](#documentation)

---

## Configuration & Schema Compliance

### ✓ Config Loading (Spec §5, §7, §22)

- [ ] Config file parsed as YAML
- [ ] `configHash` computed from raw bytes (SHA-256)
- [ ] Schema validation performed using Ajv
- [ ] Invalid config triggers error envelope with `CONFIG_INVALID` code
- [ ] Invalid config results in exit code 2
- [ ] Missing required fields (e.g., `layers`, `version`) caught by validation
- [ ] Missing layer mapping in `layers` section triggers error

### ✓ Schema Validation (Spec §13)

- [ ] Config schema: `schemas/config.schema.json` exists and is valid
- [ ] Finding schema: `schemas/finding.schema.json` exists and is valid
- [ ] Envelope schema: `schemas/envelope.schema.json` exists and is valid
- [ ] All schemas follow JSON Schema Draft 7 or later
- [ ] Schema validation errors produce `SCHEMA_MISMATCH` error code
- [ ] Test coverage for valid and invalid configs

---

## Path Normalization & Handling

### ✓ Path Processing (Spec §6.3, §23.2)

- [ ] All paths resolved using `realpath` (follows symlinks)
- [ ] Paths normalized to POSIX format (forward slashes)
- [ ] Root containment enforced (no paths outside `--root`)
- [ ] Root prefix stripped from output paths (relative paths)
- [ ] Path cache implemented for performance
- [ ] Symlink resolution cost monitored
- [ ] Backslashes converted to forward slashes on Windows

### ✓ Path Security

- [ ] No path traversal vulnerabilities (validated `--root` containment)
- [ ] Symlinks followed but contained within root
- [ ] Absolute paths not leaked in output

---

## Parsing & Scanning

### ✓ Import Parsing (Spec §6.1, §22 item 9)

- [ ] Regex-based parsing implemented (no AST)
- [ ] Value imports detected: `import ... from "x"`
- [ ] Type-only imports detected: `import type { ... } from "x"`
- [ ] Multi-line imports ignored (documented limitation)
- [ ] Dynamic imports ignored (documented limitation)
- [ ] Re-exports ignored (documented limitation)
- [ ] External packages (node_modules) ignored
- [ ] Unresolved local imports handled gracefully

### ✓ File Scanning (Spec §22 item 3)

- [ ] `fileCount` metric collected and reported
- [ ] `importCount` metric collected and reported
- [ ] UTF-8 encoding enforced
- [ ] BOM stripped before processing
- [ ] Only TypeScript files (`.ts`, `.tsx`) scanned
- [ ] Test files excluded from scanning (unless in root)

---

## Rule Implementation

### ✓ Layering Rule (Spec §6.1)

- [ ] Rule ID: `layering.forbid-imports`
- [ ] Deny edges evaluated from config
- [ ] Source layer determined from file path
- [ ] Target layer determined from resolved import
- [ ] Violation produces `error` severity finding
- [ ] Message format: `src/<layerPath> imports src/<layerPath> (<source>→<target> forbidden)`
- [ ] Tags include `layering`
- [ ] Location includes file path and line number (if available)

### ✓ Layer Statistics Rule (Spec §6.2)

- [ ] Rule ID: `layering.layer-stats`
- [ ] Always emitted (exactly one info finding)
- [ ] Severity: `info`
- [ ] Message format: `layers: domain(7 files), app(4 files), infra(2 files)`
- [ ] Layer order matches config declaration order
- [ ] File counts accurate for each layer
- [ ] Tags include `layering`

### ✓ Rule ID Format (Spec §5.1, §22 item 7)

- [ ] Format: `<domain>.<action>`
- [ ] Regex validation: `^[a-z]+\.[a-z0-9-]+$`
- [ ] Lowercase only
- [ ] Kebab-case for multi-word actions
- [ ] No underscores, no uppercase

### ✓ Severity Policy (Spec §5.2)

- [ ] `error`: Architectural violations (affects exit code)
- [ ] `warn`: Guidelines (advisory only, no exit code impact)
- [ ] `info`: Statistics (never affects exit code)
- [ ] Severity enum strictly enforced: `error | warn | info`

### ✓ Tags (Spec §8, §22 item 8)

- [ ] Canonical tags used: `arch`, `layering`, `ux`, `primary-action`
- [ ] Custom tags prefixed with `x-`
- [ ] Tags are lowercase, kebab-case
- [ ] Tag validation implemented
- [ ] No spaces or invalid characters in tags

---

## Output & Reporting

### ✓ Envelope Structure (Spec §9, §10)

- [ ] Version field: `"cda.findings.v1"`
- [ ] Tool name: `"cda-layering-poc"`
- [ ] Tool version present and accurate
- [ ] Meta section includes:
  - [ ] `root` (absolute path)
  - [ ] `generatedAt` (ISO 8601 timestamp)
  - [ ] `durationMs` (integer)
  - [ ] `fileCount` (integer)
  - [ ] `importCount` (integer, if applicable)
  - [ ] `scanMode`: `"regex"`
  - [ ] `configHash` (sha256 format)
  - [ ] `pathStyle`: `"posix"`
- [ ] Findings array (may be empty)
- [ ] Provenance section includes:
  - [ ] `toolDigest` (sha256 format)
  - [ ] `policy`: `"no-network"`

### ✓ Success Envelope (Spec §9)

- [ ] Structure matches schema
- [ ] All required fields present
- [ ] Stats finding always included
- [ ] Deterministic output

### ✓ Error Envelope (Spec §10)

- [ ] Error section includes:
  - [ ] `code` (string)
  - [ ] `message` (string)
  - [ ] `detail` (optional object)
- [ ] Error codes defined:
  - [ ] `CONFIG_INVALID` - Config validation failure
  - [ ] `SCHEMA_MISMATCH` - Schema validation failure
  - [ ] `RUNTIME_FAILURE` - Operational error
  - [ ] `INTERNAL_ERROR` - Unexpected exception
- [ ] Error envelope still includes meta and provenance
- [ ] No findings array in error envelope

### ✓ Human Output (Spec §12)

- [ ] Optional `--human` flag supported
- [ ] Human output goes to stderr
- [ ] JSON output always goes to stdout
- [ ] Human format includes summary of violations
- [ ] Human format readable and concise

### ✓ Debug Output (Spec §14, §22 item 13)

- [ ] `--debug` flag supported
- [ ] Debug output only emitted with flag
- [ ] Debug entries for unresolved imports
- [ ] Debug entries don't pollute normal output

---

## Determinism & Ordering

### ✓ Canonical Comparator (Spec §23.4)

- [ ] Comparator implemented in `src/core/sort.ts`
- [ ] Sort order:
  1. Severity (error < warn < info)
  2. Rule ID (lexicographic)
  3. Path (lexicographic)
  4. Line number (numeric, nulls treated as 0)
- [ ] No alternative comparators exist
- [ ] All sorting uses this single function
- [ ] Tests import and use canonical comparator

### ✓ General Determinism (Spec §15, §22 items 11, 15)

- [ ] Findings array sorted before output
- [ ] Layer order stable (config declaration order)
- [ ] No iteration over unsorted object keys
- [ ] No Set/Map iteration without explicit sorting
- [ ] Snapshot tests verify byte-for-byte consistency
- [ ] Tests run twice produce identical output

### ✓ toolDigest (Spec §23.5, §22 item 11)

- [ ] Algorithm implemented correctly:
  1. Collect `src/` and `schemas/` files
  2. Exclude tests and snapshots
  3. Sort paths lexicographically (POSIX)
  4. Read UTF-8, strip BOM
  5. Concatenate with `\n` separator
  6. SHA-256 hash
  7. Format: `sha256:<hex>`
- [ ] Digest stable across runs
- [ ] Digest updates when source changes
- [ ] Digest does NOT change for test-only changes

---

## Performance Requirements

### ✓ Performance Targets (Spec §16, §23.10)

- [ ] Sample project (<50 files) scans in <500ms
- [ ] Performance measured using `performance.now()`
- [ ] Baseline recorded for regression detection
- [ ] PR flagged if regression >25% without justification
- [ ] Path caching implemented for repeated lookups
- [ ] Realpath cost monitored (especially with symlinks)

### ✓ Performance Test (Spec §16)

- [ ] Test fixture with realistic file count
- [ ] Performance smoke test exists
- [ ] Test fails if threshold exceeded
- [ ] Test measures and logs duration

---

## Security & Safety

### ✓ Security Constraints (Spec §2, §23.6, §23.8)

- [ ] No network calls
- [ ] No dynamic `eval()` or code generation
- [ ] No spawning arbitrary subprocesses
- [ ] No plugin loading
- [ ] Only approved dependencies used:
  - [ ] TypeScript
  - [ ] Ajv (JSON schema validation)
  - [ ] YAML parser (js-yaml or similar)
  - [ ] Test framework (Vitest/Jest)
- [ ] No additional dependencies without justification

### ✓ Policy Declaration

- [ ] Provenance includes `"policy": "no-network"`
- [ ] Policy enforced in code (no network modules used)
- [ ] No external API calls

---

## Testing & Validation

### ✓ Test Coverage (Spec §23.9)

- [ ] Test files named `*.spec.ts`
- [ ] Fixtures in `test/fixtures/` with descriptive names
- [ ] Happy path tests for each feature
- [ ] Edge case tests:
  - [ ] Empty configs
  - [ ] Missing files
  - [ ] Invalid YAML
  - [ ] Invalid schema
  - [ ] Symlinks
  - [ ] Type-only imports
  - [ ] Unresolved imports
- [ ] Error case tests (config errors, runtime errors)
- [ ] Snapshot tests for envelope output

### ✓ Determinism Tests (Spec §23.4, §23.9)

- [ ] Test runs engine twice
- [ ] Compares JSON string equality
- [ ] Fails if outputs differ
- [ ] Runs in CI pipeline

### ✓ Schema Validation Tests

- [ ] Valid config passes validation
- [ ] Invalid config fails validation
- [ ] Valid envelope passes schema
- [ ] Error envelope passes schema
- [ ] Schema files themselves are valid

### ✓ Integration Tests

- [ ] CLI test with sample project
- [ ] Clean project (no violations)
- [ ] Project with violations
- [ ] Config error handling
- [ ] Exit code verification

---

## Documentation

### ✓ README (Spec §17)

- [ ] Installation instructions
- [ ] Usage examples
- [ ] Configuration guide
- [ ] Exit codes documented
- [ ] Output format explained
- [ ] Limitations section:
  - [ ] No AST parsing
  - [ ] Regex-based import detection
  - [ ] TypeScript only
  - [ ] Single-line imports only
  - [ ] No dynamic imports or re-exports
- [ ] Performance characteristics noted
- [ ] Version and changelog section

### ✓ CONTRIBUTING.md (This Bead)

- [ ] Development setup
- [ ] Testing requirements
- [ ] PR template
- [ ] Commit message format
- [ ] Rule ID policy
- [ ] Tag policy
- [ ] Determinism requirements
- [ ] toolDigest computation

### ✓ COMPLIANCE_CHECKLIST.md (This Bead)

- [ ] All spec requirements covered
- [ ] Organized by category
- [ ] Checkboxes for verification
- [ ] References to spec sections

### ✓ Inline Documentation

- [ ] Public APIs documented with JSDoc
- [ ] Complex algorithms explained
- [ ] Regex patterns commented
- [ ] Error codes documented

---

## Exit Codes

### ✓ Exit Code Policy (Spec §11, §22 item 14)

- [ ] Exit 0: No error findings
- [ ] Exit 1: One or more error findings
- [ ] Exit 2: Config/schema invalid
- [ ] Exit 3: Internal/runtime failure
- [ ] Exit code logic tested
- [ ] Human output doesn't affect exit code

---

## Limitations & Scope

### ✓ Explicit Limitations (Spec §21)

- [ ] Documented in README
- [ ] Import parsing: Single-line ES modules only
- [ ] No dynamic imports
- [ ] No re-exports
- [ ] TypeScript only (no multi-language)
- [ ] No AST parsing
- [ ] No plugin system
- [ ] No auto-fix
- [ ] No watch/diff mode

### ✓ Out of Scope (Do Not Implement)

- [ ] Naming rules
- [ ] File size rules
- [ ] UX/LUMA rules
- [ ] SARIF output
- [ ] HTML output
- [ ] Python/Go/Java parsing (stubs only)
- [ ] Plugin loading
- [ ] AST usage

---

## Pre-Release Checklist

### ✓ Final Validation

- [ ] All tests pass
- [ ] No TypeScript errors
- [ ] Determinism test passes
- [ ] Performance within threshold
- [ ] All schemas valid
- [ ] README complete
- [ ] CONTRIBUTING.md complete
- [ ] This checklist complete
- [ ] toolDigest stable and documented
- [ ] Sample project runs successfully
- [ ] Exit codes verified
- [ ] Error handling complete
- [ ] No scope creep

### ✓ Documentation Review

- [ ] All public APIs documented
- [ ] Examples working
- [ ] Limitations clearly stated
- [ ] Installation instructions tested
- [ ] Config examples valid

### ✓ Code Review

- [ ] No duplicate comparators
- [ ] Single source of truth for sorting
- [ ] Paths normalized consistently
- [ ] No hardcoded paths
- [ ] No platform-specific logic (or properly abstracted)
- [ ] Security constraints enforced

---

## Usage Notes

**For Developers:**
- Use this checklist during implementation
- Check off items as you implement features
- Reference spec sections for detailed requirements

**For Reviewers:**
- Use this checklist during code review
- Verify each item is satisfied
- Request changes if items are not met

**For Release:**
- Complete final validation section
- Ensure all items checked
- Document any intentional deviations

---

## Spec References

This checklist is derived from:
- Spec §1-3: Objectives and scope
- Spec §4-8: Configuration and rules
- Spec §9-12: Output and reporting
- Spec §13-16: Validation and performance
- Spec §17: Documentation
- Spec §21: Limitations
- Spec §22: Implementation checklist
- Spec §23: AI agent collaboration guidelines

For detailed requirements, always refer to the canonical specification: `SPEC_POC_TOOL.md`
