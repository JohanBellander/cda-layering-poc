# CDA Proof-of-Concept (PoC) Tool Specification

Date: 2025-11-04  
Status: Draft

## 1. Objective
Validate executable constraints replacing markdown governance by building a single CLI (`cda-layering-poc`) implementing ONLY the layering rule plus a synthetic informational statistics rule. Produce deterministic JSON findings and optional human-readable summary.

## 2. Scope (Included)
- Single CLI executable (layering only)
- Built-in layering rule (no external plugin loading)
- Synthetic info rule for layer statistics (`layering.layer-stats`)
- Config ingestion (`cda.config.yaml`)
- Regex-based import parsing (value + type-only imports)
- Deterministic findings output
 - Deterministic sort & path normalization contract
 - Extended telemetry & provenance fields

## 3. Excluded (Defer)
- UX/LUMA rules
- SARIF / HTML output
- Diff/changed-files mode
- AST-based complexity
- Plugin discovery

## 4. Directory Layout
```
layering-poc/
  package.json
  src/
    bin/cda-layering-poc.ts
    core/config.ts
    core/scan.ts
    core/rules/
      layering.ts
      layerStats.ts
    core/engine.ts
    core/report.ts
    types/
      finding.ts
      rule.ts
  cda.config.yaml
  sample/
    src/domain/order.ts
    src/app/ui/page.ts
    src/infra/db.ts
  schemas/
    config.schema.json
    finding.schema.json
    envelope.schema.json
  README.md
```

## 5. Config Format (Minimal)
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
reporting:
  human: false
```
## 5.1 Rule ID Convention
Format: `<domain>.<action>`

Domains (initial): `layering`, `fileSize`, `naming` (future: `luma`).  
Action: kebab-case semantic verb/noun (e.g. `forbid-imports`, `limit`, `pattern`).  
Regex: `^[a-z]+\.[a-z0-9-]+$`.

Examples:
- `layering.forbid-imports`
- `layering.layer-stats` (synthetic info rule)

## 5.2 Severity Policy
- `error`: Enforced architectural constraint violated → affects exit code.
- `warn`: Guideline deviation → advisory only, does not change exit code.
- `info`: Contextual advisory (counts, hints) → never impacts exit code.

Exit code mapping (see §11). Severity is an enum: `error | warn | info`.
```

## 6. Rules
### 6.1 Layering (`layering.forbid-imports`)
Input: TS files & parsed imports.  
Violation: If file layer + imported target layer matches any deny edge → error finding.  
Ignore: External packages, unresolved local target.
 Directionality Clarification: Imports are permitted only from "lower" layers upward according to deny list. Current deny list forbids upward domain→app and domain→infra as well as app→infra ensuring domain is independent and infra not referenced directly from higher layers. Revisit when introducing service abstractions.
 Rationale: `domain` is pure business logic; `app` orchestrates domain; `infra` contains technical adapters. Forcing `app -> infra` through abstraction boundaries (deny edge) reduces leaking infrastructure concerns into orchestration code.

### 6.2 Layer Statistics (`layering.layer-stats`)
Purpose: Provide a non-error finding to exercise multi-severity sorting and telemetry without adding another domain rule type.
Severity: `info`.
Message Example: `"layers: domain(7 files), app(4 files), infra(2 files)"`.
Tags: `["layering"]`.
Emitted only if `--human` OR always? Decision: ALWAYS emit (ensures determinism & multi-severity presence even on clean runs).

### 6.4 Multi-Language Adapter (Future)
The PoC is TypeScript-only. To become language agnostic, introduce a lightweight `LanguageAdapter` abstraction:
```ts
interface ImportEdge {
  sourcePath: string;
  targetRaw: string;
  line?: number;
  kind?: 'value' | 'type' | 'namespace' | 'package';
  resolvedPath?: string; // relative path if mapped to repository file
}

interface LanguageAdapter {
  id: string;              // 'typescript' | 'python' | 'go' | 'java'
  fileExtensions: string[];// ['.ts','.tsx'] etc.
  parseImports(content: string, filePath: string): ImportEdge[]; // regex or AST
  normalizeTarget(targetRaw: string, filePath: string, root: string): string | undefined; // map to relative path or undefined for external
}
```
Engine Flow (future): detect adapter by extension → parse imports → normalize targets → map target file to layer (if local) → evaluate deny edges.

