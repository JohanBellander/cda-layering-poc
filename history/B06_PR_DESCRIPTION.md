# B06 Pull Request: Severity & Sorting Comparator

## Bead Information
**Bead ID**: B06 (CDAPoC-216)  
**Title**: Severity & Sorting Comparator  
**Spec Sections**: §6.3 sorting, §23.4 comparator  
**Dependencies**: B05 (Finding & Rule Type Definitions)

## Summary
Implements the canonical comparator for findings as specified in §23.4 of the specification. This comparator ensures deterministic, stable sorting of findings across all runs, which is critical for reproducibility and testing.

The comparator sorts findings by:
1. Severity (error < warn < info)
2. Rule ID (lexicographic)
3. Location path (lexicographic)
4. Line number (numeric, undefined treated as 0)

This is the **single source of truth** for finding comparison logic - it must never be duplicated elsewhere in the codebase.

## Files Changed

### New Files
- `src/core/sort.ts` - Canonical comparator implementation
- `test/sort.spec.ts` - Comprehensive test suite

### Modified Files
None

## Implementation Details

### src/core/sort.ts
- `compareFindings()`: Canonical comparator function matching spec §23.4
- `sortFindings()`: Convenience function for in-place sorting
- Properly handles undefined location and line values
- Well-documented with spec references

### test/sort.spec.ts
Comprehensive test coverage including:
- Severity ordering (error < warn < info)
- Rule ID tie-breaking
- Path tie-breaking
- Line number tie-breaking
- Undefined location/line handling
- Complex multi-finding sorting
- Stability verification (two passes produce identical results)
- Edge cases (empty array, single finding)

## Tests Added
- `compareFindings` test suite (7 tests)
  - Severity ordering
  - Rule ID comparison
  - Path comparison
  - Line number comparison
  - Undefined handling
  - Identity comparison
- `sortFindings` test suite (4 tests)
  - Complex finding list sorting
  - Stability verification
  - Edge case handling

**Total**: 11 new tests, all passing

## Performance
**Test Duration**: 490ms for sort.spec.ts (4ms actual test execution)  
**Full Suite**: 868ms for all 119 tests  
**Baseline**: Within acceptable limits for unit tests

No performance concerns - the comparator is a simple O(1) comparison function.

## Determinism Verification
✅ **Stability Test Passing**: The test suite includes explicit verification that two consecutive sorting passes produce identical results (byte-for-byte JSON comparison).

✅ **No Non-Deterministic Operations**: The comparator uses only deterministic operations (numeric comparison, lexicographic string comparison).

## Breaking Changes
None - this is a new module with no existing dependencies.

## Acceptance Criteria
- ✅ Comparator matches canonical implementation from spec §23.4
- ✅ Sort is stable (two passes identical) - verified by tests
- ✅ No duplicate comparator logic elsewhere in codebase
- ✅ Test coverage includes severity, ruleId, path, and line tie-breaking
- ✅ All tests passing (11/11 in sort.spec.ts, 119/119 full suite)
- ✅ TypeScript compilation successful
- ✅ No regressions in existing tests

## Envelope Snapshots
Not applicable - this bead provides a utility function used by future beads (B11 Envelope Builder).

## toolDigest Impact
Digest will change due to addition of `src/core/sort.ts`. This is expected and will be updated when B18 (Provenance toolDigest Implementation) is merged.

## Next Steps
This comparator will be used by:
- B11 (Envelope Builder) - to sort findings before serialization
- B15 (Determinism & Snapshot Tests) - for comprehensive determinism verification

## Review Checklist
- ✅ Scope matches bead definition only
- ✅ All tests pass (11 new tests, 119 total)
- ✅ Comparator not duplicated
- ✅ No network/subprocess/eval usage
- ✅ Follows spec §23.4 exactly
- ✅ Well-documented with spec references
- ✅ Handles edge cases (undefined location, line)
- ✅ Stability explicitly tested

## Risk Assessment
**Risk Level**: Low

**Rationale**:
- Simple, well-defined logic
- Comprehensive test coverage
- Direct implementation of spec §23.4
- No external dependencies
- No integration required yet

## Out of Scope
- Integration with engine (B09, B10, B11)
- Additional comparison strategies
- Performance optimization (unnecessary for this scale)
- Custom sort orders

---
**Ready for Review**: ✅  
**All Acceptance Criteria Met**: ✅  
**Tests Passing**: ✅ (119/119)  
**Build Passing**: ✅
