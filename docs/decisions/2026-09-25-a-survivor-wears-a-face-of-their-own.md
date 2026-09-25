---
kind: decision
title: A survivor wears a face of their own, made of boxes, and the horde's face is the fallen's
status: accepted
updated: 2026-09-25
decided: 2026-09-25
supersedes:
superseded-by:
source:
  - src/config/survivors.ts#SURVIVORS
  - src/render/paddle.ts
---

# A survivor wears a face of their own, made of boxes, and the horde's face is the fallen's

**Decision.** A person on the rig hides the bone table's face — the eyes,
the maw and the brow the horde is read by — and wears one made of gear on
the head: brows, eyes as a white and an iris, a nose, a mouth, ears, hair.
The parts a face moves are named on the gear (`SurvivorGear.face`), and the
rig blinks them, turns the irises and lifts the brows. A machine keeps its
visor. Lives in [the bearer](../systems/render-bearer.md).

**Why.** The user asked for better survivor faces once the Camp showed them
facing the lens. The survivors wore the horde's face, built to read as a
zombie at forty pixels: the Sentry and the Keeper looked like they were
screaming. The bone table is at its mask word's limit (32 bones), and gear
is boxes on bones that only the one rig pays for, so a face costs the horde
nothing. It pays off on the fallen: a body in your survivor's colours with
the maw and lit eyes reads as the person you lost, turned.

**Not taken.**
- A painted face, a texture on the head's front: the most expressive per
  pixel, but it would be the only drawing on characters made of boxes,
  and the shader it changes is the horde's too. Held back in case boxes
  can't carry an expression at a plate's size.
- A sculpted head for the survivors: a third mesh on the rig, out of style
  with the boxes, and the fallen would stop matching.
- A head of realistic size: the big head is what reads in play.
- A detailed Camp-only model: the live hero is one rig, and two would drift.
- The table's eyes as irises: a bone turns, and an iris has to slide.
