---
kind: log
title: The packs, the hands, the fallen's shield and the live hero
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/render/paddle.ts
  - src/render/hero.ts
  - src/render/puppet.ts
  - src/config/render.ts
  - src/studio/subjects.ts
---

# The packs, the hands, the fallen's shield and the live hero

The roguelike direction reached the renderer in one day.

**Hands.** Every player begins bare-handed, so the rig learned a row with
no object: the arms solved to the box's ends, palms out, gathering on a
catch. The width went 0.9 → 1.1 because at 0.9 the reference that can
miss lost two lives on the Street's first board; the same day the hands
went STICKY on the user's call and the held ball came up over the head
in both hands, the throw-in, where this camera sees it clear of the
helmet ([decision](../decisions/2026-09-24-hands-are-a-row-with-no-object.md)).
Ball test 0.80 / 1.00 at night, 0.88 / 0.96 at noon.

**The packs.** The stash's three tiers became objects on the bearer —
a messenger bag, a school bag, a frame pack with a bedroll — with the
canisters riding whichever is worn. A strap as one bar stuck out like a
plank (two pieces, since the waist and the chest are two bones); a box
round the waist was a slab from above (two pads and a strip). The
survivors' own back boxes went: the satchel had hidden the Keeper's
number and the Sentry's band, so the number is on her shorts and the
band is a duty belt at his hips; the Sentry got a skin (he had been
painted his jacket's slate) ([decision](../decisions/2026-09-24-the-pack-is-the-rigs.md)).
A second pass the same day rebuilt all three for this camera.

**The fallen's shield.** A 32nd bone, `back`, rigid, carries the lost
row's slab with the strap re-anchored beside it as the rim's strip;
plumb on two bones drifted a tenth with the hunch, so both are rigid
([decision](../decisions/2026-09-24-the-fallen-wears-the-shield.md)).
The table is at its mask word's limit.

**The live hero.** A survivor's page became a character sheet and the
user asked for the rig itself: `render/hero.ts`, the studio's lens on a
camera that sees one layer, drawn into a scissored corner and copied to
the plate in the same task, the shadow fit guarded to the game camera
(`zoom` 1.3 because the studio's frame cropped the held ball; `tall` for
the roster's cards) ([decision](../decisions/2026-09-24-live-hero-one-renderer-in-shell.md)).
The board under the page wears the page's row while the plate is in the
document.

**The studio.** The packs took a frame of their own (1.05 tall, floor
−0.5, aim −0.27, measured from 28 % of the width unnudged), shot alone
and unturned; the survivors were re-shot with no pack
([decision](../decisions/2026-09-24-packs-photographed-alone.md)). Owed:
an `ASSETS.md` row for the packs' portraits.

The wardrobe reached the rig too: `View.paint` on a shield's body (the
rim never), `View.wear` of an outfit as a palette. The systems:
[the bearer](../systems/render-bearer.md), [bodies](../systems/render-bodies.md),
[the stage](../systems/render-stage-and-camera.md), [the studio](../systems/studio-and-art.md).
