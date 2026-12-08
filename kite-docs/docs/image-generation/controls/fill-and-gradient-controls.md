---
sidebar_position: 1
---

# Fill & Gradient Controls

`FillSettings` (and Progress Bar fill controls) toggle between a single solid color and a 2-stop linear gradient.

## Gradient Schema

```json
{
  "fill_type": "linear-gradient",
  "gradient": {
    "angle": 135,
    "stops": [
      { "offset": 0, "color": "{{user.avatar_url.dominant}}" },
      { "offset": 100, "color": "#5865f2" }
    ]
  }
}
```

## Offset Normalization

Both `0..1` fractional offsets (e.g., `0.55`) and `0..100` percentage offsets (e.g., `55`) are accepted: values `> 1.0` are divided by `100.0` on both canvas and server.

## Angle Convention

`angle` runs `0°–360°` CSS linear-gradient clockwise from vertical upward (`0°` bottom-to-top, `90°` left-to-right, `135°` top-left to bottom-right). Every stop's `color` string supports `{{placeholders}}` and photo color expressions.
