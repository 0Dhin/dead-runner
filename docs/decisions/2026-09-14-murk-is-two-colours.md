---
kind: decision
title: The murk is two colours, and is stated up the lane
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes: 
superseded-by: 
source:
  - src/render/fog.ts
  - src/render/stage.ts
  - src/config/sky.ts
---

# The murk is two colours, and is stated up the lane

**Decision.** `SkyDef.fog` is the air at road level and `SkyDef.haze` is
what the far end and everything high resolves to — and what the
background and the backdrop are painted. The fog is stated in arena units
UP THE LANE and thins with height (`render/fog.ts` reinterprets three's
two fog uniforms), closing as `1 − exp(−k·u²)` with a wandering edge.

**Why.** One colour cannot be both the street's air and the sky: match the
sky and there is no murk, differ from it and the road's far end meets the
background at another value, and that difference IS a line across the
picture (it drew one, on the sill). Depth fog is wrong under a pitched
camera — a head is nearer than the feet below it, so it fogged legs and
left heads clear, the horde standing on a road that had gone. The square
in the close is a flat foot and a fast close, which Beer-Lambert cannot
give at once; fog of one variable is a horizontal band however well the
rest is shaped, so the edge billows and mottles.

**Not taken.** three's view-depth fog (fogged feet). One fog colour (the
line). `fog.over`, a second curve on the close (the close's own saturates;
retired 2026-09-14). Cloud shadows drifting over the road (tiled at 34
units over a 9-wide street they never passed and read as dirt; removed
whole, texture, uniforms and drift).

**Consequences.** The murk must sit at or under the road's own value where
it begins, or the leading edge lifts the road and draws the same line the
other way; nothing in play is ever fogged; additive things take the haze
by hand (`hazeAt`); the haze rides `Material.prototype.onBeforeCompile`,
so the two hooks that shadow the prototype call `bindHaze` themselves.
Lives in [light](../systems/render-light.md).
