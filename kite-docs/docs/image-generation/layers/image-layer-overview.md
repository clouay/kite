---
sidebar_position: 9
---

# Image Layer Overview

`type: "image"` renders remote HTTP/HTTPS images, bundled local assets, or `data:image/...` URIs.

## Regular Settings

| Setting | Property | Details |
| --- | --- | --- |
| **Image URL** | `image_url` | Explicit URL or placeholder such as `{{user.avatar_url}}`, `{{guild.icon_url}}`, or `{{avatar_1}}`. |
| **Shape Mask** | `mask` | `none`, `circle`, `hexagon`, `diamond`, `star`. |
| **Fit** | `object_fit` | `cover`, `contain`, or `fill`. |
| **Corner Radius** | `border_radius` | Visible when `mask` is None (`0–150px`). |
| **Border** | `border_width`, `border_color`, `border_mode` | Box or silhouette border. |

## Advanced Settings

- **Color Overlay** (`overlay_color`): Translucent tint drawn over the clipped image.
- **Drop Shadow** (`shadow_blur`, `shadow_color`, `shadow_mode`): Soft shadow beneath box or transparent silhouette.
- **Layer Blur** (`blur`): Gaussian-like blur (`0–100px`).
- **Only Show If Condition** & **Layer ID**.

If an image fails to load or is empty, the renderer falls back to Kite's bundled placeholder graphic (`/icons/icon-maskable-512x512.png`).
