# Quizbuzz

Renamed from Hands on Buzzers on 2026-10-27 (title, QR prefix `HB1` → `QB1`, storage keys `hob.*` → `qb.*`, BroadcastChannel and bank key `hands-on-buzzers` → `quizbuzz`).

A Buzz!-style family quiz for Christmas: a late-60s colour TV studio on a projected iPad, a buzzer on everyone's phone, and a toddler button with real power. Single self-contained HTML file. To be hosted on jermolene.com.

Owner: Jeremy Ruston (Jermolene). British English everywhere: spelling, culture, questions.

## Build and run

```
cd ..; node build.mjs quizbuzz        # bank from questions/verified/*.json (QB_BANK=questions/other to use another folder)
```

Produces:
- `quizbuzz.html`: the page body as published to the Claude artifact (no doctype; the artifact wraps it)
- `quizbuzz-standalone.html`: same, as a full HTML document (what the tests open)
- `../../static-assets/games/quizbuzz/index.html`: the published toy (see "On jermolene.com" below)

`src/index.html` is the source (it was `src/game.html` until 2026-10-30, and the build was `build.py`). `toys-src/build.mjs` builds it like the other multiplayer games (see `toys-src/README.md`): it inlines `../shared/vendor/qrcode.min.js` (qrcode-generator 1.4.4, MIT), `../shared/vendor/jsQR.min.js` (jsQR 1.4.0, Apache-2.0) and the shared LAN code `../shared/lan.js`. `build-hook.mjs` replaces `__BANK__` with the question bank (JSON, XOR-scrambled with the key `quizbuzz`, then base64, so answers are not readable by viewing source) and `/*__FONTS__*/` with base64 woff2 faces (Shrikhand display, Michroma labels, Jost body; all free, OFL).

## On jermolene.com

