# Webble

A procedural WebGL2 deep-space image generator. Presets imitate 49 famous Hubble and Webb images. The "telescope look" is separate from the scene, and there is an "infinite zoom" that Jeremy found clunky (see below). Coreward, a deep-zoom viewer for a real telescope mosaic that invents detail below its pixels, was built because of that and came in the same handover. It is not published, by Jeremy's choice: 2027-01-01.

## On jermolene.com

**2027-01-01: integrated from a claude.ai handover.** Published at `/toys/webble/`; the source is `static-assets/toys/webble/index.html`, edited in place, and the artifact is no longer kept up to date. The page gained the site's PWA tags, description and tagline, and an `icon.svg` (rendered by `build-icons.sh`). `node tests/smoke.mjs` renders every preset.

## How Jeremy likes to work

- Concise, technically precise. No hedged padding or false deference. Give honest confidence levels. Never write the phrase "load bearing".
- His "usual instructions" for generative single-page apps: **Randomise**, **Reset**, and **Explore 8 ways**. All three are modelled on his Spotty Sphericle toy at https://jermolene.com/toys/spotty-sphericle/. Both apps here follow that pattern:
  - Dark UI, gold accent (#e2c07a), canvas on the left and a 360–380px control panel on the right.
  - Collapsible parameter groups, each with its own "randomise" link.
  - Double-click a control or a group heading to reset it.
  - Explore mode: a 3×3 grid with the current state in the centre. Tap a neighbour to adopt it and breed eight more; tap the centre to leave. It has a Variation slider, a checkbox per group, New neighbours and Back a step. Sliders still edit the centre, and the neighbours follow it.
- Titles should lead with their distinctive words, not a shared prefix.
- Free fonts only. Both apps use system UI fonts.

## Webble

A single self-contained file (about 1000 lines: HTML, CSS, JS, GLSL).

### Parameters

- Defined in `PDEF` as `[key, group, label, min, max, step, default, options?]`; hex defaults mark colour parameters.
- Groups: comp, field, neb, dust, shell, gal, stars (the scene); tel, pal, fin (the look).
- `LOOKS` holds 4 telescope looks, which set only the tel, pal and fin groups: Hubble, Hubble natural, Webb NIRCam, Webb MIRI. "Keep this look when choosing a scene" stops a preset from overriding them.
- `PRESETS` rows are `[refId, 'w'|'h', name, lookKey, overrides]`. They apply over `BASE` (all defaults, every feature off). `PRESETS[0]` is "Default".

### Rendering (`renderGL(P, w, h, view)`)

1. **Scene pass** (fragment shader `FS_SCENE`) into an RGBA16F target. RGB is emission. Alpha is dust transmittance T. Layers:
   - nebula: domain-warped fbm plus ridged noise, with hot and warm gas mixed by distance and an ionisation share
   - dust density `dustD()`: fbm clouds, a cliff edge, up to 5 pillars as rounded boxes with noisy edges. Rim lighting comes from density differences taken along the light direction.
   - shell: ring, ellipticity, bipolar lobes, partial arc, ridged filaments
   - `galaxy()`: log-spiral arms, bulge, dust lanes, star-forming knots, ring, flocculence, inclination. It's called twice when there is a companion galaxy.
2. **Sprite pass**: instanced quads, 16 floats per instance, for stars and background galaxies, added with additive blending. Stars have a PSF, halo and diffraction spikes: 4 for Hubble; 6+2 for Webb with rainbow fringes. Background galaxies use a Sérsic-like profile; gravitational lensing stretches and bends them into arcs. Stars flagged "behind" are dimmed by the scene's T at their centre.
   - `buildInstances(P)` builds the instances with a seeded RNG (mulberry32). Results are cached in a Map keyed on the instance-relevant parameters.
3. **Composite pass**:
   - exposure, then an asinh stretch (`stretch` sets its strength)
   - black point, contrast, saturation
   - the sky colour is added after the stretch as a screen blend
   - vignette and grain
   - `renderTo(P, canvas, size, view)` copies the offscreen GL canvas onto a visible 2D canvas; the main view, the 8 explore cells and the PNG export all go through it.

### Other

- **PNG download**: renders at 2048 px and saves it with an `<a download>` link.
- **URL hash**: non-default parameters as JSON.
- **Test hook**: `window.__webble = {P, PRESETS, applyPreset, commit, setExplore, renderTo, zoomAt, J, renderJourney}`.

### HDR

Added 2027-01-01, by the same method as Lustre (see `../lustre/HANDOVER.md`), since WebGL can't show anything brighter than white:

- With HDR on, `renderGL` makes its canvas twice as tall. The bottom half is the ordinary picture. The top half, drawn by the composite shader with `uGain` set, is `log2(gain)/4` per channel: where the finished picture would go beyond white, the asinh stretch is undone so that the excess is linear, then eased towards the peak. Light that wasn't clipped has a gain of 1.
- `presentHdr` copies that into a WebGPU canvas (`rgba16float`, extended tone mapping) laid over the 2D one, and multiplies the halves. The main view and each Explore cell have an overlay (`addOverlay`). The dive's crossfade is a second pass, blended.
- It is offered only where the screen reports a high dynamic range and WebGPU works, and is on by default there. The switch and the peak (1 to 12 times white, default 12: Jeremy liked it best at its highest) describe the display, not the picture, so they aren't parameters: Randomise, Explore, presets and the address leave them alone, and they are kept in localStorage as `webble-hdr`.
- PNGs are ordinary ones. Lustre's `pqPng` would be the way to add HDR files.
- `node tests/hdr.mjs` reads the canvas back for every preset (`TABLE=1` lists them). Jeremy has tried it on a real screen (2027-01-01): the dive is no slower with HDR on.

### Webble's infinite zoom: the part Jeremy didn't like

- Built as a stack of levels (`journey`, `normJ()`, `renderJourney()`). From ×3 (F) it fades in a child scene bred from the current one with `makeChild()`: scene groups only, nebula and shell hue drift damped. At ×8 (K) you are inside the child at ×1. Zooming out below ×1 goes to the parent, breeding one if needed.
- Noise octaves grow with zoom (`uOct` up to 11). Cliff and pillar edges are sharpened by `uSharp`.
- Jeremy's verdict: "The transitions are clunky. Sometimes you can see the square image of the next level of detail overlaid. I was hoping that you could algorithmically invent more and more detail as we zoom." The reasons:
  - Each level's stars and galaxies exist only inside that level's [-1, 1] square, so the square's edge shows while the child fades in.
  - Pillars and cliffs are placed relative to the whole level, so they stretch across the screen as you zoom.
  - The child is a different scene, so the fade is a cross-dissolve, not a zoom.
- **The right fix** (not done): drop levels and make one continuous world. Evaluate every octave of noise on integer lattices whose offsets are computed in float64 in JS, as Coreward does. Generate stars per lattice cell at every scale. Let the large features (pillars, cliff, shell, galaxy) own the top levels and fractal dust take over beneath them.
- Home animates smoothly back to the start through the levels. Wheel, drag and pinch interrupt it.

### Webble's known weaknesses

- Shells (Crab, Cas A, Helix) look puffy and cauliflower-like rather than filamentary.
- Sombrero (MIRI) is too thin.
- Nebula texture looks similar from preset to preset (it's the same warped fbm).
- Global Randomise picks an archetype (field, lens, nebula, cliffs, pillars, shell, galaxy, pair, cluster, mixed), then one of the 4 looks. Fully random palettes were muddy, so they're avoided.

`reference/hubble-webb-refs.md` lists the images behind the presets, with the measurements used to tune them.