Initial Target Languages (Phase 2–3): TypeScript (existing), Python, Go, Java. Rust/C# deferred until need.

Telemetry Extensions (when multi-language enabled):
- `languageCounts`: object mapping language → file count.
- `unresolvedImports`: number of import edges not resolved to local files.
- `multiLanguage`: boolean.

Unresolved targets produce debug entries: `"unresolved-import: <raw> in <file>"` when `--debug`.

### 6.5 Multi-Language Roadmap (Incremental)
| Phase | Goal | Techniques | Exit Trigger to Next |
|-------|------|-----------|----------------------|
| 1 (current) | TS-only layering + stats | Regex import scan | Desire for Python/Go support |
| 2 | Add Python adapter | Regex (`import`, `from x import y`), relative dot resolution | >2 languages needed |
| 3 | Add Go + Java adapters | Regex + simple path heuristics | Unresolved edge rate >5% |
| 4 | Improve resolution | Basic module path mapping (go.mod, package prefixes) | Need dynamic/re-export coverage |
| 5 | AST for accuracy | TS compiler API / swc; Python `ast`; JavaParser; Go `go list` | Frequent false negatives or governance gaps |
| 6 | Shared graph | Build cross-language dependency graph for cycle detection | Multi-language cycles required |

Limitations (multi-language future): dynamic imports, macros, reflection, runtime plugin loading are ignored until AST phase.

### 6.3 Shared Rule Contracts
Sorting Comparator (deterministic):
1. Severity rank (`error` > `warn` > `info`).
2. `ruleId` ascending lexicographically.
3. `location.path` ascending POSIX.
4. `location.line` ascending (missing line treated as 0).

Path Normalization:
- Resolve realpath, ensure inside `root`.
- Convert `\\` to `/`.
- Strip absolute root prefix → relative path.
- Preserve original absolute path only in debug (not in finding object).
Realpath Performance: Cache normalized realpaths to avoid repeated filesystem calls.

Tags (canonical set, may extend): `arch`, `layering`, `ux`, `primary-action`.
Tag Extension Policy: Custom tags MUST start with `x-` (e.g. `x-deprecation`, `x-legacy`). Non-prefixed unknown tags fail schema validation.
Overlapping Findings: No deduplication—each rule emits independently; sorting order ensures deterministic output.

## 7. Data Flow
1. Load config & validate (Ajv).
2. Collect file list (glob).
3. Parse imports (regex: `^\s*import\s+.*from\s+["'](.+?)["']`).
4. Map each file to layer.
5. Run rules sequentially.
6. Aggregate & sort findings.
7. Emit JSON envelope; optional human summary to stderr.
8. Exit code determined by presence of error-severity findings.
 9. Include telemetry & provenance meta fields.
10. Apply tag validation (canonical or `x-` prefix).

## 8. Output Examples
Layering violation:
```json
{
  "ruleId": "layering.forbid-imports",
  "severity": "error",
  "message": "src/domain/order.ts imports src/app/ui/page.ts (domain→app forbidden)",
  "location": { "path": "src/domain/order.ts", "line": 3 },
  "suggest": "Move orchestration code into app layer or inject interface.",
  "tags": ["arch","layering"]
}
```
Layer statistics (info):
```json
{
  "ruleId": "layering.layer-stats",
  "severity": "info",
  "message": "layers: domain(7 files), app(4 files), infra(2 files)",
  "tags": ["layering"]
}
```

## 9. Human Summary Sample
```
cda-layering-poc v0.1.0 (183ms)
Errors: 1  Warnings: 0  Info: 1

[ERROR] layering.forbid-imports
  src/domain/order.ts:3 imports src/app/ui/page.ts (domain→app forbidden)
  Suggest: Move orchestration code into app layer or inject interface.

[INFO] layering.layer-stats
  layers: domain(7 files), app(4 files), infra(2 files)
```

## 10. Non-Functional Requirements
| Category | Requirement |
|----------|-------------|
| Performance | Sample (<50 files) < 500ms cold run |
| Determinism | Repeat run → identical output |
| Portability | Windows/macOS/Linux path normalization |
| Reliability | Error envelope on config/runtime failures |
| Clarity | Human summary optional; JSON primary |
| Provenance | Include config hash & tool digest (digest may be placeholder in PoC) |
| Language Agnostic Path | Adapter design enables adding languages without altering core engine |

