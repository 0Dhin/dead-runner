---
kind: decision
title: The murk is two colours, stated up the lane, and the set ends in a backdrop painted the haze
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes:
superseded-by:
source:
  - src/render/fog.ts
  - src/render/stage.ts
---

# The murk is two colours, stated up the lane, and the set ends in a backdrop painted the haze

**Decision.** The fog is the air at road level and the haze what the far end
resolves to, stated up the lane and thinning with height; a quad painted the
haze ends the set. Lives in [light](../systems/render-light.md).

**Why.** One colour cannot be both the air and the sky: differ from the sky and
the road's far end meets the background at another value, a line across the
picture. Depth fog under a pitched camera fogged legs and left heads clear.
The background is cleared raw while every fragment is tone-mapped, so a road
fogged to the haze met a background of the haze at another value; a quad is a
material like the road.

**Not taken.**
- three's view-depth fog; one fog colour; a second curve on the close.
- Drifting cloud shadows (tiled over a 9-wide street they never passed and read as dirt).
- Matching the background to the tone-mapped haze by hand (a new mismatch every hour).

**Consequences.** The murk sits at or under the road's own value where it
begins; nothing in play is ever fogged.
