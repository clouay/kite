---
sidebar_position: 13
---

# Progress Bar Styles

The `progress_style` property switches between three indicator geometries.

## Bar (`"bar"`, Default)

- Horizontal rounded track (`layer.width × layer.height`) filled proportionally to `fillW = width * ratio`.
- Supports solid `fill_color` or multi-stop `fill_gradient` when `fill_type` is `"linear-gradient"`, `"gradient"`, or empty with `fill_gradient.stops.length >= 2`.

## Ring (`"ring"` / `"circle"`)

- Circular arc gauge centered inside `min(width, height)`.
- Ring stroke thickness scales dynamically: `max(6, min(width, height) * 0.12)`.
- Selecting **Ring** in the editor squares dimensions to `max(width, height, 96)`.
- Fill color uses solid `fill_color` (supports `{{placeholders}}`).

## Segmented (`"segmented"`)

- Divides `layer.width` into `10` discrete segments separated by `6px` gaps.
- Active segments count is `round(ratio * 10)`. Corner radius per segment is capped at `min(4, border_radius)`.
