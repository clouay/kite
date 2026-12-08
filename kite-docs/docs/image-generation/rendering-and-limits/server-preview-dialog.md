---
sidebar_position: 1
---

# Server Preview Dialog

The **Preview** button in `ImageNav` calls the backend preview endpoint with current unsaved editor state (`width`, `height`, `format`, `data`, `sample_data`) and returns a base64 data URL.

## Preview Capabilities

- Displays normalized format badge (`PNG` or `JPEG`) and approximate output payload size (`~KB`).
- **Re-render** re-executes server rendering immediately after inspecting or adjusting layers.
- **Download** saves the rendered file locally using slugified template name and format extension.
- **Direct Bug Reporting**: Includes a footer link to report visual or rendering bugs directly to GitHub Issues when Beta notices are enabled.
