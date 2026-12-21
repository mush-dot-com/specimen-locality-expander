import { readFileSync } from "node:fs";
import { join } from "node:path";

import { getLocaleRulesDataDir } from "specimen-locale-rules-data/node";

import { createLocalityExpander } from "../src/expander.js";
import { buildExpansionRulesFromLocaleTsv } from "../src/rules.js";
import type {
  ExpansionRule,
  LocalityExpander,
  RegisteredAbbreviationEntry,
} from "../src/types.js";

export function loadLocaleRulesFromDir(
  dirPath: string = getLocaleRulesDataDir(),
): readonly ExpansionRule[] {
  const tsv = readFileSync(join(dirPath, "locale-rules-addon.tsv"), "utf8");
  return buildExpansionRulesFromLocaleTsv(tsv);
}

export function createDefaultNodeExpander(
  dataDir: string = getLocaleRulesDataDir(),
  registeredEntries?: readonly RegisteredAbbreviationEntry[],
): LocalityExpander {
  return createLocalityExpander({
    localeRules: loadLocaleRulesFromDir(dataDir),
    registeredEntries,
  });
}
