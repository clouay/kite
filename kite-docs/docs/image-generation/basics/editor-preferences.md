---
sidebar_position: 6
---

# Editor Preferences

Editor preferences control viewport ergonomics during authoring and do not alter saved template data or server rendering. Access them from the **Settings** dialog in the top bar (gear icon). Settings persist automatically across editor sessions and include **Reset to defaults** per section.

## Available Settings

| Category | Setting | Default | Behavior |
| --- | --- | --- | --- |
| **General** | **Theme** | Dark | Switch between Light and Dark mode. |
| **Grid and canvas** | **Snapping** | `Smart guides` | Choose `Smart guides` (snap to canvas edges/centers, sibling layers, and vertex axes), `Grid` (snap coordinates to grid steps), or `Off`. |
| **Grid and canvas** | **Snap distance** | `6px` | Shown when **Snapping** is `Smart guides`. Dropdown presets (`2px` Subtle, `4px` Tight, `6px` Default, `10px` Medium, `16px` Wide, `24px` Extra wide). |
| **Grid and canvas** | **Grid size** | `18px` | Shown when **Snapping** is `Grid`. Dropdown presets (`9px`, `18px` Default, `36px`, `54px`) controlling grid snap spacing. |
| **Grid and canvas** | **Match background grid** | `true` | Shown when **Snapping** is `Grid`. Matches background pattern spacing to the selected **Grid size**. |
| **Grid and canvas** | **Background grid** | `Dots` | Workspace pattern behind the artboard: `Dots`, `Lines`, `Crosses`, or `None`. |
| **Grid and canvas** | **Hover outlines** | `true` | Displays a subtle ring outline when hovering unlocked layers on the canvas. |

## Bulk Selection Controls

- Drag across empty canvas or background areas in **Select** mode (`V`) to marquee-select multiple unlocked layers, or hold `Shift` while dragging.
- Hold `Shift` or `Ctrl`/`Cmd` while clicking layers on canvas or in the **Layers** list to add or remove items; press `Ctrl`/`Cmd` + `A` to select all unlocked layers.
- Hold `Space` (or switch to the **Hand** tool with `H`) to pan with left-drag without selecting.
