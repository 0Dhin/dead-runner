---
kind: log
title: The joints — welded knees, elbows and spine, and bodies that shade round
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/render/shapebox.ts
  - src/render/body.ts
---

# The joints

The user asked what newer techniques would improve a game modelled in
prims — joining the pieces, curves. Ranked in prose first: welding the
joints in the shaped box's shader, leaning the normals at an ellipsoid
(the leaves already took their crown's), a bend as a shape number, lofts
and tubes built at load (`LoftGeometry`, `CurveModifier`), `BatchedMesh`
for more shapes in one draw, distance fields baked to meshes, and
dual-grid tiling for the set. The first two were built together, on a
branch of their own, since whether the game wants them was open.

The Camp still showed the problem: a stepped knee, the shoulder cap a slab
apart, a notch at a bent elbow. The weld went into the shaped box as two
quaternions an instance, written by `weldInto` off the local rotations FK
had just composed, negated to mark a welded end so an unwelded one reads
as identity. A test turned a bent joint both ways and found the two ends'
rings the same to 1e-5. The round went in as a lean of each vertex's
normal toward the unit box's sphere before the taper's inverse-transpose,
square along a welded end so the two sides of a knee shade alike.

Compared on the line-up (the *Joined* button) and in headless stills of
the Camp, a survivor's page and the fight: close to, a body reads as one
figure — a reaching zombie's arms continuous, one line down each leg, the
spine bending; at the lane's distance the horde is nearly as it was, with
no artifact. The renderer's time did not move on the desktop GPU; the cost
is two more vec4s uploaded a box. [Bodies](../systems/render-bodies.md),
[decision](../decisions/2026-09-26-a-joint-is-welded.md).

The user liked it and asked after three seams still reading as separate
things; measured, each was its own cause: every foot hung 1.2–4.4 cm below
its shin in the table, a survivor's chest overhung its belly by 4–15 cm,
and the shoulder cap stayed put while the arm swung from inside it. `joints`
went to dev, and on it the weld took three kinds (the ankles and wrists
turn only the limb's end, the arms turn their tops back), the drawn box was
split from the one gear is laid on and closed at every weld as a rule, a
both-way weld's two ends took the mean cross-section, and the caps took a
share of their arms' turn. The one-ellipsoid torso was held back: the
fitted ends already read as one body. Probed headless on the line-up — a
survivor braced and walking, the walker, the runner and the brute walking
and lunging — the feet stand in their shoes and a reach lifts its shoulder.
[Decision](../decisions/2026-09-26-every-joint-closes.md).
