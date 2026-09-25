---
kind: log
title: The Last Lodge — the temple, the fall and the void
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/config/scenes.ts
  - src/render/stars.ts
  - src/render/beyond.ts
  - src/render/puppet.ts
---

# The Last Lodge — the temple, the fall and the void (2026-09-22)

`72a64b6`, `9728521`, `1009389`, `80ef8d3`.

- **A platform in space** cost the scene row three fields (a sky of its
  own, a drop on both sides into a void, stars). A planet at a direction
  landed three frames off the edge of a 13° phone frame, so the sky is
  laid out from the camera; a textured quad was a grey smear and a floor of
  points a dozen stars. The torchères are real fires, and a torch burns on
  under a screen from a sprite pool of the set's own. The marble's polish
  at 0.5 blew the floor white; 0.07 shipped. An eye on the apron and a
  hexagram mid-lane were laid and taken up the same evening on the user's
  call. Six-unit globes sat under the score, so the pillars went Doric.
- **A body over the edge never lands.** The terrace's rule dropped a body
  six units onto a floor that is not drawn — "they fall for a little bit
  and then land in the air" — so it falls, tumbles and is shed as pixels
  ([decision](../decisions/2026-09-18-the-floor-has-a-budget.md)).
- **Beyond the platform, one idea.** The first pass put six unrelated
  pieces in the void, and the user loved each and called the whole "a
  bunch of random things floating around". Rebuilt as the one idea chosen
  from four — the last place the simulation still renders
  ([decision](../decisions/2026-09-22-beyond-the-platform-one-idea.md)).
  Found on the way: a fat line's side is eye × dir (dir × eye culls every
  quad); a material naming a uniform `uHaze` poisoned the game's haze; the
  triangle's darkest face must stay lighter than the night or it reads as
  a chevron. The user loved it.

Systems: [the set](../systems/render-set.md),
[the Lodge and the siege](../systems/lodge-and-siege.md).