This folder lives at `toys-src/quizbuzz/` in the blog repo (until 2026-10-30 it was a separate repo in the gitignored `local/`; its history wasn't carried over). The toy at `static-assets/games/quizbuzz/index.html` is a **build output**: edit `src/index.html` here and rerun `node build.mjs quizbuzz` in `toys-src`, never the toy directly. The build adds the site's toy `<meta>` tags (description, `toy-category` games, theme colour), `../pwa.js` and the manifest/icon links; the site's shared service worker and generated manifest replace the handover's own `dist/sw.js` and manifest, which are gone. `icon.svg` lives in the toy folder; render it with `./build-icons.sh` in the blog repo. After a rebuild, run `node build-toys.js` and `node build-screenshots.js games/quizbuzz` there.

Live at `https://jermolene.com/games/quizbuzz/#host`.

## Page modes (URL hash)

| URL | What it is |
|---|---|
| `index.html` | **Studio**: stage + host controls + six in-page buzzer pads + toddler pad, joined by an in-page loopback. Robot players for testing alone. |
| `#host` | **The real thing.** Projector page only. Phones join over the LAN with QR codes (WebRTC); buzzer windows on the same device also work (`BroadcastChannel`). On the day: open `jermolene.com/…/#host` on the iPad and AirPlay it. |
| `#QB4O…*` | What a phone opens from the projector's QR: the host's WebRTC offer. Tap Join, show the reply QR to the iPad, then it becomes a buzzer. |
| `#pad` | One full-screen buzzer in another window on the same device. |
| `#toddler` | The toddler's phone: one circle per player to attack. |

Test hook: `?speed=6` runs the game clock and robots six times faster.

## Architecture

- **The host is the authority.** All state is in `H` (players, phase, round line-up, question, answers). Timing uses a pausable virtual clock (`Clock`, `after`, `later`, `autoNext`); `setPhase` bumps `H.gen` so stale timers die.
- **Phones are dumb.** After any change the host calls `sync()`, which sends every player a complete snapshot of their screen from `padView(p)` and the toddler `todView()`. Reconnection is therefore free: resend the snapshot.
- **Messages up** (phone → host): `hello`, `join {name}`, `ready {v}`, `ans {q, i}`, `bet {v}`, `choose {target}`, `chaos {target}` (toddler), `ping`.
- **Messages down**: a view object; `s` names the screen (`join`, `tut`, `msg`, `q`, `bet`, `verdict`, `choose`, `watch`, `toddler`).
- **Round the table (2026-12-26)**: for an iPad propped at one end of the table rather than on a TV, each phone carries what is hard to read from there: its place beside the score (`place`, "=2nd" on a tie), the standings at each round's start, the scores and the end (`board`), the race in The Final Furlong (`race`, all horses, yours ringed), and the question clock as a draining bar, which in The Countdown also shows what a right answer is worth now (`left`/`dur`/`paused`, run by the phone in real milliseconds; Pause resyncs the phones). The cracker holder's phone says so. Podium names (23 px, 19 px past ten letters) and scores (50 px) are bigger.
- **Phone controls (2026-12-26)**: answers, bets, targets and toddler hits act on `pointerdown`; other pad buttons on `pointerup` within 30 px of the button, because iOS drops the click when a finger slides a little. Copy and Join wait for the click (Safari wants it for the clipboard and camera). `#pad` and `#toddler` pages are `position:fixed`, `touch-action:none`, with touchmove and gesture events cancelled, so they never scroll, pan or zoom. `layout()` clears a capped width before measuring, which is what kept a phone narrow after turning landscape and back.
- **Drop-outs (2026-12-26)**: an away player gets a mustard notice on the stage (`syncAwayNote`) saying how to get back in, the Join code button turns mustard, and the phone's "Lost the studio" screen gives the three steps.
- **Transport seam** (top of the script, "transports"): host side needs `send(pid, msg)` and `seen(pid)` (last-heard time for away detection); guest side needs `send(msg)` and calls back with each view. Implementations: `makeLoopback` (studio), `makeChannelHost` / `makeChannelGuest` (multi-window), `makeRtcHost` / `makeRtcGuest` (LAN), and `makeMultiHost` (channel + LAN together, used by `#host`). Away: silent for 6 s → podium dims, treated as no answer.

## LAN transport

Since 2026-10-30 the transport is the shared `toys-src/shared/lan.js`, the same in Quizbuzz, Bowling Bear and Trackaholic: its header explains joining, the codes and reconnecting. `makeRtcHost` and `makeRtcGuest` adapt it to the transport seam; the game's own `LAN()` became `hostLAN()`. What changed then: codes are `QB4` (older ones get "from an older Quizbuzz"); phones get 4 spare links, each tried for 20 s, instead of one tried for 12 s; a reply can be pasted into the join card and copied from the phone ("Copy code as text"); the practice studio's card has "Scan its code" and "paste it" for phones whose camera app won't open links; the camera switch is remembered as `qb.cam`. The notes below are from before the move, and the details they give still hold unless they say otherwise.

Before that, Quizbuzz had its own copy of Bowling Bear's signalling: compact SDP in a QR, one invite at a time, the host scans the phone's answer QR. Differences from Bowling Bear at the time:
- The projector QR is a URL (`…/quizbuzz/#QB2O…*`), so phones scan it with the normal camera app and land straight in the game.
- **Compact codes (2026-10-29, `QB2`)**: only ufrag and password (6 bits a character), the sha-256 fingerprint, setup role and up to 3 host candidates (IPv4, then mDNS, IPv6 only if nothing else) as bytes; the rest of the SDP is rebuilt from a template. Encoded in a 41-character alphabet (`0-9A-Z+-./:`, three characters per two bytes) that is safe in a URL fragment and fits QR alphanumeric mode; `qrDataURL` puts the address part in a byte segment and the code in an alphanumeric one, error correction L. Join QR 81×81 → 41×41 modules, reply 33×33. Old `#j=QB1…` links get "from an older Quizbuzz".
- In `#host` mode the join card sits on the stage beside the screen (`#joinOv`, `syncJoinCard`), not inside it, with a 516px QR so it scans from 6–8 feet: throughout the lobby, and in a game when the host taps **Join code** (it then covers the right of the screen). The practice studio has no live card.
- The iPad's camera scans reply codes continuously (`startReplyCamera`, BarcodeDetector or jsQR). A small preview sits under the join QR, with a button to switch between the front and back cameras (`flipCamera`, remembered as `qb.cam`). Paste is not needed.
- After each connection a fresh invite replaces the QR. Two phones scanning the same code: the second needs to scan again.
- Phones send `hello {pid}` with a persistent id (localStorage), so a phone whose page was reloaded or discarded rescans the code (**Join code** button on the host bar during a game) and gets its own podium back.
- **Spare lines (2026-10-29)**: a dropped WebRTC link can't be revived from storage (each connection needs fresh keys and addresses swapped). So after every `hello` the host makes a spare offer for that phone and sends it over the live link (`{s:'spare',n,sdp}`); the phone answers it (`{t:'spare',n,sdp}`), both with their ICE candidates stripped (`noCands`), so the spare sits idle. When the live link dies the phone `addIceCandidate`s the host's saved candidates; the host learns the phone as a peer-reflexive candidate and the spare opens, then says `hello` and a new spare is made. Triggers on the phone: channel closed, connection `failed`, `disconnected` for 2.5 s, nothing heard for 6 s (the host answers `ping` with `{s:'pong'}`), or no pong within 1.5 s of the page becoming visible. Screen shows "Back in a moment" meanwhile; after 12 s without success, the old "Lost the studio" rescan message. Phones also hold a screen wake lock (`keepAwake`). `tests/rejoin.mjs` covers kill ×2, a spare idle for 60 s, and a silent link (`debug().mute()`). Not yet tried on a real locked iPhone.
- "This is the toddler's phone" on the join screen makes that phone the toddler.
- `primeCamera()` on both sides, because Safari only offers LAN ICE candidates after camera permission.

Tested headless across separate Chromium processes (`tests/lan.py`): three phones join, play, and one reconnects mid-game. **Not yet tested on real iPhones/iPad.** First real test: iPad on `#host`, two iPhones scanning.

## Rounds

Line-up: Quick on the Draw, then 2/3/5 random middle rounds (Short/Standard/Long), then The Final Furlong. 5 questions per round (decision: keep 5 for now).

| id | Round | Rule |
|---|---|---|
| draw | Quick on the Draw | right answers score 500/400/300/250/200/150 by speed |
| pick | Pickpocket | right = 200; fastest right steals 300 from a chosen player |
| cracker | Pull the Cracker | holder answers; right passes it on; bang at 35–60 s costs 500; two goes |
| count | The Countdown | points drain 1000 → 50 over 15 s; wrong −250 |
| wager | Double or Nothing | category shown first; bet 100/250/500/all in; right +bet, wrong −bet |
| lives | Last One Standing | 3 hearts; wrong or none −1; 250 per heart left, +250 for sole survivor; if all would go out, nobody does |
| furlong | The Final Furlong | horse race; start ahead by up to 25% of the track in proportion to score; fastest right +0.24, other right +0.17; ends when someone finishes or after 10 questions; prizes 1500/750/300 |

Scores never go below zero.

The podiums stand in score order, highest on the left (seat order while tied), and slide when it changes (`slidePods`, Web Animations, so the constant redraws don't restart a slide). The order is held while a question is up. Since 2026-12-26.

## Mastermind

A second game, chosen in the lobby with **Quiz Mode** (`H.settings.game`: `show` or `mm`). Added 2026-12-30 from Fergus Ruston's fork. It is written as additions: the quiz show's rounds are untouched, and the code sits in the `mm…` functions plus `ROUNDS.mm`.

- **Choosing**: on Start every phone picks a specialist subject (any themed set or general category, `mmSubjects`), then a level: Random (listed first, as the default), Easy, Medium or Hard (`MM_LEVELS`). 30 seconds (`MM_PICK_MS`); anyone who hasn't finished gets Random, and a random subject if they have none (`mmClosePick`).
- **No repeats**: players may share a subject. `mmOpen` shows a level as taken once the subject couldn't give everyone on it ten different questions, so a small set holds fewer players. `H.mm.asked` keeps this game's questions apart.
- **In the chair**: players go in seat order, ten questions each (`ROUNDS.mm.n`), 15 seconds a question, answered on their own phone, which shows "Question 3 of 10". The stage shows the question and the verdict; other phones show who is in the chair.
- **Scoring**: a right answer scores by the question's own difficulty, 100/200/300 (`MM_PTS`). Random draws 35% easy, 45% medium, 20% hard (`MM_MIX`, `mmRandomLevel`) from whatever the subject has left.
- **The end**: a board of scores with each player's subject and level; ties go to the faster total answering time (`mmMs`).
- **Skips**: a skipped question costs no time but is spent (`H.mm.skipped`). If the chair's subject runs dry, the skipped ones come back (`mmAsk`), so a small set can't stop the game.
- The subject list on the phone scrolls, with buttons at least 44px tall.
- The lobby hides Length, the question sets and the running order while Mastermind is chosen. The toddler still works: a pie takes 150 from whoever it hits, and the chair's phone is sent freeze and jumble (`perm`, `frozenMs`) as in the quiz show.

## The toddler

Decision: real power, and the toddler chooses whom to attack. Their phone shows a big coloured circle (initial) per player. A tap throws something at that player's podium, then a 25 s recharge ring. During a question, if the target can still answer: one of **freeze** (their buttons iced for 6 s), **jumble** (their answer buttons reorder), or **pie** (−150). At other times always **pie**. In the lobby a tap just makes confetti. Turned off with the Toddler button setting. The toddler's phone and the lobby (under the setting) say what the buttons do.

## Host role

Chosen per game in the lobby: **Playing** (Jeremy is a contestant; nothing on the host screen reveals an answer early) or **Quizmaster** (does not score; can skip, flag, and tap a podium ±100). Flagged questions are kept in localStorage and can be copied from the lobby.

## Question bank

- `questions/verified/*.json`: **1,161 questions**, every one checked against a source by an agent other than its writer (logs alongside, in `verified/` and `checked-batch2/`). This is what `build.py` uses. By category: History 128, Geography 134, TV & Radio 123, Film 132, Pop Music 123, Food & Drink 130, Books & Words 131, Science & Nature 135, Christmas & Miscellany 125. Since 2026-12-25 `food.json` belongs to the Food & Drink set (below), not General knowledge. Sport was dropped on 2026-12-24 at Jeremy's request, along with 11 sports questions filed elsewhere (snooker, darts, cricket, the Grand National, golf, football, the Olympics); the Bullseye, Live Aid and Billy Elliot questions followed on 2026-12-25. On 2026-12-31 two questions that appeared twice were cut to one copy each: Inspector Morse's first name stays in TV & Radio (removed from Books & Words) and the FitzRoy sea area stays in Geography (removed from Christmas & Miscellany).
- `questions/themes/*.json`: themed sets, each its own category with subcategories, ticked in the lobby's **Questions from** checkboxes (one per set, in `THEMES` order) alongside General knowledge (any mix, at least one; saved as `sets` in `qb.settings`, which replaced a single `qs` choice on 2026-12-24 and is migrated from it). Theme codes are listed in `THEMES` in `src/index.html`. When a themed set is the only one ticked the subcategories stand in for categories: shown as "Alan Partridge · Travel Tavern" and not repeated back to back. Format `{code, category, questions:[{id, subcategory, question, answer, wrong:[3], hint, explanation, d?}]}`; `build-hook.mjs` turns each into a bank item with `c` = code and `s` = subcategory (difficulty 2 unless `d` is given; hint and explanation unused). Asked-question memory is cleared per set when fewer than 12 are left.
  - 2026-12-25, seven more sets, each written and checked by an agent with `questions/briefs/THEME_BRIEF.md` (every answer and distractor confirmed by web search or a named source; logs alongside as `<file>.log.md`, including what was dropped): `food-drink.json` (code `food`, 41 new questions; played together with `verified/food.json`, so Food & Drink left General knowledge and is ticked by default; saved settings from before gain it once, marked by `setsV: 2`), `nature.json` (`nature`, 45), `christmas-music.json` (`xmusic`, 46), `kids-animals.json` (`animals`, "Animals for Children", 48, simple wording for 5–10-year-olds), `peep-show.json` (`peep`, 48, kept clean enough for children in the room), `modern-family.json` (`modfam`, 45) and `british-beers.json` (`beer`, 45). The agents shared a 200-search budget that ran out near the end; unchecked questions were dropped, and the last of the Nature and Animals questions were checked by reading their sources directly.
  - 2026-12-30, two more sets contributed from the fork at ergusto.com/quiz, written by one agent and each checked by another with `questions/briefs/THEME_BRIEF.md` (logs alongside): `titanic.json` (`titanic`, 47: The Ship, The Voyage, The Sinking, The 1997 Film; checked against Wikipedia) and `real-housewives.json` (`rhw`, "The Real Housewives", 46: The Franchise, Beverly Hills, New York & New Jersey, Atlanta & Orange County; checked against Wikipedia, Bravo and press, kept to light facts about the shows and careers). Nothing was dropped in checking.
  - 2026-12-30, later the same day, also from the fork: `friends.json` (`friends`, 100: The Six Friends; Family, Flames & Neighbours; Famous Moments; Behind the Scenes) and `the-office-us.json` (`office`, "The Office (US)", 100: Dunder Mifflin, The Staff, Pranks & Plots, Cast & Crew), each written by one agent and checked by another. Alan Partridge, Christmas Music, Nature, Peep Show, Titanic and The Real Housewives were topped up, first so each has at least 20 easy, 20 medium and 20 hard questions (the fork's Mastermind game lets a player choose a level), then with easy and medium questions to bring each back to the brief's 35/45/20 split at about 100 questions (Alan Partridge 107 at 29/52/19, Peep Show 95 at 34/45/21: their writers stopped when the honestly easy facts ran out). No question was deleted, and Titanic and The Real Housewives had questions reworded after a review of each set as a whole. Each set's log has a dated section for its changes.
  - 2026-12-30, evening, also from the fork: about 60 more questions in each of the nine general categories and in eight themed sets (Alan Partridge 53, Peep Show 42 and The Office 58, where the honestly easy facts ran out), 991 in all, split 21 easy/27 medium/12 hard. Each was written and checked by the same agent, not a second one: right answers against a page it read (mostly Wikipedia, one source a fact), wrong options mostly not looked up. Logs are in each set's `.log.md` under "2026-12-30: 60 more questions". Second check on 2026-12-31 of the 953 still in the game: all read by a different agent, and compared by script with the pages their logs cite; weak matches and doubtful points were read or looked up, but not every wrong option was. Three changed (Toblerone in `food.json`, na-102 and na-149 in `nature.json`; see those logs).
  - 2026-12-31, `titanic.json` is now about the 1997 film only, as first intended: the 111 questions on the ship and the 1912 sinking were removed, the 49 film questions kept and 51 added (100, 35/45/20, one subcategory, The 1997 Film). Eight plot questions were checked against a draft screenplay rather than the finished film; see the log.
  - 2026-12-31, `life-in-the-uk.json` (`lifeuk`, 100, 35/45/20: A Long History, Government & Law, Customs & Culture, Nations & Places), written from the official handbook for the citizenship test (3rd edition, 2013, with later patches; the PDF is not in the repo). Written and checked by the same agent, against the handbook and Wikipedia. The handbook's sport is left out, as are rules and figures likely to change. See the log for what was dropped, including a handbook mistake.
  - 2027-01-01, `jurassic-park.json` (`jurassic`, "Jurassic Park", 122, 35/44/20: People, The Dinosaurs, Story & Lines, Behind the Scenes), about the 1993 film only. Written and checked by the same agent against Wikipedia, Wikiquote and the Jurassic Park wiki; wrong options were not looked up. Kept free of gore. See the log.
- `questions/lint.mjs` reviews a themed set as a whole, which a fact-check of one question at a time cannot: questions whose wording gives away another's answer, near-duplicates of questions elsewhere in the bank, the easy/medium/hard split, and wording likely to date. `node questions/lint.mjs` runs it over every set (add `--strict` to fail on giveaways and near-duplicates), `node --test questions/lint.test.mjs` runs its tests. It is advisory: the older sets still have giveaways it reports. `THEME_BRIEF.md` tells writers to run it.
- Run with no file named, it then lists "same fact?" pairs: two questions with the same answer and at least two telling words in common, where at least one is in the general categories (they are all played together, and nothing else compares them). Many are honest coincidences, so read the list; it is not part of `--strict`. Run it after adding to `verified/`.
  - `alan-partridge.json` (code `ap`, added 2026-12-23 from `HANDOVER_1.md`; ap-47 to ap-69 added 2026-12-24 and checked against Wikipedia, the British Comedy Guide and Yahoo (ap-69, the Shape rebrand, confirmed by Jeremy), with difficulties set; the rest are difficulty 2): 69 questions in four eras (On Air, Chat Show, Travel Tavern, The Comeback). The three marked unverified (On the Hour as his first appearance, Toblerone and Dundee, Wings) were checked against Wikipedia, GamesRadar and Yahoo/Far Out on 2026-12-23, as were the episode titles in ap-17; ap-16 was reworded to stand alone. A Long game asks about 45.
  - `kids-tv.json` (code `kids`, "Bluey & Duggee", added 2026-12-24 for the dad who does bedtime): 70 questions, 49 Bluey and 21 Hey Duggee (kd-44 to kd-70 added later the same day), written at expert level with difficulties set. Checked against Wikipedia, bluey.tv, heyduggee.com, Screen Australia, Classic FM and the Bluey wiki; a Hammerbarn lolly that couldn't be confirmed became a question about the trolley houses.
- `questions/superseded-batch2-drafts/`: the batch-2 drafts before the strict source check. Kept for reference only; do not build from them.
- `questions/briefs/`: the writing brief (British, 40+ audience, original, four options, difficulty 1–3) and the checking briefs. `CHECK4_BRIEF.md` is the strict one used for batch 2: every risky question confirmed against a source, or dropped.
- To add more: write a batch with `QUESTION_BRIEF.md` (give the writer `questions/verified/<cat>.json` so it avoids duplicates), check it with `CHECK4_BRIEF.md` in waves of four categories (web searches are capped per session turn, about 45 per checker), then append to `verified/`.
- Item format: `{"c":"hist","d":2,"q":"…","a":["…","…","…","…"],"k":0}`; ids are derived from a hash of the question text, so asked-question memory survives rebuilds.
- Target: 2,000–3,000 by December so nobody can learn them.

## Tests

`tests/` holds Playwright (Python) scripts; Chromium is preinstalled in Claude's cloud sandbox. Run from this folder after building, which also writes `quizbuzz-standalone.html` here for them:
- `full.py [width] [length]`: plays a whole game at 6× with robots and toddler attacks, screenshots every phase.
- `multi.py`: host + three phone windows + toddler over BroadcastChannel (needs `python3 -m http.server 8765` in the repo root), including a phone reload that rejoins.
- `rejoin.mjs` (Node): phones coming back over the spare links (`python3 -m http.server 8766` here). The shared `../shared/test/lan.mjs` covers joining and reconnecting in all three games.
- `lan.py`: real WebRTC joining between separate browser processes (needs `python3 -m http.server 8766`), handing each reply code to the host as the camera would; includes a mid-game rejoin.
- `mastermind.mjs` (Node): a whole Mastermind game by the robots at 20×, checking subjects, levels, scores, no repeats and the Random mix, then a game with the toddler on. `PW_CHANNEL=chrome` uses an installed Chrome.
- `join.py`, `tut.py`: lobby join walkthrough and phone tutorial screenshots.

Headless Chromium reports `prefers-reduced-motion: reduce`, so CSS animations collapse in screenshots. The toddler's recharge ring is deliberately exempt.

## Known gaps

- Untested on Safari/iPadOS and real phones.
- No neighbour relay: everyone queues briefly at the iPad camera.
- AirPlay mirroring shows the host controls too (move them to a quizmaster phone later).
- No picture or music rounds.
