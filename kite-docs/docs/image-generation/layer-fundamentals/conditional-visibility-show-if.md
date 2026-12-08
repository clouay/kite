---
sidebar_position: 6
---

# Conditional Visibility (Show If)

Under **Advanced Settings -> Only Show If Condition (Optional)**, any layer can specify a `show_if` expression evaluated at render time.

## Supported Evaluation Rules (`evalShowIf`)

Both client canvas (`interpolate.ts`) and Go server (`render_png.go`) evaluate `show_if` identically:

| Pattern | Example | True When |
| --- | --- | --- |
| Equality | `{{role}} == 'VIP'` or `{{show_flair}} == true` | Interpolated left-hand side equals stripped right-hand side. |
| Inequality | `{{bg_image}} != ''` | Interpolated left-hand side differs from stripped right-hand side. |
| Truthy check | `{{is_vip}}` | Evaluated result is non-empty and not `"false"`, `"0"`, `"<nil>"`, `"null"`, or `"undefined"`. |

Quoted strings (`'...' ` or `"..."`) on comparison operands have outer quotes stripped before comparison. Placeholders inside `show_if` are automatically extracted into Template Inputs unless they are photo color expressions.
