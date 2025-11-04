# Reviewer Guide (CDA Layering PoC)

## 1. Purpose
Provide consistent, deterministic, scope-disciplined reviews for bead-based implementation of the layering PoC tool.

## 2. Review Philosophy
- Prefer small, surgical feedback; avoid architectural rewrites unless contract violated.
- Enforce determinism, scope boundaries, and performance thresholds.
- Maintain trust: If PR meets acceptance criteria, approve even if style could be refined later.

## 3. Inputs You Should Receive Per PR
| Artifact | Required | Notes |
|----------|----------|-------|
| Branch name | Yes | `feat/B##-slug` format |
| PR description | Yes | Matches template (Implementor Guide §17) |
| Spec refs | Yes | Cite sections changed/implemented |
| Code diff | Yes | Single bead scope only |
| Tests list | Yes | New/updated spec files enumerated |
| Envelope snapshots | Yes | Clean run + violation case if affected |
| Determinism proof | Yes | Two consecutive JSON outputs equal |
| Performance timing | Yes | DurationMs vs baseline + delta % |
| toolDigest old/new | Yes | Or statement if unchanged |
| Exit code validation | Yes | Example outputs for 0/1/2 (3 if simulated) |
| Scope confirmation | Yes | Explicit “No AST/multi-language/plugins” |

## 4. Mandatory Checks (Rubric) (Spec §23.7)
1. Spec Adherence: Implementation matches referenced sections; no unapproved schema changes.
2. Determinism: Comparator imported from single source; ordering tests present.
3. Minimalism: PR contains only bead files + necessary tests.
4. Test Quality: At least one happy path + one edge case; failing scenario tested where relevant.
5. Performance: <500ms target; regression <25% vs previous baseline.
6. Security & Policy: No network, no dynamic eval, no child_process spawns.
7. Clarity: Public exported types self-explanatory or commented.
8. toolDigest: Updated exactly when covered files changed; algorithm steps followed.
9. Stats Finding: Present even when violations occur.

## 5. Contract Integrity Checks
| Contract Area | Validation |
|---------------|-----------|
| Rule ID regex | `^[a-z]+\.[a-z0-9-]+$` usage only |
| Severity enum | Strictly `error|warn|info` |
| Tag policy | Canonical or `x-` prefix for custom |
| Envelope version | `cda.findings.v1` |
| Path normalization | POSIX slashes + relative paths |
| Exit codes | 0 (clean), 1 (error findings), 2 (config invalid), 3 (runtime failure) |
| Stats emission | Exactly one info finding present |
| Sorting comparator | Imported, not reimplemented |

## 6. Red Flags (Immediate Request Changes)
- Added dependencies beyond allowed list.
- New severity values or renamed envelope keys.
- Missing error envelope on invalid config tests.
- Multiple comparators or differing sort logic.
- Stats finding missing or inconsistent format.
- Unexplained toolDigest change.

## 7. Soft Issues (Can Merge with Follow-Up)
- Minor variable naming inconsistencies.
- Missing doc comment on non-exported helper.
- Formatting deviations (if not breaking determinism).

## 8. Review Workflow
1. Skim PR description; confirm bead ID matches plan.
2. Check diff size & scope boundaries.
3. Run tests locally (or rely on CI) focusing on determinism and exit code tests.
4. Inspect snapshots: confirm ordering rules.
5. Verify performance delta; if borderline, request measurement methodology clarification.
6. Validate toolDigest: replicate hashing locally when in doubt.
7. Approve or provide focused change list.

## 9. Sample Focused Feedback Block
```
Changes Requested:
1. Duplicate severity comparator in layering.ts – remove and import from sort.ts.
2. Stats finding message order changed (infra before app) – revert to config declaration order.
3. Missing test for invalid config exit code 2 – add.
```

## 10. Handling Scope Creep Attempts
If PR includes out-of-scope feature (e.g., naming rule):
- Request removal.
- Suggest adding to roadmap or opening an issue.
- Block merge until resolved.

## 11. Contract Change Procedure
If a schema or envelope change is proposed:
- Ensure “Contract Change Notice” included (summary, reason, migration impact, version bump decision).
- Validate tests updated accordingly.
- Confirm README and IMPLEMENTATION_PLAN updated.

## 12. toolDigest Verification Quick Steps
1. List included files (src + schemas excluding tests).
2. Sort paths lexicographically.
3. Concatenate contents with `\n` separator.
4. SHA-256 hash; compare with PR’s new digest.

## 13. Performance Regression Thresholds
| Regression % | Action |
|--------------|--------|
| <10% | Accept unless trend persists |
| 10–25% | Request explanation / potential micro-optimization |
| >25% | Block until improved or justified |

## 14. Determinism Edge Cases to Watch
- Object key enumeration without sorting.
- Non-stable iteration over Set/Map.
- Random timestamp inclusion (ensure only `generatedAt` ISO, no derived randomness).

## 15. Approval Checklist (Condensed)
- [ ] Scope matches bead.
- [ ] Tests green & adequate.
- [ ] Comparator unique.
- [ ] Envelope keys unchanged.
- [ ] Performance OK.
- [ ] toolDigest justified.
- [ ] Stats finding present.
- [ ] No security/policy violations.

## 16. Communication Style
Keep feedback concise, actionable, reference spec section numbers. Avoid high-level generic suggestions—tie every comment to deterministic or contractual impact.

## 17. Out-of-Scope for Review
- Code style policing beyond determinism/security.
- Speculative architecture for multi-language.
- Unimplemented future roadmap items.

## 18. Escalation
If repeated pattern of scope creep or determinism violations occurs:
- Flag to planner agent for bead rescoping.
- Suggest adding quality gate bead (if missing) earlier in roadmap.

## 19. Final Sign-Off Conditions (Last Bead)
- All beads merged; no pending TODOs in production code.
- README complete; toolDigest stable.
- Three consecutive CI runs show identical determinism snapshot.

---
Use this guide as the authoritative reference during every PR review. Deviations must cite a spec section or propose a formal contract change.
