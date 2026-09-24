---
kind: log
title: The copy pass, the contracts hub, the settings router, and buying that asks first
status: current
updated: 2026-09-24
date: 2026-09-21
source:
  - src/ui/screens/between.ts
  - src/ui/screens/contracts.ts
  - src/ui/screens/item.ts
  - src/ui/screens/draft.ts
  - src/ui/kit/scrap.ts
  - src/styles.css
  - src/app/hud.ts
---

# The copy pass and the settings router — 2026-09-21

## One word per thing

"11 levels" beside "8 boards" on one line; "in your loadout" on a tile and
"Equipped" on its page; "held by hand" and "cleared" for one thing; one
field doing a hook's job and a line's and clipping mid-word on every shelf.
The copy pass fixed the words ([decision](../decisions/2026-09-21-one-word-per-thing.md))
and took the game's explanations of itself off six screens
([decision](../decisions/2026-09-21-the-game-never-explains-its-own-design.md)):
a trade shows only the rows that differ (Ember's page had drawn seven bars
with four saying *same*), a body's weight and wander went, a perk's odds
became words, the drops' section on how a drop shows on the bearer went.

## The contracts became a hub

One list of five became *Today* (the three dailies, the streak chip, the
first Take carrying the bonus), *Ready to take*, the open contracts by
group showing the next step of each chain, *Rows to earn* (every locked
row's feat as a task with a chevron to its page), and the paid ones behind
one row. The same rows draw on a place's page (*Contracts here*), a row's
page (*Contracts with it*) and under Tonight's dock (*Today*, where *Next*
had been); the tab bar wears a DOT while something waits. A contract is
said the board it happens — the cleared card's *Cullers · done* and the
endings' *Contracts done*. The rules are [the economy's](../systems/economy-and-contracts.md).

## Settings became a router

Five switches on top of two rows was a page nobody could scan. The tab
became five navigation rows in two groups, the switches moved to a Game
page, Account arrived with its four tiles and *Start over* behind a sheet
in the give-up sheet's manners, and the Sound page (W21c) landed the day
the music did — a level per bus, *On the road*, the track playing. A
switch thrown on a pushed page rebuilds the stack, not the tab
([decision](../decisions/2026-09-21-settings-is-a-router.md)).

## The card is the action, and buying asks first

The draft's *Take* in each card's header went; the whole card takes
([decision](../decisions/2026-09-21-the-card-is-the-action.md)). A page's
*Buy* opens a sheet with the balance before and after; a price the player
cannot meet names where the rest would come from (`nearestPay`)
([decision](../decisions/2026-09-21-buying-asks-first.md)). Scrap got its
component (`kit/scrap.ts`: the hex nut and the number as one span, rolling
from the balance the nav bar last showed).

## The hidden attribute wins

The tray's items are `display: flex`, and the UA's `[hidden]` loses to any
author display rule — so the pierce lance and the Relief's glyph had been
drawn dim on every run in every still since the tray was built, and
nobody read them as a bug because they were faint. `[hidden] { display:
none !important }` is stated once in `styles.css`. The same look found
the tray's lives marks written as five (a Stitched and a Lifeline in one
night drew no sixth heart — derived off the perks' table now), the score
ungrouped, the board card saying `2/6`, and the road's scrap as an exit
nobody reads as one (a `detail` there since).
