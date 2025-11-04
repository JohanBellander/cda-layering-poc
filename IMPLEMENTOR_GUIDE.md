# Implementor Guide (CDA Layering PoC)

## 1. Purpose
Consult the external Beads system canonical AGENTS documentation for bead & role semantics. This guide provides implementor-specific execution details only and does not redefine bead states or selection rules.

## 2. Core Constraints
- Scope limited to PoC features (Spec §§1–3, 6.1, 6.2, 6.3, 22).
- No plugin loading, multi-language parsing, AST usage (Spec §23.8).
- Always emit stats finding (`layering.layer-stats`).
- Deterministic ordering via shared comparator.
- Security: no network, no dynamic eval, no spawning arbitrary subprocesses.

## 3. Environment
- OS: Windows (POSIX path normalization required for output).
- Node.js target: 20.x (specify exact version in README after B00).
- Allowed dependencies: typescript, ajv, (optional) yaml parser or simple custom loader, test framework (Vitest or Jest). Avoid adding more.

## 4. Bead Execution Steps
1. Read IMPLEMENTATION_PLAN.md bead definition.
2. Create branch `feat/B##-slug`.
3. Implement minimal code.
4. Add tests (unit + edge cases per bead acceptance).
5. Run determinism check (if sorting/envelope impacted).
6. Record performance timing (if applicable) with sample dataset.
7. Prepare PR description using template.
8. Provide envelope snapshots.
9. Await reviewer feedback; apply minimal changes.

### 4.1 Automatic Next-Bead Selection (External Beads System)
Source of truth: External Beads system service (remote registry or API) — not a local markdown file.

Algorithm:
```text
1. Query beads list (ordered by ID) via external system.
2. Select first bead with status ∈ {Pending, Ready}.
3. Mark it In Progress immediately through system action/API.
4. Implement per Sections 4 & 17 of this guide.
5. After PR merge, update status to Merged in external system.
6. If blocked, set status Blocked (include short reason), then repeat from step 1.
```

Selection Determinism:
- Always choose the lowest ID among Ready/Pending.
- Skip only if status is Blocked.

Failure Policy:
- Test failures: remain In Progress until resolved.
- Spec mismatch: revert changes, set Blocked with reason, notify planner.

Optional Automation:
- A future `scripts/next-bead.ts` could call the external API and return next bead metadata (ID, title, spec refs).


## 5. File Layout Expectations (Spec §4)
```
layering-poc/
  src/
    bin/
    core/
    types/
  schemas/
  sample/
  test/
```
Do not reorganize top-level folders.

## 6. Comparator (Canonical) (Spec §23.4)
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
Never duplicate this logic elsewhere.

## 7. toolDigest Algorithm (Spec §23.5)
1. Gather source + schema files (exclude tests, snapshots).
2. Sort POSIX paths lexicographically.
3. Read UTF-8 (strip BOM).
4. Concatenate with single `\n` separators.
5. SHA-256 → `sha256:<hex>`.
6. Update when any included file changes.

## 8. Config Loader Requirements (Spec §§5,7,22)
- YAML parse; compute `configHash`.
- On invalid config → error envelope (`CONFIG_INVALID`) + exit 2.
- Missing layer mapping triggers error as per schema.

## 9. Path Normalization Rules (Spec §6.3)
- Realpath; enforce containment under `--root`.
- Convert backslashes to `/`.
- Strip root prefix → relative path.
- Cache results.

## 10. Import Parsing (Spec §6.1, §22 item 9)
Regex coverage:
- `import ... from "x"`
- `import type { ... } from "x"`
Ignore dynamic imports and re-exports (documented limitation).

## 11. Layering Rule Logic Summary
For each import edge:
- Determine source layer & resolved target layer.
- If (source→target) matches any deny pair → emit error finding.
- Message format: `src/<layerPath> imports src/<layerPath> (<source>→<target> forbidden)`.

## 12. Stats Rule Requirements
- Always emit exactly one info finding.
- Order of layers: config declaration order (stable).
- Format: `layers: domain(7 files), app(4 files), infra(2 files)`.

## 13. Tags & Rule IDs
- ruleId regex: `^[a-z]+\.[a-z0-9-]+$`.
- Canonical tags: `arch`, `layering`, `ux`, `primary-action`.
- Custom tags must start with `x-`.

## 14. Exit Codes (Spec §11)
- 0: No error findings.
- 1: One+ error findings.
- 2: Config/schema invalid.
- 3: Internal/runtime failure.

## 15. Determinism Checklist
- Use single comparator.
- Sort findings before envelope.
- Ensure stable layer order for stats message.
- Remove any iteration over plain object keys that might vary—explicitly sort.

## 16. Performance Measurement
```
$node script (or test harness) capturing performance.now()
Goal: <500ms sample (<50 files)
```
If >25% regression vs previous bead baseline → flag in PR.

## 17. PR Description Template
```
Bead: B## <Title>
Spec Sections: <refs>
Summary: <1–3 sentences>
Tests Added: <list>
Performance: <durationMs> baseline <prevMs> delta <pct>
Envelope Snapshots: <files>
Digest: <old> -> <new>
Scope Confirmation: No AST, multi-language, plugins.
```

## 18. Common Pitfalls & Avoidance
| Pitfall | Avoidance |
|---------|-----------|
| Re-implement comparator | Import from single source file |
| Unsorted layer list | Preserve config iteration order |
| Hidden nondeterminism via Set iteration | Convert to array & sort before use |
| Expanding scope (adding naming rule) | Defer; note in README roadmap only |
| Lack of error envelope on invalid config | Add try/catch + error builder early |

## 19. Out-of-Scope (Do Not Implement)
- naming/fileSize rules
- Python/Go/Java adapters
- AST parsing
- SARIF/HTML output
- Watch/diff mode

## 20. Completion Definition (For Final Bead)
- All acceptance criteria matched.
- Determinism and performance thresholds satisfied.
- README sections populated (Spec §17).
- toolDigest stable after last bead.
 - All beads marked `Merged` in external Beads system.

---
Proceed to B00 once this guide is acknowledged.
