---
kind: decision
title: Hands are the floor of the shield table, and a fall loses the shield
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
  - src/meta/profile.ts
---

# Hands are the floor of the shield table, and a fall loses the shield

**Decision.** `hands` is a shield row with an EMPTY build, a catch half the
Cordon's, light, and `pips` 0 — a cap the sim reads before the bag's
`shield`, so every body through costs a life. Every player begins with
them; the Cordon is a FIND handed to a bare bearer at the first shelter; a
night that ends early loses the shield to the fallen and `paddleFor` falls
back to hands until it is recovered or bought back. Hands are never lost,
never in the day's kit, and have no marks.

**Why.** The roguelike's one downgrade, on purpose: the first shield is a
relief and a lost one is a loss, which is what gives a fall a price and a
shelter a meaning. Scrap buys progression in the story and never on a
ranked board, so a floor under the sidegrades is allowed
([scrap buys progression](2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md)).
The width was MEASURED on the reference that can miss: at 0.9 it lost two
of three lives on the Street's first board; at 1.1 the two bare boards
clear with nothing lost and every board after still costs what a shield
would not ([measurement](../measurements/hands.md)).

**Not taken.** A Cordon owned from the start (nothing to find, nothing to
lose); hands with pips (a shield by another name); a replacement at 0.4
of the band (the nightly player paid a shelf's worth in nine weeks —
0.25).

**Consequences.** `PaddleDef.pips`; `Profile.lost`; a shelter's pay is a
find for a bare bearer; SIM_VERSION 4. Lives in [shields](../systems/shields.md)
and [stash and fallen](../systems/stash-and-fallen.md).
