---
sidebar_position: 7
---

# Layer Blur Control

`LayerBlurControls` (under **Image Layer -> Advanced Settings**) applies spatial blur directly to an image layer's decoded bitmap before masking.

## Properties & Performance

- **Blur Radius** (`blur`): Slider and numeric input `0–24px` (`1–24px` when toggled active), matching the server's maximum 2-pass box blur radius (`24`).
- **Scale Optimization**: Before blurring, the server invokes `scaleDownToCover(img, layer.width, layer.height)` so high-resolution remote photos are downsampled to canvas pixel density first, keeping blur radius proportional to the browser's CSS `filter: blur(Npx)` preview.

Combine `blur` with [Overlay Tint Control](./overlay-tint-control.md) for custom background photo layers.
