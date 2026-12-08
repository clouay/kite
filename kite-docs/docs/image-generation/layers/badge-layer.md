---
sidebar_position: 14
---

# Badge Layer

`type: "badge"` renders a compact pill container with centered single-line label text.

## Regular Settings

| Setting | Property | Default / Range |
| --- | --- | --- |
| **Label** | `label` | Supports `{{placeholders}}` (e.g., `RANK #{{rank}}`). |
| **Font & Font Size** | `font_family`, `font_size` | `8–96px`, default `12px` on server (`13px` preset). |
| **Badge Color** | `color` | Default `#5865F2`. Supports dynamic photo colors. |
| **Text Color** | `text_color` | Default `#ffffff`. |
| **Corner Radius** | `border_radius` | `0–40px`; when `<= 0`, server defaults to pill half-height (`height / 2`). |
| **Border** | `border_width`, `border_color` | Inset stroke matching CSS border-box. |

## Advanced Settings

Exposes **Font Weight** (`normal`, `500`, `600`, `bold`; default `bold`), **Only Show If Condition** (`show_if`), and **Layer ID**.
