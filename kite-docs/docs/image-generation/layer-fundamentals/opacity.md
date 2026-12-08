---
sidebar_position: 3
---

# Opacity

The `opacity` property controls alpha compositing of the entire layer on a normalized scale from `0` to `1`.

## Behavior

| Input | Range | Internal Storage | Server Edge Case |
| --- | --- | --- | --- |
| Slider / Number Input | `0%` – `100%` | `0.0` – `1.0` | If `layer.Opacity <= 0` or `> 1.0` on the server, `renderLayerPNG` resets `opacity = 1.0`. To completely hide a layer, use `visible: false` or `show_if`. |

Opacity multiplies with RGBA color alpha channels on fills, borders, text, shadows, and images.
