---
kind: log
title: The title as the doorway — the eye field alive, the logotype drawn, a first tap a ball
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/ui/screens/start.ts
  - src/ui/screens/murk.ts
  - src/ui/kit/logotype.ts
  - src/ui/kit/wordmark.ts
  - scripts/logo.mjs
  - src/main.ts
---

# The title as the doorway — 2026-09-23

Tonight had been the home since the level select, and the start menu
still said *Play Night One*, named a place before anything was chosen,
showed a lifetime best that meant nothing and listed three gestures under
the logo. It was rebuilt as the doorway ([decision](../decisions/2026-09-23-the-title-is-the-doorway.md)).

## The eye field, alive

The first field was 24 pairs in the top 40 % of an 852 frame that drifted
two pixels and blinked — beautiful up close, wallpaper at a glance, too
small on a phone and the same 24 spread thin across a desktop. `murk.ts`
was rebuilt with four layers (horizon, far, mid, near) placed as fractions
of THE ROOM above the title's block (`--foot`), the count per 393 px of
width so a wider screen is a wider crowd, seeded by the date. It watches
the finger (`--px`, `--py` written once a frame, the turn worked out in
CSS), closes in over 48 s, flickers a lamp twice a cycle so the bodies
stand as silhouettes, and NOTICES when Play is pressed — every eye flares,
the crowd lunges, the breach line flares — with the screen going 380 ms
later. `Murk.stop()` lets go of the window's listeners from the screen's
`release`. Night one is its own row: no near layer, no hot pupil.

Not taken: [the real street behind the eyes](../decisions/2026-09-23-the-real-street-behind-the-eyes.md),
[tilt parallax](../decisions/2026-09-23-tilt-parallax-on-the-title.md),
[a status line](../decisions/2026-09-23-a-status-line-on-the-title.md).

## Three ways out of one button

`onPlay` in `main.ts`: a waiting night is *Continue*, straight back into
it (it used to open Tonight, which offered Continue again); a NEWCOMER's
Play is a ball — straight into the first board of the first open route on
Easy, no Tonight, no loadout — unless the URL shaped the run; everything
else opens Tonight. `RunActions.onPress` became its own call, made
synchronously in the tap, because the fullscreen request needs the gesture
it is in. Both harnesses wait for the title to leave (`fromTitle`) rather
than a fixed pause, and the smoke proves the ball on a plain `/`.

## The logotype became a drawing

Typed in `--font-ui` it was a different logo on every device, and on a
Linux desktop an Arial clone at 700 for the 900 asked — measured through
the DevTools protocol, and what looked wrong on localhost. `npm run logo`
reads Inter Black through `opentype.js` (glyph by glyph, since opentype.js
has not got every GSUB lookup Inter uses), sets the two words, finds the
O's counter as its smallest contour, seats the eyes on it and writes path
data to `kit/wordmark.ts`; the component draws it as one inline SVG with
the eyes' glow as an SVG filter ([decision](../decisions/2026-09-23-the-logotype-is-a-drawing.md)).
The gestures went to the briefing sheet (*How to play*), a tap away.
