# Animals

Animals that the bear games offer besides the bear: Bear Beat, Bear Scare, Bowling Bear and Trackaholic (Racers: Animals). Added 2026-12-20, with the tiger and elephant the same day (the tiger replaced the lioness, and a stored choice of `lioness` now reads as `tiger`). The rabbit and wolf were dropped too, as they didn't look good; a stored choice of either falls back to the bear. Only the originals of the models in use are kept. The cat (hino's “cat animation”, already silver-grey) followed the same day.

## The models

- **WildMesh 3D's free demo models from Sketchfab:** alligator and honey badger. They are licensed **CC BY-NC 4.0**, so the author must be credited and they can't be used commercially. The bear (CC BY 4.0) is by the same author.
- **Animal Animator's tiger and elephant:** licensed **CC BY 4.0**. The tiger's six see-through fur shells (295k of its 340k triangles) are left out by the build. It looks almost the same without them.
- **hino's cat** (“cat animation”, listed on Sketchfab under the account blam): licensed **CC BY 4.0**. It has 14 clips; the build keeps five and drops the rest (washing, sleeping, the scratching post, hanging, a paw swipe). It faces +x about 38 units from the origin, so the build turns and centres it (`TURN` in `build.mjs`, measured with the viewer).

- **GremorySaiyan's rhino** (“Rhino Animation Walk”) and **Tarek Saad's T. rex** (“Rigged T-Rex Fabulous”), both **CC BY 4.0**, added 2026-12-26 (first in Bear Beat alone, then in all four games the same day; each game draws them 1.3× and 1.6× the bear's length). The rhino faces +x, so the build turns it. The T. rex's single clip is a 15 s performance (stands, roars and thrashes, strides off), so the build cuts it (`CUTS`) into Idle (0–1.4 s), Roar (1.5–9.4 s, its cheer) and Walk (9.467–13 s, the closest loop by a search over its poses); the looped cuts have their travel taken out and ease into their first pose over the last 0.4 s. Bear Beat doesn't rear a two-legged animal up for the hind-leg routines.

Jeremy accepted the NC licence for jermolene.com, a personal site with no ads. Each game names the chosen animal with its credit and licence. The originals, with their `license.txt` files, are in `originals/<id>/`.

The demo versions have only two or three clips each, and the build renames them:

| Animal | Clips |
|---|---|
| alligator | Idle, Walk |
| honey badger | Idle, Walk |
| tiger | Idle, Walk, Trot, Gallop, Roar |
| elephant | Idle, Walk, Run, Eating, Attack (raises its trunk) |
| cat | Idle, Walk, Run, Jump (a leap, its cheer), Eating |
| rhino | Walk |
| T. rex | Idle, Roar, Walk (cut from one clip) |

All of them face +z (the cat once the build has turned it). Their gaits stay on the spot, with no root motion. The elephant's walk clip holds two strides.

Their rigs are named differently from the bear's (`RigHead_021` and so on):

- **WildMesh demos:** `Head_08`, `Pelvis_02`, `Root_01` and `LegFLAnkle`. The alligator uses `Spine1` and `LeftFoot`/`LeftHand` and has no pelvis or root bone.
- **Animal Animator:** `DEF-head`, `DEF-neck.01` (the elephant's `DEF-neck_01`), `DEF-foot.L` and `DEF-hand.L` (the elephant's `DEF-pad_fore.L` and `DEF-pad_hind.L`). three.js takes the dots out of these names as it loads them.
- **The rhino:** 3ds Max biped bones, `Bip01_Head_010`, `Bip01_Pelvis_05`, `Bip01_L_Foot_037`, `Bip01_L_Hand_022`.
- **The T. rex:** `jt_Head_C_08`, `jt_Hips_C_031`, `jt_Foot_L_053`; its little arms (`jt_Wrist_L`) aren't counted as feet.
- **The cat:** `cu_cat_head_029`, `cu_cat_hips_03`, `cu_cat_neck0_00`, `cu_cat_L_foot_07` and `cu_cat_R_hand_047`. `rig()` maps them through a small table (`CAT`).

## Files

```
originals/<id>/            the Sketchfab glTF downloads, with license.txt
tools/build.mjs            originals -> static-assets/games/animals/<id>.js (npm install here first)
tools/viewer.html          shows one animal and measures it: serve the blog folder, open
                           /toys-src/animals/tools/viewer.html?tiger&Walk
static-assets/games/animals/kit.js   AnimalKit, which the games load (hand-written, not built)
```

`build.mjs` slims each model the way Bowling Bear's bear is slimmed. It converts the materials to metal/rough, makes the textures 512 px WebP, quantises the meshes and compresses them with meshopt. Each model then becomes a script that adds itself to `window.ANIMAL_MODELS`, at 0.39–1.62 MB each (the cat 0.77) (the elephant is the largest). A script is used rather than `fetch()` so that the games work when opened from disk.

## AnimalKit (`static-assets/games/animals/kit.js`)

AnimalKit is a classic script that provides the following:

- **The animal list and credits.** The bear is included, though each game keeps its own copy of the bear.
- **The choice.** `AnimalKit.chosen` is stored in localStorage as `jermolene-animal` and shared by all four games.
- **Loading.** `load(id, base)` injects the animal's script once and returns its GLB.
- **Bones.** `rig(model)` finds head, back, root, necks and feet in either naming scheme.
- **Walking speed.** `walkSpeed(THREE, model, clip)` gives the speed a gait on the spot implies, worked out from how far the feet sweep and how many strides the clip holds. `gaitSpeeds()` does this for each of `GAITS` (Walk, Trot, Run, Gallop) that the animal has. A gallop goes further than its feet sweep, so it is put at least a third faster than the gait before it.
- **The cheer.** `CHEER` matches the one-shot an animal celebrates with: a roar, a raised trunk or the cat's leap (`Howl` would count too).

On `walkSpeed`, built games pass `{Matrix4, Vector3, AnimationMixer}` rather than the whole THREE namespace. Passing the namespace stops esbuild leaving out the unused parts of three.js, which added 110 KB to Trackaholic.

The games load the animals from `../animals/`, or from `../../games/animals/` for Bear Beat, which is in the toys section. The screenshot hashes count this folder for the games section only.

## How each game fakes the bear's moves

The tiger, elephant and cat use their own gaits, and the games' fakes begin beyond their fastest gait. Their cheer is played at a strike, on finding honey and at the finish. A model without an idle would stand still in its walk.

- **Bear Scare:**
  - Without the bear's jump, the animal hops in fright.
  - The alligator is drawn 1.5× longer, the elephant 1.4× and the cat 0.8× (in every game; Trackaholic's alligator 1.4×).
  - The cat's own jump serves for the fright.
- **Trackaholic:**
  - The four gaits are the walk, played up to 4.5× and with a bounding body above 2.5×.
  - CanonBall becomes a forward roll.
  - Your animal is the "You:" button. It reaches the host in the hello message, or as `{t:'animal'}` when changed on the waiting screen.
  - The bots take the animals nobody has chosen.
- **Bowling Bear:**
  - Aliases map the bear's idle names to the animal's idle.
  - CanonBall becomes a roll (or the cheer) and Hit_Sitting_F01 becomes toppling over.
  - Dances use the routine's turns and hip moves, with the walk stepping to the beat, a bounce and a sway.
  - Each device shows its own choice of animal.
- **Bear Beat:**
  - The chosen animal replaces all four dancers and keeps their coats.
  - The routines' clips map to the walk or the idle.
  - The bone overlay is replaced by a bounce, a roll, and rearing up (about the hips) for the hind-leg routines.
  - `__bear.dbg()` reads bear bones, so it fails while an animal is dancing.
