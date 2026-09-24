---
kind: decision
title: HP is the difficulty, pace is the length
status: accepted
updated: 2026-09-24
decided: 2026-09-19
supersedes:
superseded-by:
source:
  - src/config/zombies.ts
---

# HP is the difficulty, pace is the length

**Decision.** The walker takes two hits and the brute four (the runner
one), and the walker and the brute walk 25 % slower than they did; the
runner's pace is untouched.

**Why.** The two dials pull opposite ways. Taking the walker to 2 and the
brute to 4 took Street Hard from clearing all ten levels at 0.3 lives to
losing three of them at 1.0 — hp is where difficulty lives. But the breach
line is where lives go, so a slower body arrives later and breaches less:
at −40 % the same boards ran 62 → 73 s and every loss turned back into a
clear. 25 % is the most that leaves the board's opening alone (first
contact 6–16 s → 7–18 s, and the walk-in is dead air). A slow mass with
fast things in it is the read, and the runner is what the lives are spent
on.

**Not taken.** Runners slowed with the rest (the read goes); hp alone
(Hard shut); pace alone (nothing harder).

**Consequences.** A budget is WORK, not head count, so the difficulty
multipliers came down with it; a blast does four; the drops gained a
floor; a body now lives long enough to be pinned, which surfaced the
corner deadlock `fitsX` fixes. Lives in [the horde](../systems/horde.md).
