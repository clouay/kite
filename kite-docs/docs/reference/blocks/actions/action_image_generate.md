---
sidebar_position: 36.95
---

import EmbedFlowNode from "../../../../src/components/EmbedFlowNode";
import NodeInfoExplorer from "../../../../src/components/NodeInfoExplorer";

# Generate Image

<EmbedFlowNode type="action_image_generate" />

The `Generate Image` block makes an image from one of your app's [image templates](/guides/image-templates), like a rank card, a welcome banner, or a leaderboard. Image templates are made in `Image templates` in the sidebar of your app.

### Setup

1. Open `Image templates` in your app's sidebar and create a template, or start from one of the starter templates.
2. Add the `Generate Image` block to your flow and pick the template.
3. Fill in the template's values in the custom variable fields, or switch to JSON mode to enter values like `{"username": "{{user.display_name}}", "xp": "{{variable('xp')}}"}`.

Kite placeholders used in the template itself, like `{{user.username}}` or `{{server.name}}`, are filled in from the flow automatically, so they don't have to be set on the block. Sample preview data in the template editor is only for live previews; generated images only show values the flow gives them.

See the [Image templates reference](/reference/image-templates) for details on layer types, placeholders, fonts, and limits.

### Sending the image

The block's result is the image as a file. Put `{{result('img_abc').url}}` (with the ID of your block) where the message should show it:

- As the image or thumbnail of an embed, or in a media gallery, it's shown there.
- In the content of the message, the image is attached to the message.

The image is only sent with messages that use it, and only by blocks that run before a Wait block or a button or select menu of the flow, it isn't kept after those.

### Result

- `url`: the image's `attachment://` URL, to use in a message.
- `filename`: the name of the image file.
- `width` and `height`: the size of the image in pixels.

<NodeInfoExplorer type="action_image_generate" />
