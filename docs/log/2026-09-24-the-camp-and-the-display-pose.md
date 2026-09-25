---
kind: log
title: The Camp, the display pose, and the hands that reach the ball
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/ui/screens/camp.ts
  - src/render/paddle.ts
  - src/render/hero.ts
  - src/config/render.ts
---

# The Camp, the display pose, and the hands that reach the ball — 2026-09-24

The user found the Collection confusing and asked what could be simplified,
whether it wanted tabs, and whether it should be called something else; and
that the characters on it held both hands straight up with the ball floating
above them. They took the whole recommendation: the tab named **Camp**, three
parts under a Segmented control, and a display pose that faces the lens.

**What the page was.** At 393 wide the Collection ran 2.9 screens and did
four jobs in one scroll — pick a survivor, buy, browse, read the bestiary —
with a row in two or three places (a ball in Restock and on its shelf) and
nine identical *Buy 5* rows in the middle. *Loadout* was ruled out as a name
because the screen Play opens already has it.

**What was built.** The Camp ([screen](../screens/camp.md),
[decision](../decisions/2026-09-24-the-camp-is-three-parts.md)): Survivors
(the roster and the dock, one screen), Gear (yours, as tile grids; *See all*
went with the shelves), Shop (for sale as tiles, a three-across Restock,
still to earn). The control rides the nav bar as a new `accessory`; the part
is kept in `campAt` so a rebuild returns to it; any scrap in a nav bar opens
the Shop. The Places list went — Tonight's deck is every place — and with it
the route silhouette only it drew. A scrolled page fades its top edge.
Pages opened from a tile now say where they came from (`From`).

**The pose.** The plate had drawn the in-play pose. The first cut turned the
rig to the lens standing at ease behind the grounded shield; from the front
the shield hid him to the waist, so the shield now stands on its end at his
right with a hand on its edge, the ball at the chest in the free hand, bare
hands cradling it, a toss every few seconds
([decision](../decisions/2026-09-24-the-hero-faces-the-lens.md)). The lens
orbits the survivor, not the paddle. The pass borrows the studio's light
(`Stage.lend`, `CelLight`) — at the Lodge the Relief had been near black on
a black card. The survivors' portraits were re-shot the same way.

**Measured.** In play, bare hands held the ball's centre 2.40 up while the
arm solve could bring the hands no higher than 1.92 (the pelvis at 0.78),
so the arms ran out straight and the ball hung over the palms. The hold went
from 1.62 to 1.16 above the pelvis: the hands meet it at 1.85, elbows bent,
still clear of the helmet from the play camera.

**A bug on the way.** On the Lodge's loadout the day's kit said the Door and
the hero held the Keeper's own Net: the plate was dressed from the profile's
kit. The loadout's plate now wears the run's shield.

**Still owed.** The user's look at it on a phone.
