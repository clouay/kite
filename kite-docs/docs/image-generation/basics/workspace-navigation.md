---
sidebar_position: 5
---

# Workspace Navigation

The desktop editor is divided into the top navigation bar, left icon rail, secondary inspector drawer, and interactive viewport.

## Top Bar (`ImageNav`)

| Control | Function |
| --- | --- |
| **Back to App** | Navigates to the app's template list. Prompts with an unsaved-changes confirmation dialog if dirty. |
| **Save State / Save Changes** | Displays `Saving Changes`, `Save Changes` (click or `Ctrl+S` / `Cmd+S`), or `No Unsaved Changes`. |
| **Template Name & Beta Badge** | Displays current template name; clicking `Beta` opens the Beta status dialog when enabled. |
| **Undo / Redo** | Steps backward or forward through up to `50` history states (`Ctrl+Z`, `Ctrl+Y` / `Ctrl+Shift+Z`). |
| **Guide** | Opens the interactive Basic/Advanced onboarding modal (hotkey `?`). |
| **Preview** | Invokes the server renderer using current template JSON and `sample_data`. |
| **Theme Switch** | Toggles application dark/light UI theme (does not alter rendered template colors). |

## Left Icon Rail (`ImageMenu`)

1. **Layers**: Ordered list of all layers on the canvas with drag-and-drop reordering, visibility toggles, and lock toggles.
2. **Add**: Searchable catalog of layer presets grouped by **Elements** and **Dynamic Components**.
3. **Templates**: Pre-built multi-layer layouts that replace the current canvas (reversible via Undo).
4. **Settings**: Editor viewport preferences (`smartGuides`, `snapToGrid`, `showHoverOutlines`, `gridStyle`).

## Viewport Controls

Bottom-right React Flow controls provide **Zoom In**, **Zoom Out**, **Fit View**, **Undo**, and **Redo**. Dragging empty canvas pans; scroll wheel zooms between `0.1x` and `3x`.
