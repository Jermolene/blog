# Inventory: the shortlist, plus Slop New York

Surveyed 2026-12-03 from the repo at `b2e3693`. Line numbers are in the source each entry names. Where a fact was not checked, it says so.

## Where things live

| Project | Source (edit here) | Published | Build |
|---|---|---|---|
| Trackaholic | `toys-src/trackaholic/src/index.html` (1946 lines) + `car-model.js` | `static-assets/games/trackaholic/index.html` (5.8 MB) | `node build.mjs trackaholic` in `toys-src` (esbuild inlines three 0.160, InstancedMesh2, lan.js, car and bear models) |
| Bear Scare | `static-assets/games/bear-scare/index.html` (edited in place; notes in `toys-src/bear-scare/HANDOVER.md`) | same (70 KB) | none; three r160 from jsDelivr |
| Bowling Bear | `toys-src/bowling-bear/src/index.html` + `bear-model.js` (679 KB base64 GLB) | `static-assets/games/bowling-bear/index.html` (1.67 MB) | `toys-src/build.mjs`. `CLAUDE.md` there still describes the older claude.ai `tools/build.py` flow |
| Bear Beat | `toys-src/bear-beat/index.html` | `static-assets/toys/bear-beat/index.html` (93 KB) | `tools/build.py` (Python) makes `bear.json` and a standalone file; three r160 from jsDelivr |
| Animal Island | `static-assets/games/animal-island/index.html` (edited in place; rules in `toys-src/animal-island/CLAUDE.md`) | same (60 KB) | none; three **r128** UMD from cdnjs, pinned by its rules |
| Slop New York (reference) | github.com/mrdoob/slop-newyork, `a5fa3e2` (30 Nov 2026), MIT | mrdoob.github.io/slop-newyork | none; ES modules, three.js pinned to a commit hash on jsDelivr |

## Survey

### Trackaholic
- **Renderer:** WebGL, three 0.160 bundled. `WebGLRenderer` at :648, DPR capped at 1.6 on touch and 2 on desktop, MSAA off on high-DPR touch screens. ACES tone mapping.
- **Shading:** `MeshStandardMaterial` throughout, plus one `MeshPhysicalMaterial` (car glass). Eight `onBeforeCompile` patches: the dye, `glowByInstance`, and `kelpSway` at :1097, which bends strips by a baked `kf` attribute.
- **Shadows:** one sun `DirectionalLight` with PCFSoft. The map is 1024 on touch and 2048 on desktop, over a 76 m box (:657–658).
- **Post:** `UnrealBloomPass`, **desktop only** (:751: `if(!IS_TOUCH…)`). Touch devices get no glow pass.
- **Assets:** car 3.1 MB (gltf-transform: about 90k triangles, 1024 px WebP, quantised). Bear 0.7 MB, shared with Bowling Bear. Everything else is procedural: canvas textures (`canvasTex`), a heightfield terrain and a Catmull-Rom track. An env cube (256 px half-float) is captured from the landscape.
- **Scenery:** `inst()` (:1000) feeds `InstancedMesh2`, which does BVH culling and LOD. There is a Rich/Light scenery switch (`trackaholic.scenery`). About 7 draw calls of scenery.
- **Physics:** its own rigid-body car with raycast struts and Pacejka-like tyres at 120 Hz (`stepCar` :468).
- **Assists already present:** automatic throttle that slows for the corner ahead (`assist:1.05` :429, `autoGas` :1555), and in-air orientation to match the ground. `test/gameplay.mjs` scores off-road time, flips and landings against `baseline.json`.
- **Animation:** wheel nodes are posed by code. Bear racers use the gait clip nearest the speed, posed at the car root, so the bear leans with the body.
- **Networking:** LAN WebRTC through `shared/lan.js`, with QR signalling and the host as hub.
- **Devices:** phones (tilt steering), iPad, desktop.
- **Known gaps** (from its HANDOVER): real iPad/iPhone frame rate with 8 cars has not been verified.

### Bear Scare
- **Renderer:** WebGL, three r160 via importmap. DPR capped at 1.75 (:95). FogExp2.
- **Shading:** `MeshLambertMaterial` and `MeshBasicMaterial` only.
- **Lighting:** a fixed pool of 8 `PointLight`s reassigned to the nearest sconces every 0.2 s. No shadow maps.
- **Assets:** none. Wallpaper and floor are **canvas textures drawn per corridor theme**: `makeTheme` :186 calls `drawWall` :134 (512×768) and `drawFloor` :152 (512×512). Nine palettes × patterns.
- **Geometry:** `buildNode` :246 builds a corridor, a junction and two stubs from many small meshes. Three nodes are kept alive.
- **Animation:** `ProcBear` :341 is a primitive stand-in bear. `GlbBear` :372 exists but `CONFIG.BEAR_GLB` is `''` (:79), so the real bear is not wired in yet.
- **Secondary motion:** threads sway as whole objects (`addStrand` :197 → `sways`). Candles flicker by changing light intensity.
- **Audio:** all synthesised (WebAudio).
- **Devices:** landscape iPad.
- **Known gaps** (from its HANDOVER): not tested on a real iPad (8 point lights at DPR 1.75); no quality fallback yet.

