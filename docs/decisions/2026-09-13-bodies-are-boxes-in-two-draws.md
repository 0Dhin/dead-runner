---
kind: decision
title: Bodies are shaped boxes on one bone table, in a few instanced draws, lit by a character light
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - src/render/body.ts
  - src/render/puppet.ts
---

# Bodies are shaped boxes on one bone table, in a few instanced draws, lit by a character light

**Decision.** Every body is boxes on one bone table, a bone an instance of one
geometry in one mesh; a new feature is a pose generator, never a mesh. The
boxes are SHAPED (tapered, bevelled), a kind is a plan, a body a look, lit by
a character light. Lives in [bodies](../systems/render-bodies.md).

**Why.** A horde is one draw whatever its size and posing is CPU, which a
phone has. A thigh that narrows to the knee and an edge that catches light
make a box a body; muted evacuees let the kind read first. The bevel in the
shadow pass tripled its triangles for nothing a texel can show, so the shadow
is cast from plain boxes by a third mesh. A counter-tinted palette turned
every body orange under a lamp; the kind's hue goes on the reflected light.

**Not taken.**
- A mesh per body; a GPU-skinned rig; sprites (no shadow, no shaded side).
- Outlines; sculpted meshes or painted textures; face detail past the brow.
- A full head of hair (a crowd in top hats); the leg ramp before the tone curve (its shoulder undid it).

**Consequences.** The mask word caps the table at 32 bones; the lift is
re-measured when a plan changes.
