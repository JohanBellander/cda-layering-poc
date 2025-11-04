/**
 * Finding type definitions for CDA layering PoC
 * Spec Refs: §5.2, §6.3, §8, §20, §23.4
 */

/**
 * Severity levels for findings
 * - error: Enforced architectural constraint violated → affects exit code
 * - warn: Guideline deviation → advisory only, does not change exit code
 * - info: Contextual advisory (counts, hints) → never impacts exit code
 */
export type Severity = 'error' | 'warn' | 'info';

/**
 * Severity rank for deterministic sorting (lower = higher priority)
 */
export const SEVERITY_RANK: Record<Severity, number> = {
  error: 0,
  warn: 1,
  info: 2,
};

/**
 * Location of a finding within a file
 */
export interface FindingLocation {
  /** POSIX-style relative path from root */
  path: string;
  /** Line number (1-indexed), optional */
  line?: number;
  /** Column number (1-indexed), optional */
  column?: number;
}

/**
 * A single finding (violation or informational message)
 */
export interface Finding {
  /** Rule identifier in format <domain>.<action> */
  ruleId: string;
  /** Finding severity level */
  severity: Severity;
  /** Human-readable finding message */
  message: string;
  /** Location information (optional for global findings like stats) */
  location?: FindingLocation;
  /** Optional remediation suggestion */
  suggest?: string;
  /** Categorization tags (canonical or x-prefixed) */
  tags?: string[];
}

/**
 * Canonical tags that don't require x- prefix
 */
export const CANONICAL_TAGS = ['arch', 'layering', 'ux', 'primary-action'] as const;

/**
 * Validates a rule ID against the format: ^[a-z]+\.[a-z0-9-]+$
 * @param ruleId - The rule ID to validate
 * @returns true if valid, false otherwise
 */
export function isValidRuleId(ruleId: string): boolean {
  return /^[a-z]+\.[a-z0-9-]+$/.test(ruleId);
}

/**
 * Validates a tag against canonical tags or x- prefix requirement
 * @param tag - The tag to validate
 * @returns true if valid, false otherwise
 */
export function isValidTag(tag: string): boolean {
  // Check if it's a canonical tag
  if (CANONICAL_TAGS.includes(tag as any)) {
    return true;
  }
  // Check if it starts with x- and follows the pattern
  return /^x-[a-z][a-z0-9-]*$/.test(tag);
}

/**
 * Builder for creating findings with validation
 */
export class FindingBuilder {
  private finding: Partial<Finding> = {};

  /**
   * Set the rule ID
   * @throws Error if rule ID is invalid
   */
  ruleId(id: string): this {
    if (!isValidRuleId(id)) {
      throw new Error(
        `Invalid ruleId: "${id}". Must match pattern ^[a-z]+\\.[a-z0-9-]+$`
      );
    }
    this.finding.ruleId = id;
    return this;
  }

  /**
   * Set the severity
   */
  severity(sev: Severity): this {
    this.finding.severity = sev;
    return this;
  }

  /**
   * Set the message
   */
  message(msg: string): this {
    if (!msg || msg.trim().length === 0) {
      throw new Error('Message cannot be empty');
    }
    this.finding.message = msg;
    return this;
  }

  /**
   * Set the location
   */
  location(loc: FindingLocation): this {
    this.finding.location = loc;
    return this;
  }

  /**
   * Set a suggestion
   */
  suggest(suggestion: string): this {
    this.finding.suggest = suggestion;
    return this;
  }

  /**
   * Set tags with validation
   * @throws Error if any tag is invalid
   */
  tags(tagList: string[]): this {
    // Validate all tags
    const invalidTags = tagList.filter((tag) => !isValidTag(tag));
    if (invalidTags.length > 0) {
      throw new Error(
        `Invalid tags: ${invalidTags.join(', ')}. Tags must be canonical (${CANONICAL_TAGS.join(', ')}) or start with 'x-'`
      );
    }
    // Check for duplicates
    const uniqueTags = [...new Set(tagList)];
    if (uniqueTags.length !== tagList.length) {
      throw new Error('Duplicate tags are not allowed');
    }
    this.finding.tags = tagList;
    return this;
  }

  /**
   * Build and return the finding
   * @throws Error if required fields are missing
   */
  build(): Finding {
    if (!this.finding.ruleId) {
      throw new Error('ruleId is required');
    }
    if (!this.finding.severity) {
      throw new Error('severity is required');
    }
    if (!this.finding.message) {
      throw new Error('message is required');
    }

    return this.finding as Finding;
  }
}
