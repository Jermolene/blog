# Lustre: handover

Lustre is a single-file WebGL 2 toy for exploring rainbow light through cut glass. It started from a photo of out-of-focus colour flashes seen through cut glass (`reference/glass-bokeh.jpg`), then grew a second and third view from five photos of rainbow ribbons cast onto surfaces (the other files in `reference/`).

Everything lives in `index.html`: about 49 KB, no build step and no dependencies beyond Google Fonts. It was built in a claude.ai chat, and joined this site on 2026-12-31 with its image saving changed from the artifact downloads API to ordinary downloads.

## Status

- Feature-complete for what was asked: three views, 13 presets, randomise, reset, undo, 8-way explore, HDR display and HDR PNG export.
- **Never run on real hardware.** All testing was headless on SwiftShader (software GL and WebGPU). Frame rate on an iPad or phone is unknown, and so is how the HDR output looks on a real HDR screen. Check both first.
- Main target devices: an HDR tablet and a phone.

## Conventions

- Randomise, reset and 8-way exploration of parameter space, modelled on Spotty Sphericle: keep them working.
- Free fonts only.

## Files

```
static-assets/toys/lustre/index.html   the whole app, edited in place
reference/                             five of the six source photos the presets were tuned against
tests/                                 Playwright + SwiftShader harness (see "Testing")
tests/baseline/                        converged stills of every preset from the handed-over version, plus hdr.png
```

The sixth photo, which "Rainbow on a letter" was tuned against, shows a handwritten letter, so it is kept out of the repository (in `local/lustre/`).

## The three views

`P.wall` selects the view (the name is historical): 0 = into the glass, 1 = on the wall, 2 = on the table.

### 0. Into the glass: prismatic bokeh (`vsg`/`fsg`)
- Facets come from `facets(p, asp)`: six cuts (hobnail, honeycomb, flutes, sunburst, spiral, crazed). Each instance has 12 floats: `pn` = position and normal, `bb` = facet axes, `rn` = 4 random numbers.
- Each facet is drawn as an instanced quad shaped like the lens aperture, with blades, wobble, rings and a soft edge. Inside it, the shader shows the slice of that facet's dispersed spectrum (14 wavelengths, Gaussian lamp) that lands on the aperture.
- `bounce` draws k internal-reflection passes, each with an alternating gain and fading as `0.62^k`.
- **Deliberate cheat:** the light direction offset `e` wraps with `mod(…, space)`, so some facets are always lit. "Darkness" (`space`) sets how sparse they are. It isn't physical, but it is what makes it look like the photo.
- Single pass; converges in one frame.

### 1. On the wall: facet caustics (`vsw`/`fsw`)
- An 8×8 mesh per facet is pushed along its refracted normal (bulge, bevel, ripple). It is drawn once per wavelength, with jittered wavelength and lamp position each frame.
- Brightness is the area ratio (`dFdx`/`dFdy` of the source position over screen pixels), which is the caustic.
- Progressive: frames build up into `hisT` with alpha `1/(n+1)`, for up to 150 frames (60 while exploring).

