---
sidebar_position: 16
---

# Repeater Row Template & Field Mapping

Each row inside a Repeater layer is styled by `item_template` (`RepeaterTemplate`).

## Row Visual Toggles & Colors

| Setting | Property | Default |
| --- | --- | --- |
| **Show Rank Number** | `show_rank` | `true` (displays `#1`, `#2`, ...) |
| **Show User Avatar** | `show_avatar` | `true` (renders circular avatar; falls back to Kite placeholder if missing/unreachable) |
| **Row Bg** | `row_background_color` | `#2b2d31` (used on even zero-based rows: #1, #3, #5) |
| **Alt Row Bg** | `alternate_row_color` | `#232428` (used on odd zero-based rows: #2, #4, ...) |
| **Name Color** | `name_color` | `#ffffff` |
| **Score Color** | `score_color` | `#5865F2` |
| **Rank Color** | `rank_color` | `#f59e0b` (UI) / `#949ba4` (server fallback) |
| **Row Corner Radius** | `border_radius` | `0–40` px (default `8px`) |

All row color properties support `{{placeholders}}` (including global theme variables like `{{accent_color}}`).

## Advanced Settings: Direction & Field Mapping

- **Direction** (`direction`): `"vertical"` (stacks downward) or `"horizontal"` (places items side-by-side offset by `layer.width + gap`).
- **Item Field Mapping**:
  - `name_field` (default `"name"`)
  - `score_field` (default `"score"`)
  - `avatar_field` (default `"avatar"`)

The server renderer computes right-aligned score width first and automatically truncates long `name_field` values with `"…"` before they collide with the score column. When binding `{{pickedAll('users')}}` directly from a modal User Select, set `name_field: "display_name"` and `avatar_field: "avatar_url"`.
