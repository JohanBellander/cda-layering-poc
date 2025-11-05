# Contributing to CDA Layering PoC

Thank you for your interest in contributing to CDA Layering PoC! This document provides guidelines and requirements for contributing to the project.

## Table of Contents

- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Code Standards](#code-standards)
- [Testing Requirements](#testing-requirements)
- [Pull Request Process](#pull-request-process)
- [Commit Message Format](#commit-message-format)
- [Rule ID and Tag Policy](#rule-id-and-tag-policy)
- [Determinism Requirements](#determinism-requirements)
- [Tool Digest Computation](#tool-digest-computation)

## Getting Started

1. **Fork the repository** and clone your fork locally
2. **Install dependencies**: `npm install`
3. **Build the project**: `npm run build`
4. **Run tests**: `npm test`
5. **Create a feature branch**: `git checkout -b feat/your-feature-name`

## Development Workflow

### Branch Naming

Use descriptive branch names with prefixes:
- `feat/` - New features
- `fix/` - Bug fixes
- `refactor/` - Code refactoring
- `docs/` - Documentation updates
- `test/` - Test additions or modifications

Example: `feat/B21-contributing-guide`

### Before Submitting

1. **Run all tests**: `npm test`
2. **Check types**: `npm run typecheck` (if available)
3. **Verify determinism**: Run tests twice to ensure identical output
4. **Measure performance**: For changes affecting scan logic, measure duration

## Code Standards

### TypeScript Guidelines

- Use TypeScript strict mode
- Follow existing code style (use ESLint/Prettier if configured)
- Prefer explicit types over inference for public APIs
- Use functional programming patterns where appropriate
- Avoid mutation of shared state

### Scope Boundaries

This is a **proof-of-concept** tool with explicit scope limitations:

**In Scope:**
- TypeScript import parsing (regex-based)
- Layering rule enforcement
- Layer statistics reporting
- Deterministic JSON output
- Path normalization

**Out of Scope (Do Not Implement):**
- AST-based parsing
- Multi-language support (Python, Go, Java adapters are stubs only)
- Plugin loading system
- SARIF or HTML output formats
- Watch mode or diff mode
- Naming rules or file size rules
- Auto-fix capabilities

If you're unsure whether a feature is in scope, please open an issue for discussion first.

## Testing Requirements

### Test Coverage

Every contribution should include:

1. **Unit tests** for new functionality
2. **Happy path tests** demonstrating correct behavior
3. **Edge case tests** (at least 1-2):
   - Empty inputs
   - Boundary conditions
   - Error cases
4. **Snapshot tests** for envelope output changes

### Test File Naming

- Use `*.spec.ts` for test files
- Place fixtures in `test/fixtures/` with descriptive directory names
- Name snapshots descriptively: `layering.clean.json`, `layering.violation.json`

### Determinism Tests

For any change affecting output ordering or content:

```typescript
// Run engine twice and compare output
const result1 = await runEngine();
const result2 = await runEngine();
expect(JSON.stringify(result1)).toBe(JSON.stringify(result2));
```

## Pull Request Process

### PR Requirements

Every pull request MUST include:

1. **Summary**: Brief description of changes (1-3 sentences)
2. **Spec Sections**: Reference to relevant specification sections (if applicable)
3. **Tests Added**: List of new test cases
4. **Performance**: Timing measurement for sample dataset
   - Format: `durationMs: 187 (baseline: 165, delta: +13%)`
   - Flag if regression exceeds 25%
5. **Envelope Snapshots**: Updated or new snapshot files
6. **toolDigest**: Explanation if digest changed

### PR Template

```markdown
## Summary
[Brief description of changes]

## Spec Sections
[References to specification sections, e.g., §6.1, §23.4]

## Tests Added
- [ ] Happy path test
- [ ] Edge case 1: [description]
- [ ] Edge case 2: [description]
- [ ] Snapshot test (if applicable)

## Performance
- Duration: [X]ms
- Baseline: [Y]ms
- Delta: [±Z%]
- [Notes if regression > 25%]

## Envelope Snapshots
- [ ] Updated: [file names]
- [ ] New: [file names]

## toolDigest
- Previous: sha256:[old-hash]
- Current: sha256:[new-hash]
- Reason for change: [explanation or "no change"]

## Checklist
- [ ] Tests pass locally
- [ ] Determinism verified (ran tests twice)
- [ ] No scope creep (within PoC boundaries)
- [ ] Follows code standards
- [ ] Documentation updated (if needed)
```

### Review Process

1. Automated CI checks must pass (tests, type checking)
2. Code review by maintainer(s)
3. Address feedback with minimal, targeted changes
4. Approval and merge

## Commit Message Format

Follow the conventional commit format:

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Type

- `feat`: New feature
- `fix`: Bug fix
- `refactor`: Code refactoring (no behavior change)
- `test`: Adding or updating tests
- `docs`: Documentation only
- `chore`: Maintenance tasks (dependencies, tooling)
- `perf`: Performance improvement

### Scope

Use component names:
- `layering`: Layering rule logic
- `config`: Configuration handling
- `scan`: File scanning logic
- `report`: Output generation
- `digest`: Digest computation
- `sort`: Finding sorting
- `cli`: Command-line interface

### Subject

- Use imperative mood ("implement" not "implemented")
- No period at the end
- Maximum 72 characters

### Body

- Explain what and why, not how
- Reference spec sections if applicable
- Include performance notes if relevant

### Footer

- Reference issues: `Closes #123`
- Breaking changes: `BREAKING CHANGE: description`

### Example

```
feat(layering): implement deny edge evaluation

Summary: Adds layering.forbid-imports rule execution over parsed import edges.
Spec Sections: §6.1, §23.4, §23.5
Tests: layering.violation, layering.no-violation
Performance: 187ms (sample 42 files, baseline 165ms, +13%)
Envelope Snapshot: updated layering.violation.json
toolDigest: sha256:abc123... (added layering evaluation logic)
```

## Rule ID and Tag Policy

### Rule ID Format

Rule IDs MUST follow this format:

```
<domain>.<action>
```

**Regex**: `^[a-z]+\.[a-z0-9-]+$`

**Examples:**
- `layering.forbid-imports` ✓
- `layering.layer-stats` ✓
- `fileSize.limit` ✓ (future)
- `naming.pattern` ✓ (future)

**Invalid:**
- `LAYERING.forbid` ✗ (uppercase)
- `layering` ✗ (missing action)
- `layering.forbid_imports` ✗ (underscore not allowed)
- `layering.ForbidImports` ✗ (camelCase not allowed)

### Tag Policy

**Canonical Tags:**
- `arch` - Architecture-related rules
- `layering` - Layer dependency rules
- `ux` - User experience rules
- `primary-action` - Primary action markers

**Custom Tags:**
- Must start with `x-` prefix
- Examples: `x-internal`, `x-experimental`

**Rules:**
1. Use canonical tags when applicable
2. Add custom tags only when necessary
3. Tags must be lowercase, kebab-case
4. No spaces or special characters except hyphens

## Determinism Requirements

### Critical: Use Canonical Comparator

**ALWAYS** use the canonical comparator function for finding sorts:

```typescript
const severityRank: Record<string, number> = { error: 0, warn: 1, info: 2 };

export function compareFindings(a: Finding, b: Finding) {
  const r = severityRank[a.severity] - severityRank[b.severity];
  if (r !== 0) return r;
  if (a.ruleId !== b.ruleId) return a.ruleId < b.ruleId ? -1 : 1;
  if (a.location.path !== b.location.path) return a.location.path < b.location.path ? -1 : 1;
  const lineA = a.location.line ?? 0;
  const lineB = b.location.line ?? 0;
  return lineA - lineB;
}
```

**Rules:**
1. Import this function from `src/core/sort.ts`
2. NEVER duplicate this logic elsewhere
3. NEVER create alternative comparators
4. All tests must use this same comparator

### Additional Determinism Rules

1. **Path Normalization**: Always normalize paths to POSIX format (`/`) before output
2. **Stable Layer Order**: Preserve config declaration order in stats output
3. **Sorted Collections**: Explicitly sort any array/set before iteration if order matters
4. **No Object Key Iteration**: Convert to array and sort before iterating object keys

### Verification

Run tests twice and compare outputs:

```bash
npm test > out1.txt
npm test > out2.txt
diff out1.txt out2.txt  # Should be empty
```

Or use snapshot tests that will catch non-deterministic output.

## Tool Digest Computation

The `toolDigest` field provides cryptographic verification of the tool's source code.

### Algorithm

1. **Collect Files**: Include all source files under `src/` and `schemas/`
2. **Exclude**: Tests (`*.spec.ts`), snapshots (`__snapshots__/`)
3. **Sort Paths**: Lexicographically in POSIX format
4. **Read Files**: UTF-8 encoding, strip BOM if present
5. **Concatenate**: Join with single `\n` separator (no trailing newline)
6. **Hash**: SHA-256 → `sha256:<hex>`

### When to Update

Update `toolDigest` when:
- Any source file under `src/` changes
- Any schema file changes
- New source files are added
- Source files are removed or renamed

**Do NOT** update for:
- Test file changes
- Documentation changes
- Configuration changes

### Implementation Reference

See `src/core/digest.ts` for the canonical implementation.

### In Pull Requests

If your PR changes source files:
1. Note the old and new digest in PR description
2. Explain what changed (e.g., "added layering rule logic")
3. Verify digest is deterministic by computing it multiple times

## Questions?

If you have questions about contributing:

1. Check the [Specification](./SPEC_POC_TOOL.md) for technical details
2. Review existing issues and pull requests
3. Open a new issue for discussion

Thank you for contributing to CDA Layering PoC!
