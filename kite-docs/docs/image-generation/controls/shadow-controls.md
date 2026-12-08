---
sidebar_position: 5
---

# Shadow Controls

`ShadowControls` configures soft drop shadows under Shape, Text, and Image layers.

## Properties

- **Blur Radius** (`shadow_blur`): Slider `1–40px`, numeric input `0–60px`.
- **Shadow Color** (`shadow_color`): Default `rgba(0, 0, 0, 0.5)`. Interpolates `{{placeholders}}` and photo color expressions on both browser canvas and Go server.
- **Shadow Style** (`shadow_mode`): Shown on unmasked `image` layers with `border_radius == 0` (`"silhouette"` vs `"box"`).

Enabling the switch restores default `shadow_blur: 8` and `shadow_color: "rgba(0, 0, 0, 0.5)"`. Disabling clears both fields.
