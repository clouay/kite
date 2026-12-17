---
sidebar_position: 2.5
---

# Creating image templates

Image templates let you design custom rank cards, welcome banners, leaderboards, and other dynamic images in a visual editor, then render and send them from any flow using the [Generate Image](/reference/blocks/actions/action_image_generate) block.

Open `Image templates` in your app's sidebar to view existing templates or create a new one.

## Creating a template

1. Open `Image templates` in the sidebar and click `Create template`.
2. Enter a name, choose a canvas width and height (or keep the default dimensions), and pick an output format (`PNG` or `JPEG`).
3. Click `Create` to open the visual editor.

If you want a ready-made layout instead of starting blank, open `Starter Templates` from the left rail in the editor and choose one of the built-in templates. Applying a starter template replaces the current layers and can be undone with `Undo`.

## Using the canvas editor

Add elements from the `Add Layer` tab or right-click the canvas. Click a layer on the canvas or in the `Layers` list to edit its settings, or click `Canvas` at the bottom of the `Layers` list to adjust canvas dimensions, corner radius, output format, and sample preview data.

- **Move, resize, and rotate**: drag a layer to move it, drag its corner or edge handles to resize, and drag the top rotation handle to rotate (hold `Shift` to snap in 15° steps).
- **Snapping and alignment**: drag near another layer or the canvas center to snap to alignment guides, or align multiple layers together from the selection panel.
- **Multi-select and groups**: hold `Shift` and click layers, or drag a selection box across the canvas, then press `Ctrl+G` (`Cmd+G` on Mac) to group them together.
- **Freehand drawing**: switch to `Draw` in the left rail to sketch strokes or highlight areas directly on the canvas.
- **Save and history**: click `Save changes` in the top bar to save your template. Click `History` to inspect or restore earlier saved versions.

### Keyboard shortcuts

On a Mac, use `Cmd` instead of `Ctrl`.

| Shortcut                               | Action                        |
| -------------------------------------- | ----------------------------- |
| `V`                                    | Switch to Select tool         |
| `H` or hold `Space`                    | Switch to Hand / Pan tool     |
| `Ctrl+C`                               | Copy selected layers          |
| `Ctrl+V`                               | Paste copied layers           |
| `Ctrl+D`                               | Duplicate selected layers     |
| `Ctrl+A`                               | Select all unlocked layers    |
| `Ctrl+G`                               | Group selected layers         |
| `Ctrl+Shift+G`                         | Ungroup selected layers       |
| `Delete` or `Backspace`                | Delete selected layers        |
| `Arrow keys` (`+ Shift` for 10 px)     | Nudge selected layers         |
| `[` and `]`                            | Move layer backward / forward |
| `Ctrl+Z`                               | Undo                          |
| `Ctrl+Shift+Z`, or `Ctrl+Y` on Windows | Redo                          |

## Dynamic values and sample preview data

Text, image URLs, badge labels, progress bar values, colors, and repeater lists can include [placeholders](/reference/expressions) such as `{{username}}`, `{{user.display_name}}`, `{{user.avatar_url}}`, or `{{server.name}}`. Click the variable button inside supported fields to insert an existing template input, create a new custom input, or pick a built-in user, server, or channel placeholder.

To preview how dynamic fields look while editing, open `Canvas settings` and fill in `Sample Preview Data` using either form fields or raw JSON.

:::note

Sample preview data is only used for the live preview inside the editor. When a flow runs, generated images use only the values passed by the flow and the `Generate Image` block.

:::

## Sending generated images in a flow

1. Add a [Generate Image](/reference/blocks/actions/action_image_generate) block to a command, event listener, or button flow.
2. Select your image template under `Template`. Each custom `{{variable}}` in the template appears automatically as an input field.
3. Map values from the flow (for example `{{user.display_name}}` or `{{variable('xp')}}`) or switch to JSON mode to enter values directly. Built-in placeholders such as `{{user.username}}` and `{{server.name}}` are filled automatically.
4. Reference `{{result('img_abc').url}}` (using the block's ID) inside a message response's embed image, thumbnail, media gallery, or message content to attach the rendered image.
