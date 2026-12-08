---
sidebar_position: 3
---

# Limits & Quotas

Hard engine limits protect worker memory, CPU time, and Discord API constraints.

| Constant | Value | Enforcement Location |
| --- | --- | --- |
| `MinCanvasDimension` | `16` px | `pkg/image/data.go` (`ClampDimensions`) |
| `MaxCanvasDimension` | `2560` px | `pkg/image/data.go` (`ClampDimensions`) |
| `MaxLayers` | `60` layers | `pkg/image/render_png.go` |
| `maxItems` (Repeater) | `25` rows | `pkg/image/render_png.go` |
| `maxFontSize` | `400` px | `pkg/image/render_png.go` |
| `maxImageDownloadBytes` | `8 MB` | `pkg/image/render_png.go` |
| `maxDecodedDimension` | `4096 × 4096` px | `pkg/image/render_png.go` |
| `maxFetchesPerRender` | `40` URLs | `pkg/image/render_png.go` |
| `maxParallelFetches` | `6` concurrent | `pkg/image/render_png.go` |
| `renderFetchTimeout` | `10s` total (`4s`/req) | `pkg/image/render_png.go` |
| `maxImagePlaceholders` | `50` auto-fill keys | `pkg/flow/handlers_image.go` |
| `maxImageAttachmentBytes` | `8 MB` encoded output | `pkg/flow/handlers_image.go` |
