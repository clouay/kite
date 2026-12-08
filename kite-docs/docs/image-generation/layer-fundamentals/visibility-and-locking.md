---
sidebar_position: 2
---

# Visibility & Locking

Each layer has two boolean editor flags:

| Flag | Field | Server Renderer Effect | Canvas Effect |
| --- | --- | --- | --- |
| **Visible** | `visible` | When `false`, the layer is completely skipped before `show_if` evaluation and image prefetch checks. | Excluded from the canvas node list. |
| **Locked** | `locked` | Ignored (locked layers still render normally). | Disables dragging, resizing, rotation handles, inline text editing, and hover outlines. Layer remains selectable from the Layers list. |

Note that invisible layers (`visible: false`) still remain in `data.layers`, so placeholder extraction still scans their strings unless deleted. For runtime conditional rendering, use [Conditional Visibility (Show If)](./conditional-visibility-show-if.md).
