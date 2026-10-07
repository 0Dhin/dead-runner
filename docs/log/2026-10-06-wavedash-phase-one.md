---
kind: log
title: Wavedash, phase one — the host adapter, and the coming places gone
status: current
updated: 2026-10-06
date: 2026-10-06
source:
  - src/app/host.ts
  - .github/workflows/deploy.yml
---

# Wavedash, phase one

The user decided on 2026-10-06 to publish the game on
[Wavedash](https://wavedash.com/), a browser-game storefront launched in
February 2026, and to go all free there rather than paid
([decision](../decisions/2026-10-06-on-wavedash-the-game-is-all-free-and-the-fund-pays.md)).

## What the research found

Read against the platform's docs, the SDK's own package and a survey of
the repo. A game ships as a static folder with `index.html` at the root,
up to 1 GB, as immutable numbered builds; publishing promotes one. Players
sign in with Google or Apple before a game opens, so there is no guest.
The game must call `Wavedash.init()` once or stay behind the host's
loading screen. The game runs at a `*.builds.wavedashcdn.com` origin
inside a cross-origin-isolated frame, so every outside server must send
`Cross-Origin-Resource-Policy: cross-origin` and CORS. Scores on the
host's boards are posted from the client with no server-side submission
and no daily reset. The store page needs a description, 16:9 cover art
showing the title, a 16:9 preview video of five seconds or more, and at
least one tag, input method and language. The npm package's default
export throws at import where the global is missing, which is why the
adapter reads the global and imports only types.

Most of the game already fit: one static build with no CDN scripts, no
web fonts and no third-party frames; touch, mouse and keyboard; audio
unlocked on the Play tap; shaders warmed by `compileAsync`; a save
salvaged field by field behind one load and one write; the replay-verified
standings stronger than the host's own boards; the purchase already a seam.

## What was built

- `src/app/host.ts`, the adapter: `ready` after the title, fullscreen
  through the host from the Play tap, a no-op host on the game's own page
  ([host](../systems/host-wavedash.md)).
- The build's `base` made relative; the standings' server sends `CORP` on
  every answer and admits the host's starred origin; the pipeline pushes
  `dist/` to Wavedash as a numbered build when the token and
  `wavedash.toml` exist, and warns until they do ([deploy](../systems/deploy.md)).
- `npm run wavedash:dev` for the CLI's sandbox.
- The *Still to come* card, its config table (`COMING`), the place page's
  line naming the next unbuilt place and the canvas's card were removed:
  the four places are the game. The Underpass and the Rooftop stay in
  [the roadmap](2026-09-roadmap.md) as history.

The sim was untouched. The CLI's browser sign-in does not work from the
session's shell and `wavedash init` is interactive, so the project made in
the portal ("Zombie Breakout", slug `zombie-breakout`) was named in
`wavedash.toml` by hand and build 1 pushed from the terminal. On the
playtest page the host's loader lifted on the title and Play ran the
Street on the wide tier. The frame's host was
`mx78h8zrkq7sv36y0x42g152698fr9h9-7864a641-752d53fe.builds.wavedashcdn.com`,
neither the game's id nor the build's. Build 2, pushed from the same
files, ran at `…-7864a641-37629d4e.builds.wavedashcdn.com`: the last
segment is the build's, so THE FRAME'S ORIGIN CHANGES WITH EVERY BUILD and
everything in `localStorage` — the profile, the settings, the player's key
— starts over with each upload. The save and the player's identity have to
live past the origin, which is what the next phase builds. The frame's
`allow` list grants `orientation-lock`.

## Still to answer on a phone, before the next phase

Whether the frame's origin is stable across builds (a `localStorage` save
would otherwise reset on every upload); how a portrait game sits inside the
host's chrome; whether iOS Safari is supported at all; and whether the
host's audio shim catches an `AudioContext` made in an idle callback.

## The phases that follow

Identity, with the host's user tied to the player row by its JWT, and the
save in the host's cloud; the Lodge mirrored to a per-day host board with
usernames and avatars; the store page and the first publish, free and
enrolled in the Creator Fund; then stats and achievements from the counters.
