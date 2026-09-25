---
kind: log
title: The paddle table, and a window that opens on the first body (2026-09-15)
status: current
updated: 2026-09-24
date: 2026-09-15
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
  - src/config/night.ts
---

# The paddle table, and a window that opens on the first body (2026-09-15)

- **The paddle became a row** (`7b38c98`). `CONFIG.paddles` took the shape
  `balls` and `zombies` already had, and `Sim.startBoard` copied the row
  onto `Sim.paddle`. Five rows, each one trade: the Cordon (the shipped
  paddle, number for number), the Barrier (`contact`, spent a whole point
  at a time — per tick would flinch and score a body 120 times a second),
  the Blade, the Net (`sticky`; re-serving at launch speed was rejected,
  since every catch would then be a slower ball for ever) and the Ram
  (`active`, the tap going to `launch` first). Every row a sidegrade — the
  law the balls and the survivors took after. The same commit made the
  paddle the HUD ([the shell's log](2026-09-15-the-shell.md)).
- **The calibration boards stopped being the run**: the night began
  generating boards, and these became what the generator is tuned against.
- **A timed window opens on the first body** (`0c0325a`). First contact
  is 8.4–14.8 s after a board opens (three calibration boards, four seeds,
  the ball served at once), so Lance's six seconds and a pierce drop's
  eight had always expired before a hit was possible. `grantPierce` arms a
  window and `openPierce` opens it at the first body touched. Blast never
  had the bug: a charge waits by nature.
- **The paddle was drawn as a shield-bearer** (`07b2b24`,
  [render bearer](../systems/render-bearer.md)).

Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md),
[an active has one verb](../decisions/2026-09-15-an-active-has-one-verb.md),
[a window opens on the first body](../decisions/2026-09-15-a-timed-window-opens-on-the-first-body.md).
System: [shields](../systems/shields.md).
