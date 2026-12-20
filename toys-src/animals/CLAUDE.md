# Animals

Animals that the bear games offer besides the bear: Bear Beat, Bear Scare, Bowling Bear and Trackaholic (Racers: Animals). Added 2026-12-20.

## The models

These are WildMesh 3D's free demo models from Sketchfab: alligator, honey badger, lioness, rabbit and wolf. They are licensed **CC BY-NC 4.0**, so the author must be credited and they can't be used commercially. The bear (CC BY 4.0) is by the same author.

Jeremy accepted the NC licence for jermolene.com, a personal site with no ads. Each game names the chosen animal with its credit and licence. The originals, with their `license.txt` files, are in `originals/<id>/`.

The demo versions have only two or three clips each, and the build renames them:

| Animal | Clips |
|---|---|
| alligator | Idle, Walk |
| honey badger | Idle, Walk |
| lioness | Breathing, Idle, Walk |
| rabbit | Idle, Walk |
| wolf | Howl, Walk (no idle) |

All of them face +z. Their walks stay on the spot, with no root motion.

Their rigs are named differently from the bear's. Theirs use `Head_08`, `Pelvis_02`, `Root_01` and `LegFLAnkle`; the alligator uses `Spine1` and `LeftFoot`/`LeftHand` and has no pelvis or root bone. The bear's use `RigHead_021` and so on.

## Files

```
originals/<id>/            the Sketchfab glTF downloads, with license.txt
tools/build.mjs            originals -> static-assets/games/animals/<id>.js (npm install here first)
tools/viewer.html          shows one animal and measures it: serve the blog folder, open
                           /toys-src/animals/tools/viewer.html?wolf&Walk
static-assets/games/animals/kit.js   AnimalKit, which the games load (hand-written, not built)
```

`build.mjs` slims each model the way Bowling Bear's bear is slimmed. It converts the materials to metal/rough, makes the textures 512 px WebP, quantises the meshes and compresses them with meshopt. Each model then becomes a script that adds itself to `window.ANIMAL_MODELS`, at 0.34–0.75 MB each. A script is used rather than `fetch()` so that the games work when opened from disk.

## AnimalKit (`static-assets/games/animals/kit.js`)

AnimalKit is a classic script that provides the following:

- **The animal list and credits.** The bear is included, though each game keeps its own copy of the bear.
- **The choice.** `AnimalKit.chosen` is stored in localStorage as `jermolene-animal` and shared by all four games.
- **Loading.** `load(id, base)` injects the animal's script once and returns its GLB.
- **Bones.** `rig(model)` finds head, back, root, necks and feet in either naming scheme.
- **Walking speed.** `walkSpeed(THREE, model, clip)` gives the speed a walk on the spot implies, worked out from how far the feet sweep.

On `walkSpeed`, built games pass `{Matrix4, Vector3, AnimationMixer}` rather than the whole THREE namespace. Passing the namespace stops esbuild leaving out the unused parts of three.js, which added 110 KB to Trackaholic.

The games load the animals from `../animals/`, or from `../../games/animals/` for Bear Beat, which is in the toys section. The screenshot hashes count this folder for the games section only.

## How each game fakes the bear's moves

- **Bear Scare:**
  - Without the bear's jump, the animal hops in fright.
  - The wolf stands still in its walk, paused, and howls when it finds honey.
  - The alligator is drawn 1.5× longer.
- **Trackaholic:**
  - The four gaits are the walk, played up to 4.5× and with a bounding body above 2.5×.
  - CanonBall becomes a forward roll.
  - The wolf howls at the finish.
  - Your animal is the "You:" button. It reaches the host in the hello message, or as `{t:'animal'}` when changed on the waiting screen.
  - The bots take the animals nobody has chosen.
- **Bowling Bear:**
  - Aliases map the bear's idle names to the animal's idle.
  - CanonBall becomes a roll (the wolf howls instead) and Hit_Sitting_F01 becomes toppling over.
  - Dances use the routine's turns and hip moves, with the walk stepping to the beat, a bounce and a sway.
  - Each device shows its own choice of animal.
- **Bear Beat:**
  - The chosen animal replaces all four dancers and keeps their coats.
  - The routines' clips map to the walk or the idle.
  - The bone overlay is replaced by a bounce, a roll, and rearing up (about the hips) for the hind-leg routines.
  - `__bear.dbg()` reads bear bones, so it fails while an animal is dancing.
