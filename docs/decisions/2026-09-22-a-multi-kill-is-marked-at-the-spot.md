---
kind: decision
title: A multi-kill is marked at the spot, and a breach pulses the frame
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/config/night.ts
  - src/main.ts
---

# A multi-kill is marked at the spot, and a breach pulses the frame

**Decision.** A MULTI-KILL (`Sim.flightKills`: bodies put down since the
last catch or serve — fire, an arc and a blast count, they are the throw's
doing) is marked `×n` at the spot of the body that made it, from three
(`SCORE.combo.from`): the ONE number that floats in the lane, DOM
projected once through `Stage.screen` at birth and never following the
camera's slide, one mark a throw, a heavier count moving it to the new
body. The score KICKS on an award, harder at the heaviest body's score. A
BREACH pulses the frame red — a bloom up from the line for a pip, the
whole edge for a life. A brute down holds the world 70 ms (`render.hitstop`,
`main.ts`), which the HUD's clocks run through.

**Why.** A body's own score never varies, so "+50" on every corpse is a
label, and the rail's measurement (8–13 cards on a hard board, a quarter
to a third wiped unread) was of a far quieter thing than a number a
contact. Three from one throw is news, and the visible footprint of the
verb that did it. Losing was the quietest thing on screen — a small card
and a glance from the bearer — and red is that line's own language. The
breach line already breathed with pressure (`Sim.threat`), so nothing was
added there.

**Not taken.** A number per kill ([rejected](2026-09-22-a-number-per-kill.md)).
A mark that follows the camera (0.8 s does not need to).

**Consequences.** Pops, the fall and the flash go through the Web
Animations API and honour reduced motion (the count still changes, the
flash is half as strong, the mark does not travel). The hitstop is the
renderer's and never the log's, the hash's or the replay's. Lives in
[the HUD](../screens/hud.md).
