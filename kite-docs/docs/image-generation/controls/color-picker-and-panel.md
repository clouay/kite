---
sidebar_position: 2
---

# Color Picker & Panel

`ColorInput` renders a live swatch button beside a text/token input.

## Input Modes

1. **Color Formats Supported by `parseColor`**:
   - 6-digit and 8-digit hex: `#RRGGBB`, `#RRGGBBAA`
   - 3-digit shorthand hex: `#RGB`
   - Functional colors: `rgb(r, g, b)` and `rgba(r, g, b, a)`
2. **Docked / Sheet Picker**: Clicking the swatch opens the docked Color Panel (or bottom sheet on mobile) containing a hue/saturation picker, preset Discord/standard swatches, **Recent Colors**, **Saved Colors**, and **Link to Image** dynamic tokens.
3. **Placeholder Variables**: Entering `{{accent_color}}` or `{{user.avatar_url.dominant}}` disables automatic uppercase formatting and avoids recording unresolved template syntax into Recent Colors.

When a dynamic photo color (`.dominant`, `.average`, `.inverse`) is linked, the input displays a link pill with an **Unlink** button that converts the linked token back to its currently resolved hex value.
