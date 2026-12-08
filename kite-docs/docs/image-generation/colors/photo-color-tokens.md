---
sidebar_position: 2
---

# Photo Color Tokens

Photo color expressions use the syntax `{{<target>.<kind>}}`. They are excluded from **Sample Preview Data** and **Generate Image** inputs because their values are derived automatically during rendering.

## Supported Kinds

| Token Suffix | Meaning | Notes |
| --- | --- | --- |
| `.dominant` | Highest saturation-weighted palette color | Preferred for accent borders, glow, and gradient stops. |
| `.average` (or `.color`) | Mean pixel color | Balanced tint matching overall image brightness. |
| `.inverse` (or `.inverted`, `.average_inverse`) | RGB complement of `.average` | High-contrast contrasting color. |
| `.dominant_inverse` | RGB complement of `.dominant` | Available via direct token entry. |

## Where Photo Color Tokens Work

- Background & Shape `color` and `gradient.stops[].color`
- Layer `border_color` and `shadow_color`
- Image `overlay_color`
- Text `color`, `stroke_color`, and `shadow_color`
- Progress Bar `fill_color`, `background_color`, `fill_gradient.stops[].color`, and `text_color`
- Badge `color`, `text_color`, `border_color`
- Repeater row/text colors inside `item_template`
