import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";

import { getLocaleRulesDataDir, readLocaleRulesTsv } from "specimen-locale-rules-data/node";

import {
  buildExpansionRulesFromLocaleTsv,
  createLocalityExpander,
} from "../src/index.js";
import { createDefaultNodeExpander } from "../src-node/index.js";
import { FORBIDDEN_COORDINATE_KEYS, SAMPLE_REGISTERED_ENTRIES } from "./expectations.js";

const DATA_DIR = getLocaleRulesDataDir();
const rulesTsv = readLocaleRulesTsv();

function assertNoCoordinates(value: unknown, path = "$"): void {
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoCoordinates(v, `${path}[${i}]`));
    return;
  }
  for (const [k, v] of Object.entries(value)) {
    assert.equal(FORBIDDEN_COORDINATE_KEYS.has(k), false, `Forbidden key ${k} at ${path}.${k}`);
    assertNoCoordinates(v, `${path}.${k}`);
  }
}

describe("Specimen Locality Expander v0.1 acceptance tests (E01-E10)", () => {
  const expander = createDefaultNodeExpander(DATA_DIR);
  const expanderWithRegistry = createLocalityExpander({
    localeRules: buildExpansionRulesFromLocaleTsv(rulesTsv),
    registeredEntries: SAMPLE_REGISTERED_ENTRIES,
  });

  it("E01: round-trips Field Kit compact output without inventing Pref.", () => {
    const res = expander.expand({
      verbatimLocality: "JP: Shizuoka, Mt. Fuji, N trailhead",
    });
    assert.equal(res.status, "candidates");
    assert.equal(res.totalCandidates, 1);
    assert.equal(res.candidates[0]?.expandedText, "Japan, Shizuoka, Mount Fuji, north trailhead");
    assert.equal(res.candidates[0]?.expandedText.includes("Pref"), false);
    assertNoCoordinates(res);

    // With registered alias entry, attaches placeId and source
    const regRes = expanderWithRegistry.expand({
      verbatimLocality: "JP: Shizuoka, Mt. Fuji, N trailhead",
    });
    const fujiReplace = regRes.candidates[0]?.replacements.find((r) => r.from === "Mt. Fuji");
    assert.ok(fujiReplace);
    assert.equal(fujiReplace.placeId, "syn:place:mt-fuji");
    assert.equal(fujiReplace.source?.recordId, "rec-fuji-1");
  });

  it("E02: expands country-scoped US/CA administrative abbreviations", () => {
    const us = expander.expand({ verbatimLocality: "US: CA, Yosemite Valley" });
    assert.equal(us.candidates.some((c) => c.expandedText === "United States, California, Yosemite Valley"), true);

    const caTrad = expander.expand({ verbatimLocality: "CA: B.C., Mount Robson" });
    assert.equal(caTrad.candidates.some((c) => c.expandedText === "Canada, British Columbia, Mount Robson"), true);

    const caPostal = expander.expand({ verbatimLocality: "CA: BC, Mount Robson" });
    assert.equal(caPostal.candidates.some((c) => c.expandedText === "Canada, British Columbia, Mount Robson"), true);
  });

  it("E03: treats CA without country context as ambiguous (California vs Canada)", () => {
    const res = expander.expand({ verbatimLocality: "CA, Yosemite Valley" });
    assert.equal(res.status, "needs_review");
    assert.ok(res.warnings.includes("ambiguous_abbreviation"));
    const texts = res.candidates.map((c) => c.expandedText);
    assert.ok(texts.includes("California, Yosemite Valley"), `Missing California in ${JSON.stringify(texts)}`);
    assert.ok(texts.includes("Canada, Yosemite Valley"), `Missing Canada in ${JSON.stringify(texts)}`);
  });

  it("E04: preserves all candidates for blocked_collision abbreviations and St.", () => {
    const myP = expander.expand({ verbatimLocality: "P. Tioman", countryCode: "MY" });
    assert.equal(myP.status, "needs_review");
    assert.ok(myP.warnings.includes("blocked_collision_expansion"));
    const myTexts = myP.candidates.map((c) => c.expandedText);
    assert.ok(myTexts.includes("Pulau Tioman"));
    assert.ok(myTexts.includes("anak pulau Tioman"));

    const vnH = expander.expand({ verbatimLocality: "H. Kon Plông", countryCode: "VN" });
    assert.equal(vnH.status, "needs_review");
    assert.ok(vnH.warnings.includes("blocked_collision_expansion"));
    assert.ok(vnH.warnings.includes("historic_standard_review"));
    const vnTexts = vnH.candidates.map((c) => c.expandedText);
    for (const expected of ["Hòn Kon Plông", "Huổi Kon Plông", "Hoay Kon Plông", "Huyện Kon Plông"]) {
      assert.ok(vnTexts.includes(expected), `Missing ${expected} in ${JSON.stringify(vnTexts)}`);
    }

    const usR = expander.expand({ verbatimLocality: "Kiri R", countryCode: "US" });
    assert.equal(usR.status, "needs_review");
    assert.ok(usR.warnings.includes("blocked_collision_expansion"));
    const usTexts = usR.candidates.map((c) => c.expandedText);
    for (const expected of ["Kiri Range", "Kiri river", "Kiri run"]) {
      assert.ok(usTexts.includes(expected), `Missing ${expected} in ${JSON.stringify(usTexts)}`);
    }

    const st = expander.expand({ verbatimLocality: "St. George" });
    assert.equal(st.status, "needs_review");
    assert.ok(st.warnings.includes("ambiguous_abbreviation"));
    const stTexts = st.candidates.map((c) => c.expandedText);
    assert.ok(stTexts.includes("Saint George"));
    assert.ok(stTexts.includes("Street George"));
  });

  it("E05: expands MY, VN, TH, MX, and TW locale-specific terms accurately", () => {
    assert.equal(
      expander.expand({ verbatimLocality: "Bkt. Merah", countryCode: "MY" }).candidates[0]?.expandedText,
      "Bukit Merah",
    );
    assert.equal(
      expander.expand({ verbatimLocality: "Bt. Caves", countryCode: "MY" }).candidates[0]?.expandedText,
      "Batu Caves",
    );
    const ptMy = expander.expand({ verbatimLocality: "Pt. Raja", countryCode: "MY" });
    assert.ok(ptMy.candidates.some((c) => c.expandedText === "Parit Raja"));
    assert.ok(
      ptMy.candidates
        .find((c) => c.expandedText === "Parit Raja")
        ?.replacements.some((r) => r.note.toLowerCase().includes("point")),
    );
    assert.equal(
      expander.expand({ verbatimLocality: "Sg. Klang", countryCode: "MY" }).candidates[0]?.expandedText,
      "Sungai Klang",
    );

    assert.equal(
      expander.expand({ verbatimLocality: "N. Langbiang", countryCode: "VN" }).candidates[0]?.expandedText,
      "Núi Langbiang",
    );
    assert.equal(
      expander.expand({ verbatimLocality: "S. Vàng", countryCode: "VN" }).candidates[0]?.expandedText,
      "Suối Vàng",
    );
    assert.equal(
      expander.expand({ verbatimLocality: "Sg. Hồng", countryCode: "VN" }).candidates[0]?.expandedText,
      "Sông Hồng",
    );

    assert.equal(
      expander.expand({ verbatimLocality: "จ.เชียงใหม่", countryCode: "TH" }).candidates[0]?.expandedText,
      "จังหวัดเชียงใหม่",
    );
    assert.equal(
      expander.expand({ verbatimLocality: "อ.เมือง", countryCode: "TH" }).candidates[0]?.expandedText,
      "อำเภอเมือง",
    );

    const mxMtn = expander.expand({
      verbatimLocality: "C. Pelón",
      countryCode: "MX",
      featureType: "mountain",
    });
    assert.equal(mxMtn.candidates[0]?.expandedText, "Cerro Pelón");
    assert.ok(mxMtn.warnings.includes("requires_relief_context"));

    const mxNoType = expander.expand({ verbatimLocality: "C. Pelón", countryCode: "MX" });
    assert.equal(mxNoType.status, "needs_review");
    assert.ok(mxNoType.warnings.includes("requires_relief_context"));

    const twSt = expander.expand({ verbatimLocality: "St. 1", countryCode: "TW" });
    assert.ok(twSt.candidates.some((c) => c.expandedText === "街 1"));
  });

  it("E06: flags cross-country ambiguity when country omitted and isolates MY rules from ID", () => {
    const sgNoCountry = expander.expand({ verbatimLocality: "Sg. Klang" });
    assert.equal(sgNoCountry.status, "needs_review");
    assert.ok(sgNoCountry.warnings.includes("country_context_missing"));
    const sgTexts = sgNoCountry.candidates.map((c) => c.expandedText);
    assert.ok(sgTexts.includes("Sungai Klang"));
    assert.ok(sgTexts.includes("Sông Klang"));

    const ptNoCountry = expander.expand({ verbatimLocality: "Pt. Raja" });
    assert.equal(ptNoCountry.status, "needs_review");
    assert.ok(ptNoCountry.warnings.includes("country_context_missing"));
    const ptTexts = ptNoCountry.candidates.map((c) => c.expandedText);
    assert.ok(ptTexts.includes("Parit Raja"));
    assert.ok(ptTexts.includes("Point Raja"));

    const ptId = expander.expand({ verbatimLocality: "Pt. Raja", countryCode: "ID" });
    assert.equal(ptId.candidates.some((c) => c.expandedText === "Parit Raja"), false);
  });

  it("E07: surfaces historic and census-style warnings for ZA and VN", () => {
    const ofs = expander.expand({ verbatimLocality: "OFS", countryCode: "ZA" });
    assert.equal(ofs.status, "needs_review");
    assert.ok(ofs.warnings.includes("historical_search_only"));
    assert.equal(ofs.candidates[0]?.expandedText, "Orange Free State");

    const gp = expander.expand({ verbatimLocality: "GP", countryCode: "ZA" });
    assert.equal(gp.status, "needs_review");
    assert.ok(gp.warnings.includes("census_style_review"));
    assert.equal(gp.candidates[0]?.expandedText, "Gauteng");
    assert.ok(gp.candidates[0]?.replacements[0]?.note.includes("GT"));

    const tx = expander.expand({ verbatimLocality: "TX. An Khê", countryCode: "VN" });
    assert.equal(tx.status, "needs_review");
    assert.ok(tx.warnings.includes("historic_standard_review"));
    assert.equal(tx.candidates[0]?.expandedText, "Thị xã An Khê");
  });

  it("E08: preserves verbatim text, reports unchanged/invalid_input, and stops on country_conflict", () => {
    const padded = expander.expand({ verbatimLocality: "  Mt. Fuji \n" });
    assert.equal(padded.verbatimLocality, "  Mt. Fuji \n");
    assert.equal(padded.candidates[0]?.expandedText, "Mount Fuji");

    const unchanged = expander.expand({ verbatimLocality: "Mount Robson", countryCode: "CA" });
    assert.equal(unchanged.status, "unchanged");
    assert.equal(unchanged.totalCandidates, 0);

    const blank = expander.expand({ verbatimLocality: "   \n " });
    assert.equal(blank.status, "invalid_input");
    assert.equal(blank.verbatimLocality, "   \n ");

    const conflict = expander.expand({ verbatimLocality: "JP: Mt. Fuji", countryCode: "FR" });
    assert.equal(conflict.status, "needs_review");
    assert.ok(conflict.warnings.includes("country_conflict"));
    assert.equal(conflict.totalCandidates, 0);
  });

  it("E09: applies limit after counting totalCandidates and emits zero coordinates", () => {
    const limited = expander.expand({
      verbatimLocality: "H. Kon Plông",
      countryCode: "VN",
      limit: 2,
    });
    assert.equal(limited.status, "needs_review");
    assert.equal(limited.totalCandidates, 4);
    assert.equal(limited.candidates.length, 2);
    assert.ok(limited.warnings.includes("results_truncated"));
    assertNoCoordinates(limited);
  });

  it("E10: compiled dist/index.js and reversed rule order return identical results", async () => {
    const distUrl = pathToFileURL(resolve(process.cwd(), "dist/index.js")).href;
    const distMod = (await import(distUrl)) as {
      createLocalityExpander: typeof createLocalityExpander;
      buildExpansionRulesFromLocaleTsv: typeof buildExpansionRulesFromLocaleTsv;
    };
    const reversedRules = [...distMod.buildExpansionRulesFromLocaleTsv(rulesTsv)].reverse();
    const reversedExpander = distMod.createLocalityExpander({ localeRules: reversedRules });

    const cases = [
      { verbatimLocality: "JP: Shizuoka, Mt. Fuji, N trailhead" },
      { verbatimLocality: "CA, Yosemite Valley" },
      { verbatimLocality: "H. Kon Plông", countryCode: "VN" },
      { verbatimLocality: "Sg. Klang" },
      { verbatimLocality: "Pt. Raja", countryCode: "ID" },
      { verbatimLocality: "จ.เชียงใหม่", countryCode: "TH" },
    ];
    for (const q of cases) {
      assert.deepEqual(reversedExpander.expand(q), expander.expand(q), JSON.stringify(q));
    }
  });

  it("E11: tracks exact UTF-16 [start, end) offsets across whitespace, repeats, emoji, and combining marks", () => {
    const cases = [
      "  Mt. Fuji \n",
      "JP: Mt. A, Mt. B, N trailhead",
      "🪲 Mt. Alpha, e\u0301 St. Beta",
    ];
    for (const input of cases) {
      const res = expander.expand({ verbatimLocality: input });
      assert.ok(res.candidates.length > 0);
      for (const cand of res.candidates) {
        for (const rep of cand.replacements) {
          assert.equal(
            input.slice(rep.start, rep.end),
            rep.from,
            `Offset mismatch for ${JSON.stringify(input)}: slice(${rep.start},${rep.end}) !== ${JSON.stringify(rep.from)}`,
          );
        }
      }
    }
    // Repeated Mt. must have strictly distinct start offsets
    const repRes = expander.expand({ verbatimLocality: "JP: Mt. A, Mt. B" });
    const mtReps = repRes.candidates[0]!.replacements.filter((r) => r.from === "Mt.");
    assert.equal(mtReps.length, 2);
    assert.ok(mtReps[0]!.start < mtReps[1]!.start);
  });

  it("E12: uses stable order-independent ruleIds from specimen-locale-rules-data and protects substrings", () => {
    const myRes = expander.expand({ verbatimLocality: "Bkt. Merah", countryCode: "MY" });
    const ruleId = myRes.candidates[0]!.replacements[0]!.ruleId;
    assert.equal(ruleId.startsWith("lr:my:"), true, `Expected stable lr:my: ruleId, got ${ruleId}`);

    // Substring inside proper noun must NOT expand
    assert.equal(expander.expand({ verbatimLocality: "Mountview", countryCode: "CA" }).status, "unchanged");
    assert.equal(expander.expand({ verbatimLocality: "CAR", countryCode: "US" }).status, "unchanged");
  });

  it("E13: distinguishes exact 64 combinations (totalIsExact=true) from 65+ (combination_limit_reached, totalIsExact=false)", () => {
    // With countryCode="US", St. has strictly 2 choices (Saint / Street) -> 2^6 = 64 EXACTLY!
    const exact64 = expander.expand({
      verbatimLocality: "St. A, St. B, St. C, St. D, St. E, St. F",
      countryCode: "US",
      limit: 10,
    });
    assert.equal(exact64.totalCandidates, 64);
    assert.equal(exact64.totalIsExact, true);
    assert.equal(exact64.warnings.includes("combination_limit_reached"), false);
    assert.equal(exact64.warnings.includes("results_truncated"), true);
    assert.equal(exact64.candidates.length, 10);

    // 7 segments * 2 choices = 128 > 64 -> combination_limit_reached + totalIsExact=false!
    const over64 = expander.expand({
      verbatimLocality: "St. A, St. B, St. C, St. D, St. E, St. F, St. G",
      countryCode: "US",
      limit: 10,
    });
    assert.equal(over64.totalIsExact, false);
    assert.equal(over64.warnings.includes("combination_limit_reached"), true);
    assert.equal(over64.totalCandidates, 64);
  });

  it("issue #1: includes linked quickstart and ensures all relative README links are packaged", () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as {
      files?: string[];
    };
    const patterns = pkg.files ?? [];
    assert.equal(patterns.includes("examples/quickstart.mjs"), true, "package.json files must include examples/quickstart.mjs");
    assert.equal(patterns.includes("examples"), false, "do not broaden package.json files to the whole examples directory");
    assert.equal(existsSync(resolve(process.cwd(), "examples/quickstart.mjs")), true);

    const isPackaged = (relPath: string): boolean => {
      const normalized = relPath.replace(/^\.\//, "");
      if (["LICENSE", "README.md", "package.json"].includes(normalized)) return true;
      return patterns.some((pat) => {
        const clean = pat.replace(/^\.\//, "").replace(/\/$/, "");
        if (clean === normalized) return true;
        if (clean.includes("*")) {
          const escaped = clean.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*");
          return new RegExp(`^${escaped}$`).test(normalized);
        }
        return normalized.startsWith(`${clean}/`);
      });
    };

    const broken: string[] = [];
    for (const readme of ["README.md", "README.ja.md"]) {
      const full = resolve(process.cwd(), readme);
      if (!existsSync(full)) continue;
      const text = readFileSync(full, "utf8");
      for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
        const rawTarget = (match[1] ?? "").trim();
        if (!rawTarget || /^(?:https?:|mailto:|#)/i.test(rawTarget)) continue;
        const target = rawTarget.split("#")[0] ?? "";
        if (!target) continue;
        if (!existsSync(resolve(process.cwd(), target)) || !isPackaged(target)) {
          broken.push(`${readme} -> ${target}`);
        }
      }
    }
    assert.deepEqual(broken, [], `Unpackaged or missing README link targets: ${broken.join(", ")}`);
  });
});
