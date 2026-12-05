# The BFCM skate game and Slop New York, applied to five games

Scope: Trackaholic, Bear Scare, Bowling Bear, Bear Beat and Animal Island. The sources are Daniel Beauchamp's thread on the Shopify BFCM skate game (2 Dec 2026, techniques T1–T16) and mrdoob's Slop New York (S1–S10, read from the repo at `a5fa3e2`). The ratings for every cell are in `matrix.csv`, and the survey is in `inventory.md`. Confidence: **[H]** checked in code or a primary source, **[M]** reasoned from code but not measured, **[L]** a guess.

## Summary

- **The headline techniques mostly don't transfer.** WebGPU (T1), Rapier (T2), virtual shadow maps (T8), skinned-mesh merging (T9) and KTX2 (T5) solve problems these games don't have. None of the five is draw-call-bound or texture-heavy, and none needs compute. [M]
- **What does transfer is look and feel.**
  - An ink outline (T7).
  - HDR highlights (T14) on the iPad.
  - Shader-driven secondary motion (T11), with Slop New York's baked sway weights (S4).
  - A device frame-time harness (T12).
  - World-space foot planting with two-bone IK (S6, from Slop New York, not the thread).
- **Two big wins are specific to one game each:**
  - **Trackaholic's 3.1 MB car** is 55% of its page. A Slop-style lofted car (S8) would replace it with a few thousand triangles of code. [M]
  - **Bear Scare's wallpapers** are drawn on canvases and uploaded to the GPU in the middle of a walk. A procedural wallpaper shader (T4) removes that work and makes the variety endless. [M; the hitch itself is not measured]
- **The code is already further along than the thread assumes:**
  - Bear Beat has a rich procedural pose layer, and Bowling Bear carries a cut-down copy of it.
  - Trackaholic already has driving assists, culled instanced scenery and a gameplay harness.
  - Sunthesis already has a working WebGPU extended-range HDR presenter.
  - The work is extending and sharing these, not starting from scratch.
- **Quick wins:** ink on Bear Scare and Animal Island, HDR on Bear Beat via Sunthesis's presenter, and leaf ripple on Animal Island's trees. Each is small and self-contained.

## Slop New York: what it is and what's worth taking

It's a 38k-line, 52-module WebGPU-only city: Manhattan built from open data, procedural everything, with walking, driving, cycling and a helicopter. Notes on its techniques:

- **WebGPU or nothing.** `main.js:110` disposes the renderer and shows a message on the WebGL2 fallback, because the crowd needs storage buffers and WebGL2 ran far too slowly. [H] That is the opposite of these games, which must run everywhere a child's tablet does. **Don't copy it.**
- **DPR 1 plus FSR 1 upscaling** (`setPixelRatio(1.0)`). The game renders at CSS pixels and upscales with sharpening. [H]
  - This is the cheapest frame-time lever for fill-bound scenes on a 2× or 3× iPad, and it is portable to WebGL as one full-screen pass.
  - Worth trying in Bear Scare (8 point lights per fragment) and Trackaholic. [M]
- **Batching per material** (`batching.js`). It merges static parts into one mesh per material, so a whole set costs one draw per material per pass. It's the same idea as T6, in about 100 lines. [H]
- **Trees with baked attributes** (`trees.js`). Wind weight, AO and crown normals are written into vertex attributes when the geometry is built, so the shader does all the motion. [H]
  - Trackaholic's `kelpSway` with its `kf` attribute already does exactly this. [H]
  - This is the pattern for Animal Island's trees.
- **PersonRig** (`pedestrians.js`). It plants footsteps in world space and solves each leg with two-bone IK. It handles turns, curb steps and weight shifts. [H]
  - None of the bear games does this, and it's the most direct improvement to the bears' feel. See Bear Beat below.
