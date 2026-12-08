---
sidebar_position: 1
---

# Background Layer

`type: "background"` provides a full-card backdrop beneath content layers.

## Regular Settings

| Setting | Field(s) | Notes |
| --- | --- | --- |
| **Fit to Canvas** | `x`, `y`, `width`, `height` | Displayed whenever the background does not match `(0, 0, canvasWidth, canvasHeight)`. |
| **Fill Type / Color / Gradient** | `fill_type`, `color`, `gradient` | Solid color or multi-stop linear gradient with angle. Default color `#1e1f22`. See [Fill & Gradient Controls](../controls/fill-and-gradient-controls.md). |
| **Corner Radius** | `data.border_radius` | Edits the canvas-level corner rounding. |
| **Border** | `border_width`, `border_color` | Optional outer frame stroke. |

## Advanced Settings

Exposes **Transform & Dimensions** (`x`, `y`, `width`, `height`, `rotation`), **Only Show If Condition** (`show_if`), and **Layer ID**.

## Server Rendering Notes

The Go compositor renders `background` through `renderShapeLayerPNG` forced to rectangle geometry. If canvas `border_radius` is `0` and the background layer specifies a non-zero `border_radius`, the canvas automatically adopts the background radius for outer clipping.
