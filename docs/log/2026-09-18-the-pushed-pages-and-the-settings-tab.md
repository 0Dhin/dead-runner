---
kind: log
title: Tonight as the level select, the pushed pages, the portraits, and the settings tab's switches
status: current
updated: 2026-09-24
date: 2026-09-18
source:
  - src/ui/screens/tonight.ts
  - src/ui/screens/night.ts
  - src/ui/screens/level.ts
  - src/ui/screens/item.ts
  - src/ui/screens/between.ts
  - src/ui/shell.css
  - src/ui/art.ts
---

# Tonight as the level select, the pushed pages and the settings tab — 2026-09-18

The day a night became a place at a difficulty ([night and board](../systems/night-and-board.md)),
and the screens followed. The settings ROUTER named in this log's brief
came three days later ([2026-09-21](2026-09-21-the-copy-pass-and-the-settings-router.md));
what landed on the tab this day were the switches.

## Tonight became the level select

The hero card took a place picker (a CARD with the whole of it as one
target — it selects, so nothing to chevron at) and a difficulty Segmented
with a shut difficulty shown and disabled, never hidden. The Practice
screen (W20) went: it had existed because the route was drawn from the
date and choosing a level had to be unscored; every night is worth playing
now, and a repeat rate keeps the easiest place from being a farm. The
endings' primary became *Try again* / *Play it again* — the same place at
the same difficulty ([decision](../decisions/2026-09-15-an-ending-leads-home.md)).
The dawn's *Opened* list said what a night opened, each with a *New*
chip.

## The map got its second colour

RED for the hard road — a ring, a label always shown, a dashed road into
it — and nothing else on the map is red; W6 led with *The hard road* and
its price beside its pay, and a SPECIAL became a row in its own words so
the light changing is never a surprise. The place band in the gutter went
(a night is one place; the nav bar says it).

## A layer contains its own paint order

Tonight's tab bar was drawn across the loadout's *Into the night* on a
375 × 667: `.k-tabs`'s `z-index: 1` resolved all the way up in `.sh-root`
because neither a layer nor a panel made a stacking context. `.sh-layer`
isolates now ([decision](../decisions/2026-09-16-chrome-outranks-content.md)).

## The survivors' pages, and a slot that had stayed shut

Three rows: the Keeper's page says the dive's reach and price, the
Relief's lists the watches it can take. The loadout's survivor slot had
asked how many rows were UNLOCKED — written when the table held one — so
the one slot that could teach you a survivor exists stayed shut until you
had earned one elsewhere; it opens whenever the table has more than one
row. The Relief's watch appeared under the hour in three wordings (a line
the tray replaced on 2026-09-20).

## The rows were photographed

The horde, the survivors, the balls and the drops got portraits shot in
the studio (`src/ui/art/`, one glob) in place of six CSS boxes for a body
and four for a survivor ([decision](../decisions/2026-09-18-a-rows-art-is-a-capture.md)).
The find drew the drops as themselves.

## The settings tab took the game's switches

`meta/settings.ts` and `zb.settings`: pause when you leave, screen shake,
drag feel, frame rate, quality — every one read live by the loop, the
stage or the input, on the tab itself under section headers. `?quality=`
outranks the setting for the harnesses.

## Also that day

`?unlock` boots a sealed profile with everything owned so the pages'
states can be seen; a place's page was rebuilt around hour cards (rebuilt
again as the itinerary on [2026-09-20](2026-09-20-the-tray-the-rail-and-the-hud.md)).
