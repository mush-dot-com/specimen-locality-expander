# specimen-locality-expander

What does CA mean on an insect specimen label? Compare CA with US: CA. Keep the original locality, review alternatives and inspect the exact text spans before changing a record.

**[Try it in your browser](https://mush-dot-com.github.io/specimen-locality-expander/)** · [All 7 tools / 用途別一覧](#biolabeler-tools) · [Release files](https://github.com/mush-dot-com/specimen-locality-expander/releases/latest) · [Companion project](https://github.com/mush-dot-com/specimen-locale-rules-data)

Compare E03 with E02 US. Without country context, CA can mean California or Canada.<br>
E03とE02 USを比較すると、国指定でCAの候補がどう変わるか分かります。

## Try it in Node.js 20+

Install from the GitHub release in your project.

[Open the runnable example / 実行用サンプル](examples/quickstart.mjs)

```sh
npm install https://github.com/mush-dot-com/specimen-locality-expander/releases/download/v0.2.0/specimen-locality-expander-0.2.0.tgz
```

Save as `example.mjs` and run `node example.mjs` after installing in an empty project.<br>
インストール後、次のコードを `example.mjs` に保存し、`node example.mjs` を実行します。

```js
import { createDefaultNodeExpander } from "specimen-locality-expander/node";
const engine = createDefaultNodeExpander();
for (const verbatimLocality of ["CA, Yosemite Valley", "US: CA, Yosemite Valley"]) {
  const result = engine.expand({ verbatimLocality });
  console.log(result.status, result.candidates.map(c => c.expandedText).join(" | "));
}
```

Expected output / 実行結果

```text
needs_review California, Yosemite Valley | Canada, Yosemite Valley
candidates United States, California, Yosemite Valley
```

These rules support human review. They do not infer coordinates. Coverage varies by country and historical period. Use fictional examples in issues and keep sensitive localities private.

## 日本語 / API

**JA** — 標本ラベルの略語を、原文（`verbatimLocality`）と UTF-16 位置 `[start, end)` を保持したまま本来の地名候補と根拠・警告付きで展開する TypeScript ライブラリ。

**EN** — Safe, deterministic abbreviation-to-full-locality expander preserving verbatim text and exact UTF-16 `[start, end)` replacement spans, refusing to silently pick one meaning on ambiguous or colliding rules.

## Node.js とブラウザの使い分け / Node vs Browser Usage
- **Node.js**: `import { createDefaultNodeExpander } from "specimen-locality-expander/node"`
- **Browser / pure ESM**: `import { createLocalityExpander, buildExpansionRulesFromLocaleTsv } from "specimen-locality-expander"` に TSV 文字列を注入

## 制限 / Limitations
- 未知略語の推測や AI 生成・座標推定・自動確定は行いません。
- 組合せ上限 `64` を超える場合、`totalIsExact: false` と `combination_limit_reached` を返します（`totalCandidates` は下限値）。
- 合成例だけで実資料精度は主張しません。

## コマンド / Commands (PowerShell)
```powershell
npm ci
npm run typecheck
npm run build
npm test
npm pack --dry-run --json
npm run demo   # http://127.0.0.1:4175/demo/
```

## 変更履歴・ライセンス
- [CHANGELOG.md](./CHANGELOG.md) / [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md) / [DATA-SOURCES-AND-LICENSES.md](./DATA-SOURCES-AND-LICENSES.md)

[MIT license](LICENSE) · See data notices above.

## BioLabeler tools

Choose by task. Each demo works with sample data. Please keep real collecting sites out of public issues.

| Task / 用途 | Source / コード | Try / 体験 |
|---|---|---|
| Check browser GPS readings · GPS測位の品質判定 | [field-gps-quality](https://github.com/mush-dot-com/field-gps-quality) | [Demo](https://mush-dot-com.github.io/field-gps-quality/demo/) |
| Format a field label · 採集ラベルの作成 | [specimen-field-label-kit](https://github.com/mush-dot-com/specimen-field-label-kit) | [Demo](https://mush-dot-com.github.io/specimen-field-label-kit/) |
| Expand label abbreviations · 地名略語の展開 | **specimen-locality-expander** | [Demo](https://mush-dot-com.github.io/specimen-locality-expander/) |
| Look up regional rules · 国別ルールの確認 | [specimen-locale-rules-data](https://github.com/mush-dot-com/specimen-locale-rules-data) | [Demo](https://mush-dot-com.github.io/specimen-locale-rules-data/) |
| Trace a historical locality · 旧地名の照合 | [specimen-locality-kit](https://github.com/mush-dot-com/specimen-locality-kit) | [Demo](https://mush-dot-com.github.io/specimen-locality-kit/) |
| Inspect historical evidence · 旧地名の根拠資料 | [specimen-world-history-data](https://github.com/mush-dot-com/specimen-world-history-data) | [Demo](https://mush-dot-com.github.io/specimen-world-history-data/) |
| Check natural feature coverage · 山・川などの収録範囲 | [specimen-natural-places-data](https://github.com/mush-dot-com/specimen-natural-places-data) | [Demo](https://mush-dot-com.github.io/specimen-natural-places-data/) |