## 11. Acceptance & Exit Codes
- Run: `node dist/bin/cda-layering-poc.js --root sample --config cda.config.yaml` yields expected findings.
- Exit Codes:
  - `0`: No error-severity findings and no internal/runtime failure.
  - `1`: One or more `error` severity findings.
  - `2`: Config/schema invalid (`error.code=CONFIG_INVALID|SCHEMA_MISMATCH`).
  - `3`: Internal runtime failure (`error.code=INTERNAL_ERROR|RUNTIME_FAILURE`).
- JSON only on stdout unless `--human` specified.
- Deterministic output (byte-for-byte) across runs (sorting contract applied).
- Path normalization to POSIX for all `location.path`.
- Telemetry fields present (`fileCount`, `importCount`, `durationMs`, `pathStyle`, `configHash`).
 - UTF-8 encoding assumed; strip BOM before hashing/parsing.

## 12. Test Matrix (Layering-Focused)
| Test | Purpose | Expected |
|------|---------|----------|
| Layer violation | domain imports app | 1 error finding |
| No violations | clean project | exit 0, 1 info finding (stats) |
| Invalid config | missing layer key | exit 2 error envelope |
| External import | ignore layering | no error finding |
| Repeat run | determinism | identical JSON |
| Windows separators | path normalization | POSIX paths in findings |
| Dynamic import | omission documented | No finding + debug note |
| Type-only import violation | treat as dependency | Error finding if deny edge |
| Missing target | unresolved relative import | Debug note, no error finding |
| Cyclic layering | mutual forbidden imports | 2 error findings + 1 info stats |
| Symlinked path | canonical realpath | Normalized path in finding if violation |
| Outside root file | ignore behavior | Debug entry only (with --debug) |
| Stats finding presence | multi-severity | Info finding always present |
| Deterministic order | sorting tuple | Error(s) precede info stats |
| (Future) Multi-language Python file | Adapter picks up imports | Pending Phase 2 |
| (Future) Unresolved import edge | Surface debug entry | Pending Phase 2 |

## 13. Risks & Mitigations
| Risk | Impact | Mitigation |
|------|--------|-----------|
| Regex import limitations | Missed violations | Document syntax; AST later |
| Narrow rule diversity | Extensibility under-tested | Introduce second rule in Phase 2 (naming) |
| FS re-scan overhead | Slower runtime in multi-tool mode | Aggregator later shares file cache |
| Severity drift | Inconsistent CI gating | Central severity doc + schema enum |
| Symlink escape | Security issues | Realpath & containment enforcement |
| Path case variance (Windows) | Duplicate or missed matches | Lower-case compare; preserve original for display |
| Ambiguous type-only semantics | Confusion | Fixed policy: treat as dependency |
| Tag sprawl | Taxonomy drift | Canonical list + `x-` extensions |
| Realpath performance | Excess FS calls | Cache normalization map |
| Multi-language false positives | Incorrect layer violations | Start regex-only; document; move to AST on demand |
| Unresolved imports noise | Debug clutter | Aggregate unresolved count + threshold for AST upgrade |
| Adapter divergence | Inconsistent findings shape | Central `LanguageAdapter` contract + shared tests |

## 14. Stretch Goals
- `--format sarif`
- `--only <ruleId>` filter
- `--stats` (counts appended to envelope)
- Multi-language support (Python, Go, Java) via adapters
- AST parsing upgrade triggers

## 15. Future Path
1. Extract rules to separate plugin CLIs.
2. Introduce aggregator script.
3. Implement LUMA plugin (primary-action rule).
4. Add RepoContext for module execution.
5. Evaluate kernel only if multi-language or watch mode needed.
6. Introduce LanguageAdapter registry & cross-language graph (if needed).
7. AST upgrade for high-value languages.

## 16. Deliverables
- TypeScript source (layering + stats rule)
- Build script
- Sample project
- Schemas (config, finding, envelope)
- Test suite (Vitest/Jest)
- README (usage + examples)

## 17. README Outline
1. Overview
2. Install
3. Run Example
4. Configuration
5. Rules
6. Output Formats
7. Exit Codes
8. Limitations & Next Steps
9. Contributing

## 18. Out of Scope
- Auto-fix
- UX rules beyond primary-action
- Continuous watch mode
- CI integration scripts

