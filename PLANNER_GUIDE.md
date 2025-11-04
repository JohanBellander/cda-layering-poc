# Planner Guide (CDA Layering PoC)
Consult the external Beads system AGENTS documentation first (canonical bead workflow). This guide adds planning-specific practices only.

# Planner Guide (CDA Layering PoC)

## 1. Purpose
## 9. Dependency & Status Maintenance
- Ensure each new bead lists prior beads explicitly in external system metadata.
- No circular dependencies between beads.
- If reordering needed, issue a "Reorder Notice" entry in external system (or README note) documenting justification.
## 13. Planner → Implementor Handoff Checklist
- Bead template fully populated.
- Status set to Ready in external system (or left Pending if strict linear picking desired).
- No ambiguous phrasing (“should”, “roughly”, “maybe”).
- All tests named with intent.
- Clear Out-of-Scope list.
- Risk level assigned.
- Performance expectation or “n/a”.
## 16. Bead Closure Definition
A bead is done when:
- All acceptance criteria met.
- Tests added & green.
- PR merged with reviewer approval.
- toolDigest updated (if necessary).
- Status marked Merged in external Beads system.
- Implementation plan updated if sequence changed (optional).
## 22. Planner Sign-Off for PoC Completion
- All beads show Merged status in external system (B00–final).
- No pending high-risk change requests.
- README finalized; CHANGELOG started if contract changes occurred.
- Future-phase items catalogued separately.
# Planner Guide (CDA Layering PoC)

## 1. Purpose
Enable a dedicated planning agent to author, refine, and sequence beads (incremental implementation units) that respect PoC scope, maintain determinism, and minimize rework.

## 2. Planning Principles
- Decompose into smallest value increments that end in a green build.
- Avoid overlapping responsibility across beads.
- Front-load contract & schema decisions; delay optional ergonomics.
- Every bead must have objective acceptance criteria.
- Produce ZERO ambiguous language – each criterion is testable.

## 3. Inputs Required by Planner
| Input | Source | Purpose |
|-------|--------|---------|
| Spec (`SPEC_POC_TOOL.md`) | Repository | Canonical contracts & scope limits |
| System Overview (`SPEC_SYSTEM_OVERVIEW.md`) | Repository | Architectural rationale & future roadmap |
| Implementation Plan (`IMPLEMENTATION_PLAN.md`) | Repository | Existing bead sequence (initial baseline) |
| Guides (Implementor/Reviewer) | Repository | Downstream workflow constraints |
| Current repo tree | FS | Detect already implemented artifacts |
| Performance baseline (latest) | Implementor reports | Gate regression risk |
| toolDigest (latest) | Last merged PR | Detect contract-impact changes |

## 4. Bead Authoring Template (Canonical)
```
Bead ID: B##
Title: <imperative verb + object>
Spec Refs: <section numbers>
Dependencies: <prior beads>
Scope: <strict in-scope statement>
Out-of-Scope: <explicit exclusions>
Acceptance Criteria:
  - <bullet 1>
  - <bullet 2>
Tests Required:
  - <test name + purpose>
Artifacts:
  - <files to add/modify>
Risk: Low|Medium|High (<short reason>)
Performance Expectation: <ms baseline or n/a>
Rollback Considerations: <if failure what reverts cleanly>
```

## 5. Bead Sizing Heuristics
| Situation | Action |
|-----------|--------|
| >5 new files + multiple concerns | Split into 2–3 beads |
| Adds both infra & business logic | Separate parsing vs rule logic |
| Introduces contract change | Isolate into its own bead + changelog step |
| Only tests added | Mark bead clearly as QA/validation bead |
| Refactor + feature mix | Divide refactor bead first, feature bead second |

## 6. Allowed Bead Categories
- Foundation (scaffold, schemas, types)
- Functional Feature (rule logic, parsing)
- Quality Gate (tests, determinism, performance)
- Documentation (README, contributing)
- Provenance (toolDigest, metadata)
- Refactor (structure adjustments without behavior change)

## 7. Forbidden Bead Patterns
| Pattern | Reason |
|---------|--------|
| “Kitchen sink” multi-feature bead | Hard to review & rollback |
| Contract change hidden in refactor | Risk of silent drift |
| Combining performance optimization + new feature | Masks regression cause |
| Introducing future-phase (multi-language) early | Scope creep |
| Silent dependency additions | Violates security & review expectations |

## 8. Change Control (Contract Alterations)
Steps when a contract (schema/envelope/tag policy) must change:
1. Create dedicated bead (e.g. `BXX Contract Adjustment – envelope.meta field`).
2. Add "Contract Change Notice" to bead scope with:
   - Summary
   - Motivation
   - Impact (tests/docs)
   - Migration path (if any)
   - Version bump decision
