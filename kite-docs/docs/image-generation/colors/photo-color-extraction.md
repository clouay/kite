---
sidebar_position: 1
---

# Photo Color Extraction

When any layer property references a photo color token (detected via `usesPhotoColors` scanning layer JSON), the renderer computes color palettes from every visible/active `image` layer during rendering.

## Server Algorithm (`computeImageColors`)

1. Fetches/decodes each `LayerTypeImage` source (up to `64×64` grid sampling across pixels with alpha `>= 50%`).
2. Computes **`average`** as the arithmetic mean RGB of sampled opaque pixels.
3. Buckets colors into `32×32×32` quantized RGB bins and scores each bin by `count * (saturation + 30)` to select the most visually prominent accent hue (**`dominant`**). Fallback color when an image has zero opaque pixels is `#f26522`.
4. Computes **`inverse`** (`255 - R`, `255 - G`, `255 - B`) from the average color, and **`dominant_inverse`** from the dominant color.

## Canvas Client Extraction (`photoColors.ts`)

The browser editor extracts matching palettes asynchronously via an offscreen HTML canvas (cached in `photoColorCache`) and dispatches `photo-colors-ready` to refresh canvas layers without blocking drag interactions.
