# Code Review Instructions for B01

## Overview
Bead B01 has been completed. This document provides instructions for the code reviewer to verify the implementation against the specification.

## What Was Implemented
Three JSON schemas with comprehensive test coverage:
1. `schemas/config.schema.json` - Configuration validation
2. `schemas/finding.schema.json` - Finding object validation  
3. `schemas/envelope.schema.json` - Output envelope validation

## Files to Review

### Primary Deliverables
- **schemas/config.schema.json** (69 lines)
- **schemas/finding.schema.json** (56 lines)
- **schemas/envelope.schema.json** (111 lines)
- **test/schemas.spec.ts** (578 lines, 37 tests)

### Supporting Files
- **history/B01_PR_DESCRIPTION.md** - Detailed PR description
- **package.json** - Added ajv and ajv-formats dependencies
- **.beads/issues.jsonl** - Bead status updated to closed

## Review Checklist

### 1. Spec Compliance (CRITICAL)
Verify against SPEC_POC_TOOL.md:
- [ ] §5: Config format matches spec example (version, layers, rules, reporting)
- [ ] §5.1: Rule ID regex is exactly `^[a-z]+\.[a-z0-9-]+$`
- [ ] §5.2: Severity enum is exactly `error | warn | info`
- [ ] §6.3: Tags are canonical (arch, layering, ux, primary-action) OR x- prefixed
- [ ] §8: Finding examples from spec validate successfully
- [ ] §20: Envelope examples from spec validate successfully (success & error cases)
- [ ] §20: Error codes are exactly: CONFIG_INVALID, SCHEMA_MISMATCH, RUNTIME_FAILURE, INTERNAL_ERROR
- [ ] §20: configHash and toolDigest use pattern `sha256:[a-f0-9]{64}`
- [ ] §22 item 2: All checklist items related to schemas are covered

### 2. Schema Design Quality
- [ ] All required fields are properly marked with `"required": [...]`
- [ ] Optional fields are documented in descriptions
- [ ] Enums are used for closed sets (severity, error codes, pathStyle)
- [ ] Patterns (regex) are anchored with ^ and $
- [ ] additionalProperties is set to false where appropriate
- [ ] Descriptions are clear and reference spec sections where helpful

### 3. Test Coverage
Run tests and verify:
```powershell
npm test
```
Expected: 37 tests pass, 0 failures

Check test coverage:
- [ ] Valid examples from spec §8 and §20 are tested
- [ ] Invalid cases test each required field omission
- [ ] Edge cases: empty strings, negative numbers, invalid formats
- [ ] Rule ID validation: uppercase rejected, correct format accepted
- [ ] Tag validation: canonical tags pass, invalid tags fail, x- prefix works
- [ ] All four error codes individually validated
- [ ] Hash format validation (configHash, toolDigest)

### 4. Determinism (per IMPLEMENTOR_GUIDE §15)
- [ ] Schemas are deterministic (JSON Schema validation is inherently deterministic)
- [ ] Tests can be run multiple times with identical results
- [ ] No dependency on external state or ordering

### 5. Dependencies
- [ ] ajv is appropriate dependency (standard JSON Schema validator)
- [ ] ajv-formats is needed for date-time format validation
- [ ] No unnecessary dependencies added
- [ ] Versions are not pinned too strictly (allows minor updates)

### 6. Code Quality
- [ ] Test file uses proper TypeScript types
- [ ] Imports are organized and necessary
- [ ] Test descriptions are clear and match what they test
- [ ] No commented-out code or debug statements
- [ ] Consistent formatting throughout

### 7. Documentation
Review history/B01_PR_DESCRIPTION.md:
- [ ] All acceptance criteria are marked as met
- [ ] Spec sections are correctly referenced
- [ ] Design decisions are explained
- [ ] Questions for reviewer are reasonable

### 8. Security & Policy (IMPLEMENTOR_GUIDE §23.6)
- [ ] No network access in code
- [ ] No dynamic code evaluation
- [ ] No spawning subprocesses
- [ ] Only reads schema files from disk (read-only)
- [ ] Uses standard validator without custom code execution

### 9. Performance (IMPLEMENTOR_GUIDE §16)
- [ ] Test suite runs in <1 second (actual: ~665ms)
- [ ] No performance concerns for schema validation
- [ ] Schema files are reasonably sized (<200 lines each)

### 10. Future Compatibility
- [ ] Schemas use JSON Schema Draft-07 (stable, widely supported)
- [ ] Schema structure allows for future extensions via optional fields
- [ ] No breaking changes to spec-defined formats

## How to Verify

### Step 1: Run Tests
```powershell
cd C:\Users\Johan.Bellander\Projects\CDAPoC
npm test
```
**Expected output**: All 37 tests pass

### Step 2: Validate Against Spec Examples
The test file explicitly validates the examples from SPEC_POC_TOOL.md:
- Test "validates layering violation finding from spec §8" 
- Test "validates layer stats finding from spec §8"
- Test "validates success envelope from spec §20"
- Test "validates error envelope from spec §20"

### Step 3: Check Schema Files
Open each schema file and verify:
- Clean JSON format (no syntax errors)
- Proper $schema and $id declarations
- All required fields match spec
- Patterns and enums are correct

### Step 4: Verify Bead Status
```powershell
bd list --json | Select-String -Pattern "CDAPoC-48c"
```
**Expected**: Status should be "closed"

## Critical Issues to Watch For

### Schema Pattern Mismatches
❌ **REJECT** if rule ID pattern is not exactly: `^[a-z]+\.[a-z0-9-]+$`  
❌ **REJECT** if tag pattern allows non-canonical tags without x- prefix  
❌ **REJECT** if severity is not exactly: `error | warn | info`  
❌ **REJECT** if hash patterns don't enforce sha256: prefix

### Missing Validations
❌ **REJECT** if spec examples from §8 or §20 fail validation  
❌ **REJECT** if tests don't cover all four error codes  
❌ **REJECT** if config schema doesn't require layering.deny array

### Test Coverage Gaps
❌ **REJECT** if fewer than 30 tests (current: 37)  
❌ **REJECT** if negative test cases are missing  
❌ **REJECT** if spec examples aren't explicitly tested

## Approval Criteria
The implementation should be approved if:
1. ✅ All 37 tests pass
2. ✅ All spec sections (§5, 5.1, 5.2, 6.3, 8, 20, 22) are correctly implemented
3. ✅ Schema patterns exactly match spec requirements
4. ✅ No security or policy violations
5. ✅ Documentation is complete and accurate

## Questions for Reviewer
Please address these questions in your review:
1. Should layer path strings in config.schema.json have `minLength: 1` constraint?
2. Should provenance.policy be an enum or remain a free-form string?
3. Are there additional edge cases we should add to the test suite?

## Contact
If you find issues or have questions during review, please:
1. Document them clearly in the review comments
2. Reference specific spec sections where applicable
3. Suggest minimal changes if possible (avoid broad rewrites per §23.3)

---
**Review Template**: See REVIEWER_GUIDE.md for detailed rubric  
**Spec Reference**: SPEC_POC_TOOL.md sections 5, 5.1, 5.2, 6.3, 8, 20, 22  
**Implementation Guide**: IMPLEMENTOR_GUIDE.md section 17
