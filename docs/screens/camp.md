---
kind: screen
title: The Camp — W12
status: current
updated: 2026-09-25
verified: 3caa584768
figma: W12
source:
  - src/ui/screens/camp.ts
  - src/ui/screens/item.ts#kitStrip
  - src/ui/screens/people.ts#rosterPart
  - src/ui/screens/people.ts#gate
  - src/ui/screens/people.ts#campRows
---

# The Camp

The second tab, in three parts under a Segmented control pinned with the
title (the nav bar's accessory): **Survivors**, **Gear**, **Shop**. A row has
one home: yours in Gear, not yet yours in the Shop. The part shown is kept
across a redraw (`campAt`), so a change on a page pushed over the Camp comes
back on the part it was left on.

**Survivors** ([the survivors](../systems/survivors.md)).
- THE ROSTER, a Deck of a Poster per person at the Camp: their rank and
  role as the eyebrow (*Hardened Sentry*), the full name (a nickname in
  quotes), a chip when wounded or damaged, the traits as the line, and the
  fact: how they are, or their kind and dawns. The card in the middle is
  drawn LIVE in their own kit, in the display pose
  ([the live hero](../systems/render-stage-and-camera.md)), over their
  portrait. The one ON THE ROAD comes last, drained, their portrait still:
  *Missing* with the nights left, or *Turned*, and the line where they are.
- THE DOCK: the middle person's KIT STRIP (`kitStrip`, the loadout's own
  slots): the shield with its mark, the bag (*1 of 2*, or *1 left* for the
  one out on the night that waits), the ball (*Ball*, or *In play*).
  Playing is [Tonight](tonight.md)'s, so there is no Play here. The one on
  the road's dock is the way to them: *Bring them home* or *Lay them to
  rest*, and **Go to Halloway Street** — *Finish tonight first*, disabled,
  while a night waits. The deck and the dock fit one screen.
- AT THE GATE, under them: the day's recruits not yet taken in, a Tile
  each (portrait, name, kind, role and trait, the price, tinted when it can
  be met and a bunk is free), to their page; *Nobody else today* when the
  gate is empty.
- THE CAMP: **Bunks** (*5 of 8 taken*, a **Build** that asks first:
  *Room for more, for good.*) and **Remembered**, always there — the
  memorial once anyone is on it, dim with *Nobody lost yet* until then.

**Gear.** *Shields · n of 11* (bare hands leading, a lost one drawn locked
with *With your fallen* or *Lost*, one others at the Camp hold *On Dan,
Mara*), *Balls · n of 10* (their stash counts), *Bags · n of 3* (*Worn*,
or whose), each a grid of Tiles two across. *The rest* — how many are still
in the Shop — goes there. *More*: **Perks** (every perk, two across),
**The horde**, **Drops**.

**Shop.** *For sale*: every priced row not yet yours, as Tiles, cheapest
first, the price tinted once it can be met — or *Nothing left to buy*,
*Everything for sale is yours.* *Still to earn*: the feat rows with their
progress, the finds, the unrevealed. A ball that is yours is bought into a
bag, never here ([the picker](picker.md)).

**What a tap does.** A card at the Camp coming to rest IS who goes out
(`onSurvivor`, their kit taken up, no redraw). The card in the middle →
[their page](item-survivor.md); the one on the road's → theirs. The dock's
shield slot → [the picker](picker.md), that person's shield marked, which
equips and never buys; the bag slot → [the bag's page](item-pack.md); the
ball slot → the ball's picker. For the one out on the night that waits,
the shield and the ball open their pages instead. A recruit's tile → their
page. A shield's or a ball's tile → its page, where equipping, buying
(through the buy sheet) and replacing live behind the one button; a bag's
→ the bag's page, where *Wear* and the price are its *Bags* rows. The
scrap in any tab's nav bar on the full game, and on [the
loadout](loadout.md) before the night, opens the Camp on the Shop.

**On the free side** ([full game](full-game.md)): the gate card over the
real shelves, every tap the unlock sheet.

**Kit.** Segmented, Deck, Poster, Chip, Slots, Row, Group, Tile, Section
header, Button, Footnote, the scrap glyph.

**Rules.** [the Camp is three parts, and playing is Tonight's](../decisions/2026-09-25-playing-is-tonights.md) ·
[one picker and slots everywhere](../decisions/2026-09-24-one-picker-and-slots-everywhere.md) ·
[buying asks first](../decisions/2026-09-17-what-costs-something-asks-first.md) · the kits are
[the profile's](../systems/profile-and-save.md).
