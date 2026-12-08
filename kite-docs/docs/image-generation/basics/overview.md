---
sidebar_position: 1
---

# Overview

Kite Image Templates provide a declarative 2D compositor for generating PNG and JPEG attachments inside Discord command, component, modal, and event flows.

:::caution Beta Status
Image Templates and the server renderer are currently in **Beta**. Rendering discrepancies between the browser preview canvas and server output, missing features, and breaking adjustments may occur. Report issues at [GitHub Issues](https://github.com/merlinfuchs/kite/issues) or in [Discord](https://discord.gg/rNd9jWHnXh). See [Beta Status & Reporting](../rendering-and-limits/beta-status-and-reporting.md).
:::

## Architecture

1. **Template Definition (`ImageTemplate`)**: Stored per app with canvas dimensions, output format, ordered `layers[]`, and editor `sample_data`.
2. **Browser Canvas**: Uses HTML/CSS/SVG via React Flow for interactive positioning, resizing, rotation, and live `sample_data` interpolation.
3. **Flow Execution**: The [Generate Image Block](../flows/generate-image-block.md) auto-fills Discord context placeholders (`user.*`, `guild.*`, `channel.*`), applies block-level `ImageVariables`, and invokes the Go renderer.
4. **Server Renderer (`RenderImageContext`)**: Prefetches remote images in parallel, extracts dynamic photo colors when referenced, composites layers in z-order onto a raster surface, encodes PNG or JPEG, and attaches the output via `attachment://`.

## Core Sections

- [Creating Templates](./creating-templates.md)
- [Canvas Dimensions](./canvas-dimensions.md)
- [Layer Types](../layers/background-layer.md)
- [Placeholder Syntax](../placeholders/placeholder-syntax.md)
- [Photo Color Extraction](../colors/photo-color-extraction.md)
- [Generate Image Block](../flows/generate-image-block.md)
