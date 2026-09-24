---
kind: decision
title: A siege wave's pace is solved from a rate
status: accepted
updated: 2026-09-24
decided: 2026-09-22
source:
  - src/config/night.ts
  - src/meta/board.ts
  - scripts/levels.ts
---

# A siege wave's pace is solved from a rate

**Decision.** A siege's wave is a budget and a RATE in bodies a second
(`NIGHT.siege.rate`: `start + per · k`, capped at `max`, × the surge's),
and its pace is whatever spreads that wave's bodies over its shape's own
span at that rate; waves CHAIN in time from the last body's entry, and
the sim feeds the next when pending plus queued falls under `feedAt`.
The threat climbs without end, the shape is drawn from the same table a
level uses, and the deluge is the one shape written for the top.

**Why.** A route's wave is a list of entry times authored for a finite
board; an endless board has to own its density rather than inherit a
shape's, and the rate is the one number that says how hard a wave
PRESSES while the shape says what it is made of. The composition runs out
past the shapes' top (about threat 10), so the rate is the dial that ends
a run.

**Not taken.** Each measured on `npm run levels -- --siege`: a feed that
counted only what was queued (five waves armed at t = 0, a wall at wave
10); waves stacked from the board's own clock (the same wall, later); a
shape's own density deciding the arrival (a flood at wave nine was a wall
a gentler pace could not soften — three of five seeds put down inside
ninety seconds, two standing at wave forty); no deluge (two of six seeds
standing at wave forty-eight).

**Consequences.** `SIEGE_BAND` — nothing lost for five waves, wave 12
every time, never 45 — and the reference is put down at 24–29 on the
temple ([siege](../measurements/siege.md)). Lives in
[lodge-and-siege](../systems/lodge-and-siege.md).
