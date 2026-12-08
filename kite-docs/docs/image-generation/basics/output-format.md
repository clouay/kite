---
sidebar_position: 4
---

# Output Format

Each template stores an output `format` controlling the encoder used by `RenderImageContext`.

## Supported Formats

| Format Value | UI Normalized | Alpha Transparency | Quality / Notes |
| --- | --- | --- | --- |
| `png` | `png` | Full 8-bit alpha | Lossless. Default format. Required for rounded transparent cards. |
| `jpeg` / `jpg` | `jpeg` | None (opaque) | Encoded at JPEG quality `92`. Produces significantly smaller files for photo-heavy cards. |
| `webp` | Normalized to `png` | N/A | Normalized to `png` by `normalizeImageFormat` on save and preview. |

## Discord Attachment Size Limit

Flow execution rejects rendered images larger than `maxImageAttachmentBytes` (`8 MB` / `8,388,608` bytes) with `FlowNodeErrorInvalidSetting`. If a high-resolution template with large photographic backgrounds exceeds `8 MB` in PNG mode, reduce dimensions or switch `format` to `jpeg`. See [Limits & Quotas](../rendering-and-limits/limits-and-quotas.md).
