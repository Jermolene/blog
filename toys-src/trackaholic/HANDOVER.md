# Trackaholic (formerly Glimmerway)

Replaces Fall Line (the snowboard game). Fall Line was hard to play, and it had bugs: you could ride under the mountain, and trees floated.

Trackaholic is a car race through a magical dusk valley, played alone against bots or with phones joining over the same Wi-Fi. It is published at `jermolene.com/games/trackaholic/` as a single self-contained HTML file, built from `toys-src/trackaholic/src/` by `node build.mjs trackaholic` (in `toys-src`): edit the source there, not the published file. The build inlines the car model, three.js 0.160 (bundled from `node_modules` by esbuild), qrcode-generator, jsQR and the shared LAN code, `toys-src/shared/lan.js`; see `toys-src/README.md`.

Renamed from Glimmerway on 2026-10-30. Settings are stored under `trackaholic.*`, so old local settings and best times reset. The data channel is `trackaholic`; codes start `TA4` (see Network), so devices must all run the same version.

## Car model

- “Car Concept” by Eric Chadwick / Darmstadt Graphics Group, from the Khronos glTF-Sample-Assets.
- Licence: CC BY 4.0, derived from a CC0 Sketchfab model by Unity Fan. The licence excludes the Khronos logos.
- Processed with gltf-transform:
  - removed the Khronos logo textures (licence plate, tyre sidewalls) and the hidden interior parts;
  - simplified to about 90k triangles;
  - converted textures to WebP at 1024 px;
  - quantised the geometry.
- Result: 3.1 MB.
- At runtime:
  - Paint 1 is set to the player colour, and Paint 2 / Interior 3 to a dark accent.
  - Transmission glass is replaced with transparent clearcoat glass.
  - Brake lights are emissive when braking.
  - Wheel nodes are steered, spun and moved with the suspension.
- The rejected alternative: the three.js `ferrari.glb`, whose licence couldn't be verified and which carries a real brand.
- Credit line is on the title screen.

## Why the old bugs can't recur

- The track is a closed Catmull-Rom loop through control points in angular order, so it never self-intersects. It is sampled every 2 m and has banking.
- The terrain is one heightfield. Physics samples the same triangles the renderer draws.
- On the road, physics ground = max(terrain, road plane).
- All props are placed at `terrainH(x,z)`.
- A hard clamp lifts any car whose centre of mass ends up under the ground.

## Hosting

Trackaholic isn't meant to be projected: the players gather round, each looking at their own device, and the host is one of them. So by default the host drives too (2026-10-30):
- The lobby has a "Drive on this device" switch (stored as `trackaholic.hostdrive`, on unless `'0'`) and a name field (shared with `trackaholic.name`). `HOST.me()` makes the host's entrant, id `host`, in the first colour no guest has; guests joining later skip that colour, so it doesn't change.
- The host enters the race first and is its local car (`meId: 'host'`), with the HUD, the touch pad and the chase camera; `relay()` sends its state with the bots'. The checks that picked the overview camera and leaderboard ask whether this device is driving (`!G.me`), not whether it's the host.
- While driving, the host's Join code and End race buttons sit in a column under the place counter (`body.drivebar #tvBar`), clear of Back on track, the minimap and the pad. A solo race shows End race there too (Escape also ends it on a keyboard): an installed app on a phone has no other way out of a race.
- Switched off, the host watches as before, with the overview cutting between cars; Start is then disabled until there's a guest or a bot.
- The wording no longer mentions a big screen: phones hold their reply up to the host's camera.

## Physics

- Rigid body: 1250 kg.
- Four raycast struts, with springs, bump/rebound damping, bump stops and anti-roll bars.
- Tyres:
  - lateral force from slip angle on a Pacejka-like curve;
  - AWD drive (175 kW) and brakes;
  - a friction circle per wheel, scaled by load;
  - grass has lower grip and extra drag.
- Aero drag and downforce. Body corners collide with the ground.
- Auto-reset when flipped or lost.
- Manual reset: the R key, or the “Back on track” button.
- Simulation runs at 120 Hz.
- Phone controls: throttle is automatic; see Tilt, drift and nitro below for steering, braking and the nitro.

## Tilt, drift and nitro (2026-10-30)

