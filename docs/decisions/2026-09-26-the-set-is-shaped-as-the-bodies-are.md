---
kind: decision
title: The set is shaped as the bodies are
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/render/cel.ts
  - src/render/set/scenery.ts
  - src/render/set/grow.ts
  - src/config/scenes.ts#FINISHES
---

# The set is shaped as the bodies are

**Decision.** Every box of the set is the bodies' shaped box. It is
bevelled by its prop's FINISH, a fraction of its thinnest side up to a cap
(stone, metal, hard, soft, bark, a leaf's clump, flat), and shaded flat,
round as cloth, or round as a clump. It tapers where a row says, so a
cylinder becomes a cone, a bowl or a shaft. A tree's limbs are welded, as a
knee is, each to the limb it carries on into, and drawn in a mesh of their
own. A crown's clumps are drawn bigger than their boxes, and the boxes stay
their footprint. A building's roof sinks inside a coping frame. Lives in
[set](../systems/render-set.md).

**Why.** The bodies read as made things once their edges caught the light
and their joints closed, while the set stayed flat-faced boxes. From this
high camera, a crown of square leaf boxes read as a pile of crates, and a
street's roofs ran together as one dark field. The shaped box costs no
vertices: a box is still 24, the chamfer triangles have no area until a
bevel opens them, and the set is still instanced. The finish belongs to
the prop, like its colour, so a new row takes one word.

**Not taken.**
- Leaf textures on alpha-cut cards: off the box style, and overdraw is what a phone pays for.
- Imported low-poly meshes: out of the box pipeline that dresses a board deterministically from a seed, and every prop an asset.
- Welds in the props' mesh: the shape, the welds and the foliage with the lamps are 17 vertex attributes, and WebGL2 has 16. The limbs are one more draw.
- Clumps authored bigger: the footprint grew with them and the scatter laid out a different park.
- A bevel in world units alone: a thin board rounded away, or a wall's too fine to read. A fraction of the thinnest side, capped, keeps both.

**Consequences.** The set draws about twice the triangles, with the same
vertex count ([performance](../measurements/performance.md)). A struck
tree's limbs never move, only its crown rustles. A clump overhangs its
footprint by what its rounding leaves of the grown box. The places'
posters were shot again.
