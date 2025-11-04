/**
 * Configuration type definitions for CDA layering PoC
 * Spec Refs: §5, §22 item 1
 */

/**
 * Layer import deny rule
 */
export interface LayerDenyRule {
  from: string;
  to: string;
}

/**
 * Layering rule configuration
 */
export interface LayeringRuleConfig {
  deny: LayerDenyRule[];
}

/**
 * Rules configuration
 */
export interface RulesConfig {
  layering: LayeringRuleConfig;
}

/**
 * Reporting configuration
 */
export interface ReportingConfig {
  human?: boolean;
}

/**
 * Main configuration structure
 */
export interface Config {
  version: number;
  layers: Record<string, string>;
  rules: RulesConfig;
  reporting?: ReportingConfig;
}

/**
 * Configuration load result
 */
export interface ConfigResult {
  config: Config;
  configHash: string; // sha256: prefixed hash
}
