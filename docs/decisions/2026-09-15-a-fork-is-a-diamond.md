---
kind: decision
title: A fork is a diamond, and the depth is the place's
status: accepted
updated: 2026-09-24
decided: 2026-09-15
source:
  - src/config/night.ts
  - src/meta/night.ts
  - test/night.test.ts
---

# A fork is a diamond, and the depth is the place's

**Decision.** The route is a layered DAG of layers of one or two, every
node of a layer leading to every node of the next, and a fork opens from
one node and closes into one — the wide layers are never adjacent. Since
2026-09-20 how deep, and where the forks fall, is the place's own (the
Street six, the Park eight; a floor of five, a ceiling of eight), and no
two places may share a length or a silhouette.

**Why.** A wide layer leading to a wide layer is all-to-all: four roads
that CROSS, and no drawing fixes it because the crossing is in the graph —
a real choice at a forked layer whose next layer also forks REQUIRES the
lines to cross. Alternating the widths removes it at the source: twelve
roads instead of fourteen, no crossings, every line on the map one
somebody can walk, and W6 has exactly the one road not taken to show.
The single constraint is also why "every route is the whole night" and
"every route reaches Dawn" are facts about the shape, not properties a
table has to be careful to have. Seven-with-forks-at-1-3-5 everywhere drew
the Street and the Park as one map with the paint changed, which is why
the depth became the place's.

**Not taken.** Forks placed by seed with a repair pass (a repair can undo
the repair before it); curve-fitting or pruning the crossings.

**Consequences.** The map's silhouette is the same every night with the
variation in what stands ON it; the threat CLIMB became the night's (5.4
across however many layers) so a longer night adds boards, never a harder
morning; `test/night.test.ts` holds every campaign to all of it.
