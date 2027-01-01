# LAN Sync — handover

A TiddlyWiki 5 plugin (`$:/plugins/jermolene/lan-sync`) for multiplayer editing between devices on the same Wi-Fi. The devices talk directly over WebRTC data channels, introduced to each other by QR codes, with no server. It reuses the transport behind Bowling Bear and the other jermolene.com games.

Version 0.1.0. Written in a claude.ai chat on 2026-12-31 against TiddlyWiki 5.4.1, and integrated here the same day. The plugin is `plugins/jermolene/lan-sync`, published in the plugin library; its demo is `demo-wikis/lan-sync`, at `/tiddlywiki/lan-sync/`; this folder has the notes and tests.

## Requirements as given by Jeremy

- A TiddlyWiki plugin that allows WebRTC to be used for multiplayer editing on the same network.
- A QR code-based handshake for exchanging keys, just like games like Bowling Bear.
- On the iPad/iPhone, it should be possible to run one (or more) of the wikis in Quine, which uses a standard TW5 saver to save changes.
- Otherwise, any user can use the download/save button to save changes locally for themselves.
- Asked afterwards: does it work as a Claude artifact? No, see "Known limits".

## State of play

Working and tested between desktop Chromium processes (see Testing). **Not yet tried on a real iPad or iPhone, in Quine, or in any WebKit browser.** That is the first thing to do. The two things that could fail in Quine:

1. Camera access. `getUserMedia` in a WKWebView needs the app to grant it. If it is refused, scanning doesn't work but copy and paste of the codes does.
2. Local addresses. Safari only offers LAN ICE candidates once the page has camera permission (that is what `primeCamera()` in lan.js is for); without it the candidates are mDNS names, which usually still work between Apple devices.

If Quine blocks either, the fallbacks to look at are the paste flow (already there) and showing a clearer message than lan.js's generic failure text.

## Files

```
plugins/jermolene/lan-sync/
  plugin.info
  sync.js                   library: the sync engine (class LanSync). Start here.
  startup.js                startup module: creates $tw.lanSync, registers tm-lan-sync-* messages, catches join codes in the address
  widgets.js                <$lan-sync-qr text=.../> and <$lan-sync-camera/>
  transport/tiddlywiki.files   loads toys-src/shared/lan.js, qrcode-generator (MIT) and jsQR (Apache 2.0) as library modules
  ui/panel.tid              the panel: opening, hosting and guest views, driven by $:/temp/lan-sync/status
  ui/button.tid             page toolbar button
  ui/view-banner.tid, edit-banner.tid   "Being edited by …" banners
  ui/settings.tid, readme.tid, styles.tid, icon.tid, config-*.tid
demo-wikis/lan-sync/        the demonstration wiki, which the tests also use
toys-src/lan-sync/
  build-wiki.sh             builds the demonstration wiki
  test/sync.mjs, file.mjs   end-to-end tests (Playwright)
```

There is no build step for the plugin: TiddlyWiki reads the transport straight from `toys-src/shared`, adding the lines that make it a module. So the plugin's folder doesn't work if it is copied out of this repository; take the plugin from the library instead. A change to the shared files changes the plugin, so test it and increase its version.

## The transport (lan.js)

Read the comment at the top of `toys-src/shared/lan.js`: it explains the codes, the spare links and reconnection. In short: the host shows an offer as a QR code, the guest shows an answer as a QR code, the host's camera reads it. A code carries only ICE ufrag and password, the DTLS fingerprint, the setup role and up to three host candidates; the rest of the SDP is rebuilt from a template. Protocol version is `V=4`; our game id is `TW`, so codes start `TW4O` (offer) or `TW4A` (answer).

The handover patched a copy of lan.js. Those changes are now in the shared file: `TW` in the `GAMES` table, and `host.close()` and `guest.close()`, which stop a session without reloading the page. The games don't use them. The shared file's warning about a refused or missing camera appears over the wiki too.

lan.js's own wording says "phone" in a few status messages. Left alone, as the games share it.

