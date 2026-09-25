---
kind: log
title: The HUD juice pass — the hour off, the rally, the mark, the pulse, the hitstop
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/app/hud.ts
  - src/config/night.ts
  - src/main.ts
---

# The HUD juice pass (2026-09-22)

Of the classic juice list the HUD was missing most, and losing was the
quietest thing on screen. One pass (`f393595`), all presentation, nothing
in the log, the hash or the replay.

- **The hour came off the margin** and a menu glyph took its corner: the
  top edge had been tappable chrome nobody could see
  ([decision](../decisions/2026-09-15-no-pause-button.md)).
- **The rally became the sim's** (`Sim.streak`) so the HUD's count and the
  music's climb are one number — it had been a second counter in
  `audio/plan.ts`. It pays nothing yet, on purpose, and the user loved the
  counter as it stands ([decision](../decisions/2026-09-22-the-rally-is-the-combo-and-pays-nothing-yet.md)).
- **A multi-kill is marked at the spot**, the score kicks, a breach pulses
  the frame, a brute down holds the world 70 ms
  ([decision](../decisions/2026-09-22-the-rally-is-the-combo-and-pays-nothing-yet.md)).

Not taken: [a number per kill, combo text, a kill counter](../decisions/2026-09-22-the-rally-is-the-combo-and-pays-nothing-yet.md),
[a visible timer](../decisions/2026-09-15-no-pause-button.md).
Screen: [the HUD](../screens/hud.md).
