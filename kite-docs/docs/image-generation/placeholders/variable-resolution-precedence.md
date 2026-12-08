---
sidebar_position: 4
---

# Variable Resolution Precedence

Understanding evaluation order ensures predictable output across flows, `sample_data`, and legacy templates.

## Flow Execution Order (`buildActionImageVars`)

1. **Empty Start**: `vars` starts completely empty. Template `sample_data` is **never** loaded during live Discord execution.
2. **Photo Color Exclusion**: Keys identified by `isPhotoColorKey` are skipped so flow evaluation never tries to treat `{{photo.average}}` as a Kite expression.
3. **Auto-Fill Built-ins**: All non-photo `templatePlaceholders` are evaluated against `ctx.EvalTemplate("{{" + key + "}}")`. Non-empty resolved values are stored into `vars`.
4. **Block Overrides (`ImageVariables`)**: Key/value pairs configured in the **Generate Image** block are evaluated next in sorted key order, overriding auto-filled defaults unless the override string is empty/whitespace (preventing blank inputs from erasing auto-filled built-ins).

## Layer Field Resolution Order (`resolveLayerValue`)

1. If a layer field contains `"{{"`, `resolveLayerValue` returns the raw template string untouched so `interpolateString` performs exact substitution.
2. Only static fields without `"{{"` fall back to legacy `layer.id` lookups (`layer.id.field`, `layer.id`, or `*.layer.id.field`) using deterministic shortest-key-first ordering (`orderedKeys`).
