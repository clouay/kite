---
sidebar_position: 5
---

# Text Layer Overview

`type: "text"` renders static or dynamic strings with multi-font selection, alignment, overflow control, outlines, and shadows.

## Regular Settings

| Setting | Property | Details |
| --- | --- | --- |
| **Text Content** | `content` | Multiline text supporting `{{placeholders}}` and double-click inline canvas editing. |
| **Font & Size** | `font_family`, `font_size` | Size bounds `6–300px` in UI (server cap `400px`, default `16px`). |
| **Weight & Color** | `font_weight`, `color` | Weights: Regular, Medium (`500`), Semibold (`600`), Bold, Black (`900`). |
| **Style & Case** | `font_style`, `text_transform` | Italic toggle and case transform (`none`, `uppercase`, `lowercase`). |
| **Alignment** | `text_align`, `vertical_align` | Horizontal (`left`, `center`, `right`) + vertical (`top`, `middle`, `bottom`). |
| **Text Overflow** | `auto_fit`, `truncate` | Mutually exclusive modes: Wrap, Auto-fit, or Truncate. |
| **Text Outline** | `stroke_width`, `stroke_color` | Contour stroke around glyphs. |
| **Drop Shadow** | `shadow_blur`, `shadow_color` | Soft shadow beneath text. |

## Advanced Settings

- **Line Height** (`line_height`): `0.5` – `3.0`, step `0.05`, default `1.25`.
- **Letter Spacing** (`letter_spacing`): `-5` – `20` px, step `0.5`, default `0`.
- **Only Show If Condition** & **Layer ID**.
