---
kind: log
title: The set is shaped as the bodies are
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/render/set/grow.ts
  - src/render/set/props.ts
  - src/render/set/dress.ts
  - src/render/set/scenery.ts
  - src/render/cel.ts
---

# The set is shaped as the bodies are

After the joints pass, the user asked whether it could lift the Street, the
Park and the Lodge, and whether joints would suit the trees. Looked at
first: every set box was a flat unit box; a crown was about twenty square
leaf boxes that read as crates from this camera; the Street's roofs were
one slab each and ran together; the bare trees were chains of square limbs,
kinked at every joint. Four steps were proposed and all four taken.

Built: the cel program split into three switches (shape, welds, foliage),
since all three are one vertex attribute past WebGL2's sixteen; a finish
per prop; a bark mesh of welded limbs, each tapered and carried on in its
parent's frame so a chain never twists; clumps drawn bigger than their
footprints; tapered cylinders (the bandstand's cone, the fountain's and
the brazier's bowls, a column's taper, a ring below its capital); the
Lodge's ledge stepped; the obelisk in one line; wheel arches; each roof
sunk inside a coping frame.

Measured on the stills against a stash of the square set: the triangles
about doubled at the same vertex count, and the render call moved within
its run-to-run noise ([performance](../measurements/performance.md)).
The first clumps, authored bigger, grew every crown's footprint, so the
scatter laid out a different park; the growth moved into the finish, and
the layout matched again. At night the Street's first bevels were too fine
to see; the roofs only read once they were framed. The places' posters
were shot again. [Set](../systems/render-set.md) ·
[decision](../decisions/2026-09-26-the-set-is-shaped-as-the-bodies-are.md).
