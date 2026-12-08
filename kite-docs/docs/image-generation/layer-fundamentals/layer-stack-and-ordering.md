---
sidebar_position: 1
---

# Layer Stack & Ordering

Layers are stored in `data.layers` as an ordered array rendered bottom-to-top:

- Index `0` sits at the back (lowest z-index).
- Index `data.layers.length - 1` renders on top (highest z-index).

## Reordering Methods

1. **Layers Panel Drag**: Drag the grip handle on any layer row to move it to a new stack position.
2. **Header Arrows / Context Menu**: Move forward/backward by one slot, or **Bring to Front** / **Send to Back**.
3. **Keyboard**: Press `[` to send backward or `]` to bring forward.

The maximum layer count enforced by the Go compositor is `MaxLayers = 60`. Layers beyond index `59` are ignored during server rendering.
