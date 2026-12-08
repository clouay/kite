---
sidebar_position: 8
---

# Text Overflow Modes

Text layers support three mutually exclusive overflow strategies controlled by `auto_fit` and `truncate`.

| Mode | `auto_fit` | `truncate` | Behavior |
| --- | --- | --- | --- |
| **Wrap** | `false` | `false` | Default. Wraps words onto multiple lines to fit `layer.width` using `line_height`. Explicit `\n` breaks paragraphs. |
| **Auto-fit** | `true` | `false` | Binary-searches font sizes from `font_size` down to `8px` on the server (`10px` estimate on canvas) so text fits on a single width without clipping. |
| **Truncate** | `false` | `true` | Prevents wrapping beyond explicit newlines and binary-searches a prefix + `"…"` ellipsis that fits `layer.width`. |

On wide dynamic strings such as unpredictable Discord display names, enable **Auto-fit** for headline names and **Truncate** for fixed-height subtitles.