---
## 19. Next Action
Implement layering rule + stats rule; validate deterministic envelope; defer naming/file-size to Phase 2.

## 20. JSON Envelope (Extended Fields)
```jsonc
// On success (no error object)
{
  "version": "cda.findings.v1",
  "tool": { "name": "cda-poc", "version": "0.1.0" },
  "meta": {
    "root": "./sample",
    "generatedAt": "2025-11-04T12:00:00Z",
    "durationMs": 183,
    "fileCount": 42,
    "importCount": 128,
    "scanMode": "regex",
    "configHash": "sha256:...",
    "pathStyle": "posix"
  },
  "provenance": { "toolDigest": "sha256:...", "policy": "no-network" },
  // policy includes execution constraints
  "findings": [],
  "debug": []
}
```

```jsonc
// On failure (config invalid)
{
  "version": "cda.findings.v1",
  "tool": { "name": "cda-poc", "version": "0.1.0" },
  "meta": { "root": "./sample", "generatedAt": "2025-11-04T12:00:00Z", "durationMs": 15, "configHash": "sha256:...", "pathStyle": "posix" },
  "error": { "code": "CONFIG_INVALID", "message": "Missing layer key 'app'" },
  "findings": [],
  "debug": ["config validation failed at rules.layering.deny[0].from"]
}
```
Debug Field Behavior: `debug` array included only when `--debug` flag is passed; omitted otherwise.

Error Codes:
| Code | Meaning |
|------|---------|
| CONFIG_INVALID | Config violates schema or required keys missing |
| SCHEMA_MISMATCH | Internal schema validation failure |
| RUNTIME_FAILURE | Non-config operational error (IO, permissions) |
| INTERNAL_ERROR | Unexpected engine exception |

## 21. Limitations (Explicit)
| Area | Limitation | Future Path |
|------|------------|-------------|
| Import Parsing | Only single-line ES module syntax; no dynamic/re-export | AST parser (TS Compiler API / swc) |
| Rule Diversity | Single architectural rule + synthetic info | Add naming + fileSize Phase 2 |
| Multi-Language | TypeScript only | Introduce parser adapters |
| Unresolved Imports | Not counted separately | Add telemetry field + adapter debug entries |
| Dynamic Imports | Ignored | AST + semantic resolution phase |
| Re-exports | Ignored | AST + symbol graph |
| Performance | Full scan each run | File graph cache + diff mode later |
| Symlinks | Realpath cost | Cache realpaths, monitor perf |
| Auto-fix | Not implemented | Optional codemod phase |
| Debug Noise | Potential output bloat | Emit only with `--debug` |
| Encoding | UTF-8 only | Reject or normalize others |

## 22. Implementation Checklist (Derived)
1. Compute `configHash` (raw bytes SHA-256).
2. Realpath & POSIX normalize all file paths (containment + caching).
3. Collect `fileCount` and `importCount` metrics.
4. Severity enum + rank mapping function.
5. Deterministic sort comparator.
6. Extended envelope builder (success & error + telemetry + provenance).
7. Rule ID validation regex.
8. Tags validation (canonical + `x-` prefix).
9. Import parsing (value & type-only) + unresolved tracking (debug).
10. Symlink resolution + root containment enforcement.
11. UTF-8 BOM stripping prior to hashing.
12. Stats rule generation (file count per layer) always emitted.
13. Debug flag conditional emission.
14. Error codes mapping & exit code logic.
15. (Future) Adapter interface & registry abstraction.
16. (Future) Telemetry extension: languageCounts, unresolvedImports.

## 23. AI Agent Collaboration Guidelines
Purpose: Enable a build agent ("Implementation Agent" e.g. Claude 4.5) and a review agent ("Review Agent" e.g. GPT-5) to work deterministically and avoid scope creep.

### 23.1 Roles
- Implementation Agent: Produces code, tests, docs strictly within PoC scope (layering + stats). May refactor for clarity but MUST preserve public contracts and schema.
- Review Agent: Verifies adherence to spec, determinism, performance, and security constraints; suggests minimal diffs.

