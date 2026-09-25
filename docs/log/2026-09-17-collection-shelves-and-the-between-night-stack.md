---
kind: log
title: A night that can be left, the collection's shelves and pages, and the between-night stack
status: current
updated: 2026-09-24
date: 2026-09-17
source:
  - src/meta/run.ts
  - src/sim/replay.ts
  - src/app/save.ts
  - src/meta/record.ts
  - src/ui/screens/collection.ts
  - src/ui/screens/item.ts
  - src/ui/screens/between.ts
  - src/ui/shell.ts
---

# A night that can be left, and the collection's pages — 2026-09-17

Plan §8's P7b and P7c shipped in one commit (`434a101`); the ceremony
(`a82a542`), Settings as the fourth tab (`4ee898c`) and the bestiary
(`b7ec9cf`) the same day.

## A night can be left for now, and comes back exactly

The design's Leave/Abandon pair and Tonight's Continue both waited on a
run that survives leaving it
([decision](../decisions/2026-09-17-a-night-can-be-left-for-now.md),
[a destructive button must buy something](../decisions/2026-09-17-what-costs-something-asks-first.md)).

- *Leave for now* keeps the night; *Give up the night* went behind the
  game's one confirm sheet, because a Destructive button a row under
  Resume is a slip away.
- Between boards the save is the ledger, written whenever it changes hands
  and whenever the player might not come back, once per state (blur,
  visibilitychange and pagehide fire in a row). Mid-board it is the
  board's OWN opening ledger — a shield swapped mid-night is the next
  board's — plus its input log and `hashSim`; `rebuild` hands the board
  back only if the hash agrees, else it restarts as it opened.
- `Run.restore` refuses a night WHOLE where an essential field is wrong.
  Review caught a row name off the prototype chain (`'constructor'` passed
  `in`), so `isRow` became an own-key check shared with the profile
  (`meta/salvage.ts`), and a board that ENDED before it was left being
  settled at boot, which would have banked a dawn never seen.
- One run at a time: stashing a night to practise beside it was not taken.
- The record per row (`meta/record.ts`): tallied per board off the row the
  sim held at `finish`, since a night could now swap rows.
- Proved in real time by `scripts/smoke.mjs` on `?seed=7&keep`.

## The collection became shelves and pages

Every table a horizontal Shelf, a tile opening the row's page, equipping
and buying behind the page's one button
([decision](../decisions/2026-09-24-the-collection-is-a-roster.md));
the trade as paired bars in quiet ink; the horde a bestiary with a page per
body, its words on the row; Places, a place's page and Drops. Stats moved
under Settings, which took the fourth tab. The stack learned that visible
chrome is tappable chrome
([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md))
and that a change on top of the stack redraws the trail beneath it
(`Shell.rebuild`, `stackOf`).

## Winning got a choreography

The cleared card became a ceremony — cues, a rolling score, stars lit one
by one, a tap landing the card — and the dawn winds the clock to morning.
The renderer's half is [the bearer's](../systems/render-bearer.md).

## Tonight's hero card became a window

The shell masked a card out of the page's ground so the live board showed
through — right for one place, wrong for three, and gone with the deck
([superseded](../decisions/2026-09-17-the-hero-card-is-a-window.md)).

Systems: [run](../systems/run.md), [profile-and-save](../systems/profile-and-save.md),
[shell-and-kit](../systems/shell-and-kit.md).
