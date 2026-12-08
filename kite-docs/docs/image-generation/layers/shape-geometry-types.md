---
sidebar_position: 3
---

# Shape Geometry Types

The `shape_type` property selects the vector path rendered by both CSS/SVG preview and Go's `drawShapePath`.

## Supported Shapes

| `shape_type` | Aspect Behavior | Corner Radius | Polygon Definition |
| --- | --- | --- | --- |
| `rectangle` (or `square` / empty) | Sets `freeform: true` when chosen | Supported (`0–120px`) | Rounded rectangle clamped to `min(w, h) / 2`. |
| `circle` | Locks `1:1` (`freeform: false`), sets `border_radius: 9999` | Ignored (ellipse) | Ellipse inscribed in `(width, height)`. |
| `hexagon` | Locks `1:1` (`freeform: false`) | N/A | 6-sided regular polygon rotated `-90°`. |
| `diamond` | Locks `1:1` (`freeform: false`) | N/A | 4-vertex rotated polygon at top/right/bottom/left midpoints. |
| `star` | Locks `1:1` (`freeform: false`) | N/A | 10-vertex 5-pointed star (`rInner = rOuter * 0.382`). |

Switching from Rectangle to any symmetric shape normalizes `width = height = max(width, height)`. Re-enabling **Lock 1:1 Aspect Ratio** in Advanced Settings constrains canvas resize handles proportionally.
