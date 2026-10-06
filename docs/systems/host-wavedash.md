---
kind: system
title: The host — Wavedash, or none
status: current
updated: 2026-10-06
verified: 4ef1748619
source:
  - src/app/host.ts
  - src/app/display.ts#enterDisplayNow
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
  before the game's script runs, and `host` is built from it once at load.
  The npm package `@wvdsh/sdk-js` is a dev dependency for its types alone
  (its `/runtime` entry, which declares no global): the package's default
  export throws where the global is missing, so it is never imported as a
  value.
- **`ready`**: a host keeps the game behind its own loading screen until
  told. `main.ts` says so the moment the title is up, and not a frame
  sooner; on the game's own page it is a no-op.
- **Fullscreen** (`display.ts#enterDisplayNow`): a host owns the fullscreen
  target, so its chrome stays over the game. The Play tap asks the host
  where there is one and the browser where there is not, still inside the
  gesture. The portrait lock is tried either way and swallowed where it
  fails: a host's frame cannot lock.
- **The frame is cross-origin isolated** (COEP `require-corp`), so every
  server the game calls must answer with `Cross-Origin-Resource-Policy:
  cross-origin` as well as CORS, or the browser drops the answer unread.
  The standings' server sends `CORP` on every answer and on the preflight,
  and its `ORIGINS` list takes a star for the frame's hostnames
  (`https://*.builds.wavedashcdn.com`, one label or more). The key stays a
  bearer header, never a cookie, so nothing is credentialed.
- **One build** (`vite.config.ts`): `base` is relative, so the same `dist/`
  serves at a domain root and under a host's path. The pipeline pushes it
  to Wavedash as a numbered build once the site is verified; publishing is
  a hand step ([deploy](deploy.md)).
- **Local**: `npm run wavedash:dev` builds and serves `dist/` under the
  CLI's sandbox, which needs a signed-in CLI and a network. The harnesses
  never see a host and need none.

What a host could add and does not yet — its user tied to the player row,
the save in its cloud, the Lodge mirrored to its board — is the
[log](../log/2026-10-06-wavedash-phase-one.md)'s to list.

## The rules it keeps

- Nothing but `app/host.ts` imports the SDK, and only its types.
- A host lifts its loading screen on `ready`, called once, after the title.
- Every answer of the standings' server carries `CORP`, and
  `api/http.ts#corsFor` admits a starred hostname by its labels.
- The sim is untouched: a host changes who is playing, never how it plays.

## See also

- Decisions: [on Wavedash the game is all free, and the Creator Fund pays](../decisions/2026-10-06-on-wavedash-the-game-is-all-free-and-the-fund-pays.md)
- Systems: [deploy](deploy.md) · [standings](standings.md) · [economy](economy-and-contracts.md)
- Log: [Wavedash, phase one](../log/2026-10-06-wavedash-phase-one.md)
