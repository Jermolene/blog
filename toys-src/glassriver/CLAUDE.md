# Glass River

A TiddlyWiki storyview plugin (`$:/plugins/jermolene/glassriver`, storyview name `glass`) that draws each tiddler in the story river as a slab of liquid glass over a background image. Slabs are crisp rectangles at rest; when they move they squash and stretch, round off, wobble, soften their text and neck into neighbours, then snap square when they settle.

Owner: Jeremy Ruston (Jermolene), creator of TiddlyWiki. He prefers concise, technically precise communication, no hedging, and never the phrase "load bearing".

## On jermolene.com

**2027-01-01: integrated from a claude.ai handover.** It is published in the plugin library, with a demo at `/tiddlywiki/glassriver/`.

- `plugins/jermolene/glassriver`: the plugin (the source of truth). `glass.js` is the storyview module, which forwards list events to `engine.js` (springs, pointer handling, WebGL renderer). Increase the version in `plugin.info` to release a change
- `demo-wikis/glassriver`: the demo wiki
- Here: these notes, `tests/smoke.mjs`, and `prototypes/`, the earlier standalone experiments (see History)

To build the demo and test it, from the root of the repository:

```
TIDDLYWIKI_PLUGIN_PATH=plugins tiddlywiki demo-wikis/glassriver --build index
node toys-src/glassriver/tests/smoke.mjs
```

## Architecture

**The river keeps doing the real layout.** Tiddler frames stay in normal flow. Every animation frame, `engine.js` reads each frame's untransformed layout box with an `offsetLeft/offsetTop` walk (`layoutRect`, immune to the transform we apply), sets it as the spring target, and applies a CSS `transform` (translate + scale) to draw the frame at its sprung position/size. A fixed full-window WebGL canvas (`z-index: -1`, behind the page) draws the matching glass. Frame backgrounds/borders are made transparent by `styles.tid` under `html.tc-glass-active`.

**Cards keyed by title.** Each rendered tiddler has a card `{x,y,w,h, q (log squash), rho (roundness 0..1), lag (scroll lag), velocities, targets...}`. The list widget implements reorders as remove + re-insert of intervening items, and editing swaps a tiddler for its draft. So `removed()` parks the card in `E.pending`; `inserted()` reclaims it by title, or by `draft.of` in either direction. Only at `refreshEnd` (`flushRemovals`, plus a `setTimeout(0)` fallback) do unclaimed cards become ghosts that shrink to a bead at the last pointer position (or near the close button). Result: reorders animate and edit/done morphs the slab rather than popping.

**Springs.** Damped springs, 240Hz substeps (`step()`), all parameters scaled by `$:/config/GlassRiver/Jelly` (0 = rigid). Roundness is underdamped (ζ≈0.42) so it overshoots past square: that's the snap. Squash target comes from velocity anisotropy and scroll speed; roundness target from speed, squash, held and leaving state. Edit frames are `rigid`: translate only, never scaled, no jelly.

**Budding.** `navigateTo(historyInfo)` passes `fromPageRect` to `engine.navigated()`; a freshly inserted card starts as a 24px droplet at the clicked link's centre. Navigating to an already-open tiddler jiggles it.

**Rest/idle.** `atRest()` snaps cards exactly to their targets and clears inline styles. If nothing moved and uniforms are unchanged, the canvas isn't redrawn; the rAF loop continues but only reads layout. `deactivate()` (storyview changed, list widget detached) removes the canvas, classes and all inline styles.

**Shader.** Single fullscreen-triangle fragment shader. Up to `MAXN = 17` rounded-box SDFs (slot 0 is the sidebar slab if enabled; the rest are cards and ghosts within 80px of the viewport), combined with smooth-min whose radius grows with roundness. Height field = circular bevel whose width grows with roundness; gradient by finite differences → refraction offset, per-channel dispersion, frosted interior (pre-blurred texture, tinted with `--tc-glass-tint` = palette `tiddler-background`), dark/light contour lines, two specular lobes, drop shadow. Wobble is added to the SDF as `rho * (sin(2θ+...) + sin(3θ+...))`.

