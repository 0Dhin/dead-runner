---
kind: instrument
title: shots — the game photographed at pinned moments, on a real GPU
status: current
updated: 2026-10-28
verified: 301e988618
command: npm run shots
source:
  - scripts/shots.mjs
  - scripts/lib/server.mjs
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

Two things are pinned so a run is the one before it. A case with no profile
of its own is a NEW GAME ON A FIXED SEED (7), as [the smoke's](smoke.md)
contexts are, so the crew and whoever goes out are the same every run; a
case that needs a state is handed a save, written before the boot and read
like any (`survivor-sheet` and `person-relief` share a Camp of four at the
save's version).
And every page's CLOCK reads local noon of one fixed day and runs on from
there, since the calendar draws the gate's recruits, the dailies, the day's
kit and siege and the title's eye field; a fade or a countdown still moves.

**How to run it.** `npm run shots`; `--only fight,cleared`; `--headless`
(the same GPU, no window —
[run it that way](../decisions/2026-09-15-the-smoke-proves-time-passing.md));
`--url` reuses a server; `--out`, `--width`, `--height`, `--dpr`, `--chrome`.

**Without a GPU** it runs on SwiftShader: `--headless`, with `--chrome` (or
`ZB_CHROME`) naming a script that starts Playwright's Chromium on it, and the
report's `gpu:` line then says SwiftShader:

```sh
#!/bin/sh
exec "$HOME/.cache/ms-playwright/chromium-<rev>/chrome-linux64/chrome" \
  --use-angle=swiftshader --enable-unsafe-swiftshader "$@"
```

Every frame `__zb.step` draws is one the screenshot waits for, most of a
second each in software, so a case that hunts for its moment tick by tick
steps with `draw` false and draws only the still (the `guide` cases, the
six in about a minute). A case that still draws every tick is slow there,
not stuck.

**What it claims** — five measured checks, each on the cases that name it:
- BALL_TEST: the brightest pixel of the rig and of the ball, at 22:00 and
  noon, on every ball and shield row and every role but the Sentry (whom
  every other board case sends out), and on the weather, the balls' own
  moments, the places' night boards, the skies and the specials; a rig that
  out-shouts the ball fails ([ball test](../measurements/ball-test.md)).
- GROUNDED: every settled corpse on the floor, a sinking body skipped.
- SIGHT: the ball parked on every side of every hazard, its brightest pixel
  read — it must never vanish behind one.
- LOGO_FITS: the wordmark against its column.
- GUIDE: the throw's guide drawn while bare hands hold a ball they caught
  — caught, held off the wall, held at a body, at noon on the car park —
  and none on a fresh serve or with a shield (the `guide` cases;
  [ball and vfx](../systems/render-ball-and-vfx.md)).

Everything else in the PNGs is for an eye; the night's luma is read off the
crops ([night luma](../measurements/night-luma.md)).

**What it cannot feel.** TIME. The frame clock is held, so a board ticking
under a screen, a screen flashing as it replaces another, a reaction a tenth
of a second long and the feel of a drag are invisible to it by construction
— [the smoke's](smoke.md) to prove, or a cropped frame sequence's. And
sound.
