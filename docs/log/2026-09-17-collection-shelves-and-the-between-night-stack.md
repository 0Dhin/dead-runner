---
kind: log
title: The collection's shelves and pages, the between-night stack, and a night that can be left
status: current
updated: 2026-09-24
date: 2026-09-17
source:
  - src/ui/screens/collection.ts
  - src/ui/screens/item.ts
  - src/ui/screens/horde.ts
  - src/ui/screens/between-shell.ts
  - src/ui/screens/between.ts
  - src/ui/screens/run.ts
  - src/ui/shell.ts
---

# The collection's shelves and pages, and what the stack had to learn — 2026-09-17

## The collection became shelves and pages

The segmented control that showed one shelf of three went; every table
became a horizontal Shelf (a slider on every pointer — flick, drag, hover
arrows, wheel), a tile OPENED THE ROW'S PAGE, and equipping and buying
moved behind the page's one button ([decision](../decisions/2026-09-17-the-collection-is-shelves-and-pages.md)).
W13 was cut for every table in the product-page rhythm the design drew for
Ember: the row on a card with its state chip, the name, one tinted line,
the trade as PAIRED BARS against the baseline with the delta in quiet ink
and never green or red, what it does as rows, the record with it
(`meta/record.ts`, tallied per board off the row the sim held), the way
in, one action pinned. The horde got a bestiary (W14) and a page per body
(W14b) in the same shape, its words on the row; Places (W18) a list with
a pip per difficulty; a place's page (W19) its first form; Drops (W22) a
reference off the hub. Stats became a page off Settings, which took the
fourth tab, and was rebuilt around the horde ledger, the drops drawn as
themselves, the overrun chart and the long haul.

## The stack learned three things

- **Visible chrome is tappable chrome** ([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md)):
  a page pushed over a tab keeps the tab bar live (`PageOpts.tab`), a tab
  tapped from a pushed page unwinds the stack (`showTab`, `Shell.depth`),
  a sheet over a tabbed page clears the bar (`sh-layer--overtabs`).
- **A collection page knows its trail** (`Page`, `stackOf`, `openPage`,
  `Shell.rebuild`): a change made on top of the stack — equipping on a
  page — has to redraw the shelf and the hub beneath it, or backing out
  shows yesterday.
- **The between-shell** got its `Between` context in earnest: one profile,
  one shell, `onProfile(next, stack?)` as the one door for a change.

## A night can be left for now, and comes back exactly

The pause sheet's pair came back with meaning
([decision](../decisions/2026-09-17-a-destructive-button-must-buy-something.md)):
*Leave for now* keeps the night (the board stops under the tabs, the run
is written to `zb.run`, Tonight offers *Continue*), and *Give up the
night* ends it behind the one confirm sheet. The loadout opened on the
road (`road` mode, backing to *The Night*, *Done*). The mechanics are
[the run's](../systems/run.md).

## Winning got a choreography

The cleared card became a CEREMONY (`ceremony()` in `run.ts`): cues on a
wall clock, the score rolling on two gears, stars lit one by one, the
verdict answering, a tap landing the whole card, reduced motion getting
it finished. The dawn ending winds the clock to morning behind its scrim
(`Scenery.sweep`). The renderer's half — slow time through the punch-in,
the breach red dying, the ball flying home — is [the bearer's](../systems/render-bearer.md).

## Tonight's hero card became a window

The shell learned to mask a card's rectangle out of the page's ground so
the live board showed through (`Screen.window`) — the right idea for one
place and the wrong one for three, and gone with the deck on 2026-09-23
([superseded](../decisions/2026-09-17-the-hero-card-is-a-window.md)). The
menu dolly (`render.camera.menu`) was sized for it the same day.
