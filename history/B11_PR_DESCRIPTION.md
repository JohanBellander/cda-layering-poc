# B11 Envelope Builder - PR Description

**Bead:** B11 Envelope Builder  
**Bead ID:** CDAPoC-hhp  
**Status:** Completed  
**Spec Sections:** §7 steps 6-9, §20, §23.4, §23.5

## Summary

Implemented the envelope builder module (`src/core/report.ts`) that constructs complete JSON output envelopes according to the CDA specification. The envelope builder handles both success and error cases, sorts findings using the canonical comparator, and conditionally includes optional fields based on flags and content.

## Deliverables

### Core Implementation
- **`src/core/report.ts`** - Envelope builder module with the following exports:
  - `buildEnvelope()` - Main function to construct success envelopes
  - `buildErrorEnvelope()` - Helper for error envelopes
  - `serializeEnvelope()` - JSON serialization with proper formatting
  - TypeScript interfaces for all envelope components

### Tests Added
- **`test/report.spec.ts`** - Comprehensive unit tests (21 tests):
  - Required field validation
  - Optional field handling (provenance, error, debug)
  - Debug flag behavior (omit unless includeDebug=true)
  - Sorting verification using canonical comparator
  - Deterministic output verification
  - Original array immutability
  - Multiple sorting scenarios (by severity, ruleId, path, line)

- **`test/envelope.snapshot.spec.ts`** - Snapshot tests (3 tests):
  - Success case with full metadata and provenance
  - Error case with debug messages
  - Minimal case without optional fields

## Implementation Details

### Key Features

1. **Canonical Sorting**: Uses `compareFindings()` from `sort.ts` (never duplicated)
2. **Field Ordering**: Consistent field order per spec (version, tool, meta, findings, optional fields)
3. **Debug Handling**: Only includes `debug` array when `includeDebug=true` AND array is not empty
4. **Immutability**: Does not mutate original findings array during sorting
5. **Type Safety**: Full TypeScript types for all envelope components

### Envelope Structure

```typescript
{
  version: "cda.findings.v1",        // Always present
  tool: { name, version },            // Always present
  meta: { ... },                      // Always present (with required + optional fields)
  provenance: { ... },                // Optional
  findings: [...],                    // Always present (sorted)
  error: { ... },                     // Optional (for failures)
  debug: [...]                        // Optional (only with --debug flag)
}
```

## Acceptance Criteria - Verified ✅

- [x] Constructs JSON envelope with version "cda.findings.v1"
- [x] Findings sorted via canonical comparator (errors before warnings before info, then by ruleId, path, line)
- [x] Includes all required meta fields (root, generatedAt, durationMs, configHash, pathStyle)
- [x] Supports optional meta fields (fileCount, importCount, scanMode)
- [x] Includes provenance stub (toolDigest, policy) when provided
- [x] Debug array omitted unless includeDebug flag set
- [x] Empty debug array is omitted even if flag is true
- [x] Error envelope structure matches spec
- [x] Does not mutate original findings array
- [x] Deterministic output (identical JSON for identical inputs)
- [x] All tests pass (224 total, 24 for this module)

## Test Results

```
✓ test/report.spec.ts (21 tests)
  ✓ buildEnvelope (13)
  ✓ buildErrorEnvelope (4)
  ✓ serializeEnvelope (2)
  ✓ envelope determinism (2)

✓ test/envelope.snapshot.spec.ts (3 tests)
  ✓ envelope snapshot (3)
    - Success case snapshot
    - Error case snapshot
    - Minimal case snapshot

Total: 224 tests pass across all modules
```

## Performance

- Module is lightweight (no heavy computation)
- Sorting is O(n log n) using native Array.sort with canonical comparator
- No regression in overall test suite execution time

## Envelope Snapshots

Three snapshot files generated in `test/__snapshots__/envelope.snapshot.spec.ts.snap`:
1. Success envelope with findings, metadata, and provenance
2. Error envelope with CONFIG_INVALID and debug messages
3. Minimal envelope with only required fields

## Determinism Verification

- Two sequential runs produce byte-for-byte identical JSON output
- Sorting is stable and consistent across multiple runs
- Canonical comparator imported from single source (no duplication)

## Review Checklist

- [x] Scope matches B11 definition exactly (envelope builder only)
- [x] All tests pass (unit + snapshot)
- [x] Canonical comparator used (no duplication)
- [x] Envelope structure matches schema (validated in other tests)
- [x] No performance regression
- [x] No network/subprocess/eval usage
- [x] TypeScript compilation successful
- [x] Field names exact per spec §20
- [x] Version field set to "cda.findings.v1"

## Risk Assessment

**Risk Level:** Medium (field correctness)  
**Mitigation:** 
- Comprehensive unit tests for all field combinations
- Snapshot tests verify exact JSON structure
- Schema validation tests in separate module ensure consistency
- Type safety via TypeScript interfaces

## Out-of-Scope

- SARIF format output (deferred, spec §14)
- HTML/other output formats
- Envelope validation (handled by schema tests)
- Human-readable summary formatting (separate module)

## Next Steps

The envelope builder is now ready for integration into the CLI module (B12). The CLI will:
1. Collect telemetry data during execution
2. Pass findings from rule execution
3. Call `buildEnvelope()` to construct output
4. Use `serializeEnvelope()` to emit JSON to stdout

## Dependencies

- Depends on: B10 (Stats Rule) - completed
- Required by: B12 (CLI Entrypoint)
- Uses: `compareFindings` from `sort.ts` (B06)
- Uses: `Finding` type from `types/finding.ts` (B05)

## Commit Message

```
feat(core): implement envelope builder (B11)

Summary: Adds envelope builder module with sorting, metadata, and optional fields
Spec Sections: §7 steps 6-9, §20, §23.4
Tests Added: report.spec.ts (21 tests), envelope.snapshot.spec.ts (3 snapshots)
Performance: No regression (lightweight module)
Envelope Snapshots: 3 files in __snapshots__/
Determinism: Verified identical output for identical inputs
```

---

**Bead B11 Complete** ✅  
Ready for review and merge.