- **Lofted vehicles** (`cars.js`). Bodies are lofted from about 45 cross-sections generated from side and plan spline curves, with a second loft for the glasshouse. [H] No model files. MIT-licensed.
- **Procedural audio at block rate.** All audio is synthesised, and parameters are deliberately set at block rate, not audio rate. [H] These games already synthesise their audio, so the block-rate tip is the only new thing. [M]
- **`DecompressionStream`** for gzipped binary data, and **`markInit`** start-up timings. The second belongs in the benchmark harness.
- **Not useful here:** SSR, GTAO, 256 clustered lights, ragdolls (too violent for toddlers, too much for Bowling Bear), and the instanced skinned crowd (WebGPU-only, and four or eight bears don't need it).

## Platform facts (checked 2026-12-03)

| Question | Finding | Conf. |
|---|---|---|
| WebGPU on iPad and iPhone | Shipped on by default in Safari 26 (Sept 2025) on iOS, iPadOS, macOS Tahoe and visionOS 26. Needs the OS at 26 or later. [web.dev](https://web.dev/blog/webgpu-supported-major-browsers), [Safari 26 notes](https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes), [WebKit bug 299237](https://bugs.webkit.org/show_bug.cgi?id=299237) | H |
| three.js WebGPURenderer and TSL | Usable, and Slop New York proves the scale. APIs still move between releases: post-processing became `RenderPipeline` in r183 (secondary source), and Slop New York pins three to a commit hash. The three.js docs still call WebGL the compatible default. [three.js manual](https://threejs.org/manual/en/webgpurenderer), [utsubo guide](https://www.utsubo.com/blog/webgpu-threejs-migration-guide) | M |
| WebGPU HDR (`toneMapping: {mode:'extended'}`) on Safari | **Works on the iPad Pro: Sunthesis shows real HDR there (tested 2026-12-03).** The web alone was unclear: An Aug 2025 WebKit comment says macOS Safari reported `extended` but didn't display it. Chrome shipped it in 129. Sunthesis already probes `getConfiguration()` and says so on screen when it isn't honoured. [WebKit 272702](https://bugs.webkit.org/show_bug.cgi?id=272702), [Chrome 129](https://developer.chrome.com/blog/new-in-webgpu-129) | H (iPad) |
| WebTransport in Safari | Shipped in Safari 26.4 (March 2026), so Baseline now. Still needs an HTTP/3 server with a valid certificate, so a phone can't host it on the LAN. [webrtc.ventures](https://webrtc.ventures/2026/04/webtransport-is-now-baseline-what-it-means-for-real-time-media/), [caniuse](https://caniuse.com/webtransport) | H |
| KTX2/Basis in a single-file build | three 0.160's transcoder is `basis_transcoder.wasm` (499,935 B) plus `.js` (62,337 B), measured in `toys-src/node_modules`. That's about 750 KB once base64-inlined. KTX2Loader fetches it by path and runs it in workers, so the loader needs patching to take inlined bytes (blob URLs). Possible, but a net loss for any of these five, whose textures are few and already WebP or canvas. | H (sizes), M (patching) |

WebTransport versus `lan.js`: the BFCM pattern (clients → relay → clients, unreliable datagrams) buys low latency across the internet. On a LAN, WebRTC data channels in unreliable mode (`ordered:false, maxRetransmits:0`) already give UDP-like datagrams peer to peer with no server. Adding a relay would add a hop, a server and a certificate, and gain nothing. **Keep lan.js.** The one thing worth taking from the thread is datagrams for state: `lan.js:219` opens a single `{ordered:true}` reliable channel. Trackaholic's state packets (position, quaternion, velocity and so on) therefore queue behind any lost packet on Wi-Fi. Adding a second channel `{ordered:false, maxRetransmits:0}` for car state, while keeping the reliable one for lobby, start and results, is the LAN equivalent of BFCM's datagrams. Effort S, measurable with the two-process LAN test plus induced loss. [H for the channel options; M that it causes visible stutter, which hasn't been measured]

## Matrix (High and Medium only; full matrix with reasons in `matrix.csv`)

| | Trackaholic | Bear Scare | Bowling Bear | Bear Beat | Animal Island |
|---|---|---|---|---|---|
| T3 assist | **High** | – | Med | – | – |
| T4 procedural material | Med | **High** | – | – | Med |
| T6 / S3 merge and batch | – | Med | – | – | Med |
| T7 ink | Med | **High** | Med | Med | **High** |
| T10 / S6 IK, foot planting | – | Med | Med | **High** | – |
| T11 / S4 vertex motion | – | Med | – | – | **High** |
| T12 device bench | **High** | **High** | Med | Med | – |
| T14 HDR | **High** | **High** | Med | **High** | – |
| S1 DPR 1 + upscale | Med | Med | – | – | – |
| S8 lofted car | **High** | – | – | – | – |

## Deep dives (High cells)

### Trackaholic: T3 steering assist toward the racing line
- **Change:** in `stepCar` input handling, on touch only, blend the player's steer toward `botInput`'s steer for the same car, weighted by how far the car is from the line and how hard it's cornering. Cap the blend at about 30%, and fade it out when the player steers firmly against it. Off for keyboard.
- **Gain:** fewer off-road moments for tilt players (27% off-road today). This is the thread's "predict and nudge" idea, applied to driving. [M]
- **Effort and risk:** S. The risk is that it feels like the game steering for you. Keep it weak, and give it a pill ("Help: on/off").
- **Constraints:** none. It's pure JS in the existing loop.
- **Spike:** add the blend and a `--set assistSteer=0.3` knob, then run `node toys-src/trackaholic/test/gameplay.mjs --set assistSteer=0` versus `0.3`. Off-road time, resets and landings give the answer in about ten seconds. The harness already exists, which is why this is rated High.

### Trackaholic: S8 lofted car instead of the 3.1 MB GLB
- **Change:** port Slop New York's `cars.js` lofting (MIT, credited) into a `car-loft.js`, with parameters for wheelbase, roof height and so on. Map Paint 1 and 2, brake lights and wheel nodes to what `car-model.js` provides today.
- **Gain:**
  - The page drops from about 5.8 MB to about 2.7 MB. [M]
  - 8 × 90k triangles become 8 × a few thousand. [M]
  - Each player could get a different body shape.
- **Effort and risk:** L. The look changes from a detailed PBR concept car to a cleaner stylised one. That's a taste call: try it as a third "Racers" option first. `wheels`, suspension and the env-cube paint need re-hooking.
- **Spike:** port only the body loft into a standalone page beside the current car, at the same lighting. Compare triangles, the look, and the gzipped size of the source.

### T14 HDR: Trackaholic, Bear Scare, Bear Beat
- **Change:** take Sunthesis's presenter (`static-assets/toys/sunthesis/index.html`, from :1828) and make it a shared `hdr.js`. Its design suits all three games:
  - The WebGL canvas carries the SDR picture with an HDR boost in alpha.
  - A WebGPU canvas configured `rgba16float` with extended tone mapping copies it and lifts the highlights.
  - With no HDR screen, nothing changes.
  - Each game writes the boost from its emissive or glow terms: headlights, crystals and nitro; candle flames; floor tiles, the mirror ball and rims.
- **Gain:** Trackaholic switches bloom off on touch (`:751`), so iPad and phone lose all glow today. HDR gives it back without a blur pass. Bear Scare and Bear Beat are dark scenes with small bright sources, which is where EDR headroom shows most. [M]
- **Effort and risk:** S per game once the module exists, M for the module.
  - Risk 1: whether Safari actually displays extended range (see the platform table).
  - Risk 2: the per-frame copy from the WebGL canvas into WebGPU at full resolution costs fill on the iPad. Unmeasured.
- **Constraints:** single-file is fine (no extra files). It falls back cleanly where WebGPU isn't available.
- **Spike:** you already have one, Sunthesis. Open it on the iPad Pro and note what it says about HDR. Then wire `hdr.js` into Bear Beat, the simplest of the three, and compare frame time with it on and off using the bench harness below.

### Bear Scare: T4 procedural wallpaper shader
- **Change:**
  - Replace `drawWall` and `drawFloor` (`:134`, `:152`), which make a 512×768 and a 512×512 canvas per theme, with one `onBeforeCompile` patch on the Lambert material.
  - The patch takes `pattern`, `palette` (3–4 colours), `seed` and `grime` uniforms, and adds wainscot and dado banding by height.
  - Damask, stripes and trellis are easy in a shader. Moths and thorny vines are harder: keep them as a small shared atlas, or simplify them.
- **Gain:**
  - No canvas drawing and no texture upload when `buildNode` runs during a walk. That's the thread's "PNG upload blocks the render thread" point, applied to canvases. [M; the hitch isn't measured]
  - Endless seeded variety, and a natural fit for explorer-style parameters.
- **Effort and risk:** M. Matching the hand-drawn charm of the canvas patterns is the risk. Do two patterns in shader and keep the rest as canvas until they earn a switch.
- **Spike:** the bench harness with a scripted walk through 20 junctions, logging frame times around each `buildNode`. If there are no spikes over 2 frames on the iPad, skip this and keep the canvases.

### Ink outline (T7): Bear Scare and Animal Island
- **Change:** a shared `ink.js` with two modes, both built in `spikes/ink-outline.html`.
  - **Screen:** one full-screen pass over colour and depth.
    - Silhouettes come from depth jumps.
    - Creases come from the second difference of 1/depth, which is zero across any flat surface, so walls stay clean.
    - Fixed pixel width, value-noise wobble, optional "boil", and a fade with distance.
    - No normal buffer, so the scene renders once.
  - **Hull:** inverted back-face shells pushed out along the normals in the vertex shader, with constant screen width, a fade and a wobble. Works on r128 unchanged, but doubles draw calls (97 → 184 in the spike) and can't ink the edges of flat walls.
- **Recommendation:**
  - Bear Scare should use Screen: the corridor is planes, and the headless check showed it inks the bear, sconces and props while leaving the wallpaper clean.
  - Animal Island should use Screen as well. Its animals are many overlapping primitives, and a hull would outline every hidden ellipsoid seam, while depth creases only show the outer shape. [M]
  - One problem in Animal Island: it is r128 UMD, so the pass has to be written against r128's `WebGLRenderTarget` and `DepthTexture`. Both exist in r128 [M].
- **Gain:** a storybook look. Clearer shapes in the dark corridor for toddlers. On Animal Island, the primitive animals read as deliberate cartoon, which may answer "less blocky" more cheaply than new models. [L; that's a taste call]
- **Effort and risk:** S per game after the module.
  - Risk 1: one extra full-resolution pass. Pair it with S1 (render at DPR 1) on the iPad.
  - Risk 2: MSAA is lost when rendering to a target in the spike. Use `samples:4` on the target in WebGL2, or SMAA as the thread did.
- **Spike:** done (see below). Next, drop the pass into Bear Scare behind `?ink` and look at it on the iPad.

### Animal Island: T11 + S4 leaf ripple from the tap point
- **Change:**
  - In `appleTree` and `palmTree` (`:352`, `:384`), write a per-vertex `sway` attribute while building each canopy part: 0 at the trunk base, 1 at the canopy edge, as Slop New York and `kelpSway` do.
  - One `onBeforeCompile` patch on the leaf material adds a wave from a uniform `tapPos` and `tapTime`:
    `offset = sway * A * exp(-k·t) * sin(ω·t − |p − tapPos|·c)`
  - Also add a gentle idle breeze. Gate both on `prefers-reduced-motion`.
  - `tapTree` (`:913`) sets the uniforms instead of rotating the group at `:1083`, or as well as.
- **Gain:** the "trees that react to touch" you asked for. The ripple travels out from the finger, which a whole-tree rotation can't do. [M]
- **Effort and risk:** S. The constraint is that canopy parts are spheres made by `ell`, so the attribute must be added per geometry before any merge.
- **Spike:** one apple tree in isolation with the patch, tapped by the existing `smoke.mjs` test, plus a screenshot sequence.

### Bear Beat: S6 paw planting with two-bone IK
- **Change:** after `applyOverlay` (`:424`), for each of the four paws:
  - A contact phase comes from the clip: the paw is planted when its height is under a threshold and its speed is low.
  - While planted, lock its world position and solve the two-bone chain (`FLeg1` → `FLeg2` → ankle, and the hind equivalents) toward it with the pole facing forward.
  - When contact ends, blend back to the clip over about 80 ms.
  - The existing `worldRot` and `aim` helpers do most of the bone mathematics.
- **Gain:** removes paw sliding during travel and turns. The moonwalk depends on a foot that truly stays put while the other slides. The thread called procedural IK the single biggest gain in feel. [M]
- **Effort and risk:** M. Quadruped contact detection on a clip that wasn't authored for it is fiddly. The chest skin already tears if the upper arms leave their cone (`safeUpper`), so clamp the solutions the same way.
- **Constraints:** none. It's CPU work on 4 × 4 chains per frame.
- **Spike:** one bear, Walk plus a turn and the moonwalk, with IK on and off side by side. `tests/harness.mjs` already does pose screenshots. Add paw-world-position traces: planted paws should move less than 1 cm during contact.

### T12 device bench: Trackaholic and Bear Scare
- **Change:** a shared `bench.js`, enabled by `?bench`.
  - It runs a fixed scripted session: a race with 8 bots on a fixed seed, or a walk through 20 seeded junctions.
  - It records frame-time p50, p95 and p99, `renderer.info` draws and triangles, the DPR, and `markInit`-style start-up phases.
  - At the end it shows the numbers on screen as text and a QR code, using `lan.js`'s QR encoder, so a phone or iPad result can be scanned into the Mac Studio without a server.
- **Gain:** answers the open question in both HANDOVERs (real-device frame rate), and gives every later change (ink, HDR, DPR 1) a measured cost. This is the thread's device farm at the scale of one household. [M]
- **Effort and risk:** S–M. Low risk, since it's off unless asked for.
- **Spike:** add it to Bear Scare first (no build step, simplest loop). Run it on the iPad at DPR 1.75 and at DPR 1.

## Shared modules

They should live in `toys-src/shared/`, next to `lan.js`, so that `build.mjs` inlines them for the built games.

| Module | API sketch | Users |
|---|---|---|
| `ink.js` | `const ink = Ink(renderer, {mode:'screen'\|'hull', width, wobble, fade, boil, color})`; `ink.render(scene, camera)` replaces `renderer.render`; `ink.params` exposes ranges for explorer controls | Bear Scare, Animal Island, then Bowling Bear and Bear Beat |
| `hdr.js` | `HDR.attach(glCanvas, {max:4})` → `{active, setBoostFrom(material)}`. Factored out of Sunthesis | Trackaholic, Bear Scare, Bear Beat, Sunthesis itself |
| `sway.js` | `sway.patch(material, {attr:'sway', breeze, amp})`; `sway.poke(material, worldPos)`; `sway.weights(geometry, fn)` to bake the attribute | Animal Island, Bear Scare cobwebs, Trackaholic (fold `kelpSway` in) |
| `bear-rig.js` | `BearRig(gltf)` → `{clone(), overlay(pose,w), plantPaws(groundFn, dt), lean(v)}` together with `bear-model.js` | Bear Beat, Bowling Bear (removes the copied `BearDance`), Trackaholic bears, Bear Scare's `GlbBear` |
| `bench.js` | `Bench(renderer, script).run()` → result object, shown as text and QR | all five |

The catch is that Bear Scare, Bear Beat and Animal Island don't go through `build.mjs`:

- **Bear Scare** should move onto it anyway: wiring in the real bear means inlining `bear-model.js`, which is what the build already does for Trackaholic.
- **Bear Beat** moving onto it would also retire its Python `build.py`.
- **Animal Island** (r128 UMD, no build by rule) gets a pasted copy with a version comment (`// shared/ink.js v1`) instead.

## Roadmap, quick wins first

1. **Check HDR on the iPad with Sunthesis** (minutes). It decides whether step 4 is worth doing.
2. **`bench.js` in Bear Scare**, run on the iPad (S). It gives a baseline for everything after it.
3. **Ink in Bear Scare behind `?ink`** (S, from the spike). Look at it on the iPad, and try DPR 1 with it.
4. **`hdr.js` from Sunthesis into Bear Beat** (S–M), then Bear Scare candles and Trackaholic on touch.
5. **Animal Island leaf ripple** (S), then its ink (S, r128 port).
6. **Trackaholic steering assist**, measured with `gameplay.mjs` (S). Also an unreliable second data channel for car state in `lan.js` (S).
7. **`bear-rig.js` with paw planting**, Bear Beat first, then Bowling Bear (M). Wire Bear Scare's `GlbBear` through it.
8. **Bear Scare procedural wallpaper**, only if the bench shows hitches at `buildNode` (M).
9. **Trackaholic lofted car** as a third "Racers" option (L).

Not recommended: WebGPURenderer ports, Rapier, virtual shadow maps, KTX2, WebTransport, a WebGPU-only build.

## Spike: `spikes/ink-outline.html`

- **What it is:** a standalone page (three r160 from jsDelivr, as Bear Scare loads it) showing a Bear Scare-like corridor with a primitive bear.
- **Controls:** Off, Hull and Screen modes; sliders for width, wobble, fade distance and boil; on-screen p50 and p95 frame times and the draw count.
- **Checked headlessly** in Chromium with SwiftShader, loading three from `toys-src/node_modules`:
  - All three modes render with no errors.
  - Draws: Off 97, Hull 184, Screen 90 (plus one pass).
  - SwiftShader timings say nothing about the iPad. Run it there for real numbers.
- **Seen in screenshots:**
  - Screen mode inks the bear, sconces and props with an uneven line and leaves the walls clean.
  - The crease threshold doesn't ink the wall–floor junction, which may be fine for the look.
  - Hull mode gives a thinner, even line and leaves the walls un-inked as expected.
- **Not done:** MSAA or SMAA in screen mode, the iPad, and the real bear model.
