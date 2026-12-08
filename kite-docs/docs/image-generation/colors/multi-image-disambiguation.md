---
sidebar_position: 3
---

# Multi-Image Disambiguation

Templates containing multiple `image` layers (such as a user avatar, a server icon, and a spotlight winner avatar) resolve colors per source layer via `calculateAndInjectPhotoColors`.

## Target Prefix Resolution Order

For each image layer in stack order (`imgIdx = 0, 1, ...`), the server injects palettes under these prefixes:

1. **Image URL placeholder key**: e.g., `image_url: "{{user.avatar_url}}"` exposes `{{user.avatar_url.dominant}}`, `{{user.avatar_url.average}}`, `{{user.avatar_url.inverse}}`.
2. **Matching resolved var keys**: Any flow key holding the same resolved URL.
3. **Layer ID**: `{{avatar_1.dominant}}`.
4. **Slugified Layer Name**: `{{user_avatar.dominant}}` (with `_2`, `_3` suffixes on duplicate names).
5. **Sequential index aliases**: `{{image_1.dominant}}`, `{{photo_1.dominant}}`, `{{image_2.dominant}}`, etc.
6. **Generic first-image aliases**: For `imgIdx == 0` only, also injects `photo.*`, `avatar.*`, and `image.*`.

In templates with more than one image layer, always target by placeholder key (`{{user.avatar_url.dominant}}`) or specific Layer ID rather than generic `{{photo.dominant}}`.