### Bowling Bear
- **Renderer:** WebGL, three 0.160 bundled. Canvas textures for maple boards, approach, ground and sign (`woodBoards` :1361).
- **Physics:** two simulations. The networked lane runs its own sim at 240 Hz (main loop :1265). The table game uses cannon-es (`initTable` :1294), with compound-cylinder pins and a hook force in `preStep`.
- **Animation:** the WildMesh bear (12 clips kept, meshopt, 512 px WebP), root motion stripped. **`BearDance` (:721) is a cut-down copy of Bear Beat's pose overlay**, including `aim()`, `pyr()` and `worldRot()`. Procedural hop and lean at :1044. No foot planting.
- **AI:** `aiPlan` :2039 aims at the pocket or the centroid of the standing pins, with Gaussian noise.
- **Camera:** overhead by default, with an optional ball-follow chase.
- **Networking:** LAN WebRTC via `shared/lan.js`.
- **Devices:** iPad flat on a table (4 corners) or phone (2 ends).

### Bear Beat
- **Renderer:** WebGL, three r160 via importmap. DPR capped at 2 (:203), MSAA, ACES, soft shadows.
- **Bears:** four `SkeletonUtils.clone`s (`makeBear` :289), each with its own mixer. Coats are recoloured by a shader patch.
- **Animation:** the most developed procedural layer in the repo. `applyOverlay` :424 layers spine, head, arms, hind legs, pelvis and tail onto a base clip. Layers are blended by hand. `measureAndStrip` :350 handles root motion. Ten routines. **No foot planting:** travel, turns and the moonwalk move the root while the paws follow the clip.
- **Lighting:** 14×14 instanced floor tiles with emissive colour per instance (`paintFloor` :247), a mirror ball, a key spot and two rim lights pulsing on the beat.
- **Audio:** mic, song or demo input, with beat tracking (onset flux, autocorrelation tempo, DP beat tracker).
- **Build:** `tools/build.py` is Python, which conflicts with the "no Python" preference.

### Animal Island
- **Renderer:** WebGL, three **r128** UMD from cdnjs, pinned by `CLAUDE.md`. DPR capped at 2 (:248). 2048 shadow map plus a hemisphere light.
- **Models:** all animals are procedural primitives: `ell` :282 (scaled spheres), `seg` :284 (tapered limbs), `chain` :293. The cow hide is a canvas texture.
- **Trees:** `appleTree` :352 and `palmTree` :384. Tapping one (`tapTree` :913) **rotates the whole tree group** with a damped sine (:1083–1088), drops leaves and fruit, and releases a bird.
- **Audience:** ages 1–4. `prefers-reduced-motion` is respected.
- **Tests:** `tests/smoke.mjs` taps every animal and tree.

### Slop New York (mrdoob), for reference
- **Size:** 52 ES modules, about 38k lines, 3.4 MB of JS including gzipped binary geodata. Multi-file. No model or image assets found.
- **Renderer:** WebGPURenderer + TSL, three pinned to a commit. **It refuses to run on the WebGL2 fallback** (`main.js:110`): the crowd reads poses from a storage buffer, and WebGL2 ran "at a fraction of the frame rate".
- **Render settings:** `setPixelRatio(1.0)` with FSR 1 upscaling, reversed depth, MSAA (off on Firefox), clustered lighting (256 lights), SSR, GTAO, bloom, filmic tone mapping.
- **Materials:** procedural TSL (`tsl-materials.js`, 3853 lines). Facades have interior-mapped rooms with drapes, and distant lit windows merge into 1–2 px clusters.
- **Batching:** `batching.js` merges static parts into one mesh per material, so a whole set costs one draw per material per pass.
- **Trees:** three geometry LODs, regrouped by spatial cell. Crown normals, AO and **wind weights are baked into vertex attributes**. A procedural leaf atlas.
- **People:** one instanced skinned draw per crowd level, with 15-bone poses in a storage buffer. `PersonRig` **plants footsteps in world space with two-bone leg IK** and handles turns, curb steps and weight shifts. `ragdoll.js` is a position-based-dynamics ragdoll with 17 joints.
- **Vehicles:** cars and buses are **lofted from about 45 spline cross-sections** (`cars.js`), so there are no model files. Planar rigid-body vehicle contacts.
- **Audio:** procedural, with parameters set at block rate on purpose (`audio-synthesis.js` header).
- **Data:** gzipped binary blobs unpacked with `DecompressionStream`. Start-up phases are timed and logged (`markInit`).
