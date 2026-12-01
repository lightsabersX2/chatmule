# Chatmule colours

The one list of Chatmule's colours: the extension, the website, the films and the ads. A colour that is not here is not part of the brand. Add a colour only with a reason and a contrast check (AGENTS.md, accessibility). The CSS files carry these values; when one changes, change it here first.

## Core palette

| Name | Hex | Used for |
|---|---|---|
| Paper | `#f4e6c8` | Backgrounds, cards, caption plates, text on the green |
| Ink | `#2a2622` | Text, outlines, shadows |
| Green | `#46635b` | The brand colour: accents, focus rings, buttons, dark-mode surfaces, caption text in films. Taken from the approved icon (2026-11-30). Adam calls it navy green. |
| Rust | `#a13a25` | Primary buttons, stamps, the .zip tag |
| Rust, hover | `#84301f` | Hover on rust, the "ok" state in settings |
| Mustard | `#e2a83e` | Highlight rings, dark-mode primary |
| Peach | `#efb48c` | The spoken-word highlight in film captions |
| Muted | `#5a4a3c` | Secondary text |
| Line | `#9a7645` | Borders |
| Hair | `#dcc49a` | Hairlines |
| Tint | `#ecd9b2` | Quiet fills |

## Dark mode (extension)

| Name | Hex |
|---|---|
| Surface | `#46635b` (Green) |
| Surface, deeper | `#3b5750` |
| Surface, deepest | `#34504a` |
| Hairline | `#5a766e` |
| Line | `#a3b5ae` |
| Text | `#f4e6c8` (Paper) |
| Muted text | `#e4d8bd` |
| Accent | `#f7dc9c` |

## Films only

| Name | Hex | Used for |
|---|---|---|
| Sky teal | `#3f8f93` | The page behind the pictures before they load; the address pill's fallback |
| Gold | `#ffd24a` | The address in the closing pill as it is spoken |

Retired 2026-12-01: `#1d4347` (dark teal, film captions and buttons) and `#7b8f6a` (sage, the "Requested" button). Adam found them a boring forest green; both are now Green.

## Checked contrast pairs

| Text | On | Ratio | Passes |
|---|---|---|---|
| Green `#46635b` | Paper `#f4e6c8` | 5.32:1 | AA text |
| Paper `#f4e6c8` | Green `#46635b` | 5.32:1 | AA text |
| Green `#46635b` | Peach `#efb48c` | 3.62:1 | AA large text only (film captions are 62 px heavy) |
| Ink `#2a2622` | Peach `#efb48c` | 8.28:1 | AAA |

Where the values live in code: `popup/popup.css` and `options/options.css` (first two lines), `video/sharing/build/film.html` (`:root`).
