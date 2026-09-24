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
hold the frame clock, step N ticks with the autopilot, draw once), so
every frame is a fixed (seed, tick) and two runs are comparable. Each
case is a URL of dev switches (`?seed=&cal=&play&hour=…`, a place asked
for by name — a fresh profile boots on the Lodge) and a list of taps; the
PNGs land in `./shots`, the same moment at 430 × 932 @2 and on the other
viewports a case names (375 × 667, 393 × 852, 412 × 915, 820 × 1180,
1440 × 900). It reports what the renderer spent and fails a page that
raised an error.

**How to run it.** `npm run shots` (every case); `-- --only fight,cleared`;
`-- --headless` (the same GPU, no window — [run it that
way](../decisions/2026-09-23-harnesses-run-headless-one-at-a-time.md));
`-- --url http://localhost:5173` reuses a server; `-- --out`, `--width`,
`--height`, `--dpr`, `--chrome` as named.

**What it claims** — four measured checks, each on the cases that name it:

- BALL_TEST: the brightest pixel of the whole bearer rig and of the ball,
  read off the drawing buffer (`__zb.sample`) at 22:00 and at noon on every
  ball and shield row; a rig that out-shouts the ball fails
  ([ball-test](../measurements/ball-test.md)).
- GROUNDED: every settled corpse is on the floor rather than through it or
  standing in it (`corpseFloor`, a sinking body skipped).
- SIGHT: the horde emptied, the ball parked at the closest reachable point
  on every side of every hazard block and up-lane of every bar, its
  brightest pixel read — the ball must never vanish behind a hazard.
- LOGO_FITS: the wordmark, resized against its column.

PASS is every case photographed with no page error and every check it
names green. Everything else in the PNGs is for an eye: the night's
luma ([night-luma](../measurements/night-luma.md)) is read off the crops
by hand.

**What it cannot feel.** TIME. The frame clock is held, so a board
ticking under a screen, the flash of a screen replacing another, a
reaction that lasts a tenth of a second, and the feel of a drag are all
invisible to it by construction —
[the smoke's](smoke.md) to prove, or a cropped frame sequence's. It
waits 240 ms after a case for the board card's fade, so a sprite alive a
tenth of a second is gone by the shutter. And it says nothing about
sound.
