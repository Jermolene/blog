# Toy sources

Most toys are a single `index.html` in `static-assets/<section>/<name>/` (the section being `games`, `toys` or `tools`), edited in place: that file is the toy's source, and nothing for it lives here. This folder holds what the others need beyond their published files: source and build scripts for the toys that are built, model-conversion tools, tests, and the working notes and handover documents that came with toys developed elsewhere (mostly as claude.ai artifacts).

Each toy's notes are in its `CLAUDE.md` or `HANDOVER.md`. Read them before making non-trivial changes. The generative trifles share one layout for their controls, explorer and frame-rate readout: see `PANELS.md`.

| Toy | Published file is | What's here |
|---|---|---|
| `quizbuzz` | **Built** by `build.mjs` (with `build-hook.mjs` for the question bank and fonts) | Source (`src/index.html`), question bank, fonts, tests |
| `frustraitors` | **Built** by `build.mjs` (with `build-hook.mjs`, which takes Quizbuzz's general knowledge questions) | Source (`src/index.html`) and notes |
| `plong` | **Built** by `build.mjs` (with `build-hook.mjs` for the font and the artifact copy) | Source (`src/index.html`), the Press Start 2P font, handover notes, `tests/` (robot games and a real-WebRTC LAN test) |
| `arterial-britain` | **Built**: `python3 build.py` inlines the road data and fonts into `app.html` | Source, the road network and the script that made it from OS Open Roads (`prep.py`), fonts, tests |
| `meadow-games` | **Built**: `python3 tools/build.py --site` writes `index.html` and `models.js` | Source for three apps (only Meadow Games is published), the CC0 animal models, tests |
| `shared` | | Code that the built toys share: `lan.js` (LAN play over WebRTC and QR codes), the vendored QR libraries, `test/lan.mjs`, and `test/camera.mjs`, which checks the QR scanner's fallback and the warning about a refused camera |
| `hit-or-miss` | **Built** by `build.mjs` | Source (`src/index.html`, and `src/map-data.js`, which `tools/build_map.py` makes from open map data); the lists of places (`tools/`); handover notes; `tests/` |
| `bowling-bear` | **Built** by `build.mjs` | Source (`src/index.html` and `src/bear-model.js`); notes; the original table-mode handover (`handover/`); the bear model (CC BY 4.0) and `tools/build_toy_model.py`, which writes `src/bear-model.js`; the handover's tests |
| `animals` | `static-assets/games/animals/` is **built** by `tools/build.mjs`, except `kit.js` | The alligator and honey badger (CC BY-NC 4.0) and the tiger, elephant and cat (CC BY 4.0) that the bear games offer besides the bear; notes, a viewer and the originals |
| `bear-beat` | Edited in place | Notes; the bear model and `tools/build_toy_model.py`; tests |
| `bear-scare` | Edited in place | Handover notes (wiring in the real bear is the first thing on its list) |
| `trackaholic` | **Built** by `build.mjs` | Source (`src/index.html` and `src/car-model.js`); handover notes; the car model (CC BY 4.0) and `tools/build_car_model.py`, which writes `src/car-model.js`; `test/gameplay.mjs`, a headless test of the handling with simulated drivers, compared with a committed baseline |
| `flowing-field` | Edited in place | Notes and `tools/render.mjs`, a headless render check. Its history, from its own repository, is merged into this one |
| `animal-island`, `trundle-world` | Edited in place | Notes and checks |
| `fractaliser`, `lala-yala`, `rug-addict` | Edited in place | Handover notes |
| `patternising` | **Built**: `node assemble.mjs` patches the original engine (`base.html`) and splices in the layer files | Sources, notes (`CLAUDE.md`, with its house rules) and `tests/compare.mjs`, which checks each pattern layer against the toy it was ported from |
| `quadrille` | Edited in place | Handover notes, the sketch sheet its presets were fitted to and the fitting script (`tools/fit_sketch.py`), and a smoke test (`tests/smoke.js`) |
| `lustre` | Edited in place | Handover notes, reference photos, and `tests/` that check every control changes the picture, render the presets and read back the HDR output |
| `scratching-post` | Edited in place | Notes, `tools/snap.mjs`, which renders every beast and soaks the animation, and `tools/cast.mjs`, which tests the animals in the background |
| `retro-ui-themes` | Not a toy: the Lacquer plugin and the Onebit and Bevel themes in `plugins/jermolene` and `themes/jermolene` | Notes, the generator of the explorer they share, the original pages, a demonstration wiki and tests |
| `lan-sync` | Not a toy: the LAN Sync plugin in `plugins/jermolene/lan-sync` | Handover notes and end-to-end tests of the demonstration wiki. The plugin uses `shared/lan.js` |
| `jellarbor` | Edited in place | Notes and a smoke test (`tests/smoke.mjs`) |
| `ridgeweave` | Edited in place | Notes and a smoke test, which compares the saved SVG with the canvas |
| `webble` | Edited in place | Notes, the list of telescope pictures its presets imitate, a smoke test that renders every preset, and `tests/hdr.mjs`, which reads back the HDR display |
| `merula` | Edited in place | Notes and `tests/games.mjs`, which plays whole games by tapping the board |
| `glassriver` | Not a toy: the Glass River plugin in `plugins/jermolene/glassriver` | Notes, the prototypes it grew from and a smoke test of its demonstration wiki |
| `swelled-rules` | Edited in place | Handover notes, the sketch sheet it reproduces and a smoke test (`tests/smoke.mjs`) |
| `radialator` | Edited in place | Notes, the reference image it reproduces and its render checks (`tools/`, Python and Playwright) |
| `lozengineer` | Edited in place | Handover notes, the reference image it reproduces, the tool that decoded it and its regression test (`tools/`) |
| `canon-eos-r10-field-guide` | Edited in place | Handover notes and `tools/screenshot.sh`, a headless render check |
| `qr-codifier` | Edited in place | Notes and `tests/smoke.mjs`, which reads back every content type and style and decodes each saved format |
| `vectorious` | Edited in place | Handover notes, test images and the Python tracing experiments behind it |

A built toy starts with a comment naming the script that builds it. Don't edit it directly: change the source here, rebuild, and commit both.

## Building the multiplayer games

Quizbuzz, Frustraitors, Bowling Bear, Trackaholic, Hit or Miss and Plong are built from `<toy>/src/index.html` by `build.mjs`:

```
node build.mjs                     # all of them
node build.mjs trackaholic         # just one
```

Each published page is a single file that needs nothing but itself, Google Fonts and the site's `../pwa.js`, so it works offline and opened from disk. The source is an ordinary page that also runs as it is (serve `toys-src` and open `<toy>/src/index.html`), using three markers:
- `<script data-inline src="…"></script>` is replaced by the file's contents: the shared code, the QR libraries, a model.
- `<script type="importmap" data-dev>` points the source at `node_modules`; the build drops it.
- `<script type="module" data-bundle>` is bundled by esbuild, so three.js and cannon-es come from `node_modules` at the versions pinned in `package.json`, and are minified with the game's own code.

A toy can add a `build-hook.mjs` with `before(html)` and `after(html)` for anything else (Quizbuzz's question bank and fonts, and its artifact copies).

**LAN play** is the same in Quizbuzz, Frustraitors, Bowling Bear, Trackaholic and Hit or Miss (Plong still has its own, from its handover): `shared/lan.js`, whose header explains joining, the codes and reconnecting. A game makes `LAN.game({id, name, channel, store})` and uses its `host()` or `guest()` with callbacks for its own messages; the page also gets `LAN.drawQR`, the in-game scanner (`scan`) and `LAN.takeHash` for a code that arrives in the address. Change it there, rebuild all five, and run `node shared/test/lan.mjs`: a host and two phones per game in separate Chromium processes, joining, reconnecting over the spare links, rejoining after a reload and the messages for wrong codes. The LAN Sync plugin for TiddlyWiki uses the same file, so run its tests too (see `lan-sync/CLAUDE.md`) and increase the version in its `plugin.info`. Codes carry the protocol version (`V`), so bump it when a change means old and new pages can't talk.

## Setting up

```
cd toys-src
npm install                      # Playwright for the tests; esbuild, three.js and cannon-es for build.mjs
npx playwright install chromium
```

Some toys have their own `package.json` for extra tools (for example `bowling-bear` uses gltf-transform to slim its model); run `npm install` in that folder when you need them. Python scripts need only Python 3, except Vectorious's experiments (`opencv-python`, `numpy`, `pypotrace`, `cairosvg`). Each test's header says what it serves and on which port.

## What isn't here

The repository is public. Private material, such as the original photographs that the cat sprites are cut from, lives in the gitignored `local/` folder at the root of the repo; the cat photos themselves are kept in Apple Photos. Keep anything personal out of this folder and out of the toys.
