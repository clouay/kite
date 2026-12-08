---
sidebar_position: 18
---

# Draw Layer

`type: "draw"` stores multi-stroke freehand and straight sketches created directly inside the editor canvas using the interactive draw tool.

## Drawing Workflow

1. Click the **Draw** tool in the left icon rail (or select **Draw** under **Add Layer -> Elements**).
2. Switch between **Freehand** strokes and **Straight** segments (hold `Shift` in Straight mode for `45°` snaps), pick color, thickness (`1–32px`), and dash style.
3. Click **Done** (`Enter`) to normalize strokes into a vector layer (`strokes[]`), or press `Esc` to cancel.
4. Re-open drawing on any existing Draw layer with **Add strokes on canvas** in its settings panel to append additional strokes cleanly.

## Layer Settings & Limits

| Setting | Property | Behavior |
| --- | --- | --- |
| **Color** | `color` | Updates layer color and recolors existing strokes uniformly. Supports `{{placeholders}}` and photo colors. |
| **Thickness** | `stroke_width` | `1–40` px (default `4` px). |
| **Stroke Style** | `dash_style` | `solid`, `dashed`, or `dotted`. |
| **Smooth Strokes** | `smooth` | Default `true`. Smooths corners between sampled freehand points. |
| **Line Cap** | `line_cap` | `round`, `butt` (Flat), or `square` under **Advanced Settings**. |
| **Backend Limits** | `maxDrawStrokes`, `maxPointsPerStroke` | Server caps rendering at `200` strokes per layer and `1000` points per stroke. |
