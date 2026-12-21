import {
  buildExpansionRulesFromLocaleTsv,
  createLocalityExpander,
} from "../dist/index.js";

const PRESETS = [
  { label: "E01 Field Kit往復 (JP: Mt. Fuji)", query: { verbatimLocality: "JP: Shizuoka, Mt. Fuji, N trailhead", countryCode: "", featureType: "", limit: "" } },
  { label: "E02 US: CA, Yosemite Valley", query: { verbatimLocality: "US: CA, Yosemite Valley", countryCode: "", featureType: "", limit: "" } },
  { label: "E02 CA: B.C., Mount Robson", query: { verbatimLocality: "CA: B.C., Mount Robson", countryCode: "", featureType: "", limit: "" } },
  { label: "E03 CA 曖昧（国なし）", query: { verbatimLocality: "CA, Yosemite Valley", countryCode: "", featureType: "", limit: "" } },
  { label: "E04 MY: P. Tioman（衝突）", query: { verbatimLocality: "P. Tioman", countryCode: "MY", featureType: "", limit: "" } },
  { label: "E04 VN: H. Kon Plông（衝突+旧規格）", query: { verbatimLocality: "H. Kon Plông", countryCode: "VN", featureType: "", limit: "" } },
  { label: "E04 US: Kiri R（衝突）", query: { verbatimLocality: "Kiri R", countryCode: "US", featureType: "", limit: "" } },
  { label: "E04 St. George（曖昧）", query: { verbatimLocality: "St. George", countryCode: "", featureType: "", limit: "" } },
  { label: "E05 MY: Bkt. Merah", query: { verbatimLocality: "Bkt. Merah", countryCode: "MY", featureType: "", limit: "" } },
  { label: "E05 TH: จ.เชียงใหม่", query: { verbatimLocality: "จ.เชียงใหม่", countryCode: "TH", featureType: "", limit: "" } },
  { label: "E06 Sg. Klang（国なし交差）", query: { verbatimLocality: "Sg. Klang", countryCode: "", featureType: "", limit: "" } },
  { label: "E07 ZA: OFS（旧州）", query: { verbatimLocality: "OFS", countryCode: "ZA", featureType: "", limit: "" } },
  { label: "E08 変更なし (Mount Robson)", query: { verbatimLocality: "Mount Robson", countryCode: "CA", featureType: "", limit: "" } },
  { label: "E08 国の矛盾 (JP + FR)", query: { verbatimLocality: "JP: Mt. Fuji", countryCode: "FR", featureType: "", limit: "" } },
];

const form = document.getElementById("expand-form");
const presetContainer = document.getElementById("preset-buttons");
const verbatimInput = document.getElementById("verbatim-locality");
const countryInput = document.getElementById("country-code");
const featureInput = document.getElementById("feature-type");
const limitInput = document.getElementById("limit-input");
const clearBtn = document.getElementById("clear-btn");
const statusText = document.getElementById("engine-status");
const rulesetEl = document.getElementById("ruleset-version");
const summaryBox = document.getElementById("summary-box");
const outVerbatim = document.getElementById("out-verbatim");
const outStatus = document.getElementById("out-status");
const outCounts = document.getElementById("out-counts");
const outWarnings = document.getElementById("out-warnings");
const candidatesList = document.getElementById("candidates-list");

let expander = null;

