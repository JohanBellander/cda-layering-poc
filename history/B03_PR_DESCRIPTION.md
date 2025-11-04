# B03 Path Normalization Utility - PR Description

## Bead: B03 Path Normalization Utility
**Spec Sections:** §6.3 (Path Normalization), §7 step 2, §22 item 2

## Summary
Implements path normalization utility that resolves realpaths, converts Windows backslashes to POSIX forward slashes, validates containment within root directory, and caches normalized paths for performance optimization.

## Implementation Details

### Core Functionality (`src/core/path.ts`)
- **`normalizePath(filePath, root)`**: Main function that:
  1. Resolves realpath using `realpathSync` (follows symlinks)
  2. Validates file is contained within root directory
  3. Converts backslashes to forward slashes
  4. Strips root prefix to produce relative path
  5. Returns `null` for paths outside root or on errors
  
- **Caching**: Uses `Map<string, string>` keyed by `${filePath}::${root}` to avoid repeated filesystem calls
- **Helper functions**: `clearPathCache()` and `getPathCacheSize()` for testing and cache management

### Tests Added (`test/path.spec.ts`)
20 comprehensive tests covering:
1. **Basic path normalization** (3 tests)
   - Absolute to relative conversion
   - Nested file paths
   - Relative path handling
   
2. **Windows path separator handling** (2 tests)
   - Backslash to forward slash conversion
   - Mixed separator handling
   
3. **Path containment validation** (3 tests)
   - Outside root rejection
   - Parent directory traversal rejection
   - Root directory itself
   
4. **Symlink resolution** (2 tests)
   - File symlinks (gracefully skips on Windows without admin)
   - Directory symlinks (gracefully skips on Windows without admin)
   
5. **Error handling** (2 tests)
   - Non-existent paths return null
   - Invalid root handling
   
6. **Caching behavior** (5 tests)
   - Cache effectiveness
   - Separate caching for different paths
   - Null result caching
   - Cache clearing
   - Different roots differentiated
   
7. **Edge cases** (3 tests)
   - Dotfiles and hidden directories
   - Paths with spaces
   - Special characters

## Performance
- **Test execution**: ~140ms for 20 tests (including filesystem operations)
- **Caching**: Demonstrated in tests - second call to same path uses cache
- **No baseline**: This is first implementation (no prior timing to compare)

## Envelope Snapshots
Not applicable - this is a utility module, not a rule. No findings are emitted.

## Digest
Not applicable - toolDigest will be computed when rules are implemented.

## Acceptance Criteria Met
✅ Converts `\` → `/`  
✅ Strips root prefix, ensures containment  
✅ Caches realpaths (validated in tests)  
✅ Symlink resolution (with graceful fallback on Windows)  
✅ Outside root paths return null  

## Review Checklist
✅ Outside root path ignored (returns null, not error)  
✅ Symlink resolved (with Windows permission handling)  
✅ All tests pass (63 total in suite)  
✅ No regressions in existing tests  
✅ TypeScript compilation successful  

## Dependencies
- Depends on: B02 (Config Validation) - COMPLETED
- Required by: B04 (File Discovery)

## Out of Scope
- Multi-root support (as specified in bead)
- Case-insensitive filesystem handling
- Network paths

## Notes
- Symlink tests gracefully skip on Windows without admin privileges
- Path caching is essential for performance when processing many files
- Function is pure and stateless except for cache (which can be cleared)
