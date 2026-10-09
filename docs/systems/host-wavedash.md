---
kind: system
title: The host — Wavedash, or none
status: current
updated: 2026-10-09
verified: b90b9ebbb2
source:
  - src/app/host.ts
  - src/app/cloud.ts
  - test/host.test.ts
  - src/config/host.ts
  - src/meta/hoststats.ts
  - src/app/display.ts#enterDisplayNow
  - src/app/display.ts#onFullscreenLeft
  - api/jwt.ts
  - api/players.ts#who
  - api/players.ts#join
  - api/migrations/0003_hosts.sql
  - api/http.ts#corsFor
  - api/http.ts#CORP
  - vite.config.ts
---

# The host — Wavedash, or none

The game is one static build that runs on its own page (`breakout.dhin.dev`,
[deploy](deploy.md)) or inside a host's frame. The one host is
[Wavedash](https://docs.wavedash.com/), a browser-game storefront with
accounts, a store page and an SDK. Nothing in the app knows which it has
but `src/app/host.ts`: everything else reads `host`, which does nothing on
the game's own page.

## The shape

- **The adapter** (`app/host.ts`): the platform injects `window.Wavedash`
  before the game's script runs, and `host` is built from it once at load
  (`hostOf`, which `test/host.test.ts` drives over a fake). The npm package
  `@wvdsh/sdk-js` is a dev dependency for its types alone (its `/runtime`
  entry, which declares no global): the package's default export throws
  where the global is missing, so it is never imported as a value. The SDK
  never throws from a call of its own: a host it could not reach is a
  `success: false` answer with a message, so the adapter reads every answer
  for that and turns a failed pull into the throw the save relies on.
- **`ready`**: a host keeps the game behind its own loading screen until
  told. `main.ts` says so the moment the title is up, and not a frame
  sooner; on the game's own page it is a no-op. Its bar is told how far
  the load is twice on the way (`host.loading`): the script parsed, and the
  stage and its scenery standing.
- **Fullscreen** (`display.ts#enterDisplayNow`): a host owns the fullscreen
  target, so its chrome stays over the game. The Play tap asks the host
  where there is one and the browser where there is not, still inside the
  gesture. The portrait lock is tried either way and swallowed where it
  fails: a host's frame cannot lock. Leaving fullscreen pauses the board as
  a hidden tab does, under the same setting (`display.ts#onFullscreenLeft`):
  the host says so by its event, the page by `fullscreenchange`, and the
  browser spends Escape on the way out before any key handler hears it.
- **The frame is cross-origin isolated** (COEP `require-corp`), so every
  server the game calls must answer with `Cross-Origin-Resource-Policy:
  cross-origin` as well as CORS, or the browser drops the answer unread.
  The standings' server sends `CORP` on every answer and on the preflight,
  and its `ORIGINS` list takes a star for the frame's hostnames
  (`https://*.builds.wavedashcdn.com`, one label or more). The key stays a
  bearer header, never a cookie, so nothing is credentialed.
- **The frame's origin is the build's**: every upload runs at a new
  hostname, so everything in `localStorage` starts over with it. The two
  things that must outlive it are the save and who is playing, and both
  come from the host.
- **Identity** (`host.user`, `host.token`; `api/jwt.ts`, `api/players.ts`):
  the host says who is playing and hands a short-lived RS256 token that
  proves it. The game sends that token as the bearer of every standings
  call, and the server verifies it against the keys the host publishes
  (issuer, audience, expiry, signature; the keys kept an hour, a verified
  token kept until it expires) and finds the player by the token's
  subject. No key of ours is ever issued to a host's player, so there is
  nothing to lose with the origin, and one person is one player on every
  device. The player's name is the host's username until they choose one
  here, and their face on the standings is the host's picture, sent with
  the join and kept on the host's image hosts alone
  ([standings](standings.md)); the host's friends (`host.friends`) are the
  standings' *Friends* view, by the subjects the host names. The host hands back the token it has
  without looking at its expiry, so `host.token` reads the expiry itself
  and asks for a fresh one when it is within two minutes, or a long
  night's last run would be refused for a stale bearer.
- **The save** (`host.pull`, `host.push`; `app/cloud.ts`): the profile and
  the settings are files in the host's cloud, the disk first. Before
  anything reads the disk, the cloud's copy is pulled and written over the
  disk's where its `savedAt` is newer; the disk stands where the cloud has
  none. Every write of the disk is pushed in order: the first after a
  quiet spell at once, since a night banked is the write a closing tab most
  often follows and an upload cut by that is lost, the rest a few seconds
  after the last, and whatever is left at once when the page goes, under
  the host's thirty uploads a minute. The newer copy wins outright, as one tab wins the
  disk: nothing is merged. A host that cannot be reached at boot leaves
  the disk as it is and PUSHES NOTHING that session, or a fresh game
  under a new build would be written over the real one
  ([profile and save](profile-and-save.md)).
- **One build** (`vite.config.ts`): `base` is relative, so the same `dist/`
  serves at a domain root and under a host's path. The pipeline pushes it
  to Wavedash as a numbered build once the site is verified; publishing is
  a hand step ([deploy](deploy.md)).
- **Local**: `npm run wavedash:dev` builds and serves `dist/` under the
  CLI's sandbox, which needs a signed-in CLI and a network. The harnesses
  never see a host and need none.

- **The host's board** (`host.score`; `Identity.mirror` in
  `app/standings.ts`): the ranked truth stays ours, a replay on the
  server ([standings](standings.md)). Once the server has ranked a Lodge
  run, the day's best AS THE REPLAY SCORED IT is said to the host's one
  board, `lodge`, highest first, the best kept, the day and the wave riding
  with it. The client's own number is never sent, and a run the server
  refused reaches no board.
