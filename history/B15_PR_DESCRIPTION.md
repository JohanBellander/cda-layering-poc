# B15 Determinism & Snapshot Tests

## Bead Information
- **Bead ID**: CDAPoC-yed
- **Title**: B15 Determinism & Snapshot Tests
- **Spec Sections**: §10 Determinism, §23.4 comparator
- **Dependencies**: B14 (CDAPoC-c7f)

## Summary
Implemented comprehensive determinism and snapshot tests to ensure the tool produces stable, repeatable output across sequential runs. The tests verify that the canonical comparator from `src/core/sort.ts` is correctly used throughout the codebase and that findings are always sorted deterministically.

## Tests Added

### test/determinism.spec.ts (13 test cases)

#### Sequential CLI runs (3 tests)
- **should produce deterministic findings on sequential runs (clean project)**: Verifies that running the CLI twice on a project without violations produces identical findings arrays and deterministic metadata fields
- **should produce deterministic findings on sequential runs (violation project)**: Verifies deterministic output on a project with layering violations
- **should produce deterministic findings on sequential runs (stats project)**: Verifies deterministic output for layer statistics

#### Sorting tie scenarios (6 tests)
- **should handle identical severity tie-breaking by ruleId**: Tests comparator behavior when findings have same severity
- **should handle identical severity and ruleId tie-breaking by path**: Tests path-based tie-breaking
- **should handle identical severity, ruleId, and path tie-breaking by line**: Tests line number tie-breaking
- **should handle missing location (no path or line)**: Tests handling of findings without location info
- **should handle undefined line numbers (treated as 0)**: Verifies that missing line numbers are treated as 0
- **should handle complex multi-level ties**: Tests complex scenarios with multiple tie-breaking levels

#### Envelope stability (2 tests)
- **should produce stable envelope structure regardless of findings order**: Verifies that buildEnvelope sorts findings internally
- **should maintain snapshot stability**: Creates snapshot for stable envelope structure

#### Comparator stability (2 tests)
- **should produce stable results when sorting twice**: Verifies sorting function is idempotent
- **should be stable regardless of input order**: Verifies different input orders produce identical sorted output

## Performance
- Test suite execution: ~2.4 seconds for determinism tests alone
- All 286 tests pass (including new 13 tests)
- No performance regression detected

## Envelope Snapshots
- Created `test/__snapshots__/determinism.spec.ts.snap`
- Snapshot captures stable envelope structure with fixed timestamp and duration
- Verifies JSON serialization format matches spec expectations

## Digest Impact
No changes to source code - only test files added. The toolDigest remains unchanged.

## Scope Confirmation
✅ No AST parsing  
✅ No multi-language support  
✅ No plugin loading  
✅ Uses canonical comparator from single source (src/core/sort.ts)  
✅ Tests verify stable ordering across all tie-breaking scenarios  

## Acceptance Criteria Met
✅ Two sequential runs produce identical findings arrays (verified via CLI integration tests)  
✅ Sorting tests cover all tie scenarios (severity, ruleId, path, line, missing fields)  
✅ Single comparator import verified (no duplication)  
✅ Snapshots stable and committed  

## Notes
The sequential CLI tests compare the deterministic portions of the output (findings array and deterministic metadata fields) rather than byte-for-byte string comparison, as timestamps (generatedAt) and execution times (durationMs) naturally vary between runs. This approach correctly validates that the tool's core output is deterministic while acknowledging that timing metadata is non-deterministic by nature.

All 286 tests pass, confirming no regressions were introduced.
