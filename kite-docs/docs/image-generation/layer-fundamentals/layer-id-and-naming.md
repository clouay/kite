---
sidebar_position: 5
---

# Layer ID & Naming

Every layer contains a human-readable `name` and a machine identifier `id`.

## Role of `name` vs `id`

- **`name`**: Shown in the Layers list, context menus, and `Used by ...` subtitles in the **Generate Image** block. It does **not** drive runtime placeholder resolution for `{{...}}` fields.
- **`id`**: Uniquely identifies the layer within `data.layers` and can be viewed/renamed under **Advanced Settings -> Layer ID** (whitespace is converted to `_`).

## Legacy Compatibility

Templates using explicit `{{placeholder}}` tokens ignore `layer.id` and `layer.name` during rendering. Legacy static fields without `{{` still support lookup by `layer.id` (and `template.layer_id.field`) for backwards compatibility. See [Variable Resolution Precedence](../placeholders/variable-resolution-precedence.md).