## The sync engine (sync.js)

The header comment in sync.js is the specification. Summary:

**Topology.** A star. One wiki hosts, the rest are guests; the host relays every op to the other guests. Every wiki holds a complete copy.

**Unit of sync.** The whole tiddler, when it changes in the store. Drafts are excluded by the filter, so text travels when a tiddler is saved, not as it is typed.

**Live changes.** `state` maps title → `{h, c, p}`: a hash of the tiddler's fields (`null` once deleted), a Lamport counter and the id of the wiki that made the change. `onChange` (the wiki's change event) hashes each changed tiddler; if the hash differs from `state` it is a local edit, gets the next counter and goes out as an `op` carrying all the field strings. `applyOp` applies an incoming op only if its stamp is later than the one held (counter, then id as tiebreak), sets `state` first and then writes to the store, so the change event that follows finds a matching hash and is ignored. That hash comparison is the only echo suppression; there are no "suppress next change" flags.

**Joining** (`onWelcome` → `reconcile` → `onWant`). The host sends `welcome` with its clock and filter. The guest adopts the filter, sends a `manifest` of `[hash, modified]` per tiddler plus its tombstones. The host compares:
- differing tiddler: later `modified` wins (ties go to the larger hash)
- on one side only: copied across, unless the other side has a tombstone newer than the tiddler's `modified`, in which case it is deleted

The host sends what the guest lacks as ops flagged `force`, then a `want` list. A forced op applies unless the guest has changed that tiddler since joining (`held.c > joinClock`). The guest answers `want` with ordinary ops given fresh stamps so that they win at the host. The same exchange runs again whenever a link reopens, so a reconnect is self-healing.

**Tombstones.** `$:/config/lan-sync/tombstones` (JSON, title → ms). Written on deletions both during and between sessions, so the listener in `onChange` runs all the time, not only while sharing. Pruned after 180 days.

**The filter.** `$:/config/lan-sync/filter`, default `[!is[system]!has[draft.of]]`, set by the host and adopted by guests. `inFilter` runs it on each tiddler alone in a scratch `$tw.Wiki`, so it can test titles and fields but not other tiddlers; this is what lets an incoming tiddler be judged before it is in the store. A tiddler that leaves the filter stops syncing; it is not deleted elsewhere. Independently of the filter, `isCode` refuses anything with `plugin-type`, `module-type` or type `application/javascript`, both sending and receiving, and a remote delete only applies to a tiddler that is being synced.

**Wire format.** lan.js carries JSON objects. Ours are envelopes: `{m: message}`, or `{k: [id, index, count], d: text}` for a message cut into 12,000-character pieces, or `{a: n}` acknowledging n envelopes. At most 48 are in flight per link (`WINDOW`), acknowledged every 8. This is flow control without touching the data channel's `bufferedAmount`, which lan.js doesn't expose. Messages: `welcome`, `manifest`, `want`, `op`, `presence`, `roster`, `bye`.

**Presence.** Each wiki reports the titles it has drafts of. The host builds the roster and sends it to everyone; it is written to `$:/temp/lan-sync/peers/<id>` (fields `name`, `editing`, `away`, `host`), which the banners and the panel read.

**Saving.** Incoming changes go through the store, so they count as unsaved changes. Two seconds after the last one, `tm-auto-save-wiki` is dispatched (switch: `$:/config/lan-sync/autosave`); only savers that support autosave act on it.

## UI plumbing

