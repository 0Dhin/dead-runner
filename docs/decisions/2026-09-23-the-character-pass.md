---
kind: decision
title: The character pass — plans, shaped boxes, looks, the character light
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - src/render/body.ts
  - src/render/shapebox.ts
  - src/render/cel.ts
  - src/config/zombies.ts
  - src/config/render.ts
---

# The character pass — plans, shaped boxes, looks, the character light

**Decision.** After Breath of the Wild: a kind is a body PLAN
(`ZombieDef.plan`, the root and the stride derived off the legs); the
boxes are SHAPED — tapered and bevelled per instance in the vertex
shader, still one geometry; the shadow is cast from PLAIN boxes through a
third mesh; a body is a LOOK (an outfit and a colourway rolled per body);
a hand is a mitt, the head has a brow, the face and the cloth are
anchored to their parent's box; three cloth bones swing on springs; hair
recedes; and the CHARACTER LIGHT — a rim of the key, a saturated
terminator warmed on skin, a leg ramp painted after the tone curve, the
kind's hue through the moon in linear light on the reflected light alone.

**Why.** A thigh that narrows to the knee and an edge that catches light
is what makes a box read as a body; muted evacuees let the kind read
first; what the camera sees of a walker at night is its blue-tinted
shade side, and a palette counter-tint turned every body orange under a
lamp. Measured: the bevel in both passes went 190 k → 590 k triangles a
frame, plain casters brought it to 390 k; the ramp painted BEFORE the
curve read 0.96 against the Rift's 0.94 on the noon ball test and its
`high` at 1.05 out-shone the ball on two helmets; the attributes
reached 15 of 16 until foliage was compiled out of a character program.

**Not taken.** Outlines. A sculpted mesh or painted textures. Face detail
past the brow. A full head of hair (top hats). The hue after tone
mapping (it took the lamps and the glow with it). Plumb as the summed
fold (ties swung double; it is the negative).

**Consequences.** The lift was re-measured (1.14 / 0.063); the horde was
re-shot; the survivors took the same pass ([bearer](../systems/render-bearer.md)).
Lives in [bodies](../systems/render-bodies.md).
