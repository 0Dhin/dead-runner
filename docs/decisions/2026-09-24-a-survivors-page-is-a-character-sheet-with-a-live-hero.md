---
kind: decision
title: A survivor's page is a character sheet, and its plate is the live hero
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/ui/screens/item.ts
  - src/ui/screens/loadout.ts
  - src/render/hero.ts
  - src/main.ts
---

# A survivor's page is a character sheet, and its plate is the live hero

**Decision.** A survivor's page (and the loadout, and the roster's card in
the middle) has for its plate not a portrait but THE RIG DRAWN LIVE into a
canvas every frame — the row in the look it wears, the pack on its back,
the shield in its hands, the waiting ball held up, breathing — with the
portrait under the canvas until the first frame lands. Under it a KIT
STRIP (*Standing in*: the shield with its mark, the pack with its size,
the pack's slots — each a picker or a way to its page), what they bring,
looks, the record as three numerals, contracts, the roster. The pack's
page is the INVENTORY.

**Why.** The user's call: "we want it as a live hero". This is the
renderer-in-the-shell the portraits exist to avoid
([a row's art is a capture](2026-09-18-a-rows-art-is-a-capture.md)),
allowed for ONE plate on purpose: a portrait cannot show what is
EQUIPPED, since the equipment is the player's, and a character sheet is
for seeing your build on your character.

**How** (`render/hero.ts`). The studio's own lens on a camera of its own
that sees ONE layer (`HERO_LAYER`), rendered into a scissored corner of
the game's canvas and copied onto the page's 2D canvas in the same task,
before the frame's own render paints over it (the dissolve's trick); under
a pushed page the street is not rendered at all, so the pass is the
frame's whole cost. The key's shadow fit is the game camera's alone. The
board under the page WEARS the page's row while the plate is in the
document and goes back to the run's when it leaves.

**Not taken.** A portrait per (row × kit) — the equipment is the
player's, so there is no finite set to shoot. A second renderer for the
shell.

**Consequences.** `Between.onHero(plate, survivor)` is the one door; the
plate is painted the card's own colour, read off its computed style, so
the hero stands on a portrait's plate. Lives in [a survivor's page](../screens/item-survivor.md),
[the loadout](../screens/loadout.md) and [the pack](../screens/item-pack.md).
