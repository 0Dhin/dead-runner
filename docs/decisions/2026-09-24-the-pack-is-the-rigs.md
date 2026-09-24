---
kind: decision
title: The pack is the rig's, one build a tier, and the back is the pack's
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes: 
superseded-by: 
source:
  - src/render/paddle.ts
  - src/config/render.ts
  - src/config/survivors.ts
---

# The pack is the rig's, one build a tier, and the back is the pack's

**Decision.** The pack the stash rides in is drawn on the bearer as a kit
of boxes hung on bones (`render.paddle.packs`, `PackBuild`: the
messenger bag, the school bag, the frame pack), the blast canisters ride
whichever is worn (`PackBuild.canister`), and a survivor's identity
moved OFF the back: the Keeper's number to her shorts, the Sentry's
band to a duty belt at the pelvis, his radio to his ribs.

**Why.** The tier is read off him, and the canisters had no home once
the back was not the survivor's. The satchel hung over the right half of
the Keeper's number and the Sentry's reflective band, both on the small
of the back; the pelvis is the one stretch of the trunk no pack reaches.
Built for this camera: a strap as one bar stuck out like a plank, so a
strap is two pieces because the waist and the chest are two bones; a
box round the waist was a slab from above, so the belt is two side pads
and a strip.

**Not taken.** A numeral for the tier. The survivors' own back boxes
alongside the pack (gone from the table). A pack on the survivor's
portrait (shot without one).

**Consequences.** `bearer.ts` no longer says where the canisters sit; a
box may hang on a bone of its own (`PackBox.bone`); the packs are
photographed alone and unturned ([decision](2026-09-24-packs-photographed-alone.md)).
Lives in [the bearer](../systems/render-bearer.md).
