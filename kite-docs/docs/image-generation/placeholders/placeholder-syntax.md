---
sidebar_position: 1
---

# Placeholder Syntax

Placeholders declare dynamic inputs on layers and connect Image Templates to flows.

## Supported Delimiters

| Syntax | Scanner & Interpolation Behavior | Notes |
| --- | --- | --- |
| `{{key}}` | Primary syntax. Extracted by both `extractTemplateInputs` and Go `templatePlaceholders`, interpolated once by `interpolateString`, and bypassed by legacy `resolveLayerValue`. | Recommended for all fields. |
| `{key}` | Single-brace expression allowed for identifiers matching `[a-zA-Z0-9_.-:()']+`. | Avoid mixing unless required; prefer `{{key}}` so Go auto-fill recognizes built-ins. |

## Single-Pass Interpolation Safety

`interpolateString` performs a single non-recursive pass over layer strings. If a user's Discord username literally contains `"{{username}}"` or `"{x}"`, the substituted value is written verbatim and never re-evaluated, preventing infinite loops or placeholder injection.
