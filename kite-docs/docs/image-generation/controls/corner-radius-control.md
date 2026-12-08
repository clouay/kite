---
sidebar_position: 3
---

# Corner Radius Control

`CornerRadiusControl` synchronizes a range slider and numeric input for `border_radius` (or `data.border_radius` on Canvas Settings).

## Bounds & Clamping

| Context | UI Slider Max | Server Clamp |
| --- | --- | --- |
| Canvas | `min(width, height) / 2` | `min(w, h) / 2` |
| Shape (Rect) | `120px` | `min(w, h) / 2` |
| Image (unmasked) | `150px` | `min(w, h) / 2` |
| Progress Bar / Segmented | `40px` | `min(w, h) / 2` (`min(4, r)` for segments) |
| Badge | `40px` | `height / 2` when `<= 0` |
| Repeater Rows | `40px` | Clamped by row box |

Excessive radii above half the shortest dimension are safely clamped so corners never fold past semicircles.