3. Require reviewer explicit acknowledgement.
4. Update README + (if started) CHANGELOG.

## 9. Dependency Graph Maintenance
- Ensure each new bead lists prior beads explicitly.
- No circular dependencies between beads.
- If reordering needed, create a “Reorder Notice” commit documenting justification.

## 10. Risk Classification Guidance
| Level | Criteria |
|-------|---------|
| Low | Only adds types/docs or simple tests |
| Medium | Touches parsing, path normalization, or envelope building |
| High | Alters config loader, comparator, or contract structures |

High-risk beads MUST: include rollback plan and produce a temporary branch for dry run.

## 11. Performance Planning
- Introduce initial baseline when file discovery implemented.
- Avoid performance optimization beads until a >25% regression OR explicit need arises.
- Bundle minor micro-optimizations with adjacent functional bead only if trivial & testable.

## 12. Determinism Safeguards in Planning
- Any bead that touches ordering or finding structure MUST reference comparator explicitly.
- Avoid planning beads that change sorting until all core rules stable.
- Enforce single source of truth for comparator path.

## 13. Planner → Implementor Handoff Checklist
- Bead template fully populated.
- No ambiguous phrasing (“should”, “roughly”, “maybe”).
- All tests named (future files) with intent.
- Clear Out-of-Scope list.
- Risk level assigned.
- Performance expectation or “n/a”.

## 14. Planner → Reviewer Heads-Up (When Needed)
For high-risk beads send a short “Heads-Up Note” containing:
- Bead ID & Title
- Why high-risk
- Primary contract area touched
- Suggested extra review focus points

## 15. Re-Planning Triggers
| Trigger | Planner Action |
|---------|----------------|
| ToolDigest drift without roadmap item | Investigate bead sequence for unintended contract change |
| Repeated performance regression >25% | Insert performance optimization bead |
| Increasing unresolved imports (future phase) | Schedule adapter bead earlier |
| Reviewer backlog >3 beads pending | Slow planning cadence; reduce bead size |

## 16. Bead Closure Definition
A bead is done when:
- All acceptance criteria met.
- Tests added & green.
- PR merged with reviewer approval.
- toolDigest updated (if necessary).
- Implementation plan updated (optional if sequence unchanged).

## 17. Backlog Hygiene
- Keep at most next 3 beads in “Ready” state.
- Park future-phase ideas (multi-language, naming rule) in a separate FUTURE.md.
- Review bead statuses weekly; prune obsolete ones.

## 18. Handling Scope Creep Requests
When asked to add an out-of-scope feature mid-sequence:
1. Record request in FUTURE.md.
2. Do NOT alter currently active bead.
3. If critical, schedule dedicated bead after current high-risk items complete.

## 19. Planner Prohibited Actions
- Editing code directly (planner only authors bead definitions/docs).
- Accepting silent contract changes.
- Collapsing multiple high-risk concerns into one bead.

## 20. Metrics to Track (Optional)
| Metric | Source | Use |
|--------|--------|-----|
| Avg bead cycle time | PR timestamps | Detect bottlenecks |
| Regression % per bead | Perf logs | Plan optimization bead |
| Review turnaround time | PR opened → first review | Adjust bead sizing |
| High-risk bead ratio | Count / total | Balance roadmap |

## 21. Example Bead (Refinement)
```
Bead ID: B06
Title: Severity & Sorting Comparator
Spec Refs: 6.3, 23.4
Dependencies: B05
Scope: Implement single shared comparator and severity rank mapping used by later envelope assembly.
Out-of-Scope: Integration into CLI, rule execution, multi-language sorting changes.
Acceptance Criteria:
  - comparator function exported from src/core/sort.ts
  - severityRank object matches spec exactly
  - unit test covers severity tie, ruleId tie, path tie, line tie
Tests Required:
  - sortComparator.spec.ts (4 scenarios)
Artifacts:
  - src/core/sort.ts
  - test/sortComparator.spec.ts
Risk: Low (isolated pure logic)
Performance Expectation: n/a
Rollback Considerations: Remove file; no downstream dependency yet.
```

## 22. Planner Sign-Off for PoC Completion
- All beads implemented and merged (B00–final).
- No pending high-risk change requests.
- README finalized; CHANGELOG started if contract changes occurred.
- Future-phase items catalogued separately.

## 23. Communication Style
Use precise, testable language; avoid adjectives like “simple” or “quick”. Prefer imperatives and measurable outcomes.

## 24. Bead Change Log (Internal)
Maintain an internal table tracking bead status (Draft / Ready / In Progress / Merged). Not required in repo until scale demands.

---
Use this guide to maintain disciplined, low-risk progression from spec to functioning PoC. Deviations should be justified and documented via dedicated contract or reorder beads.
