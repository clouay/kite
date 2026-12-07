---
sidebar_position: 36.95
---

import EmbedFlowNode from "../../../../src/components/EmbedFlowNode";
import NodeInfoExplorer from "../../../../src/components/NodeInfoExplorer";

# Generate Image

<EmbedFlowNode type="action_image_generate" />

The `Generate Image` block makes an image from one of your app's image templates, like a rank card, a welcome banner or a leaderboard. Image templates are made in **Image Templates** in the sidebar of your app.

### Setup

1. Open **Image Templates** in your app's sidebar and create a template, or start from one of the presets.
2. Add the `Generate Image` block to your flow and pick the template.
3. Fill in the template's values in **Variables**, as JSON. Values can use placeholders, like `{"username": "{{user.display_name}}", "xp": "{{variable('xp')}}"}`.

Kite placeholders used in the template itself, like `{{user.username}}` or `{{guild.name}}`, are filled in from the flow, so they don't have to be set in **Variables**. The template's sample data is only used for previews in the editor, generated images only show values the flow gives them.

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
