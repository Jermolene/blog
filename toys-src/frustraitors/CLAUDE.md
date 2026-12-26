# Frustraitors

A game of traitors for a family Christmas, after Werewolf and the TV show The Traitors. Started 2026-12-26 at Jeremy's request, as Frustrators; renamed Frustraitors the same day (game id `FR` and the `fr.*` storage keys kept). British English throughout, family-friendly (children of about 8 and up in the room), so it's gently spooky with no gore.

Built like Quizbuzz, and from the same parts: a castle's great hall on the big screen (an iPad on `#host`, AirPlayed), everyone's phone joined by QR code over the Wi-Fi (`toys-src/shared/lan.js`, game id `FR`), and in the practice castle (no hash) eight phones on the page with robots.

## Build and run

```
cd ..; node build.mjs frustraitors
```

Writes `../../static-assets/games/frustraitors/index.html` and `frustraitors-standalone.html` here (gitignored, for tests). `build-hook.mjs` takes Quizbuzz's question bank (`bank()` from `../quizbuzz/build-hook.mjs`), keeps the general knowledge questions of difficulty 1–2 (984 at the start) and scrambles them the same way. Fonts are Cinzel and Lora from Google Fonts, with serif fallbacks offline. After a rebuild run `node build-toys.js`, `node build-screenshots.js games/frustraitors` and `node build-social.js games/frustraitors` in the blog root.

Test hook: `?speed=20` runs the clock and robots twenty times faster. `node shared/test/lan.mjs frustraitors` (from `toys-src`) joins two phones over real WebRTC, drops and brings them back.

## Decisions (Jeremy, 2026-12-26)

- **Winning**: as in The Traitors. The faithful win when every traitor is banished; the traitors win when they equal or outnumber the faithful.
- **Between round tables**: all four of quiz questions, group missions, secret tasks in the room and anonymous questions about each other.
- **Murders**: the traitors choose a victim every night.
- **Audience**: family Christmas, manor-house look.

## How a game goes

Lobby (4–12 guests; traitors Auto = 1 up to 6 guests, 2 up to 9, then 3, so six guests get one traitor and at least two Round Tables, or set 1–3) → everyone looks at their role → day after day:

1. **Breakfast** (from day 2): who was murdered, or that a shield saved someone.
2. **Secret task**: each living guest gets a dare (`DARES`) to do in the room unnoticed.
3. **Activity**, alternating: odd days **The Library** (4 quiz questions, £50 a right answer; the best scorer, fastest on ties, secretly holds the **shield** for that night), even days a **mission** in turn: *The Portrait Gallery* (remember five symbols), *Stars in the Ballroom* (count the stars, within 2), *Pull the Cracker* (react under 500 ms). £100 for each guest who succeeds; the big screen shows only the castle's total, so a traitor can quietly do badly.
4. **Whispers**: an anonymous "Who is most likely to…?" (`WHISPERS`), results as bars.
5. **Confession**: did you do your secret task? £50 each, honour system.
6. **Round Table**: talk on a clock (1/3/5 min, host's Next cuts it short), secret votes, read out one by one; a tie is revoted between the tied guests by everyone else; a second tie banishes nobody. The banished guest's role is revealed.
7. **Night**: every phone shows the same list. Traitors' choices pick the victim (most votes among traitors, ties random, choices of a fellow traitor ignored, a random faithful if none); faithful choices are a decoy. Shield holders survive.

## Keeping roles secret

- Every phone shows the same screens whatever its role: the same words, buttons and lists, night included.
- The role, fellow traitors, shield and secret task appear only while the red seal at the bottom is held down (`Pad.peek`), on a plain overlay in the same colour for both roles. "I've seen it" unlocks only after a peek, the same on every phone.
- Nothing secret ever appears on the big screen, so the host plays on a phone like everyone else.

## Architecture

- **The host is the authority**; the game is one async script, `runGame()`, using `until(done, ms)` and `beat(ms)` on a pausable virtual clock. Ending a game bumps `GEN`, and the old script stops at its next wait. The host's **Next** cuts the current wait short.
- **Phones are dumb**: `show(p, view)` sends a complete screen, plus name, seat, pot and `secret`; a rejoin resends it. `ask(list, view)` opens a question with a fresh `k`; phones answer `{t:'resp', k, v}` and stale answers are ignored. Screens (`s`): `join`, `msg` (optional `btn`, `needPeek`), `q`, `pick`, `yesno`, `seq`, `num`, `react`, plus `rtcjoin`, `reply`, `lost`.
- **Round the table (2026-12-26)**: for an iPad propped at the end of the table, a phone that isn't being asked anything shows its own copy of the big screen (`s:'mirror'`): `renderStage` keeps the scene's HTML in `H.mirror` and resends it to watching phones whenever it changes, and phone CSS (`.pad .mirror …`) reflows it. The ballroom's stars are turned on their side for a phone, the Round Table clock runs on the phone (`endsIn`), and out-of-the-game guests and the end screen put their own note above the copy. Safe because nothing secret is ever on the big screen.
- **End game** during a game asks first, then reveals every role and the pot (`endEarly`, stage `end` with `w:'E'`); the traitors still in it are told they got away with it. **New game** then goes back to the lobby.
- In `#host` the lobby has **Back to practice**, which returns to the practice castle (asking first if anyone has joined).
- Transports, join card, away notice and phone controls (act on pointer, no scrolling, rotation fix) are Quizbuzz's.

## Not yet done

- Untested on real phones, the iPad and AirPlay.
- No recruitment of faithful by the traitors, no banishment endgame (the show's final vote), no music.
