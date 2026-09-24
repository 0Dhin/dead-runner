---
kind: log
title: The HUD juice pass — the hour off, the rally, the mark, the pulse, the hitstop — and the free side's screens
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/app/hud.ts
  - src/config/night.ts
  - src/main.ts
  - src/ui/screens/fullgame.ts
  - src/ui/screens/tonight.ts
  - src/ui/screens/run.ts
---

# The HUD juice pass — 2026-09-22

Of the classic juice list the HUD was missing most of it, and losing was
the quietest thing on screen. One pass, all presentation, nothing in the
log, the hash or the replay.

## What changed

- **The hour came off the margin** and a three-bar MENU GLYPH took its
  corner — a real button doing what the top edge does, which had been
  tappable chrome nobody could see ([decision](../decisions/2026-09-22-the-hour-is-off-and-the-corner-glyph-says-where-the-pause-is.md)).
  The dev readout under `f` carries the sky's clock now.
- **The rally became the sim's** (`Sim.streak`, folded by `hashSim`) so the
  HUD's count and the music's climb are one number — it had been a second
  counter in `audio/plan.ts`. Drawn centred under the top edge from three,
  `--state` at six, `--gold` at fourteen, red and falling on a loss; it
  pays nothing yet, on purpose ([decision](../decisions/2026-09-22-the-rally-is-the-combo-and-pays-nothing-yet.md)).
  The user loved the counter as it stands.
- **A multi-kill is marked at the spot** (`Sim.flightKills`, `×3` from
  three), the one number that floats in the lane; the score KICKS on an
  award; a BREACH pulses the frame red; a brute down holds the world 70 ms
  (`render.hitstop`) while the HUD's clocks run on
  ([decision](../decisions/2026-09-22-a-multi-kill-is-marked-at-the-spot.md)).
- Pops, the fall and the flash went through the Web Animations API and
  honour reduced motion.

Not taken, each an ADR: [a number per kill](../decisions/2026-09-22-a-number-per-kill.md),
[combo text](../decisions/2026-09-22-combo-text.md), [a kill counter](../decisions/2026-09-22-a-kill-counter.md),
[a visible timer](../decisions/2026-09-22-a-visible-timer.md).

## The same day: the free side and the siege on the screens

The free game with one purchase landed with its screens
([full game](../screens/full-game.md)): the unlock sheet (W24), the gate
cards over the real shelves and the chain heads, the scrap action off the
nav bar on the free side. The Lodge's siege put states on the screens it
touched: Tonight's card with *Endless* and *Daily* and the day's kit in
the dock; the loadout's kit as value rows under *Today's kit*; the pause
sheet's *End the run* in place of *Leave for now*; the overrun read
against the day (*Reached · Wave 27*, *The day*); a place's page with the
climb instead of an itinerary; the rail's *Wave n* and *Shield restored*
cards and no hairline. `equippedRows` says what a shelf calls equipped
while a siege waits. The shields were photographed the same day, having
become objects ([studio and art](../systems/studio-and-art.md)).
