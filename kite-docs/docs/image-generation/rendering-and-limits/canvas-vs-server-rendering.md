---
sidebar_position: 2
---

# Canvas vs Server Rendering

The browser canvas uses DOM/CSS/SVG for sub-millisecond interactive editing, while production images are rasterized on the server in Go (`fogleman/gg`). Subtle differences can occur.

## Known Differences

| Feature | Browser Canvas | Go Server Renderer |
| --- | --- | --- |
| Rotated Glassmorphism (`backdrop_blur`) | CSS applies backdrop blur even when rotated. | Requires `rotation == 0`; skipped on rotated shapes. |
| Auto-Fit Text Measurement | Estimated character width heuristic (`0.56 * fontSize`). | Exact binary search measuring TrueType glyph advances with letter spacing. |
| Unsupported / Custom CSS Fonts | Uses system/browser font stack fallback. | Uses bundled `pkg/image/fonts/*.ttf` and Unicode fallbacks. |
| Non-English / Emoji Fallback | Browser native font shaping. | Multi-script TrueType fallback registry + `NotoEmoji-400.ttf`. |
| SVG Polygon Masks & Borders | CSS `clip-path` and `drop-shadow` filter chain. | Alpha silhouette extraction and 16-angle contour stroking. |

Always verify final typography wrapping, auto-fit scaling, and polygon masks via **Preview** before relying on a template in production commands.
