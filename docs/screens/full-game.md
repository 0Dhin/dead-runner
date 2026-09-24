---
kind: screen
title: The full game — W24, and the locked tabs
status: current
updated: 2026-09-24
figma: W24
source:
  - src/ui/screens/fullgame.ts
  - src/ui/screens/tonight.ts
  - src/app/store.ts
  - src/main.ts
---

# The full game

The purchase's whole surface: one SHEET, and the two locked tabs that lead
to it. Reached from every gate, every place card wearing *Full game* on
Tonight and the dock under it, and [Account](account.md). On the web
(`WEB_FULL`) nothing is locked; `?free` boots the free side on the dev
server ([params and dev](../systems/params-and-dev.md)).

**The sheet** (`unlockSheet`, scrim 0.4), top to bottom.
- *The full game* — *One purchase. Everything below, for good.*
- Three rows: *The places* (*The Park and The Last Lodge, each at 3
  difficulties.* — `paidPlaces`, everything not free), *The collection*
  (*11 shields, 10 balls and 3 survivors to earn, find and equip.*),
  *Contracts* (*50 standing contracts, and three new dailies every day.*).
- *Everything you have earned comes with you, 420 scrap included.*
- With a price: **Unlock the full game · price** (Filled) and *Restore a
  purchase* (Plain). Without one (the web): *Coming to the App Store and
  Google Play.*
- *Not now* (Gray).

**What a tap does.** Unlock → `store.purchase()`, the status written down
through `grant` (`Profile.full`), a find's cue if it went through, and
the Tonight tab. Restore → `store.restore()`, the same.

**The locked tabs** (`lockedCollection`, `lockedContracts`). THE GATE CARD
leads each: the eyebrow *The full game*, the title (*The collection is in
the full game*), a line, *⬡ 420 banked toward it.* when any, and a Filled
*Unlock the full game* (*About the full game* where there is no price).
Under it the collection's REAL shelves — every tile in its state, nothing
equipped, every tap the sheet — and *A row changes the skill being
tested, never your strength.*; the contracts' first step of five chains
as dim rows and *Progress counts from your very first night…*. Neither
draws the dailies or the scrap action in the nav bar.

**Kit.** Row, Group, Section header, Shelf, Tile, Button, Footnote, the
scrap glyph; the gate card is `between.css`'s.

**Rules.** [visible chrome is tappable chrome](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md)
(a locked tab opens a page, never a dead button) · the four gates and the
store are [the economy's](../systems/economy-and-contracts.md) ·
[the game never explains its own design](../decisions/2026-09-21-the-game-never-explains-its-own-design.md)
(the shelves are the ad).

**Replaced** nothing — built 2026-09-22 with the free/paid seam. `npm run
shots` keeps a still of each free state (`free-*`, [instrument](../instruments/shots.md)).
