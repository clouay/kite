---
sidebar_position: 6
---

# Text Outline Controls

`TextOutlineControls` renders a perimeter stroke around glyphs on Text layers.

## Properties

- **Stroke Width** (`stroke_width`): Slider `1–8px`, numeric input `0–8px`, matching the server maximum (`8px`) where 8 radial offsets are stamped around the text block before drawing the foreground fill.
- **Outline Color** (`stroke_color`): Default `#000000`. Supports `{{placeholders}}`.

Use `1px–2px` dark outlines on light display names positioned over photographic backgrounds or gradients to preserve contrast.
