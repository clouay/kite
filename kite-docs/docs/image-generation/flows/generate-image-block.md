---
sidebar_position: 1
---

# Generate Image Block

The **Generate Image** block (`action_image_generate`) renders an `ImageTemplate` inside any command, component, modal resume, or event flow and stores the result as a node output object.

## Configuration

- **Image Template** (`image_template_id`): Select the target template or open it directly in a new editor tab.
- **Template Inputs** (`image_variables`): Dynamically populated from `extractTemplateInputs(layers)`.
  - Shows input title, `{{key}}` token badge, optional `List` or `Auto` badge, and `Used by ...` layer attribution.
  - Supports **Fields** view and raw **JSON** view.

## Node Outputs (`result('<node_id>')`)

| Field | Type | Description |
| --- | --- | --- |
| `url` | String | `attachment://image_<nodeId>.<ext>` URI used in messages/embeds. |
| `attachment` | String | Identical `attachment://...` URI alias. |
| `filename` | String | Generated filename (auto-suffixed `_2`, `_3` inside loops). |
| `width` | Integer | Template width in pixels. |
| `height` | Integer | Template height in pixels. |
