export const LOCALE_RULES_DATA_VERSION = "world-names-addon-v2";
export const EXPECTED_LOCALE_RULE_HEADERS = Object.freeze([
    "locale",
    "country_code",
    "feature_scope",
    "written_form",
    "candidate",
    "scope_policy",
    "source_url",
    "note",
]);
export class LocaleRulesValidationError extends Error {
    issues;
    constructor(issues) {
        super(`Locale rules validation failed (${issues.length} issue(s)): ` +
            issues.slice(0, 5).map((i) => `line ${i.line} [${i.column}] ${i.code}: ${i.message}`).join("; "));
        this.name = "LocaleRulesValidationError";
        this.issues = Object.freeze([...issues]);
    }
}
const KNOWN_POLICIES = new Set([
    "print_opt_in",
    "postal_opt_in",
    "protect_full",
    "blocked_collision",
    "topographic_style_review",
    "historic_standard_review",
    "census_style_review",
    "historical_search_only",
    "historical_map_review",
    "typed_review",
    "translation_style_review",
]);
function slugSegment(s) {
    const norm = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const ascii = norm.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (ascii.length > 0)
        return ascii;
    return "u" + [...s].map((ch) => ch.codePointAt(0).toString(16)).join("");
}
/**
 * Deterministic, row-order-independent and note-independent ruleId generator.
 */
