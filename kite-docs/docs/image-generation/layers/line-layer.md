---
sidebar_position: 17
---

# Line Layer

`type: "line"` renders straight, curved, orthogonal elbow, or control-point spline lines shaped interactively on the canvas with axis alignment snapping, configurable thickness, dash styles, line caps, start/end markers, color variables, and drop shadows.

## Line Types (`line_type`)

| Mode | Canvas Shaping | Controls |
| --- | --- | --- |
| `straight` | Drag start/end vertex handles directly (auto-snaps to X/Y axes; hold `Shift` for `45°` snaps or `Alt` for free movement). | Direct endpoint positioning with markers. |
| `curved` | Drag endpoints plus the diamond bend handle with dashed tangent guides. | Fine-tune bend with the **Curve** slider (`-100` to `100`). |
| `elbow` | Orthogonal right-angle connector between endpoints. | Drag endpoints cleanly for diagram connectors. |
| `freeform` | Control-point spline / polyline cage shown while selected. Drag vertices with live axis snapping, drag segment midpoints to insert new points, or double-click any vertex to remove it. | Toggle **Smooth Spline**, click **Add point**, or **Reset** in Line settings. |

## Settings & Server Parity

| Setting | Property | Bounds / Default |
| --- | --- | --- |
| **Color** | `color` | Default `#ffffff`. Supports `{{placeholders}}` and photo color linking. |
| **Thickness** | `stroke_width` | `1–40` px (default `4` px). |
| **Line Style** | `dash_style` | `solid`, `dashed`, or `dotted`. |
| **Start / End Markers** | `start_cap`, `end_cap` | `none`, `arrow`, `circle`, or `diamond`. Arrow segments shorten cleanly so arrowheads meet exact endpoints. |
| **Line Cap** | `line_cap` | `round` (default), `butt` (Flat), or `square` under **Advanced Settings**. |
| **Drop Shadow** | `shadow_blur`, `shadow_color` | Soft shadow beneath strokes and markers under **Advanced Settings**. |
