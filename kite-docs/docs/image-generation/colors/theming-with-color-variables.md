---
sidebar_position: 4
---

# Theming with Color Variables

Beyond automatic photo colors, any color field accepts custom template variables such as `{{accent_color}}`.

## Pattern: Single-Input Card Theme

1. Insert `{{accent_color}}` into desired color slots: panel borders, badge backgrounds, progress bar start gradient stop, repeater `rank_color`, and `score_color`.
2. Combine `{{accent_color}}` with `{{user.avatar_url.dominant}}` across gradient stops so themes blend user identity with chosen command/modal accents.
3. In `testimg` or user-customizable commands, populate `accent_color` from a modal `string_select` (preset palette) or `text_input` (hex validation in JS).
