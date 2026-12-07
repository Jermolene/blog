# Patternising

A single-page vector app for making still op-art pictures. Formerly "Perturbia". One HTML file, vanilla JS, no dependencies, built for iPad and wider.

You draw or add pattern layers, then bend them with perturbs. Everything stays vector; export is SVG, PNG or a re-editable JSON pattern file.

Handed over from a claude.ai session and integrated into jermolene.com on 2026-12-07 as https://jermolene.com/toys/patternising/ (a trifle). The published page `static-assets/toys/patternising/index.html` is a **build output**: edit the sources here, rebuild, and commit both.

## Build

```
node toys-src/patternising/assemble.mjs           # writes static-assets/toys/patternising/index.html (about 350 KB)
node toys-src/patternising/assemble.mjs --plain   # writes ./index.html exactly as the handover's assemble.py did (gitignored)
```

`assemble.mjs` is a Node port of the handover's `assemble.py`; on the day of the move its `--plain` output was byte-identical to the Python build and to the handed-over page. Without `--plain` it also gives the page what a toy on the site needs: `lang="en-GB"`, the manifest, theme colour and icon links, the site's `../pwa.js` (installable, works offline), the listing's `description`, `toy-tagline` and `toy-category` meta tags, and a comment saying the page is built. The page needs nothing from the web, and works opened from disk.

