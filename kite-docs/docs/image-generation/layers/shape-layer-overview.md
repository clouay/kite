---
sidebar_position: 2
---

# Shape Layer Overview

`type: "shape"` draws vector geometry supporting solid fills, linear gradients, borders, frosted glass backdrop blur, and drop shadows.

## Regular Settings

| Control | Description | Documentation |
| --- | --- | --- |
| **Shape** | Selector for Rect, Circle, Hexagon, Diamond, or Star | [Shape Geometry Types](./shape-geometry-types.md) |
| **Fill Settings** | Solid color or linear gradient stops + angle | [Fill & Gradient Controls](../controls/fill-and-gradient-controls.md) |
| **Corner Radius** | Available when `shape_type` is Rectangle (`0–120px`) | [Corner Radius Control](../controls/corner-radius-control.md) |
| **Border** | Outline width (`0–40px`) and color | [Border Controls](../controls/border-controls.md) |
| **Transform** | X, Y, Width, Height, Rotation, and canvas alignment | [Transform & Dimensions](../layer-fundamentals/transform-and-dimensions.md) |

## Advanced Settings

- **Lock 1:1 Aspect Ratio** (`!layer.freeform`)
- **Backdrop Blur** ([Glassmorphism](./shape-glassmorphism.md))
- **Drop Shadow** ([Shadow Controls](../controls/shadow-controls.md))
- **Only Show If Condition** and **Layer ID**
