---
sidebar_position: 8
---

# Overlay Tint Control

`OverlayTintControls` (under **Image Layer -> Advanced Settings**) draws a solid or translucent color wash across the clipped image layer after image pixels are drawn and before box borders are stroked.

## Properties

- **Overlay Color** (`overlay_color`): Default `rgba(0, 0, 0, 0.35)`. Supports `{{placeholders}}` and photo color tokens.

Using a dark translucent overlay (e.g., `rgba(11, 13, 20, 0.72)`) ensures foreground text and progress bars remain readable regardless of user-uploaded background brightness.
