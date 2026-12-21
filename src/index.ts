export { createLocalityExpander } from "./expander.js";
export { compareCodePoint, normalizeCountryCode, normalizeSearchKey } from "./normalize.js";
export {
  buildExpansionRulesFromLocaleTsv,
  BUILTIN_EXPANSION_RULES,
  CARDINAL_EXPANSIONS,
  EXPANDER_RULESET_VERSION,
  ISO_COUNTRY_NAMES,
} from "./rules.js";
export type {
  ExpandedCandidate,
  ExpanderOptions,
  ExpandQuery,
  ExpandResult,
  ExpandStatus,
  ExpansionPosition,
  ExpansionRule,
  FeatureType,
  LocalityCandidateRef,
  LocalityExpander,
  LocaleRulePolicy,
  RegisteredAbbreviationEntry,
  SourceRef,
  TokenReplacement,
} from "./types.js";
