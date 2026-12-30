# Hit or Miss

Round-the-table geography game for 1-4 players sharing one iPad or phone. Everyone pins the
same named city or town on a blank map of Great Britain (coast, rivers and lochs only); the
closest pin takes the round. Formerly titled "Pinpoint Britain".

It came as a handover from a claude.ai artifact on 2026-12-30 and is now published at `games/hit-or-miss`.

## Layout

- `src/index.html` — the whole game: CSS, markup and one plain inline script. **Edit this**, then run
  `node build.mjs hit-or-miss` in `toys-src`, which writes `static-assets/games/hit-or-miss/index.html`.
- `src/map-data.js` — map outlines, inlined by the build so that the game works opened from disk:
  `window.HIT_OR_MISS_MAP={gb, other, rivers, lakes}`, each a list of flat `[lon,lat,lon,lat,…]` arrays (3 d.p.).
- `tools/build_map.py` — regenerates `src/map-data.js` from Natural Earth 1:10m (needs `shapely`).
- `tools/fetch_natural_earth.sh` — downloads the source layers into `tools/ne/` (about 50 MB; gitignored).
- `tests/table.mjs` — whole games for 1 to 4 players round one device, opened from disk.

Fonts (Barlow, Barlow Condensed) come from Google Fonts with system fallbacks. Natural Earth is public domain.

## How it works

- **State** `S` is plain JSON: `phase` (`setup | aim | hold | reveal | final`), `n`, `names`, `tier`, `rounds`,
  `list` (indices into `PLACES`), `r` (round), `order`, `turn`, `pins`, `wins`, `km`, `scored`.
  Set-up choices persist in `localStorage['hit-or-miss.setup']`.
- **Seats** `seats(n)`: 1 player upright at the bottom edge; 2 at the short ends (left/right in landscape,
  bottom/top in portrait); 3-4 at corners (BL, TL, TR, BR), facing in at 45 degrees. Each seat is `{x,y,a}`
  where `a` is the clockwise rotation that puts north away from that player.
- **View** `{s,cx,cy,a}`: scale (px per map unit), map centre, rotation about the screen centre.
  `toScr` / `toMap` convert; `home(seat)` gives the reset view for a seat; `flyTo` animates, turning the short way.
  Projection is equirectangular scaled by cos(55 deg): `proj(lon,lat)`.
- **Plates**: one DOM `.plate` per seat, anchored at the seat point and rotated to face it. `plates()` re-renders
  them all from state; buttons use `data-act="lock" | "next"` with one delegated click handler.
- **Gestures** (canvas pointer events): one-finger drag pans, two-finger pinch zooms about its midpoint,
  wheel zooms, a tap under 9 px of movement and 600 ms drops the pin. Disabled while the view is animating.
- **Turn flow**: `newGame → startRound → startTurn` (map flies to that seat's home) → tap → Lock in → pin fades,
  next `startTurn`; after the last player `startReveal` turns the map to the closest player, frames answer + pins,
  shows pins furthest first. `finish()` shows standings, rotated to the winner.
- **Scoring**: closest pin +1; final ties broken by lower total km. Solo: a hit is within `SOLO_HIT_KM` (30).
- **Drawing**: one canvas, redrawn only when `dirty` or before `animEnd`. Map paths are `Path2D` in map units.

## Known gaps

- Tested headlessly, including pans and synthetic pinches, but not yet on a real iPad or phone.
- `PLACES` coordinates (32 cities, 74 towns) were written from memory, then checked against GeoNames on 2026-12-30:
  every one is within 1.6 km (Northampton is the furthest out).
- Seven rivers (Tyne, Clyde, Mersey, Tees, Spey, Dee, Forth) are hand-sketched from a few waypoints in
  `build_map.py` (`M=[…]`, lat,lon pairs) because Natural Earth lacks them; they look angular when zoomed.
  OS Open Rivers would be the proper source.
- Taps are visible to everyone at the table; only locked pins are hidden.
- No way to abandon a game mid-round except reloading. No sound.
- Corner plates cover part of the map at the home view on small screens.

## Conventions

- Keep it a single page with plain scripts; the build only inlines files.
- Single light theme by design; colours are the `:root` tokens plus literal map colours in `drawMap`.
- Respect `prefers-reduced-motion` (the `reduced` flag skips animations).
