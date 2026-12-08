---
sidebar_position: 7
---

# Text Alignment & Case

Text positioning inside a text layer's `(x, y, width, height)` bounding box is governed by `text_align`, `vertical_align`, and `text_transform`.

## Horizontal & Vertical Alignment

- **Horizontal (`text_align`)**: `"left"`, `"center"`, or `"right"`.
- **Vertical (`vertical_align`)**: `"top"`, `"middle"`, or `"bottom"`. Default is `"middle"`.

If legacy templates store combined keywords (e.g., `"top-center"`), both the canvas and server parse horizontal and vertical tokens cleanly.

## Case Transform (`text_transform`)

Applied after placeholder interpolation:

| Option | UI Button | Effect |
| --- | --- | --- |
| `none` | `Aa` | Preserves original text casing. |
| `uppercase` | `AA` | Converts interpolated text to uppercase (`strings.ToUpper`). |
| `lowercase` | `aa` | Converts interpolated text to lowercase (`strings.ToLower`). |