- **Stats and feats** (`CONFIG.hostStats`, `CONFIG.hostFeats`;
  `meta/hoststats.ts`, `host.stats`): a stat is a counter the profile
  already keeps, read the way a contract's is, so a save from before the
  host is as far along as it says; every one is set on the host as a night
  is banked and stored at once (`storeStats`), since the host syncs a set
  within a second and flushes nothing when the page goes. A feat is a stat
  at a threshold, and the host unlocks it from the stat alone, so the game
  never says "unlocked". The rows on the host
  are made from the tables by `npm run wavedash:setup`, which keeps each
  stat's host id in `wavedash.stats.json` and moves a feat whose threshold
  moved ([wavedash art and setup](../instruments/wavedash-art-and-setup.md)).
- **Presence** (`host.presence`): what friends see this player doing, one
  line and a detail — the place and the difficulty as a night is made, the
  Camp as a tab is shown, the title as the game comes up. Nothing reads it
  back.
- **The store page**: its cover and clip are made from the game itself by
  `npm run wavedash:art` (the same instrument note); the words, the tags
  and the input methods are the portal's, by hand. Publishing is a hand
  step and the game is free there
  ([decision](../decisions/2026-10-06-on-wavedash-the-game-is-all-free-and-the-fund-pays.md)).

## The rules it keeps

- Nothing but `app/host.ts` imports the SDK, and only its types; every
  answer of the SDK is read for `success`, and `pull` throws where the host
  could not be asked (`test/host.test.ts`).
- A host lifts its loading screen on `ready`, called once, after the title.
- Every answer of the standings' server carries `CORP`, and
  `api/http.ts#corsFor` admits a starred hostname by its labels.
- A host's token verifies against the key that signed it and nothing else
  (`test/jwt.test.ts`); a host's player has no key, and one subject is one
  row (`players_host`, unique).
- The newer copy of the save wins and nothing is merged; a host unreached
  at boot is never pushed to.
- The host's board hears the replay's score after the server ranked it, and
  never the client's.
- Every stat reads a count off any profile and every feat names a stat at
  a threshold the ladder can reach (`test/hoststats.test.ts`).
- The sim is untouched: a host changes who is playing, never how it plays.

## See also

- Decisions: [on Wavedash the game is all free, and the Creator Fund pays](../decisions/2026-10-06-on-wavedash-the-game-is-all-free-and-the-fund-pays.md) ·
  [a host's player is its token, and the newer save wins](../decisions/2026-10-06-a-hosts-player-is-its-token-and-the-newer-save-wins.md)
- Systems: [deploy](deploy.md) · [standings](standings.md) · [profile and save](profile-and-save.md) · [economy](economy-and-contracts.md) · [analytics](analytics.md)
- Instruments: [wavedash art and setup](../instruments/wavedash-art-and-setup.md)
- Log: [Wavedash, phase one](../log/2026-10-06-wavedash-phase-one.md) · [phase two](../log/2026-10-06-wavedash-phase-two.md) · [phase three](../log/2026-10-06-wavedash-phase-three.md)
