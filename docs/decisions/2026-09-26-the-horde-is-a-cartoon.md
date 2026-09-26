---
kind: decision
title: The horde is a cartoon, read by its silhouette, a lit face and a manner
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/config/zombies.ts#ZOMBIES
  - src/render/gait.ts#POSTURES
  - src/render/gait.ts#mannerPose
  - src/render/puppet.ts#rolledWear
---

# The horde is a cartoon, read by its silhouette, a lit face and a manner

**Decision.** The zombies are fun and cartoony: each kind an exaggerated
silhouette in one skin family, a face of two eyes over a mouth that are
both LIT, a manner of its own (a lolling head, a dropped shoulder, a dead
arm, knees in or bowed, a twitch, a roll), and wear rolled per body. It is
all numbers on the rig the bodies already had: no bone, no draw, no
vertex attribute added. Lives in [bodies](../systems/render-bodies.md).

**Why.** The user wanted zombies that look cool, artistic and fun, and
chose cartoon over creepy. At forty pixels only four things read — the
silhouette, the posture, the head and its glow — and the kinds were one
mannequin at three sizes, the brute a golem. The welded joints made a
slouch, a lolling head and a hanging arm read as one body rather than
blocks, so the manner is cheap now. The mouth joins the eyes' mesh, so a
face is three instances in a draw that was already made.

**Not taken.**
- Pupils, teeth or stitched mouths: more boxes on a face a phone shows at forty pixels, and the table is at its thirty-two bones.
- A mouth glowing as bright as the eyes: eyes and mouth read as one red band; the mouth is a dark open mouth by day and a glow at night.
- New kinds for the new looks: a kind is a row of the sim's numbers; the looks are the renderer's.
- The creepy register (a stylised Left 4 Dead): the user chose the cartoon.
- A big arm on the brute's right: from the studio's lens it swung out of the portrait's frame.

**Consequences.** The chrome lift was re-measured against the new bodies
([lift](../measurements/lift.md)); the bestiary's words say what the kinds
now look like. A face is eyes over a mouth under a brow for every kind,
held by a test.
