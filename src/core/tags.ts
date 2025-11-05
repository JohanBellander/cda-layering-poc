/**
 * Tag validation module
 * Spec Refs: §6.3 Tags, §5.1 rule id synergy
 *
 * Provides validation for finding tags. Tags must be either:
 * - Canonical tags (predefined set)
 * - Custom tags starting with 'x-' prefix
 */

/**
 * Canonical tags that don't require x- prefix
 * Spec Ref: §6.3
 */
export const CANONICAL_TAGS = ['arch', 'layering', 'ux', 'primary-action'] as const;

/**
 * Type representing a canonical tag
 */
export type CanonicalTag = (typeof CANONICAL_TAGS)[number];

/**
 * Validates a tag against canonical tags or x- prefix requirement
 * Spec Ref: §6.3 Tag Extension Policy
 *
 * Valid tags are:
 * - One of the canonical tags: arch, layering, ux, primary-action
 * - Custom tags starting with x- followed by lowercase letter and optional lowercase letters, numbers, or hyphens
 *
 * @param tag - The tag to validate
 * @returns true if valid, false otherwise
 *
 * @example
 * isValidTag('arch') // true (canonical)
 * isValidTag('layering') // true (canonical)
 * isValidTag('x-custom') // true (custom with x- prefix)
 * isValidTag('x-legacy-123') // true (custom with x- prefix)
 * isValidTag('custom') // false (not canonical, no x-)
 * isValidTag('X-custom') // false (uppercase X)
 * isValidTag('x-123') // false (starts with number)
 * isValidTag('x-') // false (empty after x-)
 */
export function isValidTag(tag: string): boolean {
  // Check if it's a canonical tag
  if (CANONICAL_TAGS.includes(tag as any)) {
    return true;
  }
  // Check if it starts with x- and follows the pattern
  // Pattern: x- followed by lowercase letter, then optional lowercase letters, numbers, or hyphens
  return /^x-[a-z][a-z0-9-]*$/.test(tag);
}

/**
 * Validates an array of tags
 *
 * @param tags - Array of tags to validate
 * @returns Array of invalid tags, empty if all valid
 *
 * @example
 * validateTags(['arch', 'layering']) // []
 * validateTags(['custom', 'x-valid']) // ['custom']
 */
export function validateTags(tags: string[]): string[] {
  return tags.filter((tag) => !isValidTag(tag));
}

/**
 * Checks if an array of tags contains duplicates
 *
 * @param tags - Array of tags to check
 * @returns true if duplicates exist, false otherwise
 *
 * @example
 * hasDuplicateTags(['arch', 'layering']) // false
 * hasDuplicateTags(['arch', 'arch']) // true
 */
export function hasDuplicateTags(tags: string[]): boolean {
  const uniqueTags = new Set(tags);
  return uniqueTags.size !== tags.length;
}

/**
 * Gets duplicate tags from an array
 *
 * @param tags - Array of tags to check
 * @returns Array of duplicate tags
 *
 * @example
 * getDuplicateTags(['arch', 'layering', 'arch']) // ['arch']
 * getDuplicateTags(['arch', 'layering']) // []
 */
export function getDuplicateTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const tag of tags) {
    if (seen.has(tag)) {
      duplicates.add(tag);
    } else {
      seen.add(tag);
    }
  }

  return Array.from(duplicates);
}
