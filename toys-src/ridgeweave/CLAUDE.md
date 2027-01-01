# Ridgeweave

## On jermolene.com

**2027-01-01: integrated from a claude.ai handover.** Published at `/toys/ridgeweave/`; the source is `static-assets/toys/ridgeweave/index.html`, edited in place, and the artifact is no longer kept up to date. The page gained the site's PWA tags, description and tagline, and an `icon.svg` (rendered by `build-icons.sh`). The sandbox's workarounds were replaced: **Download PNG** and **Download SVG** save files, and the pattern is kept in the address (`#` and the JSON of the parameters that differ from the defaults) as well as in localStorage. Parameters from an address are checked by `clean()`. The SVG export now clips the off-hours shading, which used to cover the lines, and keeps the fill fades. Double-clicking a control resets it. The reference image isn't in this public repository.

## What it is
Ridgeweave is a single-file generative toy (`index.html`, no build step and no dependencies) that draws ridgeline/joy-plot patterns. It is modelled on a chart of "prompts sent per day × hour, with the share that pushed back". With default parameters the output closely matches that chart.

Live version: published as a claude.ai artifact (https://claude.ai/artifact/P7VfSyER6uLH8JZdSJdm5g).

## Owner's conventions (Jeremy)
- Generative SPAs always have **Randomise**, **Reset** and **8-way explore**: a 3×3 grid with the current state in the centre and 8 mutated neighbours. Clicking a neighbour adopts it and re-rolls the ring. This follows the Spotty Sphericle toy on jermolene.com. Keep all three.
- Keep everything in one self-contained HTML file: inline CSS and JS, no framework.
- Concise, technically precise communication; no hedging. Never use the phrase "load bearing".
- Fonts: free ones only.

## Architecture (all in the single <script>)
- `PALETTES`: 8 named palettes `{bg, fill, line, a, b, shade, text}`. `a` is the lower (blue) fill band and `b` the stacked upper (orange) band.
- `SCHEMA`: the single source of truth for parameters. It drives the control panel (sliders, select, checkboxes), `DEFAULTS`, randomisation and mutation. To add a parameter, add a schema entry and then use `p.<key>` in `generate`/`draw`.
- `mulberry(seed)`: seeded PRNG; `gauss`, `poisson` helpers.
- `generate(p)` → `rows[]` of `{bumps:[{c,w,a}], fills:[{c,w,a,hot}]}`, all in normalised x ∈ [0,1].
  - Row activity is a smoothed random walk (`busy`) with occasional near-empty rows (`quiet`).
  - Bump count is Poisson(`bumps × activity`). Each centre is either clustered near the previous bump (`cluster`), spilled outside the active window (`spill`), or uniform inside `[winStart, winEnd]`.
  - Each bump gets a fill with probability `fillChance`, with depth scaled by `fillShare`. `hot` is the chance that the fill is the second colour.
  - Each row uses its own RNG seeded from `seed` and the row index, so most params perturb rather than reshuffle the whole image.
- `evalRow(row, x)` → `[h, blueTop, orangeTop]`. Height is a soft-saturated sum of Gaussians (`h/(1+0.25h)`). Fills are clipped to ≤ h, with orange stacked on top of blue.
- `draw(ctx, W, H, p, rows, small)` paints top row → bottom row. For each row it:
  1. Fills the area under the curve with `pal.fill` to occlude the rows above.
  2. Redraws the off-hours shading clipped to that area.
  3. Draws the blue and orange bands via `bandFill`. Band alpha follows band thickness through a horizontal gradient (`fade`).
  4. Strokes the outline.
  `small=true` is the thumbnail mode used in explore (no axes, thinner lines, coarser sampling).
- `svgCtx()`: a minimal Canvas-2D shim that records paths as SVG, so the same `draw()` produces vector output. Clips become `<clipPath>`s and gradients `<linearGradient>`s.
- UI: controls are generated from `SCHEMA`. `getRows` caches generation, keyed on the params that affect generation; style-only params skip regeneration. `render()` is rAF-scheduled. Mobile (<760px) gets a bottom sheet toggled by the "Controls" button.
- Explore: `mutate(base, spread, rng)` perturbs 2–4 numeric params by gaussian × spread × range. It has a 35% chance of a new seed and small chances of changing the palette or toggling shading. The spread slider sits in the explore bar.
- Persistence: `saveState()` and `loadState()`, as described above.

## Known issues / rough edges
- Bumps that spill past the left or right edge begin at a non-zero height, which leaves a vertical jump at the plot edge. Either taper h(x) to 0 near the edges or clip the stroke.
- `bandFill` has an unused `started` variable.
- Thumbnails call `generate(q)` uncached for all 9 cells on every step. This is fine up to about 200 rows, but it could move to a worker.
- The axis labels (4am…4am, Aug/Sep/Oct/Nov) are decorative and not tied to parameters.
- Very low `overlap` combined with a high row count can make lines merge into a grey field. Either clamp the combination or let it be.

## Possible next steps (not yet agreed with Jeremy — ask before doing them)
- A data mode that imports a real CSV (timestamp, flag) and renders the actual ridgeline.
- Animation: rows scroll upward, or the pattern breathes through the seed/time.
- A print-size export at a chosen px/mm.
- More generative vocabulary: asymmetric (skewed) bumps, baseline jitter, vertical colour gradients per row.

## Testing

`node tests/smoke.mjs` covers the controls, the address, Explore and both downloads, and compares the SVG with the canvas.
