---
sidebar_position: 3
---

# External User Lookups

When a command accepts an optional `user_id` string argument alongside a `user` member argument, you can render cards for any Discord user even outside the current server.

## Flow Pattern

1. Command arguments: optional `user` (type `user`) and optional `user_id` (type `string`).
2. Add a **Get User** (`action_user_get`) block with target:
   `{{(arg('user_id') ?? '') != '' ? arg('user_id') : (arg('user') ?? user).id}}`
3. Branch with **If** (`control_if`): `{{result('user_lookup') != nil}}`:
   - `yes`: Pass `{{result('user_lookup').username}}`, `{{result('user_lookup').display_name}}`, and `{{result('user_lookup').avatar_url}}` into **Generate Image**.
   - `no`: Send an ephemeral error response notifying that the user ID was not found.

Explicitly mapping `user.*` fields from `result('user_lookup')` overrides the command invoker's auto-filled `user.*` values and causes photo color extraction to sample the target user's avatar.
