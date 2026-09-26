---
kind: screen
title: The full game — W24, and the locked tabs
status: current
updated: 2026-09-25
verified: fd655531c4
figma: W24
source:
  - src/ui/screens/fullgame.ts
  - src/app/store.ts
---

# The full game

The purchase's whole surface: one SHEET, and the two locked tabs that lead
to it. Reached from every gate, every place card wearing *Full game*, and
[Account](account.md). On the web nothing is locked; `?free` shows the free
side on the dev server ([params](../systems/params-and-dev.md)).

**The sheet** (`unlockSheet`).
- *The full game* — *One purchase. Everything below, for good.*
- Three rows: *The places*, *The Camp*, *Contracts*, their counts
  read off the tables.
- *Everything you have earned comes with you*, the scrap included.
- With a price: **Unlock the full game** and *Restore a purchase*; without
  one (the web): *Coming to the App Store and Google Play.*
- *Not now* (Gray).

**What a tap does.** Unlock → `store.purchase()`, the status written down
through `grant`, and the Tonight tab. Restore → `store.restore()`.

**The locked tabs.** A GATE CARD leads each (the title, a line, the scrap
banked toward it, *Unlock the full game*, or *About the full game* with no
price), over the Camp's rows as REAL shelves — every shield and ball in its
state and your own survivors, every tap the sheet, and *Each changes how
you play, never how strong you are.* — or the first steps of the
contracts' chains as dim rows. Neither draws the dailies or the scrap
action in the nav bar.

**Kit.** Sheet head, Row, Group, Section header, Shelf, Tile, Button,
Footnote.

**Rules.** [visible chrome is tappable chrome](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md)
(a locked tab opens a page, never a dead button) · the shelves are the ad ·
the gates and the store are [the economy's](../systems/economy-and-contracts.md) ·
the stills are `free-*` ([shots](../instruments/shots.md)).
