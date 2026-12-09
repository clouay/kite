---
sidebar_position: 18
---

# Draw Layer

`type: "draw"` stores multi-stroke sketches and illustrations created directly on the canvas using the Draw popout dock.

## Drawing Workflow

1. Click the **Draw** tool in the left icon rail (or select **Draw** under **Add Layer -> Elements**). The Draw popout opens alongside the canvas while collapsing the layer drawer for extra workspace.
2. Pick an instrument (**Pen**, **Pencil**, **Marker**, **Highlighter**, **Brush**, **Crayon**, **Spray**, or **Eraser**), select a palette swatch or custom color, and adjust **Stroke Weight** (`1–40px`) and **Transparency** (`10%–100%`).
3. Toggle **Freehand** or **Straight** mode (or hold `Shift` while dragging for `45°`-snapped straight segments), and choose **Solid**, **Dashed**, or **Dotted** stroke styles on supported brushes.
4. Use **Undo** (`Ctrl+Z`), **Redo** (`Ctrl+Y` / `Ctrl+Shift+Z`), **Eraser**, or **Clear** before clicking **Done** (`Enter`) to normalize strokes into a vector layer (`strokes[]`), or press `Esc` to cancel.
5. Re-open drawing on any existing Draw layer with **Open Draw tools** in its settings panel to add or erase strokes.

## Brush Instruments

| Instrument | `brush_type` | Appearance |
| --- | --- | --- |
| **Pen** | `pen` | Smooth uniform vector stroke with round caps and optional dashes. |
| **Pencil** | `pencil` | Fine graphite line layered with deterministic grain speckles. |
| **Marker** | `marker` | Bold chisel-tip stroke with square caps and bevel joins. |
| **Highlighter** | `highlighter` | Wide translucent flat-cap stroke (defaults to `35%` opacity). |
| **Brush** | `brush` | Three-pass feathered painterly stroke with soft outer bloom. |
| **Crayon** | `crayon` | Wax texture speckles clustered along the drawn path. |
| **Spray** | `spray` | Airbrush particle mist scattered radially around the path. |
| **Eraser** | — | Removes touched strokes during an active draw session. |

## Layer Settings & Limits

| Setting | Property | Behavior |
| --- | --- | --- |
| **Brush Type** | `brush_type` | Updates the layer and existing strokes to the chosen instrument. |
| **Color** | `color` | Updates layer color and recolors existing strokes uniformly. Supports `{{placeholders}}` and photo colors. |
| **Thickness** | `stroke_width` | `1–40` px (default `4` px). |
| **Stroke Style** | `dash_style` | `solid`, `dashed`, or `dotted` (on Pen, Pencil, and Marker). |
| **Smooth Strokes** | `smooth` | Smooths corners between sampled freehand points. |
| **Line Cap** | `line_cap` | `round`, `butt` (Flat), or `square` under **Advanced Settings**. |
| **Backend Limits** | `maxDrawStrokes`, `maxPointsPerStroke` | Server caps rendering at `200` strokes per layer and `1000` points per stroke. |
