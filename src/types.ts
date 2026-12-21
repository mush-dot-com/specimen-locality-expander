export type FeatureType =
  | "mountain"
  | "river"
  | "island"
  | "locality"
  | "municipality"
  | "other";

export type LocaleRulePolicy =
  | "builtin_standard"
  | "builtin_ambiguous"
  | "builtin_cardinal"
  | "registered_alias"
  | "country_iso_prefix"
  | "country_iso_code"
  | "print_opt_in"
  | "postal_opt_in"
  | "protect_full"
  | "blocked_collision"
  | "topographic_style_review"
  | "historic_standard_review"
  | "census_style_review"
  | "historical_search_only"
  | "historical_map_review"
  | "typed_review"
  | "translation_style_review";

export type ExpansionPosition = "segment" | "leading" | "trailing";

export type SourceRef = Readonly<{
  datasetId: string;
  dataVersion: string;
  recordId: string;
}>;

/**
 * Interoperability contract compatible with specimen-locality-kit & specimen-field-label-kit.
 */
export type LocalityCandidateRef = Readonly<{
  placeId: string;
  name: string;
  countryCode: string;
  adminPath: readonly string[];
  featureType: FeatureType;
  source: SourceRef;
}>;

export type ExpansionRule = Readonly<{
  ruleId: string;
  abbreviation: string;
  expansions: readonly string[];
  /** null means global / country-agnostic English rule */
  countryCode: string | null;
  featureScope: string;
  scopePolicy: LocaleRulePolicy;
  positions: readonly ExpansionPosition[];
  sourceUrl: string;
  note: string;
  requiresReliefContext?: boolean;
}>;

export type RegisteredAbbreviationEntry = Readonly<{
  abbreviation: string;
  fullName: string;
  countryCode?: string;
  featureType?: FeatureType;
  placeId?: string;
  source: SourceRef;
}>;

export type ExpandQuery = Readonly<{
  verbatimLocality: string;
  countryCode?: string;
  featureType?: FeatureType;
  context?: "auto" | "site_note" | "street" | "admin";
  limit?: number;
}>;

export type TokenReplacement = Readonly<{
  /** UTF-16 inclusive start offset inside query.verbatimLocality */
  start: number;
  /** UTF-16 exclusive end offset inside query.verbatimLocality */
  end: number;
  from: string;
  to: string;
  ruleId: string;
  scopePolicy: LocaleRulePolicy;
  countryCode: string | null;
  sourceUrl: string;
  note: string;
  placeId?: string;
  source?: SourceRef;
}>;

export type ExpandedCandidate = Readonly<{
  expandedText: string;
  countryCode: string | null;
  replacements: readonly TokenReplacement[];
  warnings: readonly string[];
  requiresReview: boolean;
}>;

export type ExpandStatus =
  | "candidates"
  | "needs_review"
  | "unchanged"
  | "invalid_input";

export type ExpandResult = Readonly<{
  verbatimLocality: string;
  rulesetVersion: string;
  status: ExpandStatus;
  warnings: readonly string[];
  candidates: readonly ExpandedCandidate[];
  totalCandidates: number;
  /** false when combination cap (64) stopped exploration before finishing; totalCandidates is then a lower bound */
  totalIsExact: boolean;
}>;

export type ExpanderOptions = Readonly<{
  localeRules?: readonly ExpansionRule[];
  registeredEntries?: readonly RegisteredAbbreviationEntry[];
  includeBuiltinRules?: boolean;
}>;

export type LocalityExpander = Readonly<{
  expand: (query: ExpandQuery) => ExpandResult;
  lookupAbbreviation: (
    abbreviation: string,
    context?: Readonly<{ countryCode?: string; featureType?: FeatureType }>,
  ) => readonly ExpansionRule[];
  getRulesForCountry: (countryCode: string) => readonly ExpansionRule[];
}>;
