---
kind: instrument
title: shots — the game photographed at pinned moments, on a real GPU
status: current
updated: 2026-09-24
command: npm run shots
source:
  - scripts/shots.mjs
  - scripts/lib/server.mjs
  - src/main.ts
  - src/app/params.ts
---

# shots — the stills

**What it measures.** The picture. The tests prove the simulation and
nothing but a picture proves the picture, so this drives a real Chromium
on the real GPU through `window.__zb` ([the dev handle](../systems/params-and-dev.md):
hold the frame clock, step N ticks, draw once), so every frame is a fixed
(seed, tick) and two runs compare. Each case is a URL of dev switches — a
place asked for by name, since a fresh profile boots on the Lodge — and a
list of taps; the PNGs land in `./shots` at 430 × 932 @2 and the other
viewports a case names. It reports what the renderer spent and fails a page
that raised an error.

**How to run it.** `npm run shots`; `--only fight,cleared`; `--headless`
(the same GPU, no window —
[run it that way](../decisions/2026-09-15-the-smoke-proves-time-passing.md));
`--url` reuses a server; `--out`, `--width`, `--height`, `--dpr`, `--chrome`.

**What it claims** — four measured checks, each on the cases that name it:
- BALL_TEST: the brightest pixel of the rig and of the ball at 22:00 and
  noon on every ball and shield row; a rig that out-shouts the ball fails
  ([ball test](../measurements/ball-test.md)).
- GROUNDED: every settled corpse on the floor, a sinking body skipped.
- SIGHT: the ball parked on every side of every hazard, its brightest pixel
  read — it must never vanish behind one.
- LOGO_FITS: the wordmark against its column.

Everything else in the PNGs is for an eye; the night's luma is read off the
crops ([night luma](../measurements/night-luma.md)).

**What it cannot feel.** TIME. The frame clock is held, so a board ticking
under a screen, a screen flashing as it replaces another, a reaction a tenth
of a second long and the feel of a drag are invisible to it by construction
— [the smoke's](smoke.md) to prove, or a cropped frame sequence's. And
sound.
