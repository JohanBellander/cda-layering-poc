# B05 Finding & Rule Type Definitions

**Bead:** B05 - Finding & Rule Type Definitions  
**Spec Sections:** §5.2, §6.3, §8, §20, §23.4  
**Dependencies:** B04 (CDAPoC-an6)

## Summary

Implements strong TypeScript types for findings and rules with comprehensive validation. Introduces `FindingBuilder` class for creating validated findings and base `Rule` interface for rule implementations.

## Deliverables

### New Files
- `src/types/finding.ts` - Finding type definitions, severity levels, validation, and builder
- `src/types/rule.ts` - Rule interface, metadata, context, and result types
- `test/finding.spec.ts` - Comprehensive tests for finding types (17 test cases)
- `test/rule.spec.ts` - Tests for rule type contracts (10 test cases)

## Key Features

### Finding Types
- **Finding interface**: Required fields (ruleId, severity, message), optional fields (location, suggest, tags)
- **Severity type**: Literal type `error | warn | info`
- **SEVERITY_RANK**: Constant for deterministic sorting (error=0, warn=1, info=2)
- **FindingLocation interface**: POSIX path with optional line/column
- **Canonical tags**: `arch`, `layering`, `ux`, `primary-action`
- **Custom tag support**: Must start with `x-` prefix

### Validation Functions
- **isValidRuleId()**: Validates rule ID format `^[a-z]+\.[a-z0-9-]+$`
- **isValidTag()**: Validates tags (canonical or `x-` prefix)

### FindingBuilder Class
- Fluent API for building findings
- Runtime validation of:
  - Rule ID format
  - Message non-empty
  - Tag validity (canonical or x- prefix)
  - Tag uniqueness (no duplicates)
- Throws descriptive errors on validation failures
- Ensures all required fields present before build

### Rule Types
- **Rule interface**: Contract for all rule implementations
- **RuleMetadata**: id, domain, name, description, optional defaultTags
- **RuleContext**: Execution context with root, config, files, debug flag
- **RuleResult**: Findings array and optional debug information
- **RuleDomain type**: `layering | fileSize | naming | luma`

## Tests Added

### Finding Tests (17 cases)
- Severity ranking and sorting
- Rule ID validation (valid and invalid cases)
- Tag validation (canonical, custom x-, invalid)
- FindingBuilder success paths (minimal and full findings)
- FindingBuilder validation errors (invalid ruleId, empty message, invalid tags, duplicates)
- Required field checking

### Rule Tests (10 cases)
- Rule interface contract
- Async execute method support
- Metadata structure
- Different rule domains
- RuleContext fields and debug flag
- RuleResult with findings and debug info

## Test Results

```
✓ test/finding.spec.ts (17)
✓ test/rule.spec.ts (10)
```

**Total:** 27 tests passing  
**All existing tests:** Still passing (108 total)

## Performance

- **Build time:** <1s (TypeScript compilation successful)
- **Test execution:** 9ms for new tests
- **No performance impact:** Pure type definitions

## Acceptance Criteria Status

✅ Strong types for `Finding`, `RuleId`, `Severity` (`error|warn|info`)  
✅ Builder rejects invalid tags/ruleId  
✅ No extraneous interfaces  
✅ Severity ordering accessible via SEVERITY_RANK  
✅ All tests passing  
✅ TypeScript compilation successful

## Scope Confirmation

✅ No AST parsing  
✅ No multi-language support  
✅ No plugin loading  
✅ Limited to type definitions only (no finding emission logic)

## Review Checklist

- [ ] Type definitions match schema (`schemas/finding.schema.json`)
- [ ] Rule ID regex exact: `^[a-z]+\.[a-z0-9-]+$`
- [ ] Canonical tags enforced: `arch`, `layering`, `ux`, `primary-action`
- [ ] Custom tags require `x-` prefix
- [ ] SEVERITY_RANK enables deterministic sorting
- [ ] FindingBuilder validation comprehensive
- [ ] No duplicate comparator logic introduced
- [ ] Test coverage adequate for validation paths
- [ ] No extraneous interfaces or complexity

## Notes

- Follows spec §5.2 severity policy precisely
- Tags validation aligns with spec §6.3 and schema
- Builder pattern enables clear, validated finding construction
- Rule interface prepares foundation for B09 (layering rule) and B10 (stats rule)
- Types designed for compatibility with future envelope builder (B11)

## Risk Assessment

**Risk Level:** Low (as specified in IMPLEMENTATION_PLAN.md)

- Pure TypeScript types with no runtime behavior
- Comprehensive test coverage
- Clear validation errors
- No external dependencies introduced
