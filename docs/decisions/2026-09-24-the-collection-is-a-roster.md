---
kind: decision
title: The collection is a roster, and every survivor holds their own kit
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/ui/screens/collection.ts
  - src/ui/kit/deck.ts
  - src/render/hero.ts
  - src/meta/profile.ts
---

# The collection is a roster, and every survivor holds their own kit

**Decision.** The Collection tab opens on THE SURVIVORS AS A DECK, the
card in the middle drawn LIVE in that survivor's own kit; a card at rest
IS the survivor (`Between.onSurvivor`: the profile's, and the run's with
their kit while the night is not begun), no page and no button, a shut
card looked at and never chosen. The DOCK under it is that survivor's kit
strip — every slot a picker — over *Play · the place* (or *Continue the
night*); a shut survivor's dock is the way in. Then THE SHOP: *For sale*
(priced rows not yet yours, cheapest first, through the buy sheet, a
price in quiet ink until it can be met), *Restock* (every ball row that is
yours, its count, a lot in one tap), *Still to earn* (feat rows with
their progress). Then the shelves as they were, a shield another survivor
holds saying *On the Keeper*. Every survivor keeps a KIT of their own
(`Profile.kits`, `SurvivorKit`: shield, pack tier, the packed set;
`withKit` the one writer; the stash shared) — [profile and save](../systems/profile-and-save.md)
has the migration.

**Why.** The user's call: "greatly improve how we show our survivor and
how we can equip things … being able to have our different characters
holding different items". A Survivor row, a Pack row and three shelves
whose tiles said the state, the way in and the count on one line each
could not say where a thing is bought, and a portrait could not show what
is equipped. The fast path is a swipe, a tap or two and the button.

**Not taken.** A Survivor row and a Pack row on the hub. The collector's
count as the page's header (a fact in the *More* group now). One kit
shared by every survivor.

**Consequences.** Only the card in the middle is drawn live (`liveCard`,
the plate cleared when it leaves); the deck's rules are Tonight's
([a card at rest is the choice](2026-09-23-a-card-at-rest-is-the-choice.md)).
[The shelves and pages](2026-09-17-the-collection-is-shelves-and-pages.md)
stand beneath it. Lives in [the collection](../screens/collection.md).
