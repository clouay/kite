---
sidebar_position: 6
---

# Unused Inputs & Cleanup

If you rename or remove a `{{placeholder}}` in the Image Editor while an older flow still stores a value for that key in `image_variables`, the **Generate Image** block flags it under **Unused saved inputs**.

## Cleanup Behavior

- Unused keys remain visible at the bottom of **Template Inputs** with their saved expression preview and a **Remove unused input** trash button.
- Leaving an unused key saved does not break rendering, but clearing it keeps flow definitions concise.
- Switch to **JSON** view in the block at any time to inspect or bulk-edit the raw `image_variables` JSON object.
