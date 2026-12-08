---
sidebar_position: 8
---

# Sample Preview Data

**Sample Preview Data** (`template.sample_data`) supplies mock values used by both the live browser canvas and the server **Preview** dialog. It is **never** used during live Discord flow execution, where only runtime flow values and [Built-in Flow Placeholders](../placeholders/builtin-flow-placeholders.md) are evaluated.

## Fields Mode vs JSON Mode

- **Fields Mode**: Automatically lists every key returned by `extractPlaceholdersFromLayers(template.data.layers)`.
  - Numeric strings are parsed to JSON numbers when entered unless prefixed with `0x`.
  - Strings starting with `[` or `{` are parsed as JSON arrays/objects when valid (enabling direct editing of Repeater leaderboard arrays in Fields mode).
  - Clicking the remove icon next to a field deletes the nested key from `sample_data`.
- **JSON Mode**: Raw JSON editor for inspecting or pasting complex nested structures. Syntax errors display inline without overwriting valid store state until valid JSON is entered.
