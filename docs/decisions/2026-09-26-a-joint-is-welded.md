---
kind: decision
title: A joint is welded, and a body shades round
status: superseded
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by: 2026-09-26-every-joint-closes.md
source:
  - src/render/shapebox.ts
  - src/render/body.ts#weldInto
  - src/config/render.ts#RENDER
---

# A joint is welded, and a body shades round

**Decision.** The knees, the elbows and the spine's two joints are WELDED:
the two box ends that meet there each turn about their centre by half the
bend, one each way, so they meet on one plane, in the vertex shader, from
two quaternions an instance the CPU writes beside the matrices. A cloth or
skin box shades as the ellipsoid inside it; an object stays square. Both
are dials (`render.character.joints`). Lives in
[bodies](../systems/render-bodies.md).

**Why.** Close to — the Camp, the line-up, the bearer at the foot of the
lane — a body read as a stack of blocks: the knee stepped, a bending elbow
opened a wedge on its outside, the spine hinged in three. The weld closes
them with no vertex and no draw added (a box is still 24 vertices, a pose
still CPU, a part still a mask). In cel shading the normals are the
modelling, so leaning them at an ellipsoid wraps the ramp's band round a
head while the silhouette stays a box. At the lane's forty pixels the horde
looks nearly as it did.

**Not taken.**
- A skinned mesh per body on a bone texture: a new mesh and pipeline for what two quaternions do at the joints the camera sees.
- A limb bent as an arc (rings along the box): more vertices for a curve a forty-pixel body cannot show; the mitre closes the gap.
- A cap at every joint, as the shoulder has: a knee that reads jointed, not joined.
- Welding the wrist, ankle, hip, shoulder and neck: the hand's base turn would twist the forearm, the foot's box does not end at the ankle, and the hips and shoulders are buried in the pelvis and under the caps.
- Raymarched or baked distance-field bodies: a per-pixel cost a phone horde cannot pay, or sculpted meshes by another road.

**Consequences.** The character program is at 15 of WebGL2's 16 vertex
attributes: one more per instance means packing, or the matrices in a
texture, first. A welded end may carry a corner past its unit box, which no
character mesh culls by.