- State for the UI is one tiddler, `$:/temp/lan-sync/status`: `role` (host, guest or blank), `phase` (replying, syncing, synced, lost), `invite`, `invite-kind` (link or code), `code`, `reply`, `count`, `text` (the message), `error`.
- Messages: `tm-lan-sync-host`, `-leave`, `-scan`, `-flip`, `-join` (param: a code or link), `-accept` (param: a reply code).
- The invite is a link (this wiki's address + `#` + code) only when the page is http(s). From file:// or an app it is the bare code, to be scanned from inside the guest's own copy.
- A fresh peer id is made per page load rather than using lan.js's `localStorage` id, so two tabs on one origin are two people.

## Gotchas found the hard way

- **The join code in the address.** TiddlyWiki reads `location.hash` in boot.js into `$tw.locationHash`, before any startup module. Removing the code from the address with `history.replaceState` is not enough: the story then puts the old hash back and fires `hashchange` repeatedly. `takeCode()` in startup.js also resets `$tw.locationHash = "#"`. The startup module runs `after: ["rootwidget"], before: ["story"]` so its `hashchange` listener is registered ahead of the story's and can `stopImmediatePropagation()`.
- **`\whitespace trim` eats the spaces round inline elements** in the panel's prose. Hence the `<$text text=" …"/>` wrappers.
- **Dispatching `tm-navigate` on `$tw.rootWidget` does nothing** (events go up, and the navigator is below). To open a tiddler from JS use `new $tw.Story({wiki}).addToStory(title)`, as startup.js and the tests do.
- **The camera widget** uses `onDestroy` (present in 5.4) to release the camera, with a one-second `isConnected` poll in `attachCamera` as a fallback for older cores.
- lan.js's `host.broadcast` re-stringifies, and our envelopes are already strings, so sync.js always uses `host.send(id, text)`.

## Known limits

- **No merging.** Last writer wins per tiddler. Two people saving the same tiddler lose one version.
- **Join reconciliation trusts device clocks**, through `modified`. A tiddler with no `modified` field counts as oldest.
- **Joining merges two wikis.** There is no check that they are copies of the same wiki, and no preview of what will change. A dry-run summary before applying would be a sensible addition.
- **Every copy needs the plugin already installed.** It doesn't travel, by design (see `isCode`). About 240 KB, of which jsQR is 130 KB; `BarcodeDetector` is used where it exists but jsQR is still shipped.
- **Does not work inside a Claude artifact.** The artifact frame refuses WebRTC and the camera, and only a plain `#name` passes through to `location.hash`. The artifact route to multiplayer is the shared-database sync adaptor from the TiddlyWiki-in-artifacts work. Whether the two plugins coexist in one wiki has not been tested.
- **Tombstones are written even in wikis that never share**, which adds a system tiddler after the first deletion.
- The host is a single point: if it leaves, guests keep their copies but have to join someone else afresh.

## Testing

```
cd toys-src
npm install                      # once
lan-sync/build-wiki.sh
node lan-sync/test/sync.mjs      # host + three guests, about a minute and a half
node lan-sync/test/file.mjs      # two copies opened from file://, bare codes
```

Each wiki runs in its own Chromium process, launched with a fake camera and with mDNS hiding switched off. The host's camera is bypassed: each reply code is handed over with `tm-lan-sync-accept`, as a paste would be. Screenshots go to test/shots/, which isn't committed.

test/sync.mjs covers: joining by a link landing in an open tab, by the address the page is opened with, and by pasted code; reconciling copies that had drifted (newer on either side, one-sided tiddlers, a deletion made between sessions); live create, edit, delete and rename; a 2.3 MB tiddler; four-way simultaneous edits and a delete against an edit; drafts and presence banners; system tiddlers, JavaScript and hostile ops not travelling; a killed link recovering over a spare; reload and rejoin; unsaved-changes count and the saved file's contents; leaving, the host stopping, and starting again.

Useful handles in the page: `$tw.lanSync` (the `LanSync` instance: `.role`, `.state`, `.links`, `.clock`), and `$tw.lanSync.guest.debug()` from lan.js (`kill()`, `mute()`, `ready`).

## Suggested next steps

1. Try it on real devices: iPad in Quine as host, iPhone in Quine and a Mac browser as guests. Note what Quine does with the camera prompt and with autosave.
2. A preview of what joining will change, before it is applied.
3. Translatable strings (`$:/language/…`) in place of the English in panel.tid and sync.js, if it is headed for the core plugin library.
