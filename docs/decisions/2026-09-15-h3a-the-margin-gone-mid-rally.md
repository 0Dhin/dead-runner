---
kind: decision
title: H3a — the margin gone mid-rally
status: rejected
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/app/hud.ts
---

# H3a — the margin gone mid-rally

**Decision.** Not taken: the Figma HUD page's proposal that the margin
vanish entirely while a ball is in flight.

**Why.** A player has to be able to glance at lives. The margin DIMS to
30 % instead, scheduled rather than deleted — out over 120 ms on the serve,
back over 180 ms on the catch — and since the tray took the counts
(2026-09-20) the lives are in the apron, never dimmed.

**Consequences.** `hud--flight` on the HUD's root and one opacity rule on
the margin; the rail and the rally are exempt on purpose. See
[the paddle is the HUD](2026-09-15-the-paddle-is-the-hud.md).