- **Tilt steering** is the default wherever it's available (`TILT_ABLE`: a touch screen and `DeviceMotionEvent`). `onMotion` keeps the angle of gravity in the plane of the screen, `atan2(g.x, g.y)` from `accelerationIncludingGravity`; `tiltSteer` measures it from `tilt.zero`, taken when the countdown starts and again at Go, and snapped to the nearest quarter turn (2026-11-02: a player who held the iPad tipped as the countdown began had a car that pulled to one side all race, so level is now always straight ahead). Turning the device like a wheel is a rotation about the screen's normal, so this works in portrait or landscape and however far the device leans back, and iOS and Android reporting gravity with opposite signs (a half turn) cancels out. Full lock at 28°, a 1.5° dead zone, smoothed. Turning the device between portrait and landscape is itself a quarter turn about that axis, so when the screen rotates (`screen.orientation` change, `orientationchange`, or the viewport flipping between portrait and landscape) `tiltRotated()` holds the steering centred for 0.6 s and measures from its new quarter turn; and a reading beyond 65° for 0.8 s of real time (a turned device with its screen locked) re-centres on exactly where it's held, unsnapped. Below 2.5 m/s² in the screen's plane (lying nearly flat) the last angle is kept.
- iOS needs permission: `askTilt()` calls `DeviceMotionEvent.requestPermission()` from the taps that start or join a race (Race, Join, the host's Start) and from the Steering pill. Refused, it falls back to drag. The pad only switches to tilt (`#pad.tilt`) once a reading has arrived (`tilt.ok`), so a device without the sensor keeps the drag controls.
- The "Steering: Tilt / Drag" pill sits beside Sound on touch devices; the choice is stored as `trackaholic.steer`.
- **Controls with tilt:** holding the left half of the screen (`#tiltL`) brakes, and in a bend at speed drifts; holding the right half (`#tiltR`) fires the nitro. With drag steering, the brake button drifts too, and a Nitro button sits above it. Keyboard: Space drifts, Shift or N for nitro.
- **Drift** (`inp.drift`, sent only when braking while steering more than a quarter lock above 9 m/s): the brake drops to a quarter, the throttle stays on and the rear tyres' grip falls to 0.62 of the fronts', so the back steps out; the existing skid smoke and squeal follow. Holding it when stopped still reverses.
- **Nitro** (`inp.nitro`): `c.nitro` is a tank from 0 to 1, full at the start, drained in 2.6 s while boosting and refilled in 9 s, faster (an extra 1 per 2.5 s) while drifting. Boosting gives 75% more power and 35% more maximum drive force, widens the chase camera by 10° and adds wind noise. The meter (`#hNitro`) is a labelled bar under the lap counter, turning rose when nearly empty.
- **No zooming** (2026-11-02): iOS ignores `user-scalable=no`, and a player pinched the screen mid-race. `html,body` have `touch-action: pan-x pan-y`, and `gesturestart`/`gesturechange` and two-finger `touchmove` are cancelled. `holdArea` counts fingers, so lifting one of two on the same area doesn't let go of it.
- Bots never send `drift` or `nitro`, so they drive as before. Neither is in the network packet: other devices see a drifting or boosting car only through how it moves.

## Gameplay test and handling (2026-10-30)

`toys-src/trackaholic/test/gameplay.mjs` drives single cars round six fixed tracks for 150 s each through the game's own physics (`stepCar`), headless and without rendering (`?norender`), in about ten seconds. It needs only Playwright from `toys-src` (`cd toys-src && npm install`); the toy's CDN libraries are cached in `test/.cache` (not committed) on the first run, so later runs don't need the network.

- Drivers: the game's bot, as a reference, and a model person steering by tilt, by drag and by keyboard. The person corrects by feel (device angle or thumb offset in proportion to the angle to a point on the road ahead), with a 0.2 s reaction delay, a lagging hand and a tremor, through the game's own `tiltCurve` and `autoGas`; brakes by eye, entering corners about 10% too fast; the tilt driver uses the nitro on straights. Random numbers are seeded, so runs repeat exactly.
- Measures: distance covered, lap time, time off the road, flips, resets (and how many were for being lost), jumps and how many landed on their wheels, spins, and how hard the steering works. The header of the script defines each.
- `node toys-src/trackaholic/test/gameplay.mjs` compares with the committed `test/baseline.json` and marks each change ✓ or ✗; `--save` makes the current results the baseline; `--detail` shows each track; `--set key=value` (repeatable, eg `--set tip.k=0`, `--set mu=1.3`) tries other values of `CAR`'s settings without editing the toy. After changing the physics or the controls, run it, and save a new baseline when the change is committed.
- `window.GW` exposes what it needs: `rebuildCourse`, `newCar`, `placeCar`, `stepCar`, `botInput`, `trackQuery`, `tiltCurve`, `autoGas`, `CAR`, `HZ`, `HALF_W`. It waits for the car model before starting, since the model sets the wheels' positions and size.

What it found, and what changed (all in `CAR`, which documents each setting):
- Cars that went far from the road (more than 30 m) got a `NaN` road position from `trackQuery`, which then dropped the nearby search but kept its best distance; their progress went `NaN` and they were never reset as lost. Fixed.
- Coming into a corner faster than it could take, the car ran wide off the road (the front tyres were saturated, so more lock did nothing), and on touch screens, where the throttle is automatic, the player couldn't lift off. Off the road it rolled over easily on the hillsides, and jumps often ended on the roof.
- Changes: more grip (`mu` 1.18 → 1.45, `muGrass` 0.78 → 0.95); on touch screens the automatic throttle also slows for the corner ahead (`assist` 1.05: it aims for 1.05 times the corner speed the bots use, looking as far ahead as the car needs to brake); in the air the car is turned to match the ground below and its rolling and pitching damped (`air`), so it flies and lands on its wheels; and a car tipped past 20° on the ground is pushed back upright (`tip`). Keyboard players keep their own throttle. Tried and not kept: easing the automatic throttle on full lock, more steering lock at speed, stronger air and tip settings (no consistent gain).
- Results, before → after, summed over the six tracks:

  | driver | off the road | flips | resets | jumps landed |
  |---|---|---|---|---|
  | tilt | 52% → 27% | 18 → 3 | 23 → 6 | 65% → 82% |
  | drag | 24% → 6% | 7 → 1 | 8 → 0 | 68% → 87% |
  | keys | 48% → 24% | 21 → 1 | 26 → 7 | 65% → 87% |

  The bot was unaffected (it never exceeds its corner speeds). The model people are a rough stand-in: the numbers show direction, not how it feels, and the tilt curve itself (`tiltCurve`: full lock at 28°) hasn't been tuned against real players yet.

## Network

- Joining, codes, reconnection and the host's camera are the shared `toys-src/shared/lan.js` (2026-10-30), as in Quizbuzz and Bowling Bear; its header explains it. Before that Trackaholic had its own copy, with older Base45 codes (`TA2A`) and a base64 join link (`#j=…`) that made a much denser QR. Links now look like `…/trackaholic/#TA4O…*` (41×41 modules); replies are 33×33.
- The host's camera watches all the time, front by default, with a "Use back camera" switch (`trackaholic.cam`); reply codes can also be pasted, and the join link copied. On a phone, "Join a race" scans the host's code in the game and "Paste a code" takes it as text; both put the code after the # and the page reloads into joining (`LAN.takeHash`, which also takes the code out of the address).
- Phones say hello with their name and the race they're in (`race`). A racer who drops mid-race and comes back over a spare carries on driving; before, the host answered every hello after the start with `spectate`, so they became a spectator.
- The host is the hub.
- `start.spec` and `lobby` carry `laps`.
- The state packet holds: position, quaternion, velocity, steer, flags, 4× suspension compression, progress and throttle.

## On jermolene.com

The toy must also work opened straight from disk, where `fetch()` of a local file fails, so the car is `src/car-model.js`, a script that sets `window.CAR_GLB` to the base64 GLB; the build inlines it, so the page has no separate model file. `toys-src/trackaholic/assets/car.glb` is the processed model; after changing it, rewrite the script and rebuild:

```
python3 tools/build_car_model.py src/car-model.js
node ../build.mjs trackaholic
```

(In the claude.ai artifact, whose host wouldn't serve `.glb`, the model was base64 in `car.txt`; that fallback has gone.)

Other changes made when the toy joined the site:

- The toy tags in the `<head>`: description, `toy-tagline`, `toy-category` (games), the web app manifest, `apple-touch-icon` and `../pwa.js`. Its icon is `icon.svg`, rendered by `build-icons.sh`.
- The title is capped at 80px rather than 88px: at 88px “TRACKAHOLIC” in Cinzel was wider than its 620px box, and `background-clip:text` cut off the final C.
- `build-screenshots.js` captures the title screen as the thumbnail, and for the social media card starts a solo race and holds the accelerator. The track is random, so each recapture differs.

## Verified (headless Chromium)

- Six-bot races on three seeds:
  - 50–70 s laps;
  - 140–150 km/h peaks;
  - no flips;
  - body never closer than 0.33 m to the ground.
- Two-process LAN test, re-run after the rename:
  - join;
  - race;
  - matching results on both devices;
  - reconnect;
  - second race.

## Not yet verified

- Real iPad and iPhones: frame rate with 8 cars, Safari ICE, camera reading reply QRs.
- As an installed web app: `pwa.js` adds a small “back to the toys” button in the bottom-left corner when the toy is opened from the installed toys app, which may sit under the steering thumb on a phone.

## Landscapes (2026-11-02)

- Five landscapes, which only look different: the track, the terrain's shape and the driving are the same in each. `LANDS` (just after the sky) holds each one's sky colours (linear, as the shader adds them) and extras (`stars`, `meteors` for shooting stars (three staggered lanes in the sky shader, a few seconds apart; kept out of the environment map), `aurora`, `rays` for light from the surface, `planet` for the Earth), sun direction, fog, lights, exposure, the six terrain colours, water (or `null`), road tint and glow, skirt and arch colours. `applyLand()` sets them and remakes the environment map (`buildEnv`).
- `buildWorld()` builds the terrain, water, road and arches for whichever landscape `T.land` is, then the scenery: dusk keeps its trees, mushrooms, crystals, boulders, floating islands and motes; the desert has saguaros, scrub and banded mesas; under the sea has swaying kelp (`sway()` bends it in the vertex shader), branching, brain and tube coral, jellyfish that bob like the islands, and rising bubbles (`motes(..., rise)`); the moon has craters shaded into the terrain with rims, and a base of domes and masts; the city has tower blocks with lit windows in three heights and street lamps along the road. Everything is seeded from the track, so every device builds the same world.
- `G.land` is stored as `trackaholic.land`; the picker (`paintLands`, a row of painted thumbnails from `landThumb`) is on the title screen and in the host's lobby. The race spec and the lobby message carry `land`; `courseIs(seed, land)` decides when to rebuild. Best times are still per track and laps, not per landscape.

## Rich scenery (2026-11-05)

- The instanced props are drawn with `InstancedMesh2` from `@three.ez/instanced-mesh` (MIT; pinned at 0.3.16 in `toys-src/package.json` and bundled by esbuild like three.js). It draws only the instances in view, found through a BVH (`computeBVH`, built once since the props never move), swaps to simpler geometry with distance (`addLOD`) and casts shadows from the simplest (`addShadowLOD`).
- In `buildWorld()`, every prop helper (`trees`, `scatter`, `mushrooms`, `crystals`, `boulders`) collects `{m: Matrix4, c: Color}` items and hands them to `inst(geo, mat, items, {lod, shadow, cast})`, which makes either kind of mesh. `many(touch, desk, k)` scales a count by the density (`DENS`: 5 on a desktop, 2.5 on a touch screen, times `k` for props that should stay sparse), and most props spread twice as far from the road (`SPREAD`). LOD geometry: trees go to three blobs at 55 m and one at 170 m (trunks to four sides at 60 m); mushrooms, crystals and boulders have one simpler level each. Lamps, crater rims and the one-off groups (islands, mesas, the moon base, jellyfish) are unchanged.
- A material used by more than one `InstancedMesh2` is cloned (`own`, keeping its `onBeforeCompile`), since the library takes over the material's compile hook. Its per-instance colour reaches the shader as a `vec4` `vColor` (`USE_COLOR_ALPHA`), so `glowByInstance` handles both; `sway()` also takes its phase under `USE_INSTANCING_INDIRECT`, where the library defines `instanceMatrix` from its matrix texture.
- **Scenery: Rich / Light**, a pill beside Sound (`trackaholic.scenery`; `?scenery=light` in the address overrides it). Light is the scenery exactly as it was, with plain `InstancedMesh` and the old counts, for a slow device or to compare. It only changes how this device looks, so players can differ. `T.scenery` is part of `courseIs`, so a change made away from the title or lobby takes effect on the next race.
- Measured headless (SwiftShader, 960×540, the same track mid-race, desktop counts): about five times as many props, yet fewer triangles per frame in every landscape (dusk 2.1M → 0.84M, desert 1.39M → 0.97M, reef 2.35M → 1.28M, moon 0.91M → 0.82M, city 1.19M → 0.81M); draw calls unchanged at about 710 (mostly the cars and their shadows); building a world takes the same 0.25–0.37 s. `gameplay.mjs` gives identical results with and without the change. Not yet measured on a real phone.
- To undo: switch to Light, or `git revert` the commit that added this section (the one before it on `master` is `39f06e3`).

## Seeded bots (2026-11-05)

A bot's lane changes in `botInput` draw from `c.ai.R`, the same mulberry32 stream (`spec.seed + i*31`) that sets its skill, so the same track and grid give the same race. Cars made outside a race (as in `test/gameplay.mjs`) default to `R: () => Math.random()`, called lazily so the test's patched `Math.random` still drives them and its baseline is unchanged.

## Reflections of the landscape (2026-11-05)

`buildEnv()` no longer lights the paint with a sky copy and four studio cards. At the end of `buildWorld()` it captures the landscape itself with a cube camera (`envCube`, 256 px, half float) 8 m above the middle of the track (the mean of the track samples, over the ground or the water), then filters it with `PMREMGenerator.fromCubemap` (r160's `fromScene` can only capture from the origin). Cars and smoke are hidden and the meteors turned off for the capture. One soft white panel (`envPanel`) is put 90 m overhead for the capture, so the car keeps its shape at night; the desert, the reef's blue-green and the city's lit windows now show in the paint. It is made once per course, so changing landscape, track or scenery remakes it.

## Bots that notice the car ahead, late (2026-11-05)

After mrdoob's Codevember 2026/05 fireflies. Each physics step, `recordSeen()` (called in the race loop after `bumpCars`; also on `GW`) stores every car's continuous along-track position (in samples) and its offset across the track in `c.seen`, a ring buffer 1.1 s long. `passTarget(c)` looks at the others as they were the bot's own reaction time ago (`ai.delay`, 0.35–0.8 s). When the bot is closing on a car in its line within 40 m, it picks a passing line 3.6 m to whichever side has room and is nearer. The attention weight eases in with distance, closing speed and overlap, so there is no snapping. The bot's offset `ai.dz` follows that target through a damped spring with capped sideways acceleration and speed (`ai.resp`, `ai.maxA`, `ai.maxV`), all drawn from the bot's seeded stream in `setupRace`, and it is added to the bot's wandering lane in `botInput`. A bot with no one ahead never moves `dz`, so `test/gameplay.mjs` (single cars) is unchanged.

In a headless race of 7 bots on 4 tracks for 120 s, compared with passing switched off (`maxA = maxV = 0`): contacts went from 43 to 39, changes of order from 47 to 59, total progress fell about 0.4%, and off-road time rose from 32 to 40 s out of 3,360 car-seconds. Noticing from 30 m with a narrower window gave 37 contacts but no more passing (47 changes), so the livelier setting was kept. `GW` also exposes `bumpCars` for such tests.

## Racers: Bears (2026-11-15)

- A **Racers: Cars / Bears** button on the title screen and in the host's lobby (`trackaholic.racers`; `?bears` forces it, for tests). It applies to the whole race, bots included: it travels in the race spec (`spec.racers`) and the lobby message, so phones need no setting of their own. The guest's waiting line and the host's meta line say "bears".
- **Car physics, bear skin.** The car is still simulated, invisibly, so speeds, drift, nitro, bumps and best times are unchanged (best times are shared with cars). The bear is posed at the car's root with the car's full orientation, so it leans with the body. The collision footprint is still the car's.
- The model is Bowling Bear's (`bowling-bear/src/bear-model.js`, inlined by the build; +0.7 MB). `loadBear()` parses it once: it faces +z, is scaled to `BEAR_LEN` (2.8 m) and has its root motion stripped after that motion is measured, which gives each gait's natural speed. `makeBearModel()` gives each racer a `SkeletonUtils.clone` with its own mixer.
- **Gait:** whichever of Walk, Trot, Run and Sprint has the nearest natural speed, played at speed ÷ natural (0.5–3.2×), negative when reversing. Stand_Idle_01 on the grid, Stand_Breathing_01 after the finish.
- **Reactions:** CanonBall when the bear is airborne for more than 0.18 s at speed, and CanonBall with a 0.6 m procedural hop when it is bumped (horizontal velocity changing at more than 45 m/s² in one frame). Both are detected from the posed state, so they work for remote racers too. There is a 1.5 s cooldown.
- **Dye:** the player colour mixes the fur's lightness with the colour, 62% (`onBeforeCompile` after `map_fragment`). Multiplying brown by a colour only gave browns.
- **Sound:** the engine oscillators become a low growl, 48 Hz plus speed, louder with throttle and nitro. `bearSteps()` thuds two footfalls per stride of the gait that's playing. The tyre squeal is quieter.
- **Camera:** the chase distance ×0.72 and height ×0.7 in bear mode.
- Tyre smoke is still puffed at the (invisible) wheels; it reads as dust kicked up by the paws.
- Verified headless (file://): bears, cars and the host toggle, with no new errors. **Not verified:** a phone guest in bear mode, the hop over a real crest, and how the footfalls and growl sound.

## Desert sandstone (2026-11-16)

After mrdoob's Codevember 2026/15, Mirage (`https://mrdoob.github.io/codevember-2026/15/`): ideas re-implemented for WebGL, no code copied (its licence wasn't checked). Left out on purpose: its WebGPU meshlets, Box3D physics and the heat-shimmer mirage post-process. Only the desert changes; the other landscapes are untouched.

- **`SAND_NOISE`:** a 256² tiling `DataTexture` of periodic value noise, made at startup (about 26 ms), so nothing is downloaded and file:// works. Channels: x coarse, y medium, z fine grain, w middling.
- **`sandstone(mat, mode)`** patches a `MeshStandardMaterial` (`onBeforeCompile`, cache key `sandstone-<mode>`):
  - `'sand'` is the desert floor. Where the ground is steep (slope over about 0.15–0.3) it becomes bedded rock, with the beds following the ground's height, warped by noise.
  - `'rock'` is for boulders and mesas, whose geometry carries its beds in an `sbed` attribute: hardness, then height.
  - Both get bed tones (soft beds dark and red, hard ones pale), fine laminae, desert-varnish streaks down steep faces and triplanar grain that fades by about 110 m.
  - Open sand gets wind ripples: a two-harmonic wave across `sWd`, bent by noise, bump-mapped through the normal. They fade by `fwidth` of their phase, so they never alias into shimmer.
  - The world position and normal come from the vertex shader, through `instanceMatrix` when instanced. This works with both `InstancedMesh2` and plain `InstancedMesh`.
- **`sandBoulder(seed, segs)`:**
  - a lumpy sphere (merged vertices), flattened under a caprock and buried at the foot;
  - soft beds are weathered back between hard ones, and a few joint planes cut it flat;
  - the same seed gives the same rock at 40, 18 and 9 segments (LODs at 45 and 140 m).
  - `sandBoulders()` uses six shapes per track and skips ground steeper than 0.3, where a boulder used to hang off road cuts.
- **`sandMesa(R, H, R0)`:**
  - from the top down, a hard bed is a cliff, undercut at its foot, and a soft bed is a scree slope;
  - the outline wanders with height, and it has 3–6 gullies;
  - each band between rows has its own vertices, so normals are smoothed round the mesa but not up it, and every ledge keeps a crisp edge;
  - buttes are capped at 2.4× their top radius in height.
- **Cacti** have 12 ribs, 48 segments near, with LODs of 10 and 6 segments at 45 and 140 m (rich scenery only). Their greens are dustier.
- **Tyre tracks:** `trackMarks` is one `InstancedMesh` of `TRN` (3000, or 1500 on touch) tread stamps in a ring.
  - `sandWheels(c, st)` runs per car per frame from the render loop: desert only, within 160 m of the camera, and off the road (`trackQuery` distance over `HALF_W + 0.6`).
  - The rear tyres stamp every 0.5 m, filling the gap since the last stamp up to 4 m, so tracks stay unbroken at any frame rate. Each stamp lies on the terrain's normal.
  - `clearTrackMarks()` runs from `rebuildCourse`. Remote cars leave tracks too, from their rendered state.
- **Dust:** in the desert, every wheel on the sand above 7 m/s puffs into the existing tyre-smoke pool. `applyLand` tints that pool sand-coloured in the desert.
- `GW.scene` and `GW.trackMarks` were added for headless checks.
- **Verified headless (file://):**
  - rich and light scenery;
  - fixed-viewpoint renders of the sand, boulders and mesas;
  - an auto race pushed off the road (`ai.lane = 9`), giving continuous tracks and dust;
  - dusk unchanged;
  - `test/gameplay.mjs` identical before and after (it already differed from the 2026-10-30 baseline before this change);
  - a desert course builds in about the same time as dusk.
- **Not verified:** frame rate on a phone, and how the ripples look in motion on a real GPU.

## The moon and the dusk valley get the same treatment (2026-11-16)

- **`sandstone(mat, mode, f)`:**
  - The modes are now `'ground'` and `'rock'`.
  - `f` holds the features: `ripples`, `beds` (false for no bedding), `bumps` (0..1), `grain` (0..1), and `soft` and `hard` (bed tones, as multipliers of the material's colour).
  - These become `#define`s, and the program cache key includes `f`.
  - `bumps` is lumpy ground from the gradients of two noise scales, about 5 m (channel x) and about 1 m (channel y), sampled one texel apart. An early version sampled too far apart and was ten times too steep, so the normals flipped into black-and-white blotches.
- **Per-landscape settings in `LANDS`:**
  - `floor` gives the terrain's `sandstone` flags. A landscape without one keeps `GROUND_TEX`, as the reef and the city do.
  - `rock` gives the bed tones for that landscape's rocks.
  - `marks` gives the tyre tracks' `color` and `opacity`, and the `dust` colour, if any.
  - `sandWheels` runs wherever `marks` is set. `applyLand` tints the smoke pool with `marks.dust`.
- **Moon:**
  - The ground is regolith (no beds, bumps 1, grain 0.5).
  - Boulders are `sandBoulder(…, {angular: 1})`: no beds or caprock, and 7–10 joints at steeper angles, so they come out faceted.
  - Tracks are dark (0x26262a, 0.6), with grey dust.
- **Dusk valley:**
  - The meadow has gentle bumps and faint grain, and bedded purple rock on steep slopes.
  - Boulders are bedded, in purples.
  - Each floating island's underside is now `islandRock(R, s)`. It's an overturned cone, so t=0 is its top, torn into lobes, with soft beds weathered back. It blends back to a plain cone at the top so nothing pokes through the grass.
  - Tracks are faint (0x1c3a3a, 0.32), with no dust.
- The old `boulders()` helper was removed on 2026-11-16, once the reef had sandstone boulders too.
- **Verified headless:**
  - fixed views of the regolith, the moon rocks, the meadow and the islands;
  - tracks on the moon and the dusk meadow, after moving the car off the road;
  - the reef, the city and light scenery unchanged or working;
  - `test/gameplay.mjs` identical;
  - course build times unchanged (dusk about 265 ms, desert about 250–325 ms).

## Bears leave paw prints (2026-11-16)

- Bears leave paw prints instead of tyre tracks. They appear wherever the landscape has `marks` (the desert, the moon and the dusk valley), off the road.
- **`pawMarks`:** its own instanced ring of `PWN` (1200, or 600 on touch) stamps, 0.34 m across: a pad and four toes, drawn on a canvas. It copies `trackMarks`' material, and `clearTrackMarks()` clears and tints both. The shared placement is `stampMark(mesh, i, x, z, dir)`, which lays a stamp on the terrain's normal.
- **Detection:** `makeBearModel()` finds the four toe bones (`Rig{LF,RF,LB,RB}LegDigit11…`) as `M.paws`. `sandWheels()` hands bears to `bearPrints()`.
  - A print is pressed where a toe's height above the ground reaches a low point: it has stopped falling and started rising.
  - That low point must be within 0.12 m of a floor that tracks the lowest the toe has lately been. The floor creeps up 4 mm a frame, so slopes and hops don't strand it.
  - A low point can't be missed between frames, which a contact threshold was at headless frame rates.
  - The print is set 6 cm behind the toe bone, along the bear's heading. Prints closer than 0.25 m to that paw's last one are skipped. On dusty landscapes each print puffs dust.
- Planted toes measure about 0.35 m above `terrainH`, because the bear rides at the invisible car's height. Ankles measure about 0.5 m; the first version used them with a 0.6 m cut-off and lost most prints.
- At a sprint the gait covers about 9 m per stride at around 90 km/h, so each paw prints about every 9 m: one print per 2 m or so in all, in gallop pairs. Slower gaits print closer together.
- **Verified headless:** bears off the road in the desert and on the moon leave paired prints and no tyre tracks, and cars still leave tyre tracks.

## The reef and the city too (2026-11-16)

All five landscapes now use the sandstone shader for their ground.
- **Reef:** rippled sand on the sea floor (grain 0.3), with blue-grey bed tones on steep ground. Boulders are `sandBoulders` in blue-greys, replacing the old dodecahedra; `boulders()` is gone. Tracks are 0x5a5a44 at 0.42, and the silt they stir up is 0xc6dccc.
- **City:** the parks' grass has bumps 0.6 and grain 0.3, so it reads at night; embankments get grey bed tones. Tracks are faint (0x14261a, 0.34), with no dust. No rocks were added.
- **Verified headless:** fixed views, tracks on both, and `test/gameplay.mjs` identical.

## The reef becomes a kelp forest (2026-11-17)

After Adam's Codevember 2026/17 (Kelp). Everything is still made in code; nothing is downloaded.
- **Giant kelp** (`giantKelpGeo(seed, lvl)`): four stipes from a forked holdfast, a blade every 0.3 m up each on a golden spiral, and a canopy at the top; 18–26 m tall before scaling. Three variants; LODs at 45 m (fewer, bigger blades) and 130 m. Placed in groves: `inGrove()` is a coarse noise over the course.
- **Sugar kelp** (`sugarKelpGeo`): broad, crinkled ribbons. **Surfgrass** (`surfgrassGeo`): tufts of bright green blades in meadows near the road.
- All three are built by `strips()`: blades (tapered, ruffled, drooping) and tubes. Each vertex has a `kf` attribute (flutter: 0 at a blade's base to 1 at its tip, and a phase). `plants()` places variants with their LODs, with no shadows.
- **`kelpSway(mat, {H, lean, swing, flut, glow})`** bends plants by height with the current `CUR`. The current is turned into each instance's own frame, so every plant leans the same way in the world whatever its turn. Blades flutter by `kf`. The material glows by its own colour, more higher up, so the kelp looks lit through.
- **Pebbles and purple urchins** near the road. **Coral** is cut to about a quarter and given softer colours. Jellyfish stay.
- **Fish:** `fishSchools()` makes 7 schools (4 on touch) of 150 (70) fish. Each school is one `InstancedMesh` whose matrices are rewritten every frame by `stepSchools()`. In the shader, tails wag (a per-fish `fph` attribute) and fish mill about a little.
  - **Swimming round the kelp (2026-11-17):** each fish steers towards its place in the school as the school loops along its path (`schoolAt`). Each giant kelp is filed in a 10 m grid, `anim.kelp`, with its reach (2.4 m × its scale, plus 0.3). Within 2 m of that reach a fish is pushed out from the stalk's axis and turned along it the way it was already going. Inside the reach it is put back on the edge. The axis leans with the current at the fish's height, as `kelpSway` bends it (`CUR` is now top-level). Fish face the way they swim, turning smoothly, with pitch limited.
  - Schools more than 260 m from the camera aren't stepped, and snap back into formation when they're next in range. `stepSchools` keeps its own clock (steps of at most 0.25 s), because the path runs on real time and the main loop's 0.05 s cap left the fish behind and bunched at low frame rates.
  - **Verified headless:** after 35 s, no fish was within half a stalk's reach, and a school's spread matched its formation (5.1–5.6 m against 5.1 m). A close view shows a school parting round the stalks.
- **Light:** `shafts()` makes one mesh of slanting quads along the sun, turned about their axis to face the eye, faded near and far. The sky has a new `haze` term, a broad warm glow round the sun. The sun is lower (`sunDir` [-0.3, 0.78, -0.55]). The water is teal-green (fog 0x3c8c88), and the sand is darker and warmer.
- **Caustics:** `CAUSTIC_GLSL` draws two drifting layers of noise ridges and fades them out before they could alias. `sandstone()` takes `caustics` (strength) for the floor and the rocks, and `causticRoad()` puts them on the road when the landscape's `floor.caustics` is set.
- `anim.motes` is now a list. The reef has bubbles and fine golden silt.
- `GW.anim` was added for headless checks. A frame from any viewpoint can be had with `GW.renderer.render(GW.scene, cam)` followed by `toDataURL` in the same call.
- **Verified headless:**
  - race and fixed views; the schools from close up;
  - a reef course draws 0.56M triangles in 114 calls from the road, against 1.21M in 99 before (desktop, rich);
  - build time about the same;
  - `test/gameplay.mjs` unaffected (scenery only).
- **Not verified:** frame rate on a phone, and how the sway, flutter and caustics look in motion on a real GPU.

## Golden light, and Sundown Seafront (2026-12-09)

After Low Sun (low-sun-five.vercel.app), an open-road game whose look comes from a low sun ahead, warm haze and post-processing more than from its models.

**Shared by every landscape**
- **Haze that glows towards the sun.** The fog chunks are patched once at start-up (`THREE.ShaderChunk.fog_*`): looking towards the sun, the fog colour gains `glowCol` (default: the sky's `sunCol`) times `glow`, over a broad and a tight lobe. The direction and strength (`FOGSUN`) and colour (`FOGSUNCOL`) are plain `{x,y,z(,w)}` objects added to every `ShaderLib` entry that has fog. three.js clones vectors and colours into each program's uniforms but passes plain objects through by reference, so one object reaches every material, including `onBeforeCompile` ones. `sunGlow()` refreshes them.
- **`LookPass`**, the last pass, replacing `OutputPass`. It still does the ACES tone mapping and sRGB conversion. As `LANDS[].look` asks (over `LOOK0`, which changes nothing), it also adds:
  - white balance before the tone mapping (`bal`);
  - lifted blacks (`lift`), saturation (`sat`), an S-curve (`con`; negative softens), vignette (`vig`), colour fringes (`ca`) and grain;
  - round the sun: a veil (`veil`) and four lens ghosts (`flare`);
  - `rays`: a radial blur of the bright sky towards the sun at a quarter of the size, so light streams past palms and towers.
  - Whether the sun can be seen is measured once per frame in the vertex shader, from 16 taps over its disc in the rendered picture. So the veil fades when buildings or hills cover the sun, with no depth buffer.
  - Speed blur towards the middle: up to 0.05 with the nitro, a little above 35 m/s (`lookFrame`).
- **Phones and tablets now get post-processing too.** The composer runs everywhere, rendering into an MSAA HalfFloat target (no MSAA where the canvas had none, at devicePixelRatio ≥ 2). UnrealBloom stays desktop-only. `?nopost` draws straight to the screen as before, without the look; `?nobloom` still drops only the bloom.
- **Tuning:**
  - dusk valley: the sun is lower (elevation 0.24 → 0.17);
  - desert: late afternoon (0.42 → 0.30);
  - all five get a gentle `look` and some `glow` (none on the moon);
  - reef and city have no veil or rays: the reef keeps its own shafts, and the city's "sun" is the moon.

**Sundown Seafront (`seafront`)**
- **Sun:** about 9° up (`sunDir` y 0.15). `sunAlign` turns it to shine down the course's longest straight, in the direction of the race, found in `buildWorld`. It is the same on every machine, because it comes from the track.
- **Light, sea and road:** dense warm fog with a strong glow (1.8), a strong orange sun (4.6) and lower hemisphere light, so long shadows show. The sea runs to the horizon (`water.size` 6000) and reflects the sky and the sun. The road is shinier (`roadRough` 0.52) and its lines glow less.
- **Palms** (`palmGeo`, `palms()`): a ringed trunk that curves as it rises, and drooping fronds made of real leaflet triangles, so their shadows are leafy without alpha testing. They stand in rows on both pavements, every 5 m (7 m on light scenery), wherever the ground is level with the road, with more scattered beyond. LODs are at 70 m and 170 m.
- **Art deco blocks** (`decoGeo`, `deco()`): a box, a set-back storey and a fin, faced with a drawn texture of ribbon windows, with each block tinted pastel. The windows are shiny through a `roughnessMap`, so they catch the sky. Street-front blocks face the road about every 24 m; taller ones behind make a skyline. Top faces take a plain patch of the texture.
- **Also:** parasols on the shore (`scatter` gained `opt.keep`, a filter), the city's street lamps and a new thumbnail.
- **Verified headless (Chromium, Metal):**
  - every landscape races with no shader errors;
  - into the sun on the seafront: silhouetted palms, shadows streaking towards the camera, glare on the road;
  - away from it: warm side light;
  - `test/gameplay.mjs` gives the same figures as the committed version (the baseline from 2026-10-30 was already out of date);
  - the seafront draws a little more than the city at night: about +15% triangles on desktop and +5% on touch.
- **Not verified:** the frame rate on the iPad with the new look pass (the first time phones get any post-processing), and how the grain, veil and rays look in motion. `?nopost` is the fallback.

## Motion blur, a real seafront, detailed buildings, traffic and crashes (2026-12-10)

Second pass after Low Sun, after the first looked too plain.

**Menu at phone sizes.** The row of landscapes (a scroller) widened the screen's grid track to fit every thumbnail, so the whole menu was 620 px wide and scrolled sideways on phones. Now:
- `.screen` has one `minmax(0,1fr)` column and `.slab` has `min-width:0`;
- the landscapes are a wrapping grid (one row on desktop, two rows of three on phones);
- the screen has room at the bottom for the pills.
Checked at 320, 375, 390 and 844 px wide: nothing is wider than the screen.

**Motion blur** (in `LookPass`, set in `lookFrame`):
- Streaks run out from the point the camera is heading towards (`foe`: the player's velocity projected onto the screen), longer further from it.
- Strength rises with speed (0.07 at 40 m/s, plus 0.035 with the nitro).
- The camera's turn since the last frame smears sideways (`pan`, from the quaternion change, at half a frame's shutter).
- The player's car stays sharp (`carUV`, `carR`).
- 10 taps on desktop, 6 on touch.
- Low Sun's post-processing also works from a vanishing point.

**The seafront's coast** (`LANDS.seafront.coast`, `makeCoast`, `coastC`):
- The coast is a line along the course's longest straight (`longestStraight`), on its outer side.
- The road's heights are flattened to a third and lowered, so its lowest point is 2.4 m above the sea.
- Inland the ground follows the road's height with gentle swells. Beyond the coast, a beach falls into the sea over about 45 m. There are no edge mountains out at sea.
- The sun hangs over the sea, 0.45 rad to that side of the straight.
- This breaks "landscapes only look different" for this landscape only (agreed). The road heights are the same on every device, because they come from the track.

**Buildings** (`decoVariant`, `deco()`): replaces the boxes. Each block is built from parts in four groups, one per material:
- stucco and white trim, in vertex colours;
- shiny glass;
- neon, glowing in its vertex colour (`glowByInstance`);
- name signs, from an atlas of words.

Each block has:
- a shopfront with an awning and a coloured plinth;
- per floor, punched windows under "eyebrow" ledges, or ribbon windows with mullions (round the rounded corners too, in the streamline style);
- windows down the sides, and balconies on some;
- a cornice with a neon line, a roof storey on some, and a fin with a neon stripe;
- a neon sign.

A dozen variants are instanced along the street front (facing the road, inland only) and six taller ones behind (facing the nearest road). Beyond 90 m (120 m behind) each is a box in its colour.

**Traffic** (`TR`, `setupTraffic`, `stepTraffic`): a "Traffic: On/Off" button sits beside Racers on the title and in the host's lobby. It is stored, and sent with the lobby and the race spec like `racers`. A spec without it (older hosts, the gameplay test) means off.
- Two lanes (±3.4 m) at 15 and 19.5 m/s, one speed per lane so they never meet, a car every 46–96 m, none near the grid. Positions come from the seed and the race clock, so every device draws the same traffic and nothing is sent.
- The cars are made in code: extruded side profiles for the body, cabin glass and roof, plus wheels and lamps. Five instanced meshes in ten classic colours.
- A racer that hits one (`trafficHit`: two circles each, as `bumpCars`) knocks it loose. It slides, spins and rolls a little on its own, then goes back to its lane once it has stopped and is out of sight (or after 20 s). Local racers are pushed and slowed by an equal-mass impulse. Remote racers only move the traffic, on each device, for show.
- Bots pass traffic like slow cars, seeing further the faster they close. They slow to its speed when it blocks their line.

**Crashes** (`crash`): any hit on traffic closing faster than 5 m/s, or between racers closing faster than 9 m/s.
- The racer spins, and has no throttle or nitro for 0.6–1.6 s (`crashT`, read by `stepCar`): this, with the speed lost, is the time it costs.
- Debris (`spawnDebris`, `stepDebris`): panels in both cars' colours, glass, dark and chrome trim, and on hard hits sometimes a wheel. They fly, bounce, slide and settle flat. They stay for 30 s and sink away, and cars running through them kick them on with a clatter. Caps: 360 pieces and 12 wheels (180 on touch).
- Smoke puffs, a crash sound, and a "Crash!" callout for the player.
- Dents (`dent`): the car body's meshes get their own geometry on the first hit, then vertices within 0.9 m of the blow are pushed in along it. Wheels are skipped. Bears are not dented, but their crashes still throw debris.

**Verified headless:**
- seafront races with traffic, with no errors;
- crashes happen, roughly ten a minute among six bots, after the bots learned to wait behind traffic (before, the whole pack piled in at the first traffic);
- debris scatters and settles;
- into the sun on the coast straight: beach and sea one side, town the other;
- draw calls and triangles about the same as the city at night;
- `test/gameplay.mjs` unchanged.

**Not verified:** frame rate on the iPad with traffic, debris and the heavier look pass; how the crashes feel to drive; multiplayer with traffic between real devices.

## Racers: Animals (2026-12-20)

"Racers: Bears" is now "Racers: Animals" (still `'bears'` in the settings and messages). Each entrant has an `animal`: people their own choice (the "You:" button, sent in the hello or as `{t:'animal'}`), and bots the animals nobody has chosen. `loadAnimal(id)` loads each one once, from `../animals/`. The other animals walk faster with a bounding body in place of the bear's gaits, roll forward in place of CanonBall, and the wolf howls at the finish. See `toys-src/animals/CLAUDE.md`.
