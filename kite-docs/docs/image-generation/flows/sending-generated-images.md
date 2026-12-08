---
sidebar_position: 2
---

# Sending Generated Images

Generated image bytes remain in transient flow state memory (`ctx.FlowContextState.Attachments`, excluded from resume-point database serialization) and are attached when referenced by a message block.

## Attachment Binding Rules (`FilesForMessage`)

- Only files whose `attachment://filename` URI appears inside the serialized `MessageData` JSON are uploaded to Discord.
- If `attachment://...` is placed directly in plain message `content`, `FilesForMessage` strips the `attachment://...` text token cleanly before sending while still attaching the rendered file.
- Inside **Embeds** (`embed.image.url` or `embed.thumbnail.url`), **Media Galleries**, or **Thumbnails** (Components v2), `{{result('img_node').url}}` embeds the image inside that component without extra message text.

Multiple **Generate Image** blocks or loop iterations produce distinct filenames (`image_<id>.png`, `image_<id>_2.png`) so attachments never overwrite one another.
