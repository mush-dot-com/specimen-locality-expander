# specimen-locality-expander

What does CA mean on an insect specimen label? Compare CA with US: CA. Keep the original locality, review alternatives and inspect the exact text spans before changing a record.

[Live demo](https://mush-dot-com.github.io/specimen-locality-expander/) · [Release files](https://github.com/mush-dot-com/specimen-locality-expander/releases/latest) · [Companion project](https://github.com/mush-dot-com/specimen-locale-rules-data)

## Try it in Node.js 20+

Install from the GitHub release in your project. Save the example as example.mjs and run `node example.mjs`.

```sh
npm install https://github.com/mush-dot-com/specimen-locality-expander/releases/download/v0.2.0/specimen-locality-expander-0.2.0.tgz
```

```js
import { createDefaultNodeExpander } from "specimen-locality-expander/node";
const expander = createDefaultNodeExpander();
console.log(expander.expand({ verbatimLocality: "US: CA, Yosemite Valley" }));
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
