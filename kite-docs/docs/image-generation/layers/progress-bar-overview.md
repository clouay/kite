---
sidebar_position: 12
---

# Progress Bar Layer

`type: "progress_bar"` visualizes ratio progress `clamp(value / max_value, 0, 1)`.

## Regular Settings

| Setting | Property | Details |
| --- | --- | --- |
| **Style** | `progress_style` | `bar`, `ring`, or `segmented`. |
| **Value / Max Value** | `value`, `max_value` | Numeric literals or `{{placeholders}}` (default `0` and `100`). Non-positive `max_value` defaults to `100`. |
| **Fill Type** | `fill_type`, `fill_color`, `fill_gradient` | Solid color across all styles; Linear Gradient supported in `bar` style. |
| **Track Color** | `background_color` | Inactive track background (default `rgba(255, 255, 255, 0.15)`). |
| **Corner Radius** | `border_radius` | Track and fill rounding (`0–40px`), hidden for `ring`. |
| **Show Percentage Text** | `show_text` | Renders `Math.round(ratio * 100) + "%"` centered inside the gauge with configurable `text_color`, `font_family`, and `font_size`. |
