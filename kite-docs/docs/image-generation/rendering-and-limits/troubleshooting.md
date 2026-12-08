---
sidebar_position: 5
---

# Troubleshooting

| Symptom | Cause | Resolution |
| --- | --- | --- |
| Template input shows `[map[...]]` text in Repeater | Expression evaluated as string instead of array or old `kite-service` binary running | Rebuild `kite-service`, ensure input expression returns an array (e.g., `{{result('js').leaderboard}}` or `{{pickedAll('users')}}`). |
| Image shows Kite placeholder icon instead of avatar | Avatar URL is blank, private IP, timed out (>4s), or >8 MB | Verify `image_url` evaluates to a public `https://` CDN URL in flow logs. |
| Glassmorphism panel has no blur on server PNG | `rotation` on the shape layer is non-zero | Set `rotation = 0` on shapes using `backdrop_blur`. |
| `Auto` placeholder prints empty in Discord | Command/event context has no server (e.g., DM) or no matching field | Provide fallback expressions or handle DM context in the flow. |
| Flow fails with "the image is ... MB, which is too big to send" | Encoded PNG exceeds `8 MB` | Switch template `format` to `jpeg` or reduce canvas dimensions. |
| Layer overlaps leaderboard score text | Static text layer without `truncate` or `auto_fit` | Enable **Truncate** or **Auto-fit** on text layers; Repeater row names truncate automatically on the server. |
