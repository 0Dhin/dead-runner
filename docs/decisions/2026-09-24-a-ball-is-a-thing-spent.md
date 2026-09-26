---
kind: decision
title: A ball is a thing spent, settled only when a night is banked, by one tab at a time
status: superseded
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by: 2026-09-25-a-ball-is-spent-when-it-is-lost.md
source:
  - src/config/stash.ts
  - src/meta/run.ts
---

# A ball is a thing spent, settled only when a night is banked, by one tab at a time

**Decision.** Every ball row but the Standard is a COUNT in the stash; a night
packs a few, and each board plays the free Standard or a packed ball, spent by
being played. The stash settles once, at bank, and the newest tab takes the
save. Lives in [the stash](../systems/stash-and-fallen.md).

**Why.** Scrap had run out of a job and nothing was at stake between nights.
Debiting at a board's opening leaked three ways — two save keys written apart,
a refused run save taking its pack, a shaped run spending real balls — and a
board opens more than once in the app's life. Two tabs on one disk could spend
a pack twice; the claim goes before the read, or a night banked in between is
written back over.

**Not taken.**
- A regenerating charge (no stake); spending by default on every board.
- A pack changed mid-night; a transaction across the two keys (still two writes).
- A merge by the larger number (the exploit); a lock in storage (a killed tab never frees it).
