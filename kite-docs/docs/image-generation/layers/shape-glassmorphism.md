---
sidebar_position: 4
---

# Shape Glassmorphism (Backdrop Blur)

Shapes support frosted glass blur (`backdrop_blur`, `0–48px` in the UI) in **Advanced Settings -> Backdrop Blur**.

## How Backdrop Blur Works

- **Server (`render_png.go`)**: When `layer.BackdropBlur > 0` and `layer.Rotation == 0`, the renderer copies the underlying already-drawn canvas pixels within the layer's bounding box, applies a 2-pass separable box blur of radius `round(backdrop_blur / 2)` (capped at `24`), clips to the shape path, and draws the blurred pixels before compositing the layer's own fill and border on top.
- **Browser Canvas**: Renders CSS `backdrop-filter: blur(Npx)`. When fill is an opaque hex color, `buildFillBackgroundStyle` converts it to `rgba(r, g, b, 0.25)` so underlying layers remain visible through the glass.

## Limitations

- On the server, `backdrop_blur` is skipped if `rotation != 0`. Keep glass panels unrotated (`rotation = 0`) when server blur is required.
- Use a translucent fill (`rgba(..., 0.55)` to `rgba(..., 0.75)`) on top of backdrop blur so text placed above the panel remains legible.