### 23.2 Workflow
1. Implementation Agent creates feature branch per atomic unit (e.g. `feat/sort-comparator`, `feat/layering-rule`).
2. Each PR MUST include: summary, affected sections of spec (if any), test coverage list, before/after performance timing (if measurable), and envelope sample JSON.
3. Review Agent applies rubric (§23.7) and either Approves or requests targeted changes (no broad rewrites unless contract violated).
4. Merge only after green CI: typecheck, tests, determinism snapshot.

### 23.3 Required Artifacts per PR
- Code diff (minimal, single responsibility).
- Updated or new tests (happy path + 1–2 edge cases).
- Snapshot file for envelope output where applicable (`__snapshots__/layering.clean.json`).
- Performance log (simple timestamp + durationMs for sample project).
- toolDigest recomputation explanation if sources affecting digest changed.

### 23.4 Determinism Enforcement
- Provide canonical comparator implementation (no alternative forms):
```ts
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
- All tests referencing ordering should import this function; no duplicated comparators.
- Snapshot tests: run twice to assert identical output (byte-for-byte).

### 23.5 toolDigest Canonical Algorithm
Steps:
1. Collect source file paths under `src/` and `schemas/` excluding tests & snapshots.
2. Sort paths lexicographically POSIX style.
3. Read raw UTF-8 bytes (strip BOM if present).
4. Concatenate with single `\n` separator (do not append trailing newline if last file lacked one).
5. Hash using SHA-256; prefix with `sha256:`.
6. If schema changes, bump tool version and document change in README Changelog section.

### 23.6 Schema & Contract Changes Policy
Forbidden in PoC unless explicitly approved:
- Renaming top-level envelope keys.
- Changing severity enum values.
- Removing always-emitted stats finding.
Allowed with justification:
- Adding optional meta fields (MUST default deterministically).
- Adding debug entries gated behind `--debug`.

### 23.7 Review Rubric
The Review Agent evaluates PRs on:
1. Spec Adherence: No unauthorized scope expansion.
2. Determinism: Comparator used; snapshot stable.
3. Minimalism: Only required code for feature; no speculative abstractions.
4. Test Quality: Covers rule success & failure, at least one edge (e.g., symlink or type-only import).
5. Performance: Sample run under stated threshold (<500ms for <50 files).
6. Security/Policy: No network, no dynamic eval, no spawning arbitrary subprocesses.
7. Clarity: Public types documented or self-explanatory.

### 23.8 Guardrails for Implementation Agent
- Must not introduce plugin loading, AST parsing, or multi-language logic now.
- Use only Node.js built-ins and listed dependencies (Ajv + hashing library if needed). No network calls.
- All paths normalized through shared utility before use in findings.
- Errors must surface through standardized envelope with `error.code`.

### 23.9 Test Conventions
- File naming: `*.spec.ts`.
- Use isolated fixtures in `test/fixtures/` mirroring `sample/` layout.
- Snapshot naming: `layering.clean.json`, `layering.violation.json`.
- Determinism test: run engine twice, compare JSON string equality.

### 23.10 Performance Check Procedure
Simple measurement wrapper:
```ts
const start = performance.now();
await runEngine();
console.log('durationMs', Math.round(performance.now() - start));
```
Fail PR if regression >25% without justification.

### 23.11 Escalation Triggers
- Unresolved import false negatives >10% (after future adapter) → propose AST phase.
- toolDigest mismatch unexplained → block merge.
- Snapshot drift not tied to intentional change → investigate comparator or path normalization.

### 23.12 Changelog Requirement
Start `CHANGELOG.md` once first non-trivial contract change occurs; follow Keep a Changelog format (Added, Changed, Fixed). For PoC initial merge, changelog optional.

### 23.13 Multi-Language Stubs
If creating future adapter stubs, they MUST export only an empty adapter object with `id` and `fileExtensions`, plus TODO comment—no parsing logic.

### 23.14 AI Agent Commit Message Template
```
feat(layering): implement deny edge evaluation

Summary: Adds layering.forbid-imports rule execution over parsed import edges.
Spec Sections: 6.1, 23.4, 23.5
Tests: layering.violation, layering.no-violation
Performance: 187ms (sample 42 files)
Envelope Snapshot: updated layering.violation.json
```

### 23.15 Success Criteria for Full PoC Completion
- All checklist items (Section 22) implemented (except marked Future).
- Review rubric consistently passes for last 5 merged PRs.
- Determinism test green across 3 consecutive CI runs.
- README published with usage + limitations.

