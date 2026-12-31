# Scratching Post — handover

Endless squash-and-stretch cartoon: animals take turns scratching their backs on a tree in a wood, in the manner of trail-camera footage. One self-contained `index.html`, plain canvas 2D, no libraries, no build step. Built in a claude.ai chat in December 2026.

The published file is `static-assets/toys/scratching-post/index.html`, edited in place.

## What it does

- Front animal scratches on the near tree; up to five smaller ones scratch on far trees (three on a phone). When the front one leaves, the next from the back walks round and takes its place. Header shows "X, then Y".
- 21 species on one rig: bear, badger, cat, dog, fox, hare, lizard, otter, boar, raccoon, hedgehog, tiger, squirrel, panda, crocodile, dinosaur (biped T. rex), turtle (rigid shell, can hide), hippo, giraffe (long neck), camel (two humps), mouse.
- Actions: `rub big bliss shimmy reach paddle fling hug sit recline stare`, turtle-only `hide`, and the cycle `exit → away → enter → sniff → rise → rub`.
- Drag the front animal up and down to scratch it yourself.
- The Beasts tray starts with a row of places: In front, then one Behind for each far tree, with Add another and Remove. Pick a place, then a beast. "Anyone" in a place behind lets newcomers wander through it. Tapping an animal in the wood opens the tray at its place.
- UI bar: Beasts (places and thumbnails), Randomise, Explore (3×3: current + 8 mutations, alternate cells switch species; tap to adopt, keys 1–9), Parameters (sliders + Reset sliders), Sound (Web Audio: breeze, bark rasp following rub speed, birds), Pause/Play.
- Sliders: itch, gusto, squash and stretch, looseness, heft, lankiness, head, ears, snout, tail, time of day (dawn → day → autumn dusk → greyscale night-vision with glowing eyes).
- State saved to `localStorage['scratching-post-2']` (front species + slider values) and `localStorage['scratching-post-far']` (the places behind, in order: a species, or null for anyone).

Keep these: randomise, reset, and an 8-way explorer of parameter space (modelled on Spotty Sphericle on jermolene.com).

## Code map (`index.html`, one script block)

| Section (search for the comment) | Contents |
|---|---|
| `parameters` | `DEF` slider table `[label,min,max,default]`, `defaults/randomP/mutate/other` |
| `the beasts` | `BASE` + `BEASTS{}` species table. Lengths in world units; head features are fractions of head radius `R`. Key fields documented in the comment above `BASE`. Feature flags: `biped shell hump nl/nb/qn (neck) spike back(hedgehog) bump(eye bumps) gape peg tusk teeth horn tuft whisk mark(tabby/spots/patch/badger/mask/panda/giraffe) toes snoot` |
| `light` | `PAL` 4-stop palettes; `palette(l)` returns colours plus `tone(hex,shade)` which grades any species colour for the time of day (night = desaturated) |
| `cel drawing` | `smooth()` Catmull-Rom with radii, `tube()` capsule chain into a Path2D, `cel()` = ink union then fill (this is how outlines stay clean at joints). `wave()` hold-and-whip timing, `antic()` anticipation/overshoot easing |
| `class Beast` | `target(dt)`: per-action pose targets (big `switch` on `this.act`). `step(dt)`: springs every pose channel to its target, then builds spine, neck, head position, limb IK, tail chain. Squash: `ln` channel with volume preservation (`width = ln^-0.85`), head has its own `hs` squash driven by acceleration. Ears/whiskers lag via `drag`. `draw()` → tail, far limbs, torso (+belly, markings, shell, humps), near limbs, `head()` (fake-3D sphere projection via `pt()`/`sph()`; yaw/pitch/roll) |
| `the wood` | `build()` paints static back/front layers to offscreen canvases (rebuilt on resize or light change); `tree()` draws a trunk that bows under the rubbing animal (`Beast.face(y)`) |
| `main loop` | `SPOTS` are the far trees; `place()` gives them to `pals`, and any pal without a tree (`at`) on a narrow screen waits unseen. `join()` adds a pal, `settle()` changes one at once. A chosen pal is `fixed`: it only leaves its tree to go to the front, and the one it replaces comes back to its place (`heir`), so the cast stays the same. `sim()` steps all the animals, tree sway, debris (`bits`: hair, bark, leaves, dust puffs); `draw()`; queue wiring (`due`, `mover`, `nextUp`, `onexit/onenter`) |
| `8-way explorer`, `controls`, `sound` | as named. Thumbnails: `thumbs()` poses each species with the real rig once, on first opening the tray |

Coordinates: world units, y up, trunk face at x=0, ground y=0; `V.s` maps to screen. Sim runs at a fixed ~120 Hz substep inside `advance()`.

Style note: the code is dense (short names, long lines) because it was written fast in chat. Worth a readability pass before big changes, splitting `index.html` into `beasts.js` / `rig.js` / `scene.js` is reasonable if it stays a static page.

## Testing

`node tools/snap.mjs` renders a still of every species plus a 5-minute NaN soak; `node tools/snap.mjs turtle hide recline` renders chosen actions. The `#test` URL hash exposes `window.T` (`pick, go, step, advance, draw, set, next, setPause, explore, NAMES, bear, pal`). Look at the PNGs — most regressions are visual (limbs through trunk, seams, marks escaping the body).

Last soak: no NaNs over 7 simulated minutes, ~5 ms per frame (sim + draw) in headless Chromium.

`node tools/cast.mjs` checks the places behind: choosing, adding, removing, taking turns, reloading and narrow screens.

## Known gaps / next steps

- Never watched on a real phone or iPad; timing, tap targets and frame rate there unverified. Sound has not been listened to (rasp level is a guess).
- Front-on views (`cos(turn)` near 1) are the weakest: some marking patterns and the crocodile/dino teeth are hidden rather than drawn front-on.
- Turtle shell is a separate rigid dome; the body can still squash under it a little oddly in `big` at high Squash.
- Explore cells use daylight only for their backdrop gradient; thumbnails are always drawn at mid-morning light.
- Candidate additions: more biped/odd-anatomy species (triceratops/stegosaurus fit the quadruped rig), video/GIF export, a "night camera" timestamp overlay to push the trail-cam look.

## Conventions

- Single static page, opens from `file://`. No network fetches, no CDNs except the Google Font (Londrina Solid) which degrades to Arial Narrow.
- British spelling in UI text. Respect `prefers-reduced-motion` (starts paused).
- Title stays "Scratching Post" (distinctive word first, for browser tabs).
