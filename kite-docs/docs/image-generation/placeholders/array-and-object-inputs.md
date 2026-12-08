---
sidebar_position: 5
---

# Array & Object Inputs

Repeater layers require structured arrays rather than plain strings.

## Preserving Types from Flow Expressions

When an input expression inside **Generate Image** (such as `{{result('js_build_card').leaderboard}}` or `{{pickedAll('users')}}`) evaluates to an array or object (`thing.TypeArray`, `thing.TypeObject`, or `[]any` / `[]*UserEnv` wrapped in `thing.TypeAny`), `buildActionImageVars` encodes the value via `eval.ThingJSON` and decodes it back into structured Go `[]any` / `map[string]any` values.

This guarantees:
- Arrays from **Run JavaScript** blocks pass directly to Repeaters with `name`, `score`, `avatar`, and custom keys intact.
- Discord entities from `pickedAll('users')` expose `id`, `username`, `display_name`, `avatar_url`, and `banner_url` keys directly to `item_template`.
