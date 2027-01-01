# Merula: meadow reversi

## On jermolene.com

**2027-01-01: integrated from a claude.ai handover.** Published at `/games/merula/`; the source is `static-assets/games/merula/index.html`, edited in place, and the artifact is no longer kept up to date. The page gained the site's PWA tags, description and tagline, and an `icon.svg` (rendered by `build-icons.sh`).

Single-file three.js Reversi/Othello game. Human vs human (hot-seat) or human vs robot. Set in a golden-hour meadow beside a river. Blackbirds swoop down and flip each captured disc with their beaks. The camera "seesaws" over the board to the other player's side between turns.

Live artifact: https://claude.ai/artifact/BaVvc7D2Hvg91gtEXLU1vy (private to owner; slug 55a8c196-49d9-471c-805c-2243c4f2c722, version 1796688682-033e = `index.html` in this folder).

## Original brief (user's words, condensed)

Reversi, human vs human and human vs robot. Silly animation. The current player gets a perspective view of the board, which seesaws when play passes to the other player. Golden hour, meadow, river, dotted trees, swallows and fireflies. A blackbird swoops down to flip each disc with its beak. The board is gentle depressions in the grass, 8ft wide, with classic black/white discs. Calm, peaceful, gentle pastel palette, long shadows.

Decisions the user made when asked:
- Robot turn: the camera seesaws to the robot's side (same as hot-seat)
- Robot strength: selectable Easy / Medium / Hard
- Long captures: one blackbird per flipped disc, staggered
- Platform: iPad/phone touch first. No sound (not chosen).

## Architecture (index.html)

- **`<script id="aiSrc">`** (classic script): Reversi rules + AI. Defines the globals `flipsFor`, `legal`, `choose`. The module reads its `textContent` into a Blob Web Worker, so the AI doesn't freeze animation. It falls back to running synchronously if the Worker fails.
  - Board: `Int8Array(64)`, index `r*8+c`, where row 0 is north (z−) and col 0 is west (x−). 1 = Black, −1 = White.
  - Easy: 35% random, otherwise weighted by flips/corners. Medium: depth-2 alpha-beta with a little noise. Hard: iterative-deepening negamax, depth ≤9, 1.3s budget, exact when ≤12 empties. Eval = positional table (X/C squares neutralised once their corner is taken) + 10 × mobility difference.
- **Module script** (three@0.160.0 via importmap from jsdelivr; the artifact CSP allows cdn.jsdelivr.net/npm/):
  - Units: metres. `CELL=0.305` (1ft), board `HALF=1.22`. Dish radius 0.135, depth 0.038. Disc radius 0.105, thickness 0.026. `REST_Y` is computed so a disc sits on the dish rim.
  - `baseH` / `dishH` / `terrainH`: procedural height (flat near the board, fbm undulation, far hills, river channel along `riverX(z)` ≈ x 8–14 on the east side). Water plane at y −0.3.
  - Ground: one custom grid mesh with non-uniform spacing (`axisCoords`): 1.56cm inside the board area, growing geometrically outward to 200m. Vertex colours (mown board with faint row stripes, darker dishes, sandy banks, far haze) × canvas grass texture.
  - Sky: a ShaderMaterial dome. `SKYFN` GLSL is shared with the water shader's reflections. There's **no tone mapping** (`NoToneMapping`), so sky and fog colours are authored as sRGB and match `FOG_HEX` exactly.
  - Sun: DirectionalLight from WSW at about 11.5° elevation (`SUN`). Shadow box ±13m. `tree()` **skips any tree whose canopy shadow would land within about 1.6m of the board**: at this sun angle, a canopy 4m up throws its shadow about 20m.
  - Trees: instanced icosahedron blobs and cylinder trunks (oak / poplar / willow), hand-placed near trees plus seeded random far trees. `perches` = near treetops, used as blackbird start and exit points.
  - Grass: 24k instanced blades with wind sway via `onBeforeCompile`. They use a custom `aH` attribute (deliberately not `uv`). Blades are short near the board, with taller reeds by the river. Plus 1.5k instanced wildflowers.
  - `glowMat`: additive Points shader used for both fireflies (wandering, blinking) and legal-move hints (static, bobbing, fade via `uA`).
  - Swallows: 9 parametric looping paths, with flapping/gliding wings.
  - Discs: LatheGeometry top half black, bottom half white. Face tracked in `disc.face`. White-up = rotate π about x.
  - `tween(dur, fn) → Promise`, `sleep(s)`: all animation runs through one task Set, stepped in `frame()`. The game flow is async/await.
  - `dropDisc`: falls from 1.8m, bounces, then an Euler's-disk wobble with accelerating precession.
  - `birdFlip(i, delay)`: Bezier swoop from a perch or sky point (chosen away from the camera) → land 0.23m short of the disc → hop → cock head toward the camera → peck → `flipDisc` (arc + rotate π about the horizontal axis perpendicular to the approach, so it flips away from the bird) → happy hop → fly off. The returned Promise resolves when the flip is done, not when the bird leaves, so the next turn starts while birds are still departing.
  - Camera: spherical `{az, el, R}` around a `target` offset toward the far side and raised, so the sky and river show. Black sits south (az 0), White north (az π). `seesawTo`: az sweeps 180° via the east (river) side while el bumps up to 1.3 rad, with a small roll, then a damped "thunk" bounce. `fit()` sets fov (62 portrait / 48 landscape) and R from the aspect.
  - Game state `G`: `gen` is bumped on every new game, and async flows bail out when it changes. `G.cfg` is a snapshot of settings taken at game start. `S` is the live settings, persisted in localStorage key `merula-settings` (try/catch).
  - Flow: `newGame → startTurn → (robot: askRobot | human: hints + tap) → playMove → dropDisc + birds → next player or pass toast or gameOver`.
  - Input: pointerup with <14px movement → raycast onto plane y=0 → cell.

## Verified so far

In headless Chrome (SwiftShader) at 1024×768 and 390×844: renders with no console errors; human move → bird flip → seesaw → robot move → seesaw back all work. Since integration, games played to the end, passes, White as the human start and the Hard robot's timing are tested too. **Not yet checked:** performance on a real iPad or iPhone.

## Known limitations / ideas not done

- No sound (the user didn't choose it). If added: Web Audio synthesis only, behind a mute button, started from a user gesture.
- Two birds can land where they overlap each other, or on a disc that is mid-flip. This is cosmetic.
- Ground mesh is about 180k verts, with 24k grass blades and a 2048 PCF soft shadow map. If the iPad struggles, reduce blades and shadow map size first.
- The water edge is a hard line where the terrain crosses the plane. There's no shoreline foam.
- No undo, no move history, no "skip animation" speed control.
- The grass palette came out slightly olive-khaki. It could be pushed greener or more pastel.

## Testing

`node tests/games.mjs` plays three whole games at once by tapping the board, with the page's clock sped up (about a minute): against Medium as Black, against Hard as White, and two players through a game with a pass. `node tests/hard.mjs` checks that Hard keeps to its 1.3 seconds. The page has no debug code; the test adds a hook as the page loads.

## User preferences that apply

- Jeremy (TiddlyWiki creator; GitHub Jermolene). Wants concise, technically precise communication, with no hedging padding.
- Titles should lead with their distinctive word ("Merula …"), never a shared prefix.
- Never use the phrase "load bearing".
- Fonts: free only (Nunito from Google Fonts is used).
- His usual toys get randomise / reset / 8-way parameter exploration. That doesn't apply to this game unless he asks.
