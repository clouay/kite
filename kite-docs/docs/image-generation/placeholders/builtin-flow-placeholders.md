---
sidebar_position: 2
---

# Built-in Flow Placeholders

Built-in keys automatically populate from the Discord interaction or event context at runtime and display an **`Auto`** badge inside the **Generate Image** block. Leaving an `Auto` input blank in the block uses the live Discord value; entering an expression overrides it cleanly.

## Available Built-in Keys

| Group | Keys | Sample / Type |
| --- | --- | --- |
| **Command User** | `user.username`, `user.display_name`, `user.avatar_url`, `user.banner_url`, `user.id`, `user.mention` | Strings / Image URLs |
| **Server** | `guild.name`, `guild.icon_url`, `guild.banner_url`, `guild.member_count`, `guild.boost_count`, `guild.boost_level` | Strings / Image URLs / Numbers |
| **Channel** | `channel.name`, `channel.id` | Strings |

## Shorthand Aliases

The flow handler and UI also treat `user.avatar` as paired with `user.avatar_url` and `guild.icon` as paired with `guild.icon_url` so legacy templates referencing `{{user.avatar}}` or `{{guild.icon}}` continue to auto-fill and accept overrides transparently.

## Limits

`handlers_image.go` evaluates at most `maxImagePlaceholders = 50` distinct template placeholders per render during the auto-fill pass.
