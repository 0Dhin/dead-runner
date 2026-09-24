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

Run 2026-09-24, after the second counters pass (the lean, the shatter,
`arc.vs`, the retuned rows):

```
npm run counters -- --seeds 16
```

Every route level of both places at every difficulty, sixteen campaign
seeds, played by the reference that can miss (`sim/human.ts`) on each ball
row and on the Standard ON THE SAME BOARD; cost = 5 × lives lost + bodies
through + 15 for a board not cleared. The Standard's mean cost was 15.2 a
board. A negative delta is the ball doing BETTER; `*` is beyond two
standard errors. The claim each row is held to: within about 15 % overall,
25 % better on some kind of board and 25 % worse on another, both beyond
two SE. Six of nine rows pass it whole; the three that do not are said, not
forced.

| Ball | overall | better on | worse on | `good` |
|---|---|---|---|---|
| Ember | +7 % | brutes −42 %* | a Horde +25 %*, walkers +21 %* | brutes |
| Frost | −10 % | a lane with a hazard −32 to −52 %* (few boards), a Nest −23 %* | the dark +26 %* | runners |
| Bowling | −8 % | walkers −52 %*, streams −34 %*, a Horde −27 %* | a Nest +33 %*, the dark +28 %* | crowd |
| Lantern | ±0 | the dark −15 to −19 % | — | dark |
| Wildfire | −11 % | brutes −45 %* | nothing clearly | brutes |
| Arc | +6 % | a Nest −29 %* | brutes +41 %*, walkers +29 %* | runners |
| Void | −2 % | small boards −33 %* | the dark +32 %* | sparse |
| Comet | −3 % | small boards −29 %* | the dark +30 %* | sparse |
| Rift | −5 % | a wreck in the lane −35 %* (35 boards) | nothing clearly | hazard |

The Lantern's ceiling is the dark itself: a Standard with unlimited light
buys 19 % there, because the dark costs this reference lateness, not
blindness. The Wildfire is worse on nothing a preview can say. The Rift's
`hazard` was measured by the board pass over 35 wreck-lane boards.

**The fast probe** (`test/counters.test.ts`, the first sixteen boards
`goodOn` marks for each ball, cost against the Standard's on the same
boards): Ember −28 %, Frost −34, Bowling −25, Lantern −15, Wildfire −70,
Arc −43, Void −55, Comet −28.

**What a body costs the Standard** (a least-squares fit over 342 boards,
per body): a walker 0.05, a runner 0.47, a brute 0.66.

What the rows are as written is [the ball table](../systems/balls.md); how
each got here is the [counters pass log](../log/2026-09-24-the-counters-pass.md).
