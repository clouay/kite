---
sidebar_position: 6
---

# Deferring & Timeouts

Discord requires initial acknowledgment of every interaction within `3` seconds.

## Flow Execution Budget

- **Flow Execution Timeout**: `30s` per run (`flow.Timeout`).
- **Image Fetch Timeout**: `10s` total prefetch + download window per render (`renderFetchTimeout`); individual HTTP GET timeout is `4s`.
- **Safe Strategy**: Place **Defer Response** (`action_response_defer`) prior to `action_image_generate` whenever a flow fetches external avatars, custom backgrounds, or HTTP API data before replying. Do not place **Defer Response** before **Show Modal** (`suspend_response_modal`), as Discord rejects modal responses after deferral.
