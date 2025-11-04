# PR Description: B01 Define JSON Schemas

## Bead Information
- **Bead ID**: B01 (CDAPoC-48c)
- **Title**: Define JSON Schemas
- **Spec Sections**: §5, §5.1, §5.2, §6.3, §8, §20, §22 item 2

## Summary
Implemented three JSON schemas for the CDA layering PoC tool:
1. **config.schema.json** - Validates `cda.config.yaml` structure with layer mappings and layering rules
2. **finding.schema.json** - Validates individual finding objects with ruleId regex pattern (`^[a-z]+\.[a-z0-9-]+$`) and canonical tag enforcement
3. **envelope.schema.json** - Validates complete output envelope with extended telemetry, provenance, and error handling

All schemas strictly enforce:
- Rule ID format validation per §5.1
- Canonical tags (arch, layering, ux, primary-action) or x- prefixed custom tags
- SHA-256 hash format for configHash and toolDigest
- Error code enumeration (CONFIG_INVALID, SCHEMA_MISMATCH, RUNTIME_FAILURE, INTERNAL_ERROR)
- POSIX path style enforcement

## Tests Added
Created comprehensive test suite in `test/schemas.spec.ts` (37 tests total):
- **Config Schema**: 9 tests covering valid/invalid configs, missing required fields, empty layers, malformed deny edges
- **Finding Schema**: 14 tests covering spec examples (§8), ruleId validation, severity enum, tag validation (canonical + x- prefix), location constraints
- **Envelope Schema**: 14 tests covering success/error envelopes (§20), required fields, hash format validation, error codes, telemetry fields

All tests validate against example objects from Spec §8 and §20.

## Dependencies Installed
- `ajv` - JSON Schema validator (production dependency)
- `ajv-formats` - Date-time format support for ISO 8601 timestamps

## Performance
Test suite execution: ~665ms (including schema loading and 37 test cases)

## Envelope Snapshots
Not applicable for schema-only bead (no runtime engine yet).

## Digest
Not applicable at this stage (no source code beyond schemas and tests).

## Acceptance Criteria Met
✅ Schemas validate example objects from §8 & §20  
✅ Rule ID regex enforced: `^[a-z]+\.[a-z0-9-]+$`  
✅ Canonical tags enforced: arch, layering, ux, primary-action  
✅ Custom tag x- prefix rule enforced  
✅ Config requires version=1, layers, rules.layering.deny  
✅ Envelope requires version, tool, meta, findings  
✅ Error codes enumerated per §20  
✅ SHA-256 hash patterns enforced  
✅ All tests pass

## Files Changed
- `schemas/config.schema.json` (new)
- `schemas/finding.schema.json` (new)
- `schemas/envelope.schema.json` (new)
- `test/schemas.spec.ts` (new)
- `package.json` (dependencies updated)
- `package-lock.json` (dependencies updated)

## Review Notes for Code Reviewer

### Schema Design Decisions
1. **Tag validation**: Using explicit enumeration pattern `(arch|layering|ux|primary-action|x-[a-z][a-z0-9-]*)` instead of looser pattern to strictly enforce canonical tags per Spec §6.3
2. **configHash/toolDigest format**: Enforcing `sha256:` prefix with exactly 64 hex chars per Spec §20
3. **Optional fields**: `location`, `suggest`, `tags` in Finding; `fileCount`, `importCount`, `scanMode`, `provenance`, `error`, `debug` in Envelope
4. **Layer name pattern**: Allowing alphanumeric with underscores/hyphens, must start with letter

### Testing Strategy
- Tests cover both positive (valid) and negative (invalid) cases
- Spec example objects from §8 and §20 explicitly tested
- Edge cases: empty strings, negative numbers, invalid formats, missing required fields
- All four error codes validated individually

### Determinism
- Schemas are deterministic by nature (JSON Schema Draft-07)
- No ordering dependencies in validation
- Test execution order does not affect results

### Security/Policy Compliance
- No network access
- No dynamic code evaluation
- No file system writes (read-only schema files)
- Uses standard Ajv validator without custom keywords

### Next Bead Dependencies
These schemas are foundational for:
- B02: Config loader implementation
- B03: Finding/envelope builder
- All subsequent beads requiring validation

### Questions for Reviewer
1. Should we add `minLength: 1` to layer path strings in config.schema.json?
2. Should provenance.policy be an enum or remain free-form string?
3. Are there additional edge cases for tag validation we should test?

## Spec Compliance Checklist
- [x] Rule ID regex pattern matches §5.1: `^[a-z]+\.[a-z0-9-]+$`
- [x] Severity enum matches §5.2: error, warn, info
- [x] Canonical tags from §6.3: arch, layering, ux, primary-action
- [x] Custom tags require x- prefix per §6.3
- [x] Config format matches §5 example
- [x] Finding format matches §8 examples
- [x] Envelope format matches §20 examples
- [x] Error codes match §20: CONFIG_INVALID, SCHEMA_MISMATCH, RUNTIME_FAILURE, INTERNAL_ERROR
- [x] Meta fields include telemetry per §10, §20, §22
- [x] Path normalization style enumerated (posix, windows) per §6.3
- [x] Exit code mapping documented per §11 (enforced via error.code enum)

---
**Status**: Ready for review  
**Branch**: (to be created: `feat/B01-define-json-schemas`)  
**CI Status**: Tests passing (37/37)
