# CDA Layering PoC – Bead-Based Implementation Plan

Date: 2025-11-04
Status: Planning
Reference Spec: `SPEC_POC_TOOL.md` (sections cited inline). Status tracking is external (Beads system) — this file intentionally omits live status.

## Guiding Principles

## Bead Lifecycle
## Bead Lifecycle (External Status)
1. Planner: Author/prepare bead in external system (Pending or Ready).
2. Implementor: Select lowest-ID Ready/Pending bead externally; mark In Progress.
3. Implement: Code + tests + docs (if needed) in `feat/<bead-id>-<slug>`.
4. Self-Verify: Run tests + determinism + performance.
5. Produce PR Artifacts: Description, snapshots, timing, toolDigest delta if any.
6. Review: Apply rubric (Spec §23.7); focused changes only.
7. Merge: Green CI (typecheck, tests, determinism). Mark bead Merged externally. Update CHANGELOG only on contract change (§23.12).

## Bead Metadata Template
## Dependency Graph (Conceptual Order)
B00 → B01 → B02 → B03 → B04 → (B05,B06) → B07 → B08 → B09 → B10 → B11 → B12 → B13 → B14 → B15 → B16 → B17 → B18 → B19 → B20 → B21 → B22
|-------|-------------|
| ID | Sequential bead number (B00, B01, …) |
## Completion Criteria
- All beads B00–B22 show Merged in external Beads system.
- README finalized.
- Determinism verified across multiple consecutive CI runs.
- toolDigest stable barring intentional changes.
| Acceptance Criteria | Objective, testable outcomes |
| Review Checklist | Targeted checks prior to approval |
| Risk | Low / Medium / High with short note |
| Out-of-Scope | Explicit exclusions to prevent creep |

## Dependency Graph (High-Level)
B00 → B01 → B02 → B03 → B04 → (B05,B06) → B07 → B08 → B09 → B10 → B11 → B12 → B13 → B14 → B15 → B16 → B17 → B18 → B19 → B20 → B21 → B22

## Beads

### B00 Scaffold Repository
- Spec Refs: §4, §16, §22 items 1–2 (foundation implied)
- Dependencies: None
- Deliverables: `package.json`, `tsconfig.json`, `.gitignore`, initial folder skeleton (`src/`, `schemas/`, `sample/`, `test/`), placeholder README header.
- Acceptance Criteria:
  - `npm run build` compiles (empty pass).
  - Directory layout matches spec §4 (empty files ok).
  - No lint/type errors.
- Review Checklist:
  - No extra libs beyond TypeScript + test framework.
  - Paths match PoC layout.
- Risk: Low.
- Out-of-Scope: Rule logic, adapter parsing.

### B01 Define JSON Schemas
- Spec Refs: §§5, 5.2, 6.3, 20, 22 (item 2)
- Dependencies: B00
- Deliverables: `schemas/config.schema.json`, `schemas/finding.schema.json`, `schemas/envelope.schema.json`.
- Acceptance Criteria:
  - Schemas validate example objects shown in §§8 & 20.
  - Rule ID regex enforced: `^[a-z]+\.[a-z0-9-]+$`.
  - Canonical tags enforced + `x-` prefix rule.
- Review Checklist:
  - No additional properties unless explicitly allowed.
  - Severity enum exact.
- Risk: Medium (schema drift potential).
- Out-of-Scope: Multi-language fields.

### B02 Config Loader
- Spec Refs: §§5, 7 (step 1), 22 (items 1,11)
- Dependencies: B01
- Deliverables: `src/core/config.ts` + tests.
- Acceptance Criteria:
  - Reads YAML, strips BOM, produces `configHash` (sha256: prefix).
  - Invalid config → error envelope (code `CONFIG_INVALID`).
  - Test: missing layer key triggers exit code 2.
- Review Checklist:
  - Hash stable across runs.
  - Clear error messages in envelope.
- Risk: Medium (edge case handling).
- Out-of-Scope: Adapter resolution.

