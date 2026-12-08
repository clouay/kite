---
sidebar_position: 15
---

# Repeater Layer (Leaderboard List)

`type: "repeater"` iterates over a JSON array bound via `items_expression` (typically `{{leaderboard}}`) and renders formatted rows.

## Regular Settings

| Setting | Property | Limits / Default |
| --- | --- | --- |
| **List Data Variable** | `items_expression` | Default `{{leaderboard}}`. Also accepts bare legacy key names (`leaderboard`). |
| **Max Rows** | `max_items` | `1–25` rows (server cap `25`, default `10` if unset, `5` on preset). |
| **Row Height** | `item_height` | `20–200` px (default `40px`). |
| **Gap (px)** | `gap` | `0–100` px vertical or horizontal spacing between rows (default `8px`). |
| **Font** | `font_family`, `font_size` | Applied across rank, name, and score text (`font_size` defaults to `12px` if unset). |

## Array Source Behavior

On the server, `resolveArrayVar` accepts native slices (`[]any`, `[]map[string]any`) or JSON-encoded array strings starting with `[`. In flows, passing `{{result('js_node').leaderboard}}` or `{{pickedAll('users')}}` into a Template Input preserves structured array data automatically.
