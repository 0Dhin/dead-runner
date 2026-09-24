---
kind: decision
title: The rally is the combo, and it pays nothing yet
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/config/night.ts
  - src/sim/sim.ts
---

# The rally is the combo, and it pays nothing yet

**Decision.** The combo is the SIM's `streak` — clean catches in a row,
reset by a lost ball, a lost life or a fresh board, folded by `hashSim` —
so the HUD's count and the music's climb are ONE number (`MUSIC.streak.at`
reads `SCORE.rally.tiers`). It is drawn centred under the top edge from
three catches, popping on every catch, `--state` at six and `--gold` at
fourteen (the beats the two chime notes land on), red and FALLING on a
loss; it does not dim in flight. It PAYS NOTHING.

**Why.** It was a second counter in `audio/plan.ts`, and two counters of
one thing disagree by construction. A rally is the event of the rally,
not reference, so the margin's dimming does not apply. Whether a rally
should pay is a decision to make after watching it, not before — the
user loved the counter as it stands, and a payout changes what the
counter is for.

**Not taken.** Combo text ([rejected](2026-09-22-combo-text.md)), a kill
counter ([rejected](2026-09-22-a-kill-counter.md)), a rally that pays
(deferred, above).

**Consequences.** `SCORE.rally` is `{ show: 3, tiers: [6, 14] }` in
`config/night.ts`; `Hud.consume` breaks the rally on `lifeLost` and
`ballLost`, and a fresh board's zero goes quietly. Lives in [the HUD](../screens/hud.md)
and [the sim](../systems/sim.md).
