---
kind: decision
title: A pack is photographed alone and unturned, in a frame sized to the rucksack
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes: 
superseded-by: 
source:
  - src/studio/subjects.ts
  - src/config/studio.ts
  - src/render/paddle.ts
---

# A pack is photographed alone and unturned, in a frame sized to the rucksack

**Decision.** Each pack tier is shot with the bearer's body and shield
zeroed (`PaddleRig.packOnly`), hung on the bones a braced bearer would
hang it from, UNTURNED, in `STUDIO.frame.pack` — a box sized to the
rucksack and aimed past the bearer's axis (a pack hangs behind him and
the yaw carries it across).

**Why.** A pack is an object the bearer wears, and its outward face — the
side the lens already sees — is the player's side, so unlike a shield it
is not turned. One frame for the three tiers because scale is
information: the satchel is small in the rucksack's frame because a
satchel is small. Unnudged the pack sat at 28 % of the width; at an aim
of −0.2 the rucksack's crossbar was 2 % off the edge, so −0.27.

**Not taken.** A numeral for the tier. The pack in the survivor's
portrait (it hid the row's marks on the back, which moved off it).

**Consequences.** The survivors are shot with no pack; `standColour` gives
a pack the fallen's colour. Lives in [the studio and the
art](../systems/studio-and-art.md); the objects in [the
bearer](../systems/render-bearer.md).
