---
kind: measurement
title: The balls, against the Standard on the same boards
status: current
updated: 2026-09-24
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

Run 2026-09-24, after the second counters pass. Every route level at every
difficulty, sixteen campaign seeds, on the reference that can miss; cost =
5 × lives + bodies through + 15 for a board lost; the Standard's mean was
15.2 a board. Negative is the ball doing better; `*` is beyond two standard
errors.

| Ball | overall | better on | worse on | `good` |
|---|---|---|---|---|
| Ember | +7 % | brutes −42 %* | a Horde +25 %*, walkers +21 %* | brutes |
| Frost | −10 % | a hazard lane −32 to −52 %* (few boards), a Nest −23 %* | the dark +26 %* | runners |
| Bowling | −8 % | walkers −52 %*, streams −34 %*, a Horde −27 %* | a Nest +33 %*, the dark +28 %* | crowd |
| Lantern | ±0 | the dark −15 to −19 % | — | dark |
| Wildfire | −11 % | brutes −45 %* | nothing clearly | brutes |
| Arc | +6 % | a Nest −29 %* | brutes +41 %*, walkers +29 %* | runners |
| Void | −2 % | small boards −33 %* | the dark +32 %* | sparse |
| Comet | −3 % | small boards −29 %* | the dark +30 %* | sparse |
| Rift | −5 % | a wreck in the lane −35 %* (35 boards) | nothing clearly | hazard |

The fast probe (`test/counters.test.ts`, sixteen `goodOn` boards a ball):
Ember −28 %, Frost −34, Bowling −25, Lantern −15, Wildfire −70, Arc −43,
Void −55, Comet −28. What a body costs the Standard (a least-squares fit
over 342 boards): a walker 0.05, a runner 0.47, a brute 0.66.

Six of nine rows pass the claim whole; the Lantern's ceiling is the dark
itself (unlimited light buys 19 %), and the Wildfire and the Rift are worse
on nothing a preview can say.
