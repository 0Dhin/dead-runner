---
kind: decision
title: The rally is the combo and pays nothing yet, and a multi-kill is marked at the spot
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/config/night.ts
---

# The rally is the combo and pays nothing yet, and a multi-kill is marked at the spot

**Decision.** The combo is the sim's `streak`, the one number the HUD and the
music share, drawn from three catches; it pays nothing. A multi-kill is marked
`×n` at the spot from three; a breach pulses the frame; a brute down holds the
world 70 ms. Lives in [the HUD](../screens/hud.md).

**Why.** It was a second counter in the audio planner, and two counters of one
thing disagree. Whether a rally should pay is to decide after watching it — the
user loved the counter as it stands. A body's score never varies, so "+50" on
every corpse is a label; three from one throw is news. Losing was the quietest
thing on screen.

**Not taken.**
- Combo words ("Nice", "Great"); a kill counter; a number per kill.
- A mark that follows the camera; a rally that pays (deferred).

**Consequences.** The hitstop is the renderer's, never the log's; every pop
honours reduced motion.
