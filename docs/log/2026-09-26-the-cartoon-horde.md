---
kind: log
title: The cartoon horde — silhouettes, lit faces, manners and wear
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/config/zombies.ts
  - src/render/gait.ts
  - src/render/puppet.ts
---

# The cartoon horde

After the joints the user asked for zombies that look cool, artistic and
fun but stay optimised and make sense. Looked at first: the three kinds
were one mannequin at three sizes — cube heads, small eyes, clean office
clothes, symmetric and upright; the brute read as a golem. Proposed, ranked:
posture and asymmetry per kind, a face of eyes and a mouth, decay rolled per
body, a palette per kind, and motion; the user chose cartoon over creepy
and all five.

Built in that order on dev, each probed headless on the line-up. The mouth
moved into the eyes' mesh as a third lit bone, which made a body's lit
count a table (`LIT`) rather than two. The first mouth glowed at half the
eyes' red and sat under them, so the face read as one red band; the eyes
went up, the mouth down and to a third of the eyes' colour, and it read as
a cartoon's open mouth. The brute's head sank so far it looked headless and
came back up; the runner was a stick figure next to the walker and was
thickened. The brute's big arm, on its right, swung out of the studio's
portrait frame — clear by 9 px before, touching after — and dragging it
low and straight did not bring it in, so it moved to the left, where the
frame had room.

The parts test held that an arm off a living body is always an L, which the
thin-axis rule lands; the brute's big arm now hangs straight, a stick the
length rule lands as a pressed corpse's does, so the test asks for either and
fails only on neither. Moving the dead-arm roll off the stride's multiplier
changed which walkers drag an arm, and the walker's portrait with it.

From the game's own camera at night the new walkers' faces read at forty
pixels where the old ones were a dot of red. The lift was re-measured (the
brute's corpse came down from 1.14 to 0.94), the full stills ran 195/195
clean with every ball test holding, and the portraits were recaptured.
[Bodies](../systems/render-bodies.md), [decision](../decisions/2026-09-26-the-horde-is-a-cartoon.md).
