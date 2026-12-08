---
sidebar_position: 4
---

# Border Controls

`BorderControls` toggles `border_width` and `border_color` across Background, Shape, Image, and Badge layers.

## Properties

- **Border Width** (`border_width`): Slider `1–24px`, numeric input `0–40px`. Disabling the toggle sets `border_width: 0`.
- **Border Color** (`border_color`): Default `#3f4147` (`#ffffff` on Image/Badge). Supports `{{placeholders}}`.
- **Border Style** (`border_mode`): Shown on unmasked `image` layers with `border_radius == 0` (`"silhouette"` vs `"box"`).

## Inset Rendering

Box borders are drawn with CSS `border-box` inset (`x + bw/2`, `y + bw/2`, `w - bw`, `h - bw`) so borders never enlarge the outer layer footprint beyond `layer.width × layer.height`.
