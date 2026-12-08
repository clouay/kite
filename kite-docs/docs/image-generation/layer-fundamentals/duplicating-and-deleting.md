---
sidebar_position: 7
---

# Duplicating & Deleting

Layers can be duplicated or removed from the inspector footer, Layers panel action menu, context menu, or keyboard shortcuts.

## Duplication Behavior

- Assigns a fresh unique layer `id`.
- Offsets position by `+20px` on X and Y (except `background` layers).
- **Important**: Duplicated layers preserve the exact string values of the original layer. If the original text layer contained `{{title_1}}`, the duplicate also references `{{title_1}}` until you assign a new unique key via the variable picker (**Create unique**). See [Unique vs Shared Placeholders](../placeholders/unique-vs-shared-placeholders.md).

## Deletion

Deleting removes the layer from `data.layers`. Any `{{placeholder}}` exclusively used by that layer disappears from `extractTemplateInputs` and is flagged under **Unused saved inputs** in connected Generate Image blocks until removed.
