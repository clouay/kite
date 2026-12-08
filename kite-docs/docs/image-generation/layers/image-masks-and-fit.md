---
sidebar_position: 10
---

# Image Masks & Fit

Masking and aspect fitting govern how source image pixels map onto the layer's `width × height` frame.

## Shape Masks (`mask`)

| Value | Path |
| --- | --- |
| `undefined` (`None`) | Rectangular frame with optional `border_radius` (`0–150px`). |
| `circle` | Circular clip (`r = min(w, h) / 2`). Standard for Discord avatars. |
| `hexagon` | 6-sided vertical-pointed hexagon clip. |
| `diamond` | 4-sided rotated diamond clip. |
| `star` | 5-pointed symmetric star clip. |

## Object Fit (`object_fit`)

| Mode | Scaling Math | Result |
| --- | --- | --- |
| `cover` (Default) | `scale = max(w / srcW, h / srcH)` | Fills the frame completely without distortion; crops overflowing edges equally from center. |
| `contain` | `scale = min(w / srcW, h / srcH)` | Displays the entire source image centered inside the frame without cropping. |
| `fill` | `scaleX = w / srcW`, `scaleY = h / srcH` | Stretches image non-uniformly to match exact frame width and height. |
