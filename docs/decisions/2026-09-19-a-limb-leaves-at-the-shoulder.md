---
kind: decision
title: A limb leaves at the shoulder, not the elbow
status: accepted
updated: 2026-09-24
decided: 2026-09-19
supersedes: 
superseded-by: 
source:
  - src/render/body.ts
  - src/render/parts.ts
  - test/parts.test.ts
---

# A limb leaves at the shoulder, not the elbow

**Decision.** The arm parts root at `armL`/`armR`, so a maiming takes the
whole arm and the shoulder cap — a sibling of the arm, not its parent —
stays as the stump; what flies is a bent, two-colour limb.

**Why.** The forearm chain was the first table's, and it took a 0.25
stick off a body and left a 0.33 one on, so at this camera's distance the
silhouette barely moved and a maiming read as a stumble. A body is read
by the arms it reaches with, so the arms are what it loses. A table
change and nothing else.

**Not taken.** The elbow cut. Re-parenting the cap under the arm (the
stump is the read).

**Consequences.** `Parts.flatten` gained the THIN-axis rule ahead of the
LONG rule: the elbow is bent in every living pose, so the chain is an L
with no single length, and the face-down rule stood it on its elbow or
its hand — measured over every type walking, reaching, idle and dead,
held by `test/parts.test.ts`. The work was the 19th; the commit landed
on the 20th. Lives in [bodies](../systems/render-bodies.md).
