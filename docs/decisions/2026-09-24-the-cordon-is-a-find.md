---
kind: decision
title: Every player begins bare-handed, and the Cordon is a find
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/config/paddles.ts
  - src/config/stash.ts
  - src/meta/run.ts
  - src/meta/profile.ts
---

# Every player begins bare-handed, and the Cordon is a find

**Decision.** Hands are a shield row with an empty build — a catch 1.1
wide, no pips, so every body through costs a life — and every player
begins with them. The Cordon is a FIND: a shelter's pips would land on
nothing for a bare bearer, so its pay becomes a find, `Run.find` hands
the Cordon over first, and the night keeps it. A fall loses the shield in
hand to the fallen (`Profile.lost`); a lost row is taken back by putting
the fallen down, replaced for a quarter of its price (`stash.replace`),
or — the Cordon — handed over again at the next shelter. Hands are never
lost, never in the day's kit, and have no marks.

**Why.** A start with nothing makes the first shield a relief and a lost
one a loss. The width is measured on the reference that can miss: at 0.9
it lost two of three lives on the Street's first board; at 1.1 it clears
the two bare-handed boards with nothing lost, and the boards after — met
bare-handed only after a fall — cost 15 lives over the night against the
Cordon's handful, which is the point. The replacement is a quarter
because at 0.4 the nightly player in `npm run economy` bought shields
back eighteen times in nine weeks for a shelf's worth and never finished
the shelf; the Cordon is never bought back at all since a shelter hands
one over.

**Not taken.** A fall that keeps the shield (nothing at stake); buying
the Cordon back (the shield tax above); hands with pips.

**Consequences.** `PaddleDef.pips` is a cap the sim reads before the
perks' `shield`; `heldPaddles` is unlocked minus lost and `paddleFor`
falls back to hands; a v3 save is handed the Cordon in `owned`; the
Street's second board is a shelter, so night one is bare-handed up to it
and never past it. Lives in [stash-and-fallen](../systems/stash-and-fallen.md);
the rig's half is [render-bearer](../systems/render-bearer.md).
