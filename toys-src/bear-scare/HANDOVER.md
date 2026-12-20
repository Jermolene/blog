# Bear Scare — handover

Toddler "scary" game for iPad in landscape. Single self-contained `index.html` (three.js r160 via jsdelivr importmap; Creepster + Fredoka from Google Fonts). No build step.
Published artifact: https://claude.ai/artifact/JPvozBLVMYwuvMqR1kVTyK

## Concept
Third-person camera behind the bear, haunted-house corridors each ending in a T junction. Tap left 45% / right 45% of the screen (middle 10% ignored, taps ignored while walking). Bear walks to the junction, arcs round the corner, walks the new corridor, stops 3m before the next T. Endless, procedural. Generic haunted house, not Halloween.

## What exists
- **World**: corridor W=3.2, H=3.4, length 11–14m; side stubs 6.5m fading into fog. `buildNode()` builds corridor + junction + both stubs. Only 3 nodes kept (keeps same-direction loops from overlapping). The chosen stub is replaced by the next full corridor, inheriting the stub's theme.
- **Themes**: per-corridor canvas wallpaper (damask, stripes, eye trellis, thorny vines, moths, medallions × 9 palettes) with grime, panelled wainscot, carpet-runner floor. Two stubs at a T always differ.
- **Set dressing**: brass candle sconces with flicker + glow sprites, cobwebs, swaying threads (some with a tiny spider), corner webs, a portrait at each T with 3D eyes tracking the camera.
- **Lighting**: fixed pool of 8 PointLights reassigned to the nearest sconces every 0.2s — don't add lights at runtime (light-count change recompiles shaders). Warm bear-follow light, dim hemisphere, FogExp2.
- **Movement**: path of line + quarter-arc segments, `at(s)` gives position/tangent. Camera follows the same path `CAM_BACK`=3.2m behind the bear, so it never clips walls.
- **Events**: s-keyed timeline (`planEvents`); `pause()`/`resume()` counter stops walking.
  - Jump scares (~28% from turn 3, never twice running): monster / ghost / witch / bat swarm lunge at camera, flash, shake, "boing" retreat.
  - Quake (~14%): shake, light flicker, dust, rumble, moan.
  - Honey pot (~32%): collected with a hop, HUD counter.
  - Ambient: spider on thread, bats, ghost through walls, witch crossing the T, scurrying spiders.
  - Idle at T: witch, glowing eyes in a stub, spider, bats or ghost across the T, moan.
- **Audio**: all synthesised WebAudio (reverb, compressor, drone + wind ambience). `CONFIG.SAMPLES[name]` overrides with recorded files; on desktop, dropping files named e.g. `moan1.m4a` also works.
- **Bear**: `ProcBear` is a primitive-shape stand-in (walk/idle/scared/happy/head look). `GlbBear` wraps a GLTF: normalises height to `BEAR_H`=1.3, picks clips by regex (`/walk|run/`, `/idle|stand/`, `/jump|scare|fear/`, `/happy|cheer|dance/`), crossfades. Footsteps via `onStep()` from walk phase.
- **Debug**: arrows / A,D turn, R reset, M mute, keys 1–9,0 trigger each event; `window.__ts` time multiplier; `window.__bs` exposes hooks for scripted testing.

## First task: wire in the real bear
**Done 2026-12-03**: see "The real bear" below.
1. Use the same animated bear GLB as Bowling Bear / Bear Beat. Set `CONFIG.BEAR_GLB` to a relative path (e.g. `bear.glb` beside `index.html`). Check clip names against the `GlbBear` regexes and fix the mapping; fix facing (`BEAR_YAW`) so it walks away from the camera; check scale and feet on the floor.
2. `GlbBear` lacks head-look and a strong "scared" pose: use its jump clip if present, otherwise layer a procedural hop + shiver (and a head-bone turn back towards the camera if the rig has a head bone).
3. Keep footstep sync working with the walk clip's cadence.
4. GLB materials are probably MeshStandardMaterial — check it reads well in the dark under the bear light; prewarm its shaders like the creatures.

## Then, roughly in order
- Real-iPad test: frame rate with 8 point lights at DPR 1.75, audio unlock on first tap, no double-tap zoom. Add a quality fallback (DPR 1, fewer lights) if needed.
- Jeremy will record his own sounds: make a `sounds/` folder of files named by `CONFIG.SAMPLES` keys easy to drop in, loaded relatively.
- Tune scare/honey frequencies with him. Keep it toddler-scary: mostly moving creepies, occasional jumps, nothing nasty.
- Bear and creatures currently pass through each other; consider the bear reacting to nearby ambient creatures (e.g. looking at the spider).

## Constraints
Must stay publishable as a claude.ai artifact single page: CDN scripts only from jsdelivr / unpkg / cdnjs, Google Fonts; assets as relative files beside `index.html` or `data:` URIs (other hosts are blocked by the artifact CSP). Free fonts only.

## Ink outline (2026-12-03)
- On by default at 2 device pixels, chosen after an iPad test. `?ink=2.5` sets another width; `?ink=0` (or `off`) renders without it, exactly as before.
- `?stats` shows fps and median / 95th-percentile frame times in the bottom-left corner.
- `INK` (just after `resize()`): the scene renders to a 4× multisampled half-float target with a depth texture, then one full-screen pass inks silhouettes (depth jumps) and creases (second difference of 1/depth, zero on flat walls, so wallpaper stays clean). Uneven width from value noise, boiling 6 times a second, fading out between 6.5 and 13 m.
- Webs, glows and anything else with `depthWrite:false` aren't inked.
- Checked headless (SwiftShader) and on the iPad: looks and runs well.
- Spike and reasoning: `analysis/spikes/ink-outline.html`, `analysis/REPORT.md`.

## The real bear (2026-12-03)
- The WildMesh bear ("Realistic Animated Bear 3D Model", CC BY 4.0, credited at the foot of the start screen) is `bear-model.js` beside `index.html`: a copy of `toys-src/bowling-bear/src/bear-model.js` (base64 GLB, 12 clips, meshopt, WebP), loaded as a classic script so the page still works opened from disk. The service worker precaches it with the rest of the folder. If Bowling Bear's model changes, copy it again.
- `GlbBear` faces the model along +z from its head and pelvis bones, scales it to `BEAR_LEN` = 1.7 m nose to tail, and strips the root motion after measuring each clip's natural speed. While walking it plays whichever of Walk, Trot and Run is nearest the bear's speed, at the rate that keeps the paws from sliding, with two footsteps per stride.
- Idle is Stand_Breathing_01. `scared()` plays CanonBall once, then shivers with the head turning back and forth. `happy()` is a procedural double hop. `look()` turns the neck and head bones (30/30/40%) on top of the clip, restoring them before each mixer update, because the mixer skips writing unchanged values.
- `ProcBear` stays as the fallback until the model has parsed. `CONFIG.BEAR_GLB` and dropping a `.glb` on the page still work, with the meshopt decoder.
- Checked headless: walk, wait at a T, jump scare, turn; no errors. Not yet seen on the iPad. The ink pass draws some crease lines across the bear's back, which may want a higher crease threshold.

## Other animals (2026-12-20)

The start screen offers the five WildMesh animals besides the bear (see `toys-src/animals/CLAUDE.md`). `GlbBear` finds bones with `AnimalKit.rig`. It measures an animal's on-the-spot walk from its feet. It fakes the fright jump with a hop, and the wolf, which has no idle, stands still in its walk and howls when it finds honey. The credit names the chosen animal.
