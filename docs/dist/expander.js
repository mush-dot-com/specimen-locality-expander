import { compareCodePoint, normalizeCountryCode, normalizeSearchKey } from "./normalize.js";
import { BUILTIN_EXPANSION_RULES, CARDINAL_EXPANSIONS, EXPANDER_RULESET_VERSION, ISO_COUNTRY_NAMES, SITE_NOTE_KEYWORDS, } from "./rules.js";
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_PRODUCT = 64;
const CAUTION_POLICIES = new Set([
    "builtin_ambiguous",
    "blocked_collision",
    "historic_standard_review",
    "historical_search_only",
    "census_style_review",
    "historical_map_review",
    "translation_style_review",
]);
function addPolicyWarnings(rule, target, countryMissing, featureType) {
    if (rule.scopePolicy === "blocked_collision") {
        target.add("blocked_collision_expansion");
    }
    else if (rule.scopePolicy === "builtin_ambiguous") {
        target.add("ambiguous_abbreviation");
    }
    else if (rule.scopePolicy === "historic_standard_review") {
        target.add("historic_standard_review");
    }
    else if (rule.scopePolicy === "historical_search_only") {
        target.add("historical_search_only");
    }
    else if (rule.scopePolicy === "census_style_review") {
        target.add("census_style_review");
    }
    else if (rule.scopePolicy === "translation_style_review") {
        target.add("translation_style_review");
    }
    if (rule.requiresReliefContext || (rule.featureScope === "mountain_generic" && rule.countryCode === "MX")) {
        target.add("requires_relief_context");
        if (featureType && featureType !== "mountain") {
            target.add("feature_type_mismatch");
        }
    }
    if (countryMissing && rule.countryCode !== null) {
        target.add("country_context_missing");
    }
}
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function isThaiPrefixRule(rule) {
    return rule.countryCode === "TH" && /[\u0e00-\u0e7f]/.test(rule.abbreviation);
}
function matchesLeadingAbbr(segment, rule) {
    const abbr = rule.abbreviation;
    if (isThaiPrefixRule(rule)) {
        const re = new RegExp(`^(${escapeRegex(abbr)})(\\s*\\S.*)$`);
        const m = re.exec(segment);
        if (!m)
            return null;
        return { prefix: "", matchedToken: m[1], rest: m[2] };
    }
    // Match at start OR immediately after whitespace (e.g. after emoji "🪲 " or combining mark "e\u0301 ")
    // while never matching inside a word like "Mountview" or "xMt.".
    const re = new RegExp(`^(.*?\\s)?(${escapeRegex(abbr)})(\\s+.*)$`, "i");
    const m = re.exec(segment);
    if (!m)
        return null;
    const prefix = m[1] ?? "";
    // Avoid triggering inside multi-word proper names like "Mount St. Helens":
    // only allow non-empty prefix when it contains non-ASCII/emoji or combining marks.
    if (prefix.length > 0 && /^[a-z0-9\s.'-]+$/i.test(prefix)) {
        return null;
    }
    return { prefix, matchedToken: m[2], rest: m[3] };
}
function matchesTrailingAbbr(segment, rule) {
    const abbr = rule.abbreviation;
    const re = new RegExp(`^(.*\\s)(${escapeRegex(abbr)})$`, "i");
    const m = re.exec(segment);
    if (!m)
        return null;
    return { prefix: m[1], matchedToken: m[2] };
}
function candidateCautionRank(cand) {
    if (!cand.requiresReview && cand.warnings.length === 0)
        return 0;
    if (cand.warnings.includes("blocked_collision_expansion"))
        return 2;
    return 1;
}
function mergeSegmentOption(map, option) {
    const existing = map.get(option.text);
    if (!existing) {
        map.set(option.text, option);
        return;
    }
    const mergedWarnings = [...new Set([...existing.warnings, ...option.warnings])].sort(compareCodePoint);
    const repSeen = new Set(existing.replacements.map((r) => `${r.start}|${r.end}|${r.from}|${r.to}|${r.ruleId}`));
    const mergedReps = [...existing.replacements];
    for (const r of option.replacements) {
        const sig = `${r.start}|${r.end}|${r.from}|${r.to}|${r.ruleId}`;
        if (!repSeen.has(sig)) {
            repSeen.add(sig);
            mergedReps.push(r);
        }
    }
    map.set(option.text, {
        text: option.text,
        replacements: mergedReps,
        warnings: mergedWarnings,
        countryCode: existing.countryCode ?? option.countryCode,
    });
}
function splitRawSegments(text, baseOffset) {
    const segments = [];
    let cursor = 0;
    while (cursor <= text.length) {
        const commaIdx = text.indexOf(",", cursor);
        const segEnd = commaIdx === -1 ? text.length : commaIdx;
        const rawSlice = text.slice(cursor, segEnd);
        const leadingWs = rawSlice.match(/^\s*/)?.[0].length ?? 0;
        const trimmed = rawSlice.trim();
        if (trimmed.length > 0) {
            segments.push({
                rawText: trimmed,
                startOffset: baseOffset + cursor + leadingWs,
            });
        }
        if (commaIdx === -1)
            break;
        cursor = commaIdx + 1;
    }
    return segments;
}
export function createLocalityExpander(options = {}) {
    const includeBuiltin = options.includeBuiltinRules !== false;
    const allRules = [
        ...(includeBuiltin ? BUILTIN_EXPANSION_RULES : []),
        ...(options.localeRules ?? []),
    ];
    // Canonical sort of rules so rule input order never changes results
    allRules.sort((a, b) => {
        const cc = compareCodePoint(a.countryCode ?? "", b.countryCode ?? "");
        if (cc !== 0)
            return cc;
        const ab = compareCodePoint(a.abbreviation, b.abbreviation);
        if (ab !== 0)
            return ab;
        const pol = compareCodePoint(a.scopePolicy, b.scopePolicy);
        if (pol !== 0)
            return pol;
        return compareCodePoint(a.expansions.join(";"), b.expansions.join(";"));
    });
    const registeredByKey = new Map();
    for (const entry of options.registeredEntries ?? []) {
        const key = normalizeSearchKey(entry.abbreviation);
        if (!key)
            continue;
        let bucket = registeredByKey.get(key);
        if (!bucket) {
            bucket = [];
            registeredByKey.set(key, bucket);
        }
        bucket.push(entry);
    }
    function getRulesForCountry(countryCode) {
        const cc = normalizeCountryCode(countryCode);
        return Object.freeze(allRules.filter((r) => r.countryCode === cc));
    }
    function applicableRules(countryCode) {
        if (countryCode === null)
            return allRules;
        return allRules.filter((r) => r.countryCode === countryCode || r.countryCode === null);
    }
    function lookupAbbreviation(abbreviation, context) {
        const key = normalizeSearchKey(abbreviation);
        const cc = context?.countryCode ? normalizeCountryCode(context.countryCode) : null;
        return Object.freeze(applicableRules(cc).filter((r) => normalizeSearchKey(r.abbreviation) === key));
    }
    function expandSingleSegment(rawSeg, effectiveCountryCode, featureType, contextMode) {
        const segment = rawSeg.rawText;
        const baseOffset = rawSeg.startOffset;
        const segKey = normalizeSearchKey(segment);
        const optionMap = new Map();
        const countryMissing = effectiveCountryCode === null;
        // 1. Registered exact alias entry (attaches placeId & source)
        const regHits = registeredByKey.get(segKey) ?? [];
        for (const entry of regHits) {
            if (effectiveCountryCode &&
                entry.countryCode &&
                normalizeCountryCode(entry.countryCode) !== effectiveCountryCode) {
                continue;
            }
            mergeSegmentOption(optionMap, {
                text: entry.fullName,
                replacements: [
                    {
                        start: baseOffset,
                        end: baseOffset + segment.length,
                        from: segment,
                        to: entry.fullName,
                        ruleId: "registered_alias",
                        scopePolicy: "registered_alias",
                        countryCode: entry.countryCode ?? effectiveCountryCode,
                        sourceUrl: "",
                        note: "Matched registered abbreviation entry",
                        ...(entry.placeId ? { placeId: entry.placeId } : {}),
                        source: entry.source,
                    },
                ],
                warnings: [],
                countryCode: entry.countryCode ?? effectiveCountryCode,
            });
        }
        const rules = applicableRules(effectiveCountryCode);
        // 2. Exact segment match (e.g. "CA", "B.C.", "BC", "OFS", "GP")
        const segMatchedRules = rules.filter((r) => r.positions.includes("segment") && normalizeSearchKey(r.abbreviation) === segKey);
        for (const rule of segMatchedRules) {
            const warns = new Set();
            addPolicyWarnings(rule, warns, countryMissing, featureType);
            for (const exp of rule.expansions) {
                mergeSegmentOption(optionMap, {
                    text: exp,
                    replacements: [
                        {
                            start: baseOffset,
                            end: baseOffset + segment.length,
                            from: segment,
                            to: exp,
                            ruleId: rule.ruleId,
                            scopePolicy: rule.scopePolicy,
                            countryCode: rule.countryCode,
                            sourceUrl: rule.sourceUrl,
                            note: rule.note,
                        },
                    ],
                    warnings: [...warns],
                    countryCode: rule.countryCode,
                });
            }
        }
        const isoCodeCandidate = segment.toUpperCase();
        if (countryMissing && /^[A-Z]{2}$/.test(isoCodeCandidate) && ISO_COUNTRY_NAMES[isoCodeCandidate]) {
            const countryName = ISO_COUNTRY_NAMES[isoCodeCandidate];
            mergeSegmentOption(optionMap, {
                text: countryName,
                replacements: [
                    {
                        start: baseOffset,
                        end: baseOffset + segment.length,
                        from: segment,
                        to: countryName,
                        ruleId: "country_iso_code",
                        scopePolicy: "country_iso_code",
                        countryCode: isoCodeCandidate,
                        sourceUrl: "",
                        note: "ISO 3166-1 alpha-2 country code interpretation",
                    },
                ],
                warnings: [],
                countryCode: isoCodeCandidate,
            });
        }
        // 3. Cardinal site-note expansion (e.g. "N trailhead" -> "north trailhead")
        const cardMatch = /^([NSEW]|NE|NW|SE|SW)(\s+\S.*)$/.exec(segment);
        if (cardMatch) {
            const abbr = cardMatch[1];
            const restWithWs = cardMatch[2];
            const restTrimmed = restWithWs.trimStart();
            const firstNextWord = restTrimmed.split(/\s+/)[0].toLowerCase().replace(/[.,;:]+$/, "");
            if (contextMode === "site_note" || SITE_NOTE_KEYWORDS.has(firstNextWord)) {
                const expandedDir = CARDINAL_EXPANSIONS[abbr];
                if (expandedDir) {
                    mergeSegmentOption(optionMap, {
                        text: `${expandedDir}${restWithWs}`,
                        replacements: [
                            {
                                start: baseOffset,
                                end: baseOffset + abbr.length,
                                from: abbr,
                                to: expandedDir,
                                ruleId: "builtin_cardinal_site_note",
                                scopePolicy: "builtin_cardinal",
                                countryCode: null,
                                sourceUrl: "",
                                note: "Expanded cardinal direction before confirmed site-note keyword",
                            },
                        ],
                        warnings: [],
                        countryCode: effectiveCountryCode,
                    });
                }
            }
        }
        // 4. Leading abbreviation in segment (handles exact UTF-16 offsets)
        const leadingHits = [];
        for (const rule of rules) {
            if (!rule.positions.includes("leading"))
                continue;
            if (rule.requiresReliefContext &&
                featureType !== undefined &&
                featureType !== "mountain") {
                continue;
            }
            const hit = matchesLeadingAbbr(segment, rule);
            if (!hit)
                continue;
            leadingHits.push({ rule, ...hit });
        }
        const leadingCountryTokens = new Set(leadingHits
            .filter((h) => h.rule.countryCode !== null && effectiveCountryCode !== null)
            .map((h) => normalizeSearchKey(h.matchedToken)));
        for (const hit of leadingHits) {
            if (hit.rule.countryCode === null &&
                effectiveCountryCode !== null &&
                leadingCountryTokens.has(normalizeSearchKey(hit.matchedToken))) {
                continue;
            }
            if (regHits.length > 0 && hit.rule.countryCode === null) {
                continue;
            }
            const warns = new Set();
            addPolicyWarnings(hit.rule, warns, countryMissing, featureType);
            const tokenStart = baseOffset + hit.prefix.length;
            for (const exp of hit.rule.expansions) {
                mergeSegmentOption(optionMap, {
                    text: `${hit.prefix}${exp}${hit.rest}`,
                    replacements: [
                        {
                            start: tokenStart,
                            end: tokenStart + hit.matchedToken.length,
                            from: hit.matchedToken,
                            to: exp,
                            ruleId: hit.rule.ruleId,
                            scopePolicy: hit.rule.scopePolicy,
                            countryCode: hit.rule.countryCode,
                            sourceUrl: hit.rule.sourceUrl,
                            note: hit.rule.note,
                        },
                    ],
                    warnings: [...warns],
                    countryCode: hit.rule.countryCode,
                });
            }
        }
        // 5. Trailing abbreviation in segment (exact UTF-16 offsets)
        const trailingHits = [];
        for (const rule of rules) {
            if (!rule.positions.includes("trailing"))
                continue;
            const hit = matchesTrailingAbbr(segment, rule);
            if (!hit)
                continue;
            if (rule.abbreviation.length === 1 && hit.matchedToken !== rule.abbreviation) {
                continue;
            }
            trailingHits.push({ rule, ...hit });
        }
        const trailingCountryTokens = new Set(trailingHits
            .filter((h) => h.rule.countryCode !== null && effectiveCountryCode !== null)
            .map((h) => normalizeSearchKey(h.matchedToken)));
        for (const hit of trailingHits) {
            if (hit.rule.countryCode === null &&
                effectiveCountryCode !== null &&
                trailingCountryTokens.has(normalizeSearchKey(hit.matchedToken))) {
                continue;
            }
            const warns = new Set();
            addPolicyWarnings(hit.rule, warns, countryMissing, featureType);
            const tokenStart = baseOffset + hit.prefix.length;
            for (const exp of hit.rule.expansions) {
                mergeSegmentOption(optionMap, {
                    text: `${hit.prefix}${exp}`,
                    replacements: [
                        {
                            start: tokenStart,
                            end: tokenStart + hit.matchedToken.length,
                            from: hit.matchedToken,
                            to: exp,
                            ruleId: hit.rule.ruleId,
                            scopePolicy: hit.rule.scopePolicy,
                            countryCode: hit.rule.countryCode,
                            sourceUrl: hit.rule.sourceUrl,
                            note: hit.rule.note,
                        },
                    ],
                    warnings: [...warns],
                    countryCode: hit.rule.countryCode,
                });
            }
        }
        if (optionMap.size === 0) {
            return [
                {
                    text: segment,
                    replacements: [],
                    warnings: [],
                    countryCode: effectiveCountryCode,
                },
            ];
        }
        const optionsList = [...optionMap.values()];
        if (optionsList.length > 1) {
            return optionsList.map((opt) => ({
                ...opt,
                warnings: [...new Set([...opt.warnings, "ambiguous_abbreviation"])].sort(compareCodePoint),
            }));
        }
        return optionsList;
    }
    function expand(query) {
        const rawLocality = query?.verbatimLocality;
        const verbatimLocality = typeof rawLocality === "string" ? rawLocality : "";
        if (typeof rawLocality !== "string" || rawLocality.trim().length === 0) {
            return Object.freeze({
                verbatimLocality,
                rulesetVersion: EXPANDER_RULESET_VERSION,
                status: "invalid_input",
                warnings: Object.freeze(["invalid_verbatim_locality"]),
                candidates: Object.freeze([]),
                totalCandidates: 0,
                totalIsExact: true,
            });
        }
        const limit = query.limit ?? DEFAULT_LIMIT;
        if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
            return Object.freeze({
                verbatimLocality,
                rulesetVersion: EXPANDER_RULESET_VERSION,
                status: "invalid_input",
                warnings: Object.freeze(["invalid_limit"]),
                candidates: Object.freeze([]),
                totalCandidates: 0,
                totalIsExact: true,
            });
        }
        const leadingWsLen = verbatimLocality.match(/^\s*/)?.[0].length ?? 0;
        const trimmedRight = verbatimLocality.trimEnd();
        const trimmedContent = trimmedRight.slice(leadingWsLen);
        const explicitCountry = query.countryCode && query.countryCode.trim().length > 0
            ? normalizeCountryCode(query.countryCode)
            : null;
        // Detect optional leading ISO prefix like "JP: ..." directly on raw verbatimLocality
        let prefixCountryCode = null;
        let bodyOffset = leadingWsLen;
        let bodyText = trimmedContent;
        let prefixReplacement = null;
        const prefixMatch = /^([A-Za-z]{2}:)(\s*)(.*)$/s.exec(trimmedContent);
        if (prefixMatch) {
            const codeToken = prefixMatch[1];
            const code = normalizeCountryCode(codeToken.slice(0, 2));
            if (ISO_COUNTRY_NAMES[code]) {
                prefixCountryCode = code;
                const afterPrefixWs = prefixMatch[2];
                bodyOffset = leadingWsLen + codeToken.length + afterPrefixWs.length;
                bodyText = prefixMatch[3];
                prefixReplacement = {
                    start: leadingWsLen,
                    end: leadingWsLen + codeToken.length,
                    from: codeToken,
                    to: ISO_COUNTRY_NAMES[code],
                    ruleId: "country_iso_prefix",
                    scopePolicy: "country_iso_prefix",
                    countryCode: code,
                    sourceUrl: "",
                    note: "Expanded ISO country prefix",
                };
            }
        }
        if (explicitCountry && prefixCountryCode && explicitCountry !== prefixCountryCode) {
            return Object.freeze({
                verbatimLocality,
                rulesetVersion: EXPANDER_RULESET_VERSION,
                status: "needs_review",
                warnings: Object.freeze(["country_conflict"]),
                candidates: Object.freeze([]),
                totalCandidates: 0,
                totalIsExact: true,
            });
        }
        const effectiveCountryCode = explicitCountry ?? prefixCountryCode;
        const rawSegments = splitRawSegments(bodyText, bodyOffset);
        const segmentOptions = [];
        if (prefixReplacement) {
            segmentOptions.push([
                {
                    text: prefixReplacement.to,
                    replacements: [prefixReplacement],
                    warnings: [],
                    countryCode: prefixCountryCode,
                },
            ]);
        }
        for (const seg of rawSegments) {
            segmentOptions.push(expandSingleSegment(seg, effectiveCountryCode, query.featureType, query.context));
        }
        // Bounded Cartesian product: ONLY flag combination_limit_reached if a 65th+ item exists!
        let combined = [
            { text: "", replacements: [], warnings: [], countryCode: effectiveCountryCode },
        ];
        let hasUnexplored = false;
        for (const opts of segmentOptions) {
            const next = [];
            let segTruncated = false;
            for (const acc of combined) {
                for (const opt of opts) {
                    if (next.length >= MAX_PRODUCT) {
                        hasUnexplored = true;
                        segTruncated = true;
                        break;
                    }
                    next.push({
                        text: acc.text.length > 0 ? `${acc.text}, ${opt.text}` : opt.text,
                        replacements: [...acc.replacements, ...opt.replacements],
                        warnings: [...new Set([...acc.warnings, ...opt.warnings])],
                        countryCode: acc.countryCode ?? opt.countryCode,
                    });
                }
                if (segTruncated)
                    break;
            }
            combined = next;
        }
        const expandedOnly = combined.filter((c) => c.replacements.length > 0);
        if (expandedOnly.length === 0) {
            return Object.freeze({
                verbatimLocality,
                rulesetVersion: EXPANDER_RULESET_VERSION,
                status: "unchanged",
                warnings: Object.freeze([]),
                candidates: Object.freeze([]),
                totalCandidates: 0,
                totalIsExact: true,
            });
        }
        const dedupMap = new Map();
        for (const item of expandedOnly) {
            const sortedWarnings = [...new Set(item.warnings)].sort(compareCodePoint);
            const requiresReview = sortedWarnings.length > 0 ||
                item.replacements.some((r) => CAUTION_POLICIES.has(r.scopePolicy));
            const existing = dedupMap.get(item.text);
            if (!existing) {
                dedupMap.set(item.text, {
                    expandedText: item.text,
                    countryCode: item.countryCode,
                    replacements: Object.freeze(item.replacements.map((r) => Object.freeze(r))),
                    warnings: Object.freeze(sortedWarnings),
                    requiresReview,
                });
            }
            else {
                const mergedWarn = [...new Set([...existing.warnings, ...sortedWarnings])].sort(compareCodePoint);
                dedupMap.set(item.text, {
                    ...existing,
                    warnings: Object.freeze(mergedWarn),
                    requiresReview: existing.requiresReview || requiresReview,
                });
            }
        }
        const allCandidates = [...dedupMap.values()].sort((a, b) => {
            const cr = candidateCautionRank(a) - candidateCautionRank(b);
            if (cr !== 0)
                return cr;
            const tc = compareCodePoint(a.expandedText, b.expandedText);
            if (tc !== 0)
                return tc;
            const sigA = a.replacements.map((r) => r.ruleId).join("+");
            const sigB = b.replacements.map((r) => r.ruleId).join("+");
            return compareCodePoint(sigA, sigB);
        });
        const totalCandidates = allCandidates.length;
        const totalIsExact = !hasUnexplored;
        const topWarnings = new Set();
        for (const c of allCandidates) {
            for (const w of c.warnings)
                topWarnings.add(w);
        }
        if (totalCandidates > 1)
            topWarnings.add("multiple_candidates");
        if (hasUnexplored)
            topWarnings.add("combination_limit_reached");
        if (totalCandidates > limit)
            topWarnings.add("results_truncated");
        const needsReview = totalCandidates > 1 ||
            hasUnexplored ||
            topWarnings.size > 0 ||
            allCandidates.some((c) => c.requiresReview);
        return Object.freeze({
            verbatimLocality,
            rulesetVersion: EXPANDER_RULESET_VERSION,
            status: needsReview ? "needs_review" : "candidates",
            warnings: Object.freeze([...topWarnings].sort(compareCodePoint)),
            candidates: Object.freeze(allCandidates.slice(0, limit)),
            totalCandidates,
            totalIsExact,
        });
    }
    return Object.freeze({ expand, lookupAbbreviation, getRulesForCountry });
}
