---
kind: decision
title: An active is a field with one verb
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
---

# An active is a field with one verb

**Decision.** `PaddleDef.active` is charges a tap spends while a ball is
in flight, and its verb is ONE: a pulse that shoves every body within
`radius` of the bar's top edge back up the lane at `force` — through the
same decaying, `knockMax`-bounded channel a hit's knockback uses — and
staggers it. No damage, no score. The tap goes to `launch` first, so the
one gesture never serves and pulses at once; charges come back one at a
time on `recharge`.

**Why.** A verb is the one thing on a row that is a code path rather than
a number, and every code path is a branch the sim has to carry for every
row. One is a table entry; a second is a decision to take on its own. The
pulse buys TIME, which is what a paddle is for, and bounding it by
`knockMax` is what stops it becoming a launcher.

**Not taken.** A second active verb; charges that damage or score; an
active on more than one row.

**Consequences.** The Ram is the one row with an active; its charges are
drawn as the shield's side frames so they never collide with the blast
canisters; the autopilot taps it when a body is about to lean on the bar
(before that the Ram measured as a narrower, flatter Cordon). A mark may
add a charge (`RunMods.charges`). Lives in [shields](../systems/shields.md).
