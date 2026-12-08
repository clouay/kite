---
sidebar_position: 11
---

# Image Silhouette vs Box Effects

Unmasked rectangular images without corner rounding (`!mask && border_radius == 0`) expose a **Style** selector inside both [Border Controls](../controls/border-controls.md) (`border_mode`) and [Shadow Controls](../controls/shadow-controls.md) (`shadow_mode`).

## Modes

| Mode | Condition | Rendering Behavior |
| --- | --- | --- |
| `silhouette` (Default for unmasked `r == 0`) | Auto-selected when `!mask && border_radius == 0` | Extracts the alpha channel mask of the PNG/WebP graphic: **Border** stamps 16 radial tinted silhouettes around transparent edges (sticker outline); **Shadow** blurs the alpha silhouette beneath the subject. |
| `box` | Explicit `"box"` or automatically used when `mask` is set or `border_radius > 0` | Draws borders and drop shadows around the outer clipped geometry path instead of internal transparent contours. |

Silhouette mode requires a source image with an alpha channel; opaque JPEGs produce rectangular outlines in both modes.
