# Adjusting the palette

All theme colours live in one place: the last block of `extra.css`, starting at the comment "Theme: tulips on a windowsill" (about line 61 onward). Later rules win, so nothing above that block needs touching. Rebuild with `node toys-src/patternising/assemble.mjs` and open `static-assets/toys/patternising/index.html`. The browser theme colour (`theme-color`, now `#e9eedb`, the page background) is set in `assemble.mjs`, and the site icon (`static-assets/toys/patternising/icon.svg`) uses the same colours; change them with the theme.

## The variables (`:root` at the top of the block)

| Variable | Now | Role |
|---|---|---|
| `--k` | `#2b2d1c` | Text and icons |
| `--w` | `#fffcee` | Panel, rail and top-bar background |
| `--g1` | `#f6f3d6` | Hover fill |
| `--g2` | `#e3e6c4` | Slider track |
| `--g3` | `#a9ae84` | "Bent by a perturb" marker in the layers list |
| `--g4` | `#6b7048` | Secondary text |
| `--line` | `#d9ddb9` | Borders and dividers |
| `--sel` / `--selLine` | `#f3d6ea` / `#c77bb0` | Selection fill / edge (on buttons, tiles, layer rows, focus ring) |
| `--go` / `--goLine` / `--goInk` | `#dbe8b4` / `#8f9f3f` / `#373e12` | Done, Save, Use |
| `--stop` / `--stopLine` / `--stopInk` | `#f6d2c8` / `#c8674f` / `#7a2414` | Delete, Clear the board, Reset |
| `--warn` / `--warnLine` / `--warnInk` | `#f5e389` / `#bc9612` / `#4a3a05` | Toasts, hint, the "Adjusting layer…" box |
| `--shadow` | two `rgba(55,62,18,.10)` layers | Soft shadow on buttons and tiles |
| `--r` | `14px` | Corner radius |

## Colours not yet behind a variable

These are literals inside the same block. Worth turning into variables first.

| Literal | Where |
|---|---|
| `#fffef6` (7 uses) | Button, tile, chip and input face: a shade lighter than `--w` |
| `#e9eedb` | `html,body` background |
| `#e4ead3` with `#c9d3ab` dots | `#wrap`, the ground behind the board |
| `#c466a8` | Slider thumb (both the WebKit and Mozilla rules) |
| `#af4b93` | Logo disc (`.brand svg circle`); also the checkbox and slider `accent-color` |
| `#fae9f4` | Extra rows in a multi-selection (`.ly.sel`) |
| `#f7f6e0` | Layers inside a group (`.ly.in`) |
| `#f6f3d6` | Curve editor background (`canvas.crv`) |
| `rgba(55,62,18,…)` at .13, .18, .22, .4 | Top-bar, layers-overlay, menu and slider-thumb shadows |
| `rgba(43,45,28,.88)` | Debug readout background |

One colour is outside the CSS: the board's drop shadow is drawn on the canvas. It is the `c.shadowColor='rgba(55,62,18,.28)'` string in a `rep()` call in `assemble.mjs`.

## Where the colours came from

Measured from the owner's tulip photo by clustering pixels in Lab space, then lightened to tints:

- Tulip yellow `#dec62a` lit, `#bc9612` shaded → panels and notices
- Leaf green `#7d8d2d` lit, `#373e12` shaded → ground, "go" buttons, shadows
- Magenta-purple `#af4b93` lit, `#74264e` shaded → selection, sliders, logo
- Orange-red `#ab3922` → "remove" buttons
- Darkest leaf shadow `#23231a` → text

The intent is to keep the photo's proportions: yellow and green carry the large areas, purple marks the selection, orange-red appears only on destructive buttons.

## Rules to keep

- Green = go, red = remove or cancel, yellow = notice. Selection is a separate fourth colour.
- Warm, pastel, rounded corners, soft shadows.
- The board itself stays pure white so pictures are judged on neutral paper.

## Not yet checked

- Text contrast on each background (aim for 4.5:1 on body text).
- Green and red buttons for colour-blind users: they should differ in lightness, not only hue.
- Any width other than 1366 px; no real iPad.
