---
kind: measurement
title: The balls, against the Standard on the same boards
status: current
updated: 2026-10-07
instrument: counters
source:
  - scripts/counters.ts
  - src/config/balls.ts
  - test/counters.test.ts
---

# The balls, against the Standard on the same boards

```
npm run counters -- --seeds 16
```

Run 2026-10-07, with the Car Park's boards in the pool. Every route level
at every difficulty, sixteen campaign seeds, 1,392 boards, on the reference
that can miss; cost = 5 × lives + bodies through + 15 for a board lost; the
Standard's mean was 13.9 a board, losing 0.52 balls on one. Negative is the
ball doing better; `*` is beyond two standard errors.

| Ball | overall | better on | worse on | `good` | the claim |
|---|---|---|---|---|---|
| Ember | +5 % | a Brutes node −41 %*, the dark −17 %* | Start +56 %*, a Shelter +26 %*, a barrier +34 %* | brutes | PASS |
| Frost | −12 %* | a Shelter −33 %*, a clear lane −31 %*, litter −31 %*, runners −24 %* | nothing clearly (the dark +19 %*) | runners | worse on nothing |
| Bowling | +3 % | Start −55 %*, a Shelter −41 %*, streams −35 %*, walkers −30 %* | frost +53 %*, a barrier +45 %*, wardens +43 %*, a Nest +38 %*, the dark +22 %* | crowd | PASS |
| Lantern | −1 % | nothing clearly (the dark −23 %*) | nothing clearly | dark | neither half |
| Wildfire | −8 %* | nothing clearly (the dark −22 %*) | a barrier +29 %*, frost +27 %* | brutes | better on nothing |
| Arc | +3 % | frost −62 %*, a Nest −30 %* | Start +64 %*, walkers +35 %*, a Cordon +35 %*, wardens +35 %* | runners | PASS |
| Void | +1 % | a Brutes node −32 %*, small boards −26 %*, the dark +23 %* | nothing clearly | sparse | worse on nothing |
| Comet | −3 % | small boards −31 %*, litter −26 %* | nothing clearly (the dark +17 %*) | sparse | worse on nothing |
| Rift | −10 %* | nothing clearly (the drop −12 %*, a wreck −23 %*) | nothing clearly | hazard | neither half |

Three of nine rows pass the claim whole, where six did over the Street's
and the Park's boards alone. The halves that fail are the clear quarter:
the Lantern's dark (−23 %) and the Rift's wreck (−23 %) each sit just under
the 25 % a claim asks, and the Frost, the Void and the Comet have no board
kind they are clearly worse on. What to do with that is a tuning call, not
the instrument's ([tuning is measured](../decisions/2026-09-18-tuning-is-measured-never-reasoned.md)).

The Warden's board ([the horde](../systems/horde.md)) is the Car Park's
Cordon node, three to eleven wardens by the difficulty, 96 of these boards.
It costs the Standard less than the place's other boards at every tier
(2.5 against 5.1 on Easy, 9.1 against 9.4, 16.4 against 22.7), so the kind
is a lighter board, not a heavier one. Against it the Bowling (+43 %*) and
the Arc (+35 %*) are clearly worse; the Ember (−26 %), the Wildfire
(−20 %), the Rift (−19 %) and the Frost (−16 %) read better without
clearing two standard errors.

The fast probe (`test/counters.test.ts`, sixteen `goodOn` boards a ball),
read 2026-09-24: Ember −28 %, Frost −34, Bowling −25, Lantern −15,
Wildfire −70, Arc −43, Void −55, Comet −28. What a body costs the Standard
(a least-squares fit over 342 boards, the same day): a walker 0.05, a
runner 0.47, a brute 0.66.
