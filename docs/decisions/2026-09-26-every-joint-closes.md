---
kind: decision
title: Every joint closes as drawn, and a body shades round
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes: 2026-09-26-a-joint-is-welded.md
superseded-by:
source:
  - src/render/shapebox.ts
  - src/render/body.ts#weldInto
  - src/render/body.ts#closeJoints
  - src/config/render.ts#RENDER
---

# Every joint closes as drawn, and a body shades round

**Decision.** A joint's box ends turn in the vertex shader: both halves of
a knee, an elbow and the spine's two joints; only the limb's end at an
ankle or a wrist; only the arm's top under its cap. The box DRAWN is the
box gear is laid on, closed at every weld and fitted to its neighbour's
cross-section at a both-way weld. A shoulder cap takes a share of its
arm's turn. A cloth or skin box shades as the ellipsoid inside it; an
object stays square. Lives in [bodies](../systems/render-bodies.md).

**Why.** Welding the knees, elbows and spine alone left three tells, each
measured: every body's foot hung 1.2–4.4 cm below its shin before a
bevel took more; a survivor's chest overhung its belly by 4–15 cm across;
a cap one and a half to twice the arm's width stayed put while the arm
swung out from under it. The table's gaps are a morph's and a build's,
so the drawn box closes them as a rule rather than by hand, and the box
gear is laid on stays where every garment was cut for it. All of it is
paid at compile or in the vertex shader: a box is still 24 vertices, a
body still two draws, a pose still CPU.

**Not taken.**
- A skinned mesh per body on a bone texture: a new mesh and pipeline for what two quaternions do at the joints the camera sees.
- A limb bent as an arc (rings along the box): more vertices for a curve a forty-pixel body cannot show.
- A full two-way weld at the ankle and wrist: the foot's top is not centred on its ankle and the hand's base turn would twist the forearm, so only the limb's end turns.
- Editing the table and every build to close the gaps: a morph or a frame reopens one; the rule closes what any of them makes.
- Meeting at the narrower end: a pinched waist; the mean keeps the build's V and runs it into the belly.
- One ellipsoid for the whole torso: the fitted ends read as one body already, and it would cost the last vertex attribute.
- Raymarched or baked distance-field bodies: a per-pixel cost a phone horde cannot pay, or sculpted meshes by another road.

**Consequences.** The character program is at 15 of WebGL2's 16 vertex
attributes. A welded end may carry a corner past its unit box, which no
character mesh culls by. Gear rides its bone's box as laid, so a pad at a
deep bend does not bend with the joint.