### 2. On the table: ribbon caustics (`vsr`/`fsr` + surface `fsl`)
- Ribbons are modelled directly as folded strips, not traced through any glass. `strands(p)` emits up to 9 main strands, faint fray strands and up to 4 white streaks, using the same 12-float instance layout reinterpreted (see `vsr`).
- Each strand is a constant-curvature arc. The `fold` term `g=(1-fold)u+fold·u²` creases it, and that crease is where the bright caustic edge comes from. Dispersion offsets each wavelength sideways. Area-ratio brightness as above.
- A perspective camera tilts over the table plane (`pitch`, `zoom`); the camera distance `D = 3.2` is hard-coded in several shaders.
- The surface shader `fsl` lights a procedural surface with the accumulated light. `mat` selects it: 0 paper, 1 letter (a canvas texture of lines from Newton's *Opticks* set in Pinyon Script, tiled), 2 paper with a mahogany edge, 3 mahogany, 4 satin, 5 the user's picture.
- `fsc` adds depth of field (a golden-angle disc blur, with radius taken from depth relative to the `focus` line).
- The user's picture is not persisted across reloads.
- The picture gets six times the ambient light of the other surfaces, or it is nearly black away from the rainbow. `picture()` opens files with `createImageBitmap`, then as an `<img>`; Chrome can do neither with HEIC, and says so in `#picmsg` beside the button.

## Render pipeline (`frame(tiles, alpha, K)`)

1. Draw the scene additively into `cur` (RGBA16F). K wavelength samples per frame: 10, or 4 while exploring.
2. Blend `cur` into `hisT` with alpha.
3. Table view only: `fsl` writes the lit surface into `lit`.
4. Mipmap the source, then composite it with `fsc`: glow (multi-scale mip taps), glass-body or wall background, exposure, saturation (`purity`), soft-knee tone map `c/(1+c^3.5)^(1/3.5)`, sRGB encode, dither.
5. HDR only: see below.

Every view is a list of tiles. Explore renders 9 tiles in one canvas, each with its own `P`.

Colour: wavelength → XYZ (the Wyman et al. multi-lobe fit) → linear sRGB or Display P3, normalised so a flat spectrum sums to white. Negative lobes are kept, because the buffers are float. P3 is used when `(color-gamut:p3)` matches and `drawingBufferColorSpace` accepts it.

## Main loop and state

- `tick()` redraws when `dirty`, and keeps accumulating while `still` is below the frame cap (glass view: once only).
- **Bug history:** `still` and `dirty` must be declared at the top of the block, before any function reads them. In v1 they sat further down, and some paths set copies that weren't read, so the state changed but the picture didn't. `tests/interactions.mjs` exists to catch that kind of regression.
- `P` holds the current parameters and is saved to `localStorage.lustre` (wrapped in try/catch). `clean()` clamps anything loaded or pasted.
- `DEF` = `[key, label, group, min, max]`. `INT` = integer parameters. `NOVARY` = parameters explore and randomise leave alone. `IN` maps each control group to the views it belongs to, and `live()` gates which parameters explore varies in the current view.
- `go()` tweens over 550 ms (instant under reduced motion). `push()`/Undo keep up to 60 states.
- **Explore:** the 8 surrounding tiles are 4 random axes through the current point, with opposite tiles stepping in opposite directions. Picking a tile keeps its axis and re-rolls the other three; the centre tile closes the grid.
- **Randomise:** picks a view (glass weighted 2:1:2), starts from a preset in that view, then jitters with per-view clamps so results stay pleasant. Those clamps are hand-tuned; loosen them carefully.
- Test hooks on `window`: `lustreStill(longEdge, asHdr)` → PNG Blob; `lustreSet(obj)` sets state with no tween; `lustrePicture(file)`.

## HDR

WebGL can't present HDR, so it goes via WebGPU:

1. With HDR on, `fsc` outputs linear values that haven't been tone-mapped (`linear` uniform).
2. `fse` encodes them into a **double-height 8-bit WebGL canvas**. The bottom half is the normal SDR picture; the top half is a per-channel gain, `log2(hdr/sdr)/4`, so up to 16×.
3. The WebGPU canvas (`#hc`, `rgba16float`, `toneMapping:{mode:'extended'}`) copies that in with `copyExternalImageToTexture` and rebuilds `sdr·2^(4g)` in the WGSL shader.
4. The `HDR peak` parameter (1–12× SDR white, default 6) sets the soft knee.

Only offered when `navigator.gpu` exists and `(dynamic-range:high)` matches. The toggle is the `#hdr` button. Any device loss or uncaptured error falls back to SDR.

**Weak spot:** the gain is quantised to 8 bits, so smooth bright gradients may band. The proper fix is to port the renderer to WebGPU and draw straight into the `rgba16float` canvas, which also removes a copy each frame. That is the obvious next big step.

**HDR PNG export** (`pqPng`): 16-bit RGB with BT.2100 PQ, where 1.0 = 203 nits, the reference white. A `cICP` chunk is set to `[1 or 12, 16, 0, 1]`. Written by hand (filter type 2, `CompressionStream('deflate')`, CRC table). Reported in January 2026: Apple's Photos, Preview and Safari lose highlight detail in HDR PNGs that Chrome shows correctly.

Browser support: Chrome 129+, and Safari 26 (iOS/iPadOS/macOS 26) for HDR WebGPU canvases. The Claude app's in-app browser may not offer HDR; Safari does.

## Testing

```
cd toys-src/lustre/tests       # Playwright is installed in toys-src
node interactions.mjs          # every control must change the picture; flags anything under 3
node picture.mjs               # Your picture: shown, replaced, and a clear message when a file won't open
node render-presets.mjs 4 640  # converged stills of all presets + 4 random → tests/out/
(cd ../../../static-assets && npx http-server -p 8123 -s) & node hdr.mjs   # HDR canvas values + PQ PNG decode
```

- The harness stubs `requestAnimationFrame` and drives frames by hand with `step(n)`. SwiftShader is far too slow to keep up with real clicks, so without this, screenshots come out black or stale.
- Results from the handed-over version: in `interactions.mjs`, "nothing" stays at or under 1.5 and real actions score 6–95. In `hdr.mjs`, the canvas peaks at 4.8–5.9× white with `mode: extended`, and the PNG peaks at about 880 nits.
- Compare `tests/out/` with `tests/baseline/` and the `reference/` photos by eye after any shader change.

## Known gaps and ideas

1. **Measure on real devices first.** If the table view is slow, the levers are fewer accumulation frames, fewer wavelength samples K, a smaller strip mesh (48×10 per strand), and the 32-tap depth-of-field blur.
2. Port to WebGPU (see HDR). That would also allow compute-based caustics.
3. Ribbons are hand-shaped. A physically traced version (a light beam through a glass's rim profile onto a plane) could sit alongside them as another way to make them.
4. Keep the user's picture (IndexedDB) and include it in copied settings.
5. Explore and randomise only vary the parameters that belong to the current view; randomise can switch views.
