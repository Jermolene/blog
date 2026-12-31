# Hit or Miss

Geography game for 1-4 players sharing one iPad or phone, or for a phone each on the same Wi-Fi. Everyone pins the
same named city or town on a blank map of Great Britain (coast, rivers and lochs only); the
nearer the pin the more points, with a bonus for the closest. Formerly titled "Pinpoint Britain".

It came as a handover from a claude.ai artifact on 2026-12-30 and is now published at `games/hit-or-miss`.

## Layout

- `src/index.html` — the whole game: CSS, markup and one plain inline script. **Edit this**, then run
  `node build.mjs hit-or-miss` in `toys-src`, which writes `static-assets/games/hit-or-miss/index.html`.
- `src/map-data.js` — map outlines, inlined by the build so that the game works opened from disk:
  `window.HIT_OR_MISS_MAP={gb, other, rivers, lakes}`, each a list of flat `[lon,lat,lon,lat,…]` arrays (3 d.p.).
- `tools/build_map.py` — regenerates `src/map-data.js` from Natural Earth 1:10m (needs `shapely`).
- `tools/fetch_natural_earth.sh` — downloads the source layers into `tools/ne/` (about 50 MB; gitignored).
- `tests/table.mjs` — whole games for 1 to 4 players round one device, opened from disk.
- `tests/options.mjs` — the time limit, a map that stays put, scoring, looking round the scoring screen, ending early.
- `tests/asked.mjs` — no place comes twice until its set runs out, across reloads, and the button that forgets them.
- `tests/lan.mjs` — a whole game over real WebRTC: a host sharing its device, two phones and a latecomer.
  `shared/test/lan.mjs hit-or-miss` covers joining, reconnecting and wrong codes.

Fonts (Barlow, Barlow Condensed) come from Google Fonts with system fallbacks. Natural Earth is public domain.

## Ways to play

The home card offers the same choices as Bowling Bear: round this device, host, join, or practise alone. `mode` is
`table`, `solo` or `lan`. `T` is the table game and its remembered set-up; `S` is the game being played, which is `T`
itself, a one-player copy, or (`lan`) this device's picture of the host's game.

**A phone each** (the section before "boot"), over `toys-src/shared/lan.js`, game id `HM`:

- Everyone pins at once, each on an upright map with one plate. The host plays too, and can add players who share its
  device; they pin one after another.
- The host keeps the game in `net.G` and sends its public state to everyone after every change (`push`):
  `{seq, phase: lobby|aim|reveal|final, r, rounds, limit, played, place, players, locked, pins}`. `pins` is empty until the reveal, so
  no phone holds anyone else's pin before then. `seq` goes up with each new phase, and `apply(v)` starts a phase afresh
  only when it changes. Phones send `{t:'lock', q:seq, lon, lat}` (or `none:true` when time ran out with no pin down)
  and `{t:'leave'}`, after which nobody waits for them.
- With a time limit each device runs its own clock; the host also reveals the round 5 s after everyone should have
  finished (`G.due`), in case a phone has gone quiet.
- The round is revealed when every player still here has locked in, or when the host presses Don't wait. Only the host
  scores and goes on to the next place.
