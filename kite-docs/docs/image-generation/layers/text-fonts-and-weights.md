---
sidebar_position: 6
---

# Text Fonts & Weights

Kite bundles Truetype fonts directly into `kite-service` (`pkg/image/fonts/*.ttf`) alongside Unicode/Emoji fallbacks so server renders do not depend on host OS font installation.

## Available Editor Fonts

| UI Label | CSS / `font_family` Value | Bundled Server Variants |
| --- | --- | --- |
| Default Sans | `inherit` | Go Sans / Inter Regular & Bold |
| Inter | `Inter, sans-serif` | `Inter-400.ttf`, `Inter-700.ttf` |
| Roboto | `Roboto, sans-serif` | `Roboto-400.ttf`, `Roboto-500.ttf`, `Roboto-700.ttf` |
| Poppins | `Poppins, sans-serif` | `Poppins-400.ttf`, `Poppins-600.ttf`, `Poppins-700.ttf` |
| Montserrat | `Montserrat, sans-serif` | `Montserrat-400.ttf`, `Montserrat-600.ttf`, `Montserrat-700.ttf` |
| Oswald | `Oswald, sans-serif` | `Oswald-400.ttf`, `Oswald-600.ttf`, `Oswald-700.ttf` |
| Bebas Neue | `'Bebas Neue', sans-serif` | `BebasNeue-400.ttf` |
| Fira Code | `'Fira Code', monospace` | `FiraCode-400.ttf` |
| JetBrains Mono | `'JetBrains Mono', monospace` | `JetBrainsMono-400.ttf` |
| Merriweather | `Merriweather, serif` | `Merriweather-400.ttf`, `Merriweather-700.ttf` |
| Playfair Display | `'Playfair Display', serif` | `PlayfairDisplay-400.ttf`, `PlayfairDisplay-700.ttf` |
| Comic Neue | `'Comic Neue', sans-serif` | `ComicNeue-400.ttf`, `ComicNeue-700.ttf` |
| Orbitron | `Orbitron, sans-serif` | `Orbitron-400.ttf`, `Orbitron-700.ttf`, `Orbitron-900.ttf` |
| Press Start 2P | `'Press Start 2P', monospace` | `PressStart2P-400.ttf` |

Display-only fonts without bold masters (`Bebas Neue`, `Press Start 2P`) ignore heavy weights on the canvas to prevent faux-bold distortion. Embedded fallback fonts cover Arabic, Bengali, Devanagari, Georgian, Gurmukhi, Hebrew, Oriya, Tamil, Telugu, Thai, Symbols, and Noto Emoji.
