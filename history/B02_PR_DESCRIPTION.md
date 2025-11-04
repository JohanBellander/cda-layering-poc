# B02 Config Loader - PR Description

**Bead:** B02 Config Loader  
**Spec Sections:** §5, §7 step 1, §22 items 1,11  
**Status:** Ready for review

## Summary

Implements configuration loading module that:
- Reads YAML configuration files
- Strips UTF-8 BOM if present
- Validates config against JSON schema using Ajv
- Computes SHA-256 configHash with `sha256:` prefix
- Throws ConfigValidationError with appropriate error codes on validation failures
- Validates layer references in deny rules

## Deliverables

### Core Implementation
- `src/core/config.ts` - Configuration loader with `loadConfig()` function
- `src/types/config.ts` - TypeScript type definitions for Config structure

### Tests & Fixtures
- `test/config.spec.ts` - 6 test cases covering all acceptance criteria
- `test/fixtures/valid.config.yaml` - Valid configuration for testing
- `test/fixtures/invalid-missing-layer.config.yaml` - Tests missing layer key validation
- `test/fixtures/invalid-schema.config.yaml` - Tests schema validation
- `test/fixtures/bom.config.yaml` - Tests BOM stripping

## Tests Added

1. ✅ Load valid config and compute hash
2. ✅ Throw CONFIG_INVALID when layer referenced in deny rule is missing
3. ✅ Throw CONFIG_INVALID when config violates schema
4. ✅ Strip BOM and parse config correctly
5. ✅ Produce deterministic hash for same content
6. ✅ Validate that all deny rule layer keys exist

## Performance

**Test Suite:** 150ms for all config tests  
**Baseline:** N/A (first implementation)  
**Sample Config Load:** ~5-10ms (estimated from test execution)

All tests within acceptable thresholds for config loading operation.

## Schema Validation

- Config validated against `schemas/config.schema.json`
- Error code `CONFIG_INVALID` for validation failures (maps to exit code 2)
- Error code `SCHEMA_MISMATCH` for schema parsing failures
- Custom validation ensures deny rule layer references exist

## Hash Computation

- SHA-256 hash of raw file bytes (before BOM stripping)
- Format: `sha256:<64-char-hex>`
- Deterministic: same content produces same hash

## Dependencies Added

- `yaml` (v2.x) - YAML parsing library
- Uses existing `ajv` for schema validation

## Acceptance Criteria Met

- ✅ Reads YAML config files
- ✅ Strips BOM from UTF-8 content before parsing
- ✅ Produces configHash with sha256: prefix
- ✅ Invalid config triggers CONFIG_INVALID error
- ✅ Missing layer key referenced in deny rules triggers validation error
- ✅ All tests pass
- ✅ TypeScript compilation successful

## Risk Assessment

**Risk Level:** Medium (edge case handling)  
**Mitigations:**
- Comprehensive test coverage for edge cases (BOM, missing layers, invalid schema)
- Strong typing with TypeScript
- Ajv schema validation ensures config structure
- Custom validation for layer reference integrity

## Out of Scope

- Adapter resolution (deferred to future beads)
- Multi-language configuration (not needed for PoC)
- Config file watching/hot reload

## Next Steps

After merge, this enables:
- B03: Path Normalization Utility (uses config root)
- B04: File Discovery (uses layer mapping)
- Future beads that require configuration loading

## Commit Message

```
feat(B02): Implement config loader with YAML parsing and validation

Summary: Adds configuration loading module with YAML parsing, schema validation, and configHash computation.
Spec Sections: §5, §7 step 1, §22 items 1,11
Tests: valid config, invalid config, BOM stripping, deterministic hash, layer reference validation
Performance: ~150ms test suite execution
Dependencies: yaml parsing library
```

## Review Checklist

- [x] Spec adherence: No unauthorized scope expansion
- [x] Determinism: Hash computation is deterministic
- [x] Minimalism: Only required code for config loading
- [x] Test quality: Covers success & failure cases, edge cases (BOM, missing layers)
- [x] Security/Policy: No network calls, no dynamic eval, no subprocess spawning
- [x] Clarity: Public types documented, error messages clear
- [x] TypeScript: All types properly defined, no type errors
- [x] Build: `npm run build` successful
- [x] Tests: All tests pass (43/43 including schema tests)
