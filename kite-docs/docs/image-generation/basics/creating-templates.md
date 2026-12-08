---
sidebar_position: 2
---

# Creating Templates

Templates are managed under **Studio -> Image Templates** (`/apps/[appId]/images`).

## Template List Metadata

Each card in the template list displays:

| Field | Source | Description |
| --- | --- | --- |
| Name & Description | `template.name`, `template.description` | User-defined label and optional notes. |
| Dimensions | `width × height` | Target output resolution in pixels. |
| Layer Count | `data.layers.length` | Total layers in the template stack. |
| Input Count | `extractTemplateInputs(layers).length` | Distinct `{{placeholder}}` keys exposed to flows. |
| Last Updated | `template.updated_at` | Timestamp of the most recent save. |

## Starter Layouts in the Create Dialog

Click **Create image template** to initialize a new template from a layout preset:

| Group | Preset | Dimensions |
| --- | --- | --- |
| Starter Designs | Level & Rank Card | `850 × 280` |
| Starter Designs | Welcome Banner | `800 × 360` |
| Starter Designs | Server Leaderboard | `800 × 480` |
| Starter Designs | Level Up Announcement | `800 × 260` |
| Discord Sizes | Discord Server Banner | `960 × 540` |
| Discord Sizes | Discord Embed / Invite Card | `800 × 450` |
| Discord Sizes | Discord Wide Welcome Banner | `1200 × 400` |
| Discord Sizes | Discord Profile Banner | `600 × 240` |
| Discord Sizes | Discord Server Icon / Square | `512 × 512` |
| Custom | Blank Canvas | `800 × 400` |

Existing templates can be duplicated or deleted from the card overflow menu. Duplicating copies all layers and `sample_data` into a new template ID.
