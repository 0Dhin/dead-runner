---
kind: decision
title: The breach light is painted — in the road and on the bodies, never on the bearer
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/stage.ts
  - src/render/groundlight.ts
  - src/render/puppet.ts
  - src/config/render.ts
---

# The breach light is painted — in the road and on the bodies, never on the bearer

**Decision.** The breach line's red is a band of light IN the road along
the whole line (`render/groundlight.ts`, stepped like every pool) and the
same red on the bodies within `bodies.reach` of the line through the
balls' per-instance term, at the road's rest plus the pulse times the red
that is left. No point light.

**Why.** It was the scene's last GPU point light (18 at rest, 58 on a
pulse, 9 units of reach). The bearer stands a unit and a half above the
line, inside its reach, so the player's own figure was a maroon smear on
every board and the Neutral curve pulled his rim DOWN (a red channel over
the knee drags the others). three pays a point light on every lit
fragment; and the light was HIDDEN whenever its red faded — every
cleared board — which recompiled every lit material: the end-of-match
freeze ([performance](../systems/performance.md)).

**Not taken.** Keeping the light and never hiding it (the bearer). A bulb
mid-lane (the line glows, not a point; `centre` keeps a little of the old
bulb's ghost). Red on the bearer (he is the thing to read).

**Consequences.** The band dies with the red once a board is cleared and
is 0 under a screen; the bodies' red comes from the line's side and a
little from below. Lives in [light](../systems/render-light.md).
