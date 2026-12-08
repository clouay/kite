---
sidebar_position: 4
---

# Transform & Dimensions

All content layers expose geometry fields in `TransformControls`:

| Property | JSON Field | Range | Notes |
| --- | --- | --- | --- |
| Position X | `x` | Unbounded px | Relative to canvas top-left `(0, 0)`. |
| Position Y | `y` | Unbounded px | Positive moves downward. |
| Width | `width` | `1` – `8000` px | Resizing clamps to minimum `20px` on canvas handles. |
| Height | `height` | `1` – `8000` px | Resizing clamps to minimum `10px` on canvas handles. |
| Rotation | `rotation` | `-360°` – `360°` (slider `-180°` – `180°`) | Rotates around layer center `(x + width/2, y + height/2)`. |

## Quick Alignment Actions

The **Align to Canvas** bar provides single-click placement relative to `template.width` and `template.height`:

- Horizontal: **Left** (`x = 0`), **Center** (`x = (W - w)/2`), **Right** (`x = W - w`)
- Vertical: **Top** (`y = 0`), **Middle** (`y = (H - h)/2`), **Bottom** (`y = H - h`)
- Presets: **Center**, **Fit Width**, **Fit Height**

For `background` layers, **Transform & Dimensions** resides in **Advanced Settings**, and a **Fit to Canvas** button appears when coordinates/dimensions drift from `(0, 0, canvasWidth, canvasHeight)`.
