---
sidebar_position: 3
---

# Canvas Dimensions

Canvas settings are accessible by clicking the background outside any layer or clicking the artboard without a layer selected (opening **Canvas Settings**).

## Dimension Controls

| Setting | UI & Server Bounds | Default |
| --- | --- | --- |
| Width (`width`) | `16` – `2560` px | `800` px |
| Height (`height`) | `16` – `2560` px | `400` px |
| Corner Radius (`data.border_radius`) | `0` – `min(width, height) / 2` px | `0` px |

Both the editor UI and Go backend (`MinCanvasDimension = 16`, `MaxCanvasDimension = 2560`) enforce `16–2560` px dimensions.

## Canvas Corner Rounding

Setting `data.border_radius` clips the entire composite output before encoding:

- For **PNG**, corners outside the rounded rectangle remain transparent.
- For **JPEG**, corners outside the clip path render opaque black/background pixels because JPEG lacks an alpha channel.

If `data.border_radius` is `0`, the server renderer falls back to the `border_radius` of the first `background` layer if set. See [Background Layer](../layers/background-layer.md).
