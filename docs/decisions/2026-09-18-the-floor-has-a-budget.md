---
kind: decision
title: The floor has a budget
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 
superseded-by: 
source:
  - src/render/puppet.ts
  - src/render/parts.ts
  - src/config/render.ts
---

# The floor has a budget

**Decision.** A corpse that has faded SINKS into the road over
`render.corpseSink` — straight down, eased, no shrink — and is drawn no
more, its stain and any thrown limb with it; never more than
`render.corpseKeep` are drawn at once, the oldest sinking early.

**Why.** The Park's tide puts a hundred bodies on a board, and ninety-six
corpses in the depth pass is the cost of a hard board spent on a floor
nobody reads; a tide's floor is the last two dozen kills. Sinking rather
than shrinking because a shrinking body reads as a thing happening.

**Not taken.** A smaller corpse ring in the sim (it is replay state and
in the hash). Fading alone (a faded body still costs its boxes twice a
frame).

**Consequences.** The view's blood decal follows `presence(j)`;
`npm run shots`' grounded check skips a sinking body; the picture's
budget and the sim's ring are two different numbers. Lives in
[bodies](../systems/render-bodies.md).