### B03 Path Normalization Utility
- Spec Refs: §6.3 (Path Normalization), §7 step 2, §22 item 2
- Dependencies: B02
- Deliverables: `src/core/path.ts` + tests (symlink + Windows simulated path string).
- Acceptance Criteria:
  - Converts `\` → `/`.
  - Strips root prefix, ensures containment.
  - Caches realpaths (test: repeated call faster or single resolution count mocked).
- Review Checklist:
  - Outside root path ignored (debug only placeholder).
  - Symlink resolved.
- Risk: Medium.
- Out-of-Scope: Multi-root support.

### B04 File Discovery + Telemetry Baseline
- Spec Refs: §§7 steps 2–3, 10 performance, 20 meta fields
- Dependencies: B03
- Deliverables: `src/core/scan.ts` + tests.
- Acceptance Criteria:
  - Gathers `.ts`/`.tsx` files under root.
  - Reports `fileCount` baseline.
  - Performance test within threshold (<200ms on sample set ideally).
- Review Checklist:
  - Ignores non-TS files.
  - Deterministic ordering of file list.
- Risk: Low.
- Out-of-Scope: Language adapters beyond TS.

### B05 Finding & Rule Type Definitions
- Spec Refs: §§5.2, 6.3, 8, 20, 23.4
- Dependencies: B04
- Deliverables: `src/types/finding.ts`, `src/types/rule.ts` + type tests.
- Acceptance Criteria:
  - Strong types for `Finding`, `RuleId`, `Severity` (`error|warn|info`).
  - Builder rejects invalid tags/ruleId.
- Review Checklist:
  - No extraneous interfaces.
  - Severity ordering accessible.
- Risk: Low.
- Out-of-Scope: Emitting findings.

### B06 Severity & Sorting Comparator
- Spec Refs: §6.3 sorting, §23.4 comparator
- Dependencies: B05
- Deliverables: `src/core/sort.ts` + snapshot test verifying order.
- Acceptance Criteria:
  - Comparator matches canonical implementation.
  - Sort is stable (two passes identical).
- Review Checklist:
  - No duplicate comparator logic.
  - Test covers severity tie + path tie + line tie.
- Risk: Low.
- Out-of-Scope: Integration with engine.

### B07 TypeScript Import Parser
- Spec Refs: §§6.1, 7 step 3, 22 item 9
- Dependencies: B06
- Deliverables: `src/core/imports.ts` + tests.
- Acceptance Criteria:
  - Parses value & type-only imports via regex.
  - External packages ignored (no layer mapping).
  - Counts `importCount`.
- Review Checklist:
  - Handles quotes single/double.
  - Skips dynamic import (documented).
- Risk: Medium (regex correctness).
- Out-of-Scope: AST parsing.

### B08 Layer Mapping Logic
- Spec Refs: §§5, 6.1 (layer references)
- Dependencies: B07
- Deliverables: `src/core/layers.ts` + tests.
- Acceptance Criteria:
  - Maps file path → layer key if under configured prefix.
  - Unassigned paths handled (if any) with debug (optional future).
- Review Checklist:
  - Prefix matching deterministic.
  - No overlap ambiguity.
- Risk: Low.
- Out-of-Scope: Multiple layers per file.

### B09 Layering Rule Engine
- Spec Refs: §6.1, §7 steps 4–5
- Dependencies: B08
- Deliverables: `src/core/rules/layering.ts` + violation tests (deny edges).
- Acceptance Criteria:
  - Emits error finding on forbidden `from→to` layer import.
  - Suggest message matches spec example.
  - Cyclic forbidden imports produce two findings.
- Review Checklist:
  - Deny edges exact; no false positives for external packages.
  - Line number captured if available.
- Risk: Medium.
- Out-of-Scope: Warning severity (not needed yet).

### B10 Stats Rule Implementation
- Spec Refs: §6.2, §22 item 12
- Dependencies: B09
- Deliverables: `src/core/rules/layerStats.ts` + tests.
- Acceptance Criteria:
  - Always emits single info finding with counts (even on violations).
  - Deterministic message ordering `domain, app, infra` lexicographically or config order (choose & document).
- Review Checklist:
  - Emitted exactly once.
  - Stable wording.
- Risk: Low.
- Out-of-Scope: Additional stats.

### B11 Envelope Builder
- Spec Refs: §§7 steps 6–9, 20
- Dependencies: B10
- Deliverables: `src/core/report.ts` + tests.
- Acceptance Criteria:
  - Constructs JSON envelope; `findings` sorted via comparator.
  - Includes meta fields & provenance stub.
  - Debug omitted unless flag set.
- Review Checklist:
  - Field names exact.
  - Version `cda.findings.v1`.
- Risk: Medium (field correctness).
- Out-of-Scope: SARIF format.

### B12 CLI Entrypoint
- Spec Refs: §§1, 7 overall flow, 11 exit usage
- Dependencies: B11
- Deliverables: `src/bin/cda-layering-poc.ts` + integration tests.
- Acceptance Criteria:
  - Flags: `--root`, `--config`, `--human`, `--debug`.
  - Human output prints summary to stderr (JSON to stdout).
- Review Checklist:
  - Exit codes mapped correctly.
  - No extraneous CLI options.
- Risk: Medium.
- Out-of-Scope: `--format` variants.

### B13 Exit Code Logic & Error Handling Integration
- Spec Refs: §§11, 20 error envelope
- Dependencies: B12
- Deliverables: Adjust CLI & error tests.
- Acceptance Criteria:
  - Config invalid → exit 2.
  - Error findings → exit 1.
  - Internal thrown error simulated → exit 3 with envelope.
- Review Checklist:
  - Distinguish runtime vs config errors.
- Risk: Medium.
- Out-of-Scope: Advanced error categories.

### B14 Tag Validation Module
- Spec Refs: §§6.3 Tags, 5.1 rule id synergy
- Dependencies: B13
- Deliverables: `src/core/tags.ts` + tests.
- Acceptance Criteria:
  - Reject non-canonical tags without `x-` prefix.
  - Accept `x-*` custom tags.
- Review Checklist:
  - Schema alignment (consistent with B01).
- Risk: Low.
- Out-of-Scope: Tag migration tooling.

### B15 Determinism & Snapshot Tests
- Spec Refs: §§10 Determinism, §23.4
- Dependencies: B14
- Deliverables: `test/determinism.spec.ts`, snapshot files.
- Acceptance Criteria:
  - Two sequential runs identical (string compare JSON).
  - Sorting test covers tie scenarios.
- Review Checklist:
  - Single comparator import.
  - Snapshots stable.
- Risk: Medium.
- Out-of-Scope: Randomized fuzz.

### B16 Path Normalization Edge Tests
- Spec Refs: §6.3 Path Normalization
- Dependencies: B15
- Deliverables: `test/path-normalization.spec.ts`.
- Acceptance Criteria:
  - Windows-style input normalized.
  - Symlink canonicalization verified (mock or actual temp dir).
  - Outside root file ignored & (debug when flag set).
- Review Checklist:
  - No platform-specific brittle assumptions.
- Risk: Medium.
- Out-of-Scope: Case-insensitive FS complexities beyond test simulation.

### B17 Performance Smoke Harness
- Spec Refs: §10 Performance
- Dependencies: B16
- Deliverables: `test/perf-smoke.spec.ts`.
- Acceptance Criteria:
  - Sample dataset run <500ms.
  - Logs baseline for README.
- Review Checklist:
  - Avoid flaky timing (allow margin).
- Risk: Low.
- Out-of-Scope: Bench under heavy load.

### B18 Provenance toolDigest Implementation
- Spec Refs: §20 provenance, §23.5
- Dependencies: B17
- Deliverables: `src/core/digest.ts` + tests.
- Acceptance Criteria:
  - Deterministic digest of source + schema files.
  - Change in a source file alters digest; snapshot updated.
- Review Checklist:
  - No inclusion of test files.
  - BOM stripping honored.
- Risk: Medium.
- Out-of-Scope: Multi-language digest enhancements.

### B19 README Full Draft
- Spec Refs: §17 outline, §23.12 changelog trigger
- Dependencies: B18
- Deliverables: `README.md` enriched.
- Acceptance Criteria:
  - Sections 1–9 present.
  - Usage example matches actual CLI output.
- Review Checklist:
  - No undocumented flags.
- Risk: Low.
- Out-of-Scope: Extensive tutorials.

### B20 Future Adapter Stubs
- Spec Refs: §§6.4, 6.5, §23.13
- Dependencies: B19
- Deliverables: `src/core/adapters/pythonAdapter.ts`, `goAdapter.ts`, `javaAdapter.ts` (TODO comments only).
- Acceptance Criteria:
  - Export object with `id`, `fileExtensions` only.
  - No parsing code, no tests beyond existence.
- Review Checklist:
  - No accidental runtime registration.
- Risk: Low.
- Out-of-Scope: Actual multi-language logic.

### B21 CONTRIBUTING & Compliance Checklist
- Spec Refs: §22 (compliance), §23 workflow
- Dependencies: B20
- Deliverables: `CONTRIBUTING.md`, `COMPLIANCE_CHECKLIST.md`.
- Acceptance Criteria:
  - Lists ruleId regex, tag policy, determinism, toolDigest steps.
  - Provides PR template referencing commit message format.
- Review Checklist:
  - Consistent with schema & README.
- Risk: Low.
- Out-of-Scope: External governance frameworks.

### B22 Final Polish & Release Prep
- Spec Refs: Entire spec consolidation
- Dependencies: B21
- Deliverables: Version bump, final envelope sample, optional initial `CHANGELOG.md` if any contract changed.
- Acceptance Criteria:
  - All planned beads merged.
  - CI green, determinism test passes thrice.
  - toolDigest recorded in README.
- Review Checklist:
  - No lingering TODOs in production code.
  - Stats finding always emitted.
- Risk: Medium (integration alignment).
- Out-of-Scope: SARIF, multi-language activation.

## Review Agent Unified Checklist (Per PR)
1. Scope matches bead definition only.
2. All tests pass and new tests added where needed.
3. Comparator not duplicated.
4. Envelope unchanged except intended fields.
5. Performance not regressed (>25% threshold).
6. No network/subprocess/eval usage.
7. toolDigest updated if required.
8. README or spec adjustments only if explicitly referenced.

## Test Strategy Summary
- Unit: Each core module bead introduces its own spec tests.
- Integration: CLI (B12/B13) verifying exit codes and combined rules.
- Snapshot: Findings ordering & envelope stability (B15 onward).
- Performance: Single smoke test (B17) flagged but not gating build except regression threshold.

## Risk Register (Dynamic)
| Area | Potential Issue | Mitigation Bead |
|------|-----------------|-----------------|
| Path normalization | Platform inconsistencies | B16 targeted tests |
| Regex imports | Miss dynamic/re-export | Document until adapter/AST phase |
| Determinism | Hidden nondeterministic iteration | Central comparator (B06) + snapshot tests (B15) |
| Digest | File inclusion drift | Canonical list & test (B18) |

## PR Description Template
```
Bead: B09 Layering Rule Engine
Spec Sections: 6.1, 7, 22
Summary: Implements deny edge evaluation for imports, emitting error findings.
Tests Added: layering.violation, layering.cycle, layering.external-ignore
Performance: 195ms sample (baseline 180ms, +15ms / +8%) OK (<25%)
Envelope Snapshot: layering.violation.json updated
Digest: Changed (added layering.ts)
``` 

## Completion Criteria
- All beads B00–B22 merged.
- README finalized.
- Determinism verified across multiple consecutive CI runs.
- toolDigest stable barring intentional changes.

---
End of implementation plan.