The icon (`icon.svg` and its PNGs, see the repo's `build-icons.sh`), the listing screenshot (a recipe in `build-screenshots.js` makes a seeded "Surprise me" picture, since the board starts empty) and the social card follow the site's usual toy pipeline.

## How the source is put together

`base.html` is the original Perturbia engine as one file. It is never edited by hand. `assemble.mjs` patches it by exact string replacement and splices the other files in:

```
<script> engine part A (base.html, up to "/* ---------- state ---------- */")
<script> frame-core.js, then layer-*.js in sorted order
<script> engine part B (rest of base.html)
<script> overrides.js + layers-panel.js, then start-up
```

| File | What it holds |
|---|---|
| `base.html` | Legacy engine: brushes (`BR` registry), guides and node editing, dabs, warping, undo, pan/zoom, file menu, the old exploded view (now dead code) |
| `assemble.mjs` | Build. Every `rep(old, new)` must match exactly once or the build exits |
| `frame-core.js` | Pattern-layer framework: path sink, placement, `registerFrame`, image cache, group pseudo-brush |
| `layer-*.js` | One layer type or tool family per file |
| `overrides.js` | Redefines engine functions: evaluator, drawing, SVG export, the grouped settings panel, rail, tile mode, symmetry, custom boards, hook trimming |
| `layers-panel.js` | The layers list: select, multi-select, hide, lock, rename, reorder, groups, clipping |
| `extra.css` | All styling added since the original, including the theme (last block wins) |
| `tests/` | Playwright comparisons against the original toys |
| `PALETTE.md` | Every theme colour, where it is set and where it came from |

### Gotchas

- **Overriding engine code.** A `function` declared in `overrides.js` replaces the engine's global of the same name. A `const` or `let` in the engine cannot be redeclared; change those with a `rep()` in `assemble.mjs`. To wrap an engine function, rename it in `assemble.mjs` (`setParams` → `setParams0`, `adopt` → `adopt0`, `fitGuide` → `fitGuide0`) and define the new one in `overrides.js`.
- **`setParams(P, true)` re-evaluates on a timer**, not synchronously. Tests must wait before reading `items`.
- **Storage key is still `perturbia.v2`** so existing work survives the rename. Saved pattern files say `app:'patternising'`; old `perturbia` files still open.
- **Board units.** The long side of a preset board is 1000. All brush and layer parameters are in board units. Custom boards are 100–6000 a side.
- **Dead code.** The exploded view (`openX`, `X`, `#xp`, `thumbFor`) is unreachable but still present, and some code still branches on `X`. Removing it properly is a worthwhile clean-up.

## Core model

- **Layer**: `{id, brush, params, guides, sym, hidden, name?, locked?, clip?, parent?, open?}`. `layers` is bottom-to-top. `strip(L)` is the canonical copy; add new per-layer fields to `lx` in `assemble.mjs` or they are lost.
- **Brush kinds** in `BR`: `gen` (makes contours), `mod` (perturb: warps what is beneath), `grp` (`#group`, a folder row).
- **Contour**: `{p: flat [x,y,…], bb, g (shape group), tv (colour index), st (style)}`. Style keys: `fill, alpha, blend, rule, stroke, sw, join, paper, keep, skirt, noclip`.
- **Item**: `{layer, contours, clip, v, mask?}`, one per visible `gen` layer after perturbs. `evaluate(layers)` → `items`; `drawItem(ctx, item)` draws one.
- **Evaluator** (`evalSteps` in `overrides.js`): a perturb bends everything beneath it, or only its own group if it has a `parent`. A layer with `clip` is masked by the nearest unclipped layer beneath it in the same group. A layer whose brush has `needsBelow(P)` gets `BELOW`, a 256² brightness grid of the layers under it.
- **Colour modes**: `flip` (even-odd, composited with difference) or `paint` (own colours or a palette via `colourFor`).

## Adding things

**A pattern layer** — new `layer-foo.js`:

```js
registerFrame({id:'foo', label:'Foo', desc:'…', group:'Foo',      // group = name of the first panel section
  params:[{k:'n', l:'Count', min:1, max:50, def:10, step:1, type:'int', g:'Section', show:P=>…}, …],
  presets:[{name:'…', p:{…}}], palettes:[{name:'…', p:{ink, paper}}],
  paper:P=>P.paper,                 // optional background colour
  finite:P=>…,                      // optional: true if it is a motif that should wrap in tile mode
  needsBelow:P=>…,                  // optional: reads the layers beneath
  build(P, ctx){ const {W,H,sink:k}=ctx; k.begin({fill:'#111',rule:'nonzero'}, tv); k.m(x,y); k.l(x,y); k.z(); k.end(); },
  tap(P,x,y){ return newP|null }, drag(P0,a,b,raw){ return newP } });
```

Param types: number (default), `int`, `choice` (`opts`, `labels`), `bool`, `color`, `palette`, `curve`, `image`, `action` (`run:P=>newP`), `hidden`. `registerFrame` appends the shared Colour and Placement groups. Sink commands: `begin/end/m/l/c/q/arc/ell/rect/poly/z/svg`. `ctx.clip(contours)` sets a clip for the layer.

**A perturb** — add `BR.foo={kind:'mod', label, desc, params, prep(P,d)}` and list it in a rail group (see `MARBLE` in `layer-marble.js`). `prep` returns `{x, y, R, maxLen, apply(p,i,dx,dy,r2)}`; optional `near`, `inside`, `box` for whole-board effects, `before(items)` returning an `after()` callback, `single:1` with `dabFrom(points)` for one-shot tools. In tile mode a perturb with finite `R` is applied in the neighbouring tiles automatically; a whole-board one (`R>=1e5`) must make itself periodic (see `snapFronts`).

## Layer types and tools

| File | Type | Notes |
|---|---|---|
| `layer-lines.js` | Lines | The main engine. Layout (parallel, rings, rays, spiral) × thickness (swell, picture, layers beneath, relief shading) × relief (form, picture, layers beneath, sculpting) × surface (flat, sheet, sphere, doughnut, tube, hourglass, vase). 3D is drawn as depth-sorted pieces on a per-band shared sample grid, cut at the near plane |
| `layer-bands.js` | Twill bands | Upright bands of slanted blocks |
| `layer-quadrille.js`, `-radialator.js`, `-lozengineer.js`, `-spotty.js`, `-flowing.js` | Ports of the blog toys | Spotty embeds the toy's own code; Flowing Field is a CPU approximation of a WebGL toy |
| `layer-swelled.js`, `-engravery.js` | Legacy | Superseded by Lines, hidden from the rail (`legacy:1`), kept so old files open |
| `layer-marble.js` | Comb, Stylus, Drop, Swirl | Marbling perturbs after the Marblelous toy |
| `base.html` | Blend, Dots, Shape, Rays, Field (legacy) and perturbs Twist, Smear, Shift, Wave, Compress, Sphere… | Guide-drawn brushes |

## Tests

```
node toys-src/patternising/tests/compare.mjs                              # all cases (needs: cd toys-src && npm install)
node toys-src/patternising/tests/compare.mjs quadrille-cable loz-default  # some
```

A Node port of the handover's `compare.py`; the cases are in `tests/cases.json`, dumped from its `cases.py`. Each case renders the same settings in the original toy (from `static-assets/toys/` in this repo) and in the matching layer of the built page at 1000×1000 and prints the share of pixels whose brightness differs by more than a quarter; side-by-sides (toy left) go to `tests/out/` (gitignored). Expected, from the handover: Swelled ≤0.4%, Quadrille ≤0.05%, Radialator ≤0.09%, Lozengineer 0%, Spotty ≤0.23%. Engravery was 0% in the handover and measured 0.9–2.7% here on 2026-12-07, with pictures identical by eye (hairline anti-aliasing; Engravery is a hidden legacy layer, so it was not chased). The two `flowing-*` cases always report a large difference (the port is approximate) and are informational.

There are no tests for Lines, the layers list, tile mode, symmetry or the marbling tools. They were checked by ad-hoc Playwright scripts during the session, which are not included.

## House rules (the owner's standing preferences)

- British spelling. UI copy in sentence case, plain verbs, no all-caps labels.
- Never write the phrase "load bearing".
- Free fonts only.
- Stills only: animation was deliberately removed. Motion parameters are hidden and pinned at rest.
- Every generative layer keeps Presets, Randomise, Reset and the 8-way explorer.
- Presets and thumbnails must be original settings. Do not embed or reproduce reference artworks.
- Theme: warm pastel, rounded, soft shadows, colours measured from the owner's tulip photo (since 2026-12-07; before that cocoa and cream). Green = go (Done, Save, Use), red = remove or cancel (Delete, Clear, Reset), yellow = notices, orchid = selection. See `PALETTE.md` for every colour and where it is set.
- Target is iPad upwards. Touch has no double click: use `onDouble()` for double-tap.

## Known gaps

- Tried by the owner on a real iPad on 2026-12-07 and worked as expected; Pencil, pinch and the export sheets were not checked one by one.
- **Tile mode** fits parallel Lines, Comb and Wave only. Rings, rays, spirals, 3D surfaces, pictures and relief, Quadrille, Lozengineer, Radialator, Twill bands, Flowing Field, Shift and Compress do not repeat. Quadrille and Lozengineer are naturally periodic and the cheapest to fit next. One Lines case (swell and wave together) measured a top-to-bottom seam that looked fine by eye and was not traced.
- **3D Lines** use painter's ordering by each piece's farthest corner; self-overlapping surfaces can still mis-order. The SVG exporter fits curves per piece (0.25 unit tolerance), so overlapping pieces can differ by up to about half a unit; an exact-polyline export for 3D layers was offered and not built. Dense surfaces export several thousand paths.
- **Relief "hide the lines behind"** works for parallel lines only.
- **Lines does not cover** Swelled Rules' per-column styles, spines and curves, or Engravery's three-ink colour print.
- **Lozengineer** has no solid-faces option (needed for a plain tumbling-cubes look).
- **Flowing Field** is slow (about 280 ms a build) and exports around 4 MB of SVG.
- **Radialator** dots, mosaic and nest modes were not ported.
- **Groups** nest one level only. A clipped layer inside a wrapped (tile mode) base is not handled.
- **Drop** opens a clearing; it does not add an ink disc.
- **Symmetry** is about the board centre only; there are no wallpaper-group tilings.

## The Spotty Sphericle change

The handover carried a patch to the Spotty Sphericle toy (disc form, size field, packing; presets Triskelion, Pinwheel, Ripple disc), whose updated code `layer-spotty.js` embeds. It was applied to `static-assets/toys/spotty-sphericle/index.html` with Patternising, and the `spotty-*` comparison cases, including Triskelion and Pinwheel, pass against it.
