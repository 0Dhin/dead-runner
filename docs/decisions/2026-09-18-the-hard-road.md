---
kind: decision
title: One road at a fork is considerably harder, and pays for it
status: accepted
updated: 2026-09-24
decided: 2026-09-18
source:
  - src/config/night.ts
  - src/meta/board.ts
  - src/meta/run.ts
---

# One road at a fork is considerably harder, and pays for it

**Decision.** At a fork the second road is the HARD one
(`CONFIG.night.hardRoad`): +2 threat on top of its node type's own bias —
more than a Nest's spike — 1.5× on every point the board scores
(`EncounterDef.scoreMult`, spent through the sim's one `award` door), and
30 scrap on clearing it (`Run.finish`). What it pays otherwise is the
node type's, so a hard road needs no new screen; a fork's two roads must
be different KINDS of thing (the hard one in the safe one's `against`).

**Why.** A fork where both roads cost the same is a tap, not a decision;
a fork of two hordes is not a decision either — pressure against pay is.
The score half is a number on the board so no scoring site can forget
it; the scrap half is the half that outlives the night, and lands on
clearing, so a hard road walked and lost pays nothing extra.

**Not taken.** A hard road that pays a find or a perk of its own (a new
screen for a number).

**Consequences.** The map rings it red, names it and dashes the road into
it; W6 leads with what it costs beside what it pays; a special only ever
sits on a hard road or Dawn; Medium may LOSE a hard road by its band.
Lives in [night-and-board](../systems/night-and-board.md).