export function computeStableRuleId(parts) {
    const cc = slugSegment(parts.countryCode);
    const scope = slugSegment(parts.featureScope);
    const policy = slugSegment(parts.scopePolicy);
    const written = slugSegment(parts.rawWrittenForm);
    const cand = parts.candidate.trim();
    return cand
        ? `lr:${cc}:${scope}:${policy}:${written}:${slugSegment(cand)}`
        : `lr:${cc}:${scope}:${policy}:${written}`;
}
function isValidHttpUrl(value) {
    return /^https?:\/\/[a-z0-9.-]+(?::\d{1,5})?(?:[/?#]\S*)?$/i.test(value);
}
function compareCodePoint(a, b) {
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
        const ca = a.codePointAt(i);
        const cb = b.codePointAt(j);
        if (ca !== cb)
            return ca < cb ? -1 : 1;
        i += ca > 0xffff ? 2 : 1;
        j += cb > 0xffff ? 2 : 1;
    }
    if (i < a.length)
        return 1;
    if (j < b.length)
        return -1;
    return 0;
}
export function validateLocaleRulesTsv(text) {
    const issues = [];
    const rows = [];
    const cleaned = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    const rawLines = cleaned.split(/\r?\n/);
    let headerIdx = -1;
    for (let i = 0; i < rawLines.length; i++) {
        if (rawLines[i].length > 0) {
            headerIdx = i;
            break;
        }
    }
    if (headerIdx === -1) {
        issues.push({
            severity: "error",
            code: "empty_file",
            line: 1,
            column: "*",
            message: "TSV file has no header row",
        });
        return Object.freeze({ rows: Object.freeze([]), issues: Object.freeze(issues) });
    }
    const headers = rawLines[headerIdx].split("\t");
    const headerLine = headerIdx + 1;
    // Duplicate header detection
    const seenHeaders = new Set();
    for (const h of headers) {
        if (seenHeaders.has(h)) {
            issues.push({
                severity: "error",
                code: "duplicate_header",
                line: headerLine,
                column: h,
                message: `Duplicate column header "${h}"`,
            });
        }
        seenHeaders.add(h);
    }
    // Missing required headers
    for (const req of EXPECTED_LOCALE_RULE_HEADERS) {
        if (!seenHeaders.has(req)) {
            issues.push({
                severity: "error",
                code: "missing_header",
                line: headerLine,
                column: req,
                message: `Required column "${req}" is missing`,
            });
        }
    }
    const idx = (col) => headers.indexOf(col);
    const iLocale = idx("locale");
    const iCountry = idx("country_code");
    const iScope = idx("feature_scope");
    const iWritten = idx("written_form");
    const iCand = idx("candidate");
    const iPolicy = idx("scope_policy");
    const iUrl = idx("source_url");
    const iNote = idx("note");
    const seenRuleKeys = new Set();
    for (let i = headerIdx + 1; i < rawLines.length; i++) {
        const lineStr = rawLines[i];
        if (lineStr.length === 0)
            continue;
        const lineNo = i + 1;
        const cols = lineStr.split("\t");
        if (cols.length !== headers.length) {
            issues.push({
                severity: "error",
                code: "column_count_mismatch",
                line: lineNo,
                column: "*",
                message: `Expected ${headers.length} columns, got ${cols.length}`,
            });
        }
        const locale = (iLocale >= 0 ? cols[iLocale] : "") ?? "";
        const countryRaw = (iCountry >= 0 ? cols[iCountry] : "") ?? "";
        const countryCode = countryRaw.trim().toUpperCase();
        const featureScope = ((iScope >= 0 ? cols[iScope] : "") ?? "").trim();
        const rawWrittenForm = (iWritten >= 0 ? cols[iWritten] : "") ?? "";
        const candidate = ((iCand >= 0 ? cols[iCand] : "") ?? "").trim();
        const policyRaw = ((iPolicy >= 0 ? cols[iPolicy] : "") ?? "").trim();
        const sourceUrl = ((iUrl >= 0 ? cols[iUrl] : "") ?? "").trim();
        const note = ((iNote >= 0 ? cols[iNote] : "") ?? "").trim();
        if (!countryCode) {
            issues.push({
                severity: "error",
                code: "empty_country_code",
                line: lineNo,
                column: "country_code",
                message: "country_code must not be empty",
            });
        }
        const writtenForms = rawWrittenForm
            .split(";")
            .map((s) => s.trim())
            .filter((s) => s.length > 0);
        if (writtenForms.length === 0) {
            issues.push({
                severity: "error",
                code: "empty_written_form",
                line: lineNo,
                column: "written_form",
                message: "written_form must not be empty",
            });
        }
        let scopePolicy = "typed_review";
        if (!KNOWN_POLICIES.has(policyRaw)) {
            issues.push({
                severity: "error",
                code: "unknown_policy",
                line: lineNo,
                column: "scope_policy",
                message: `Unknown scope_policy "${policyRaw}"`,
            });
        }
        else {
            scopePolicy = policyRaw;
        }
        // Empty candidate is strictly allowed ONLY for protect_full rows
        if (!candidate && policyRaw !== "protect_full") {
            issues.push({
                severity: "error",
                code: "empty_candidate",
                line: lineNo,
                column: "candidate",
                message: `candidate must not be empty for scope_policy "${policyRaw}"`,
            });
        }
        if (!isValidHttpUrl(sourceUrl)) {
            issues.push({
                severity: "error",
                code: "invalid_source_url",
                line: lineNo,
                column: "source_url",
                message: `Invalid source_url "${sourceUrl}"`,
            });
        }
        const ruleId = computeStableRuleId({
            countryCode: countryCode || "unknown",
            featureScope: featureScope || "unknown",
            scopePolicy: policyRaw || "unknown",
            rawWrittenForm,
            candidate,
        });
        if (seenRuleKeys.has(ruleId)) {
            issues.push({
                severity: "error",
                code: "duplicate_row",
                line: lineNo,
                column: "*",
                message: `Duplicate rule key "${ruleId}"`,
            });
        }
        seenRuleKeys.add(ruleId);
        const entryIds = writtenForms.length <= 1
            ? [ruleId]
            : writtenForms.map((w) => `${ruleId}#${slugSegment(w)}`);
        rows.push(Object.freeze({
            ruleId,
            entryIds: Object.freeze(entryIds),
            locale,
            countryCode,
            featureScope,
            rawWrittenForm,
            writtenForms: Object.freeze(writtenForms),
            candidate,
            scopePolicy,
            sourceUrl,
            note,
        }));
    }
    return Object.freeze({
        rows: Object.freeze(rows),
        issues: Object.freeze(issues.map((i) => Object.freeze(i))),
    });
}
/**
 * Compatibility parser: maps unknown policies to "typed_review" without throwing.
 * Prefer parseLocaleRulesTsvStrict() for release validation and strict loading.
 */
export function parseLocaleRulesTsv(text) {
    return validateLocaleRulesTsv(text).rows;
}
/**
 * Strict parser: throws LocaleRulesValidationError if any error-severity issue exists.
 */
export function parseLocaleRulesTsvStrict(text) {
    const { rows, issues } = validateLocaleRulesTsv(text);
    const errors = issues.filter((i) => i.severity === "error");
    if (errors.length > 0) {
        throw new LocaleRulesValidationError(errors);
    }
    return rows;
}
/**
 * Detects abbreviations (candidate) that have multiple distinct meanings within the same country.
 * Never deletes any colliding rule.
 */
export function detectRuleCollisions(rows) {
    const groups = new Map();
    for (const row of rows) {
        if (!row.candidate)
            continue;
        const key = `${row.countryCode}\u0000${row.candidate.normalize("NFKC").trim().toLowerCase()}`;
        let list = groups.get(key);
        if (!list) {
            list = [];
            groups.set(key, list);
        }
        list.push(row);
    }
    const collisions = [];
    for (const list of groups.values()) {
        const distinctWritten = [...new Set(list.flatMap((r) => r.writtenForms))].sort(compareCodePoint);
        if (distinctWritten.length <= 1 && list.length <= 1)
            continue;
        collisions.push(Object.freeze({
            countryCode: list[0].countryCode,
            candidate: list[0].candidate,
            ruleIds: Object.freeze(list.map((r) => r.ruleId).sort(compareCodePoint)),
            writtenForms: Object.freeze(distinctWritten),
            policies: Object.freeze([...new Set(list.map((r) => r.scopePolicy))].sort(compareCodePoint)),
        }));
    }
    collisions.sort((a, b) => {
        const cc = compareCodePoint(a.countryCode, b.countryCode);
        if (cc !== 0)
            return cc;
        return compareCodePoint(a.candidate, b.candidate);
    });
    return Object.freeze(collisions);
}
