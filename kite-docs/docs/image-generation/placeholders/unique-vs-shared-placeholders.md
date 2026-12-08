---
sidebar_position: 3
---

# Unique vs Shared Placeholders

Because **Generate Image** renders one input row per distinct placeholder key extracted from the template, naming determines whether two layers share an input or stay independent.

## Shared Inputs

Placing the exact same key (for example `{{accent_color}}`) in a background gradient, progress bar, border, badge, and repeater score color exposes a **single** `Accent Color` field in the block. Updating that field updates every referencing layer simultaneously, and its subtitle lists every layer using it (`Used by Card Background, Profile Panel, XP Progress Bar`).

## Independent Inputs

When placing multiple layers of the same kind (for example two avatar images or four stat labels), assign unique keys via the variable picker's **Create unique** suggestion (`avatar_1`, `avatar_2`, `title_1`, `title_2`). Keys do **not** cross-alias onto unrelated fields—`avatar_1` will never overwrite `avatar_2`, and `user.username` will never overwrite a custom `username` variable.
