---
sidebar_position: 2.5
---

# Image templates

An image template is a layered canvas definition that renders dynamic `PNG` or `JPEG` images on Kite's servers during a flow run. See the [creating image templates guide](/guides/image-templates) for a step-by-step walkthrough.

## Canvas settings

Open `Canvas settings` from the gear icon in the left rail or click `Canvas` at the bottom of the `Layers` panel.

- **Template name & description**: identifies the template in `Image templates` and in the `Generate Image` block selector.
- **Output format**: choose `PNG` (lossless compression with full transparency support, including rounded transparent canvas corners) or `JPEG` (compact file size for photographic cards without transparency).
- **Canvas dimensions**: set width and height between `16` and `2560` pixels, or pick a Discord-sized preset.
- **Corner radius**: rounds the outer corners of the rendered canvas from `0` px up to half of the shorter canvas edge.
- **Sample preview data**: edit preview values per detected variable or as raw JSON without affecting runtime flow data.

## Layers

A template can contain up to 60 layers rendered from bottom to top in the `Layers` list. Every layer supports:

- **Name, visibility, and lock**: toggle visibility with the eye icon or prevent accidental canvas edits with the lock icon.
- **Opacity**: blend the layer from `0%` to `100%`.
- **Transform & alignment**: set `X`, `Y`, `Width`, `Height`, `Rotation`, or align the layer to canvas edges and centerlines.
- **Conditional display (`Only Show If Condition`)**: under `Advanced Settings`, enter a placeholder or expression such as `{{is_vip}}` to hide the layer whenever it evaluates to `false`, `0`, empty, or missing.
- **Layer ID**: unique identifier used for photo color references and debugging.

### Background

Full-canvas or framed backdrop behind your design.

- **Fill type**: solid color, linear gradient (start color, end color, and angle), or backdrop blur.
- **Corner radius, border, and shadow**: optional rounded corners, border stroke, and drop shadow.

### Text

Static or placeholder-driven typography with wrapping and effects. Double-click any unlocked text layer on the canvas to edit its text inline.

- **Content**: plain text or placeholders such as `Welcome, {{user.display_name}}!`.
- **Typography**: choose from the 13 built-in fonts, font weight (`400` or `700`), font size, alignment (horizontal and vertical), line height, and letter spacing.
- **Auto-fit**: automatically shrinks long text within minimum and maximum bounds to fit the layer box.
- **Effects**: optional text outline stroke and drop shadow.

### Image

Displays avatars, banners, icons, or custom graphics from an image URL or placeholder (such as `{{user.avatar_url}}`).

- **Fit mode**: `cover` (fill box and crop overflow), `contain` (fit inside box), or `fill` (stretch to box).
- **Shape & mask**: apply rounded corners or clip to `circle`, `hexagon`, `diamond`, or `star`.
- **Borders, shadows, and filters**: choose `silhouette` mode (hugs transparent pixels) or `box` mode (outer rectangular frame), plus optional Gaussian blur and color overlay tint.

### Shape

Vector rectangle, circle, star, hexagon, or diamond.

- **Fill & frosted backdrop**: solid color or linear gradient, with optional backdrop blur that turns solid hex fills into translucent glass.
- **Corner radius, border, shadow, and blur**: customize edges, outlines, and depth.

### Line

Vector connector or divider line defined by control points on the canvas.

- **Style**: straight, curved, or stepped path with configurable stroke width, color, dash pattern, and endpoint caps or arrowheads.

### Draw

Multi-stroke freehand vector layer drawn directly on the canvas with a brush or eraser tool.

- **Brushes and styling**: adjust brush size, color, smoothing, and opacity during drawing, or use `Apply style to all strokes` from the inspector to restyle every stroke in the layer uniformly.

### Progress bar

Visual progress indicator driven by numeric placeholders.

- **Variant**: `bar` (horizontal track), `ring` (circular gauge), or `segmented` (step blocks).
- **Data**: `value` (current progress) and `max` (total capacity), supporting numbers or placeholders like `{{xp}}` and `{{max_xp}}`.
- **Styling**: track color, active fill color or gradient, corner radius, thickness, and optional centered percentage or value label.

### Badge

Compact pill or square label for ranks, status tags, or counters.

- **Label & typography**: static text or placeholder with customizable font family, font weight, font size, and text color.
- **Container**: background solid or gradient fill, border stroke, and corner radius (starts square at `0` px, with a quick toggle to make it pill-shaped).

### Repeater

Repeats a template item layout over a JSON array, ideal for server leaderboards and multi-entry cards.

- **Data source**: placeholder referencing an array (such as `{{members}}`), plus direction (`vertical` or `horizontal`) and spacing.
- **Item fields**: bind nested keys like `{{item.name}}`, `{{item.score}}`, and `{{item.avatar}}`, along with row background, corner radius, font size, font weight, and optional circular avatar.

## Placeholders and expressions

Placeholders use double curly braces such as `{{user.display_name}}` or `{{stats.wins}}`.

- **Flow placeholders**: built-in Discord placeholders like `{{user.username}}`, `{{user.avatar_url}}`, and `{{server.name}}` resolve automatically when the template is rendered inside a flow.
- **Extracted photo colors**: use `{{layer_id.dominant}}` or `{{layer_id.average}}` in a layer's color field (replacing `layer_id` with an image layer's ID) to match colors dynamically to an avatar or banner.
- **Visibility conditions**: `Only Show If Condition` hides a layer when its resolved value is empty, `"false"`, `"0"`, or `false`.

## Fonts

All text, badge, progress bar, and repeater layers use bundled fonts that render identically in the browser preview and on Kite's server:

- `Inter` (default)
- `Roboto`
- `Poppins`
- `Montserrat`
- `Oswald`
- `Bebas Neue`
- `Fira Code`
- `JetBrains Mono`
- `Merriweather`
- `Playfair Display`
- `Comic Neue`
- `Orbitron`
- `Press Start 2P`

## Limits

- **Image templates per app**: up to 50.
- **Layers per template**: up to 60.
- **Canvas dimensions**: minimum `16×16` px, maximum `2560×2560` px.
- **Credits**: each [Generate Image](/reference/blocks/actions/action_image_generate) block run costs `10` credits.
