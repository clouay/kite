---
sidebar_position: 7
---

# Starter Templates

The **Templates** tab in the left rail applies full pre-configured layouts (`TEMPLATE_PRESETS`) to the current template.

## Behavior on Apply

Calling `applyPreset` performs the following updates atomically as a single undoable history entry:

1. Saves the current template state to the `history.past` stack (allowing immediate rollback via the toast **Undo** action or `Ctrl+Z`).
2. Replaces `width`, `height`, `format`, `data.layers`, and `sample_data` with the preset definition.
3. Marks `hasUnsavedChanges = true`.

Preset `name` and `id` remain untouched; existing custom layers not backed up in your history stack are replaced until saved or undone.