- A pin locked in while the link is down is sent again when the next state shows the host hasn't had it.
- A new phone can join at any time (the host's Invite button) and comes straight in. Someone who missed a round has no
  distance for it, so `shots` counts the rounds each player had a pin in, for the average miss.
- `COLORS` has eight; a ninth player shares the first one's.

## How it works (round one device)

- **State** `S` is plain JSON: `phase` (`setup | aim | hold | reveal | final`), `n`, `names`, `tier`, `rounds`,
  `limit` (seconds a pin, or 0), `swing`, `list` (indices into `PLACES`), `r` (round), `order`, `turn`, `pins`
  (null: out of time), `pts`, `wins`, `km`, `shots`, `played` (rounds scored), `scored`.
  Set-up choices persist in `localStorage['hit-or-miss.setup']`.
- **Places asked** `asked` (names, so that editing `PLACES` does no harm) is kept in `localStorage['hit-or-miss.asked']`,
  as Quizbuzz keeps its questions. A place joins it when its round starts, not when it is drawn. `draw()` deals unasked
  places first; when too few are left for a game it uses them all, forgets the rest of the set and deals from those.
  The set-up and host cards show how many of the chosen set have gone, with a "Forget asked places" button, which
  forgets both sets. With a phone each, only the host's device remembers.
- **Seats** `seats(n)`: 1 player upright at the bottom edge; 2 at the short ends (left/right in landscape,
  bottom/top in portrait); 3-4 at corners (BL, TL, TR, BR), facing in at 45 degrees. Each seat is `{x,y,a}`
  where `a` is the clockwise rotation that puts north away from that player.
- **View** `{s,cx,cy,a}`: scale (px per map unit), map centre, rotation about the screen centre.
  `toScr` / `toMap` convert; `home(seat)` gives the reset view for a seat; `flyTo` animates, turning the short way.
  Projection is equirectangular scaled by cos(55 deg): `proj(lon,lat)`.
- **Map stays put** (`swing` 0): one upright seat for everybody, drawn by `soloPlate()`, which phones use too.
- **Clock** `tick()`, every frame: starts once the map has settled, and waits while the end-the-game card is up (not
  with a phone each). At zero `lockPin()` locks whatever is there.
- **Plates**: one DOM `.plate` per seat, anchored at the seat point and rotated to face it. `plates()` re-renders
  them all from state; buttons use `data-act="lock" | "next"` with one delegated click handler.
- **Gestures** (canvas pointer events): one-finger drag pans, two-finger pinch zooms about its midpoint,
  wheel zooms, a tap under 9 px of movement and 600 ms drops the pin. Disabled while the view is animating.
  On the scoring screen two fingers (or shift and the wheel) also turn the map, and it flies back to `rev.view` `REST`
  ms after the last touch.
- **Turn flow**: `newGame → startRound → startTurn` (map flies to that seat's home) → tap → Lock in → pin fades,
  next `startTurn`; after the last player `startReveal` turns the map to the closest player, frames answer + pins,
  shows pins furthest first. `finish()` shows standings, rotated to the winner.
- **Scoring** `score()`: 100 within 5 km, falling off exponentially (30 km 78, 100 km 39, 300 km 5), and `CLOSEST` (20)
  more for the closest of several. Ties: rounds won, then average miss. Solo: a hit is within `SOLO_HIT_KM` (30).
- **Leaderboard**: totals on the plate the map faces after each round, and the final card.
- **Drawing**: one canvas, redrawn only when `dirty` or before `animEnd`. Map paths are `Path2D` in map units.

## Known gaps

- Tested headlessly, including pans, synthetic pinches and real WebRTC between browsers, but not yet on a real iPad
  or phone, nor with real cameras reading the codes.
- `PLACES` coordinates (32 cities, 74 towns) were written from memory, then checked against GeoNames on 2026-12-30:
  every one is within 1.6 km (Northampton is the furthest out).
- Seven rivers (Tyne, Clyde, Mersey, Tees, Spey, Dee, Forth) are hand-sketched from a few waypoints in
  `build_map.py` (`M=[…]`, lat,lon pairs) because Natural Earth lacks them; they look angular when zoomed.
  OS Open Rivers would be the proper source.
- Taps are visible to everyone at the table; only locked pins are hidden.
- No sound. Four corner plates overlap on a phone.
- Corner plates cover part of the map at the home view on small screens.

## Conventions

- Keep it a single page with plain scripts; the build only inlines files.
- Single light theme by design; colours are the `:root` tokens plus literal map colours in `drawMap`.
- Respect `prefers-reduced-motion` (the `reduced` flag skips animations).
