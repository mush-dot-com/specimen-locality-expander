import { parseLocaleRulesTsv } from "specimen-locale-rules-data";
export const EXPANDER_RULESET_VERSION = "0.2.0";
export const ISO_COUNTRY_NAMES = Object.freeze({
    JP: "Japan",
    US: "United States",
    CA: "Canada",
    MY: "Malaysia",
    VN: "Vietnam",
    ZA: "South Africa",
    TH: "Thailand",
    MX: "Mexico",
    TW: "Taiwan",
    DZ: "Algeria",
    FR: "France",
    CH: "Switzerland",
    ID: "Indonesia",
    GB: "United Kingdom",
    AU: "Australia",
    NZ: "New Zealand",
    IN: "India",
    DE: "Germany",
    IT: "Italy",
    ES: "Spain",
    BR: "Brazil",
    CN: "China",
    KR: "South Korea",
    PH: "Philippines",
    MM: "Myanmar",
    TR: "Türkiye",
});
export const SITE_NOTE_KEYWORDS = new Set([
    "trailhead",
    "trail",
    "slope",
    "side",
    "ridge",
    "base",
    "camp",
    "foot",
    "pass",
    "valley",
    "entrance",
    "face",
    "peak",
    "end",
    "part",
    "bank",
    "shore",
    "coast",
    "edge",
    "flank",
    "spur",
    "route",
    "road",
    "summit",
    "approach",
]);
export const CARDINAL_EXPANSIONS = Object.freeze({
    N: "north",
    S: "south",
    E: "east",
    W: "west",
    NE: "northeast",
    NW: "northwest",
    SE: "southeast",
    SW: "southwest",
});
const POS_LEADING = Object.freeze(["leading"]);
const POS_TRAILING = Object.freeze(["trailing"]);
const POS_BOTH = Object.freeze(["leading", "trailing"]);
const POS_SEGMENT = Object.freeze(["segment"]);
export const BUILTIN_EXPANSION_RULES = Object.freeze([
    {
        ruleId: "builtin_mt_dot",
        abbreviation: "Mt.",
        expansions: Object.freeze(["Mount"]),
        countryCode: null,
        featureScope: "mountain_generic",
        scopePolicy: "builtin_standard",
        positions: POS_LEADING,
        sourceUrl: "",
        note: "Standard English mountain label abbreviation",
    },
    {
        ruleId: "builtin_mt",
        abbreviation: "Mt",
        expansions: Object.freeze(["Mount"]),
        countryCode: null,
        featureScope: "mountain_generic",
        scopePolicy: "builtin_standard",
        positions: POS_LEADING,
        sourceUrl: "",
        note: "Standard English mountain label abbreviation (without period)",
    },
    {
        ruleId: "builtin_mtn_dot",
        abbreviation: "Mtn.",
        expansions: Object.freeze(["Mountain"]),
        countryCode: null,
        featureScope: "mountain_generic",
        scopePolicy: "builtin_standard",
        positions: POS_BOTH,
        sourceUrl: "",
        note: "Standard English mountain abbreviation",
    },
    {
        ruleId: "builtin_mtn",
        abbreviation: "Mtn",
        expansions: Object.freeze(["Mountain"]),
        countryCode: null,
        featureScope: "mountain_generic",
        scopePolicy: "builtin_standard",
        positions: POS_BOTH,
        sourceUrl: "",
        note: "Standard English mountain abbreviation (without period)",
    },
    {
        ruleId: "builtin_pref_dot",
        abbreviation: "Pref.",
        expansions: Object.freeze(["Prefecture"]),
        countryCode: null,
        featureScope: "administrative_generic",
        scopePolicy: "builtin_standard",
        positions: POS_TRAILING,
        sourceUrl: "",
        note: "Administrative suffix Prefecture",
    },
    {
        ruleId: "builtin_prov_dot",
        abbreviation: "Prov.",
        expansions: Object.freeze(["Province"]),
        countryCode: null,
        featureScope: "administrative_generic",
        scopePolicy: "builtin_standard",
        positions: POS_TRAILING,
        sourceUrl: "",
        note: "Administrative suffix Province",
    },
    {
        ruleId: "builtin_co_dot",
        abbreviation: "Co.",
        expansions: Object.freeze(["County"]),
        countryCode: null,
        featureScope: "administrative_generic",
        scopePolicy: "builtin_standard",
        positions: POS_TRAILING,
        sourceUrl: "",
        note: "Administrative suffix County",
    },
    {
        ruleId: "builtin_dist_dot",
        abbreviation: "Dist.",
        expansions: Object.freeze(["District"]),
        countryCode: null,
        featureScope: "administrative_generic",
        scopePolicy: "builtin_standard",
        positions: POS_TRAILING,
        sourceUrl: "",
        note: "Administrative suffix District",
    },
    {
        ruleId: "builtin_dept_dot",
        abbreviation: "Dept.",
        expansions: Object.freeze(["Department"]),
        countryCode: null,
        featureScope: "administrative_generic",
        scopePolicy: "builtin_standard",
        positions: POS_TRAILING,
        sourceUrl: "",
        note: "Administrative suffix Department",
    },
    {
        ruleId: "builtin_is_dot",
        abbreviation: "Is.",
        expansions: Object.freeze(["Island"]),
        countryCode: null,
        featureScope: "island_generic",
        scopePolicy: "builtin_standard",
        positions: POS_BOTH,
        sourceUrl: "",
        note: "Standard English Island abbreviation",
    },
    {
        ruleId: "builtin_isl_dot",
        abbreviation: "Isl.",
        expansions: Object.freeze(["Island"]),
        countryCode: null,
        featureScope: "island_generic",
        scopePolicy: "builtin_standard",
        positions: POS_BOTH,
        sourceUrl: "",
        note: "Standard English Island abbreviation",
    },
    {
        ruleId: "builtin_pt_dot",
        abbreviation: "Pt.",
        expansions: Object.freeze(["Point"]),
        countryCode: null,
        featureScope: "typed_generic",
        scopePolicy: "builtin_standard",
        positions: POS_LEADING,
        sourceUrl: "",
        note: "Global English Point (do not confuse with MY Parit)",
    },
    {
        ruleId: "builtin_st_dot_ambiguous",
        abbreviation: "St.",
        expansions: Object.freeze(["Saint", "Street"]),
        countryCode: null,
        featureScope: "ambiguous_generic",
        scopePolicy: "builtin_ambiguous",
        positions: POS_LEADING,
        sourceUrl: "",
        note: "Ambiguous without context: Saint vs Street",
    },
]);
const SEGMENT_SCOPES = new Set([
    "province_or_territory",
    "state_or_district",
    "province",
    "historic_province",
]);
/**
 * Parses locale-rules-addon.tsv using the order-independent stable ruleId from
 * specimen-locale-rules-data (v0.2+). protect_full rows are kept ONLY as protection
 * checks and not as expansion targets.
 */
export function buildExpansionRulesFromLocaleTsv(tsvText) {
    const rows = parseLocaleRulesTsv(tsvText);
    const rules = [];
    for (const row of rows) {
        if (!row.candidate || row.scopePolicy === "protect_full")
            continue;
        if (row.writtenForms.length === 0)
            continue;
        const positions = SEGMENT_SCOPES.has(row.featureScope)
            ? POS_SEGMENT
            : POS_BOTH;
        const requiresReliefContext = row.featureScope === "mountain_generic" && row.note.toLowerCase().includes("relief");
        rules.push(Object.freeze({
            ruleId: row.ruleId,
            abbreviation: row.candidate,
            expansions: row.writtenForms,
            countryCode: row.countryCode || null,
            featureScope: row.featureScope,
            scopePolicy: row.scopePolicy,
            positions,
            sourceUrl: row.sourceUrl,
            note: row.note,
            ...(requiresReliefContext ? { requiresReliefContext: true } : {}),
        }));
    }
    return Object.freeze(rules);
}
