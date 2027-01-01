# Jellarbor

## On jermolene.com

**2027-01-01: integrated from a claude.ai handover.** Published at `/toys/jellarbor/`; the source is `static-assets/toys/jellarbor/index.html`, edited in place, and the artifact is no longer kept up to date. The page gained the site's PWA tags, description and tagline, and an `icon.svg` (rendered by `build-icons.sh`). **Download PNG** was added, which the artifact sandbox had ruled out, and double-clicking a control resets it. The reference pictures are stills of Florian Baumann's work, so they are not in this public repository. Run `node tests/smoke.mjs` after a change.

Single-file three.js toy: fractal branching trees made of jelly. Inspired by
Florian Baumann's soft-body 3D renders (lavender trumpet-cup
ruffles, orange coral anemone, a grid of blobby bead/tendril forms).

Live artifact (Jeremy's, private): https://claude.ai/artifact/6zvfKQfREkQLMi4yQQNqCc
— version `1796549533-e16f` is identical to `index.html` here.

## Owner's conventions
- Jeremy's "usual instructions" for generative SPAs: **Randomise, Reset, and an
  8-way explorer** (3×3 grid, current in centre, 8 mutants around; click one
  to recentre). Keep all three working.
- Single self-contained HTML file; libraries only from CDN (currently
  jsdelivr importmap, three@0.170.0). No build step.
- Primary device is an **iPad** — watch vertex counts and GPU cost.
- Concise, technically precise communication; no "load bearing".

## File map (`index.html`, ~550 lines)
1. Markup + CSS: top bar, right-hand parameter drawer (`#panel`), explore
   overlay (`#exp`). Panel hides by default under 700px.
2. `SPEC` — the single source of truth for parameters: key, label, range,
   step, default, `int`, `r` (randomise sub-range), `opts` (select), `col`
   (colour picker), `mut` (select mutation weight). UI, defaults, randomise
   and mutate are all generated from it. `PALS` = palette presets.
3. Renderer/scene: NeutralToneMapping, RoomEnvironment PMREM, key light,
   hemisphere, and a **backlight parented to the camera** (sits behind the
   subject relative to the viewer so translucency glow survives orbiting).
   Background = radial-gradient CanvasTexture (`BGS`).
4. Jelly material (`M`, MeshPhysicalMaterial, vertexColors) patched in
   `onBeforeCompile`:
   - vertex: sway wobble + tap "poke" damped spring, both scaled by
     `aFlex²` (normalised distance from root) so roots stay put and motion
     ripples outward with a flex-based delay.
   - fragment: **fake subsurface scattering** after `lights_fragment_end`
     — deepened vertex colour, thin-part boost from `vRad`, wrap lighting,
     back-transmission lobe per directional light; plus a rim glow in
     emissive.
   - `applyMaterial(Q)` maps UI params → physical props. Low transmission
     (≤0.28) + frosted base roughness + clearcoat "wet coat" is what stops
     it reading as glass. Jeremy's first feedback was "looks glassy, not
     jelly"; don't regress toward high transmission / low roughness.
   - `side` becomes DoubleSide only for trumpet tips (open cups).
5. `buildTree(Q, cap)` → one merged indexed BufferGeometry. Seeded
   (mulberry32). BFS growth so the branch cap trims the deepest level
   evenly. Per branch: stepped path with smoothed noise (gnarl), droop,
   curl; tapered tube with parallel-transport frames; children terminal or
   lateral, azimuth from twist/golden angle, optional planar (sea-fan)
   constraint. Joints get spheres; leaves get a tip (`trumpet` = flared
   tube + torus lip, `bulb`, `beads`, `knob`, `none`). "Nodules" = small
   spheres scattered on tube surfaces. Multiple trunks are spread on a
   Fibonacci cap whose angle is `burst` (0 bouquet → 1 full urchin).
   Attributes: position, normal, color, `aFlex`, `aRad` (radius/baseR,
   clamped); `userData.gt` keeps the per-vertex gradient param so colour
   changes recolour without rebuilding.
6. `place(G,Q)` normalises the mesh to bounding radius 1.6 at the origin
   and sets wobble amplitude in object units.
7. Bubbles: InstancedMesh, iridescent transmissive spheres drifting upward.
8. `changed(k)`: material keys apply instantly, colour keys recolour,
   bubbles/backdrop update alone, anything else debounced rebuild (70 ms).
9. Explore: `mutate()` (gaussian on numbers, hue/lightness shifts on
   colours, occasional select flips, 35% reseed). Thumbnails are rendered
   one per frame on the **main renderer** with the default camera pose and
   copied via drawImage (hence `preserveDrawingBuffer:true`); main loop
   is paused while the overlay is open; `closeExplore()` restores state.
   Thumbnail cap is 1000 branches vs 1800 for the main view.
10. Input: OrbitControls (auto-rotate), tap without drag = poke, keys
    R / E / Space / Esc. `viewOff()` shifts the projection so the subject
    isn't hidden under the open panel on wide screens.

## Testing
`tests/smoke.mjs` opens the page headlessly. Drive UI changes by
setting inputs and dispatching `input` events — `P` is module-scoped, not
on `window`. Example (coral anemone on dark):
```
(()=>{const s=(k,v)=>{const e=document.getElementById('i_'+k);e.value=v;e.dispatchEvent(new Event('input'))};s('trunks',14);s('burst',1);s('tipStyle','bulb');s('depth',3);s('bg','dark');document.querySelector('[data-pal=coral]').click()})()
```

## Known issues / rough edges
- Very pale root colours (lavender preset) glow almost white — SSS fill
  plus tone mapping. Lower Translucency or darken col0; could clamp SSS by
  luminance.
- Bubbles look dark/black on dark backdrops (transmission samples a dark
  background).
- Bushy settings (many trunks × bulbs) reach ~600k verts; not yet profiled
  on a real iPad.
- Tube normals ignore taper slope; wobble doesn't update normals (fine at
  current amplitudes).
- Root of a single-trunk tree is a plain sphere cap floating in space (no
  ground).

## Ideas not yet done
- Frosted/blurred see-through (jelly diffusion) — costs more on iPad.
- Thickness-aware SSS from a baked per-vertex thickness or depth-peel.
- Ruffled/folded cup lips closer to ref 1; tendrils with bead ends (ref 3).
- Soft-body squash on poke, not just sway.
- Shareable state in `location.hash`.
