---
kind: decision
title: A round thing is a cylinder, and a thin upright is a stick
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 
superseded-by: 
source:
  - src/render/set/scenery.ts
  - src/render/set/props.ts
  - src/config/scenes.ts
---

# A round thing is a cylinder, and a thin upright is a stick

**Decision.** A `PropBox.round` is drawn from a UNIT CYLINDER in a second
instanced mesh (`set.roundSides`), diameter 1 across x and z, height 1,
so a `size` scales it as it scales the unit cube; bounded by its own
box, so every footprint and lane test reads it conservatively and no
rule had to learn it exists.

**Why.** The bandstand's floor, the fountain's basin and the roundabout's
deck were built by `turned` — same-size squares stacked at equal angles,
called an octagon. The union of those is a STAR: a square's corner stands
1.41× as far out as its edge, so the silhouette rippled 41 % and this
camera, looking straight down on all three, drew a sixteen-toothed cog,
a gear and a red asterisk. An inscribed-rectangle disc fixed the ripple
to 8 % and was replaced the same day, because a round thing wants to BE
round. The whole cost is one extra geometry and two draws per board that
has one; the street's round mesh has a count of zero.

**Not taken.** `turned` squares. The inscribed disc. A polygon per thing.

**Consequences.** The park's round things are counted by the harness,
not recited; a thin upright reads as a loose stick from forty units up,
which is why the playground went ([decision](2026-09-18-the-playground-is-gone.md)).
Lives in [the set](../systems/render-set.md).