**Background.** Either a seeded generated pattern (colour blobs + fine white grid + rings + stripes; straight lines make refraction legible) or any image tiddler (data URI or `_canonical_uri`; cross-origin without CORS taints the canvas → falls back to the pattern). Drawn cover-fit into a viewport-sized canvas plus a 22px-blurred copy; re-uploaded on resize and config change.

**Dragging to reorder.** Pointer events, one card per pointer (multi-touch works):
- Mouse/pen on the frame's own padding ("rim") or non-link part of the title bar: drag after 6px.
- Any pointer on the title link: long press 350ms (8px slop), then drag. A quick drag still does TiddlyWiki's native drag-to-import; a native `dragstart` cancels pending long presses. The click after a glass drag is swallowed (400ms) so the link isn't followed. `touchmove` is prevented only while a touch drag is active, so normal touch scrolling works everywhere.
- `reorder()` compares the dragged card's sprung centre with other cards' targets and rewrites `$:/StoryList` (derived from the list widget's `filter` attribute `list[...]`, default `$:/StoryList`), throttled to one write per 150ms. Titles in the story list that aren't rendered are preserved.

## Config tiddlers (`$:/config/GlassRiver/`)

`Jelly` (0–3, default 1) · `Frost` (0–1, 0.8) · `Background` (image tiddler title, blank = pattern) · `Seed` (pattern seed) · `Sidebar` (yes/no: glass slab behind `.tc-sidebar-scrollable`). Changes are picked up live via a wiki change listener. OS reduced-motion → jelly 0, critically damped.

## Status and known issues

- Smoke test passes (activation, rim drag, long-press drag, no navigation after drag, clean teardown, restore, no page errors). **Nobody has yet tried it on real hardware at 60fps**: the headless browser ran at ~1.5fps. Spring constants in `step()` and the text blur/opacity mapping are first guesses and need tuning by eye.
- Jeremy has accepted, for now: cards flying past the sidebar slab merge into it slightly; text blurs while a tiddler is held (hard to read what you're dragging); max 16 slabs drawn.
- `atRest` thresholds plus per-frame `layoutRect` on every frame: fine for a normal river, unmeasured on very long rivers.
- Ghost destination is approximate (last pointer if it was over the card within 1.5s, else near the top-right of the card).
- Only the main story river is supported; a second `$list storyview="glass"` would fight over the single engine instance (`E` is a module singleton, last `attach` wins).
- Print hides the canvas; frames are transparent, so printed output loses tiddler backgrounds.
- `frame()` rebuilds the card map from `E.lw.children` each tick; cards for titles that vanish without `removed()` are dropped silently.

## Likely next steps (not yet agreed with Jeremy)

- Tune feel on a real iPad/Mac; consider lighter or no blur while held.
- Measure idle cost; stop the rAF loop entirely at rest and restart on scroll/resize/ResizeObserver/list change.
- Free-layout mode (floating slabs flung around, settling into a grid) was brainstormed but not built.
- Sidebar "pool" that absorbs closed tiddlers and lets you pull one back out was brainstormed but not built.

## History (for context)

1. Inspiration: a tweet by @jameslabiq showing liquid glass blobs refracting big black "glass." type (not included, as it is someone else's work). `prototypes/liquid-glass.html` recreates it: metaball SDF blobs, dispersion, contact shadow/caustic, air bubbles, multi-touch drag, `?text=` and `?t=` params, double-click to change the word.
2. Brainstorm: overlaying a real web page needs DOM snapshotting (html-to-image) or Chromium-only `backdrop-filter` SVG displacement; set aside in favour of tiddlers-as-glass over an image, which avoids snapshotting.
3. `prototypes/glass-tiddlers.html`: standalone prototype with fake tiddlers (hidden slots + chasing cards), which became the plugin's engine.
4. The plugin (this repo).