function clearEl(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

function makeChip(text, isWarn = false) {
  const span = document.createElement("span");
  span.className = isWarn ? "chip chip-warn" : "chip";
  span.textContent = text;
  return span;
}

function buildQuery() {
  const q = { verbatimLocality: verbatimInput.value };
  if (countryInput.value.trim().length > 0) q.countryCode = countryInput.value;
  if (featureInput.value.length > 0) q.featureType = featureInput.value;
  if (limitInput.value.trim().length > 0) {
    const num = Number(limitInput.value.trim());
    q.limit = Number.isNaN(num) ? limitInput.value : num;
  }
  return q;
}

function renderResult(res) {
  summaryBox.hidden = false;
  outVerbatim.textContent = res.verbatimLocality;
  rulesetEl.textContent = `ruleset: ${res.rulesetVersion}`;
  outStatus.textContent = res.status;
  outStatus.className = `badge badge-${res.status}`;
  outCounts.textContent = `${res.candidates.length} / ${res.totalCandidates}`;

  clearEl(outWarnings);
  if (res.warnings.length === 0) {
    outWarnings.appendChild(makeChip("なし"));
  } else {
    for (const w of res.warnings) outWarnings.appendChild(makeChip(w, true));
  }

  clearEl(candidatesList);
  if (res.candidates.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-msg";
    if (res.status === "unchanged") {
      empty.textContent = "展開対象の略語が見つからなかったため、元の表記を維持しました。";
    } else if (res.status === "invalid_input") {
      empty.textContent = "入力不備のため展開できませんでした。";
    } else {
      empty.textContent = "要確認の条件があるため候補を表示していません。warnings を確認してください。";
    }
    candidatesList.appendChild(empty);
    return;
  }

  for (const cand of res.candidates) {
    const card = document.createElement("article");
    card.className = "candidate-card";

    const textEl = document.createElement("pre");
    textEl.className = "expanded-text";
    textEl.textContent = cand.expandedText;
    card.appendChild(textEl);

    if (cand.warnings.length > 0) {
      const wRow = document.createElement("div");
      wRow.className = "chip-list";
      for (const w of cand.warnings) wRow.appendChild(makeChip(w, true));
      card.appendChild(wRow);
    }

    const ul = document.createElement("ul");
    ul.className = "rep-list";
    for (const rep of cand.replacements) {
      const li = document.createElement("li");
      const meta = [
        `[${rep.start}..${rep.end}]`,
        `rule=${rep.ruleId}`,
        `[${rep.scopePolicy}]`,
        rep.countryCode ? `country=${rep.countryCode}` : "country=global",
        rep.note ? `note: ${rep.note}` : "",
        rep.sourceUrl ? `src: ${rep.sourceUrl}` : "",
      ]
        .filter(Boolean)
        .join(" / ");
      li.textContent = `"${rep.from}" → "${rep.to}" (${meta})`;
      ul.appendChild(li);
    }
    card.appendChild(ul);

    const actionRow = document.createElement("div");
    actionRow.className = "actions";
    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "secondary";
    selectBtn.textContent = "この展開案を手動選択（確認のみ）";
    selectBtn.addEventListener("click", () => {
      statusText.textContent = `手動選択中（未保存）: ${cand.expandedText}`;
    });
    const keepBtn = document.createElement("button");
    keepBtn.type = "button";
    keepBtn.className = "secondary";
    keepBtn.textContent = "原文のまま進む";
    keepBtn.addEventListener("click", () => {
      statusText.textContent = `原文を維持（未変更）: ${res.verbatimLocality}`;
    });
    actionRow.appendChild(selectBtn);
    actionRow.appendChild(keepBtn);
    card.appendChild(actionRow);

    candidatesList.appendChild(card);
  }
}

function initPresets() {
  for (const preset of PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-btn";
    btn.textContent = preset.label;
    btn.addEventListener("click", () => {
      verbatimInput.value = preset.query.verbatimLocality;
      countryInput.value = preset.query.countryCode;
      featureInput.value = preset.query.featureType;
      limitInput.value = preset.query.limit;
      if (expander) renderResult(expander.expand(buildQuery()));
    });
    presetContainer.appendChild(btn);
  }
}

form.addEventListener("submit", (ev) => {
  ev.preventDefault();
  if (!expander) return;
  renderResult(expander.expand(buildQuery()));
});

clearBtn.addEventListener("click", () => {
  verbatimInput.value = "";
  countryInput.value = "";
  featureInput.value = "";
  limitInput.value = "";
  summaryBox.hidden = true;
  clearEl(candidatesList);
});

async function bootstrap() {
  initPresets();
  try {
    const res = await fetch("../data-packages/specimen-locale-rules-data/locale-rules-addon.tsv");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const tsv = await res.text();
    const localeRules = buildExpansionRulesFromLocaleTsv(tsv);
    expander = createLocalityExpander({ localeRules });
    statusText.textContent = `準備完了（国別ルール ${localeRules.length} 件・以降は通信なし）`;
  } catch (err) {
    statusText.textContent = `初期化エラー: ${err instanceof Error ? err.message : String(err)}`;
  }
}

bootstrap();
