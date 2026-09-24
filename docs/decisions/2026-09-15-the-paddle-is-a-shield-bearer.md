---
kind: decision
title: The paddle is a shield-bearer, posed not animated, and he is the HUD's in-rally half
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes: 
superseded-by: 
source:
  - src/render/paddle.ts
  - src/render/bearer.ts
---

# The paddle is a shield-bearer, posed not animated, and he is the HUD's in-rally half

**Decision.** The sim's box is drawn as a survivor on the horde's bone
table braced behind a shield whose front face is the box's front edge:
a braced base pose, a side-step by distance, a sprung lean, both arms
solved onto the handles every frame, and events as envelopes. The
readouts a rally needs are ON him — the pips as the rim's segments in
two spans clear of the helmet, the blast charges as canisters, an
active's charges as the caps, the drop state as the rim's hue, the sag.

**Why.** A bar with a helmet and boots under it read as nothing; a body
braced against a crowd is the game's own claim. Solved arms because
posed ones twin and lose contact (the dead kit's IK). The player looks
at the bearer every frame, so a readout on him is read without looking
away; the helmet covers the middle of the rim, so the pips go either
side of it.

**Not taken.** A keyframed animation set (an asset per row, and the drag
is continuous). Pips behind the head. A pause button on the chrome.

**Consequences.** What is DRAWN on the bearer stays his; the COUNTS
moved to the tray on 2026-09-20 because a rim pip is 20 × 4 CSS px on a
target that slides ([hud](../screens/hud.md)). The ball test was written
against him the same day. Lives in [the bearer](../systems/render-bearer.md).
