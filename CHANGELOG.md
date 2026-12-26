# Changelog

## 0.2.1

- Include the linked quickstart example in the package and test README links.

## 0.2.0 (2026-12-21)
- Replaced row-number rule IDs with order-independent stable `ruleId`s from `specimen-locale-rules-data` (`0.2.0`). Built-in rule IDs unchanged.
- Added exact UTF-16 half-open `[start, end)` offsets inside `TokenReplacement` referencing the original `verbatimLocality` (verified across whitespace, repeated tokens, emoji, and combining marks).
- Added `totalIsExact` to `ExpandResult`: exact `64` combinations keep `totalIsExact: true` with no `combination_limit_reached`; `65+` sets `totalIsExact: false` and `combination_limit_reached`.
- Added manual select / keep-verbatim controls and `[start..end]` display in demo.
- Added `files` allowlist, `engines`, bilingual README, and CI workflow.

## 0.1.0 (2026-12-21)
- Initial implementation based on `specimen-field-label-kit` locale rules.
