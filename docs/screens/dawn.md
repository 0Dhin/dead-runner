---
kind: screen
title: Dawn — W11
status: current
updated: 2026-09-25
verified: 74ceaa9a9f
figma: W11
source:
  - src/ui/screens/run.ts#dawn
  - src/ui/screens/income.ts
---

# Dawn

The win, on the live morning: the clock sweeps to full morning behind the
scrim (`Scenery.sweep`) while the card lands as a ceremony. Red is not
spent on it.

**Top to bottom.**
- The eyebrow (the place, the tier, Dread or the walk's leg), then *Dawn*.
- The score rolled up from zero, the stars earned, *Your best night.*
- *Opened*, first of the lists: a place, a difficulty, a rung of Dread,
  each with *New*.
- *Contracts done*, each with its pay.
- *Survivors* (`newsOf`, [the survivors](../systems/survivors.md)): a rank
  reached and the trait it brought (gold), the wounds the night cost and
  the lives they go out with next, anyone brought home, turned, laid to
  rest, lost or *Scrapped*, and anyone who joined — a stranger *From a
  shelter*.
- *The road you walked*: a row per board with its stars.
- *What outlives it* — or *What you carry* when the dawn can walk on: the
  scrap banked with where it came from (`incomeLine`), the stash or the
  bag, the recovered fallen.
- The foot, pinned: **Walk on to the Park** over *Go home and bank it*, or
  **Play it again** over *Home*.

**What a tap does.** *Play it again* → [the loadout](loadout.md) for the
same night over Tonight; *Home* → Tonight; *Walk on* → [the walk](walk.md).
Each re-dresses the board and puts a screen straight back, which is a
replacement and does not animate.

**Sound.** The box's dawn line, the chord and the birds
([the endings](../systems/audio-score-and-air.md)).

**Kit.** Section header, Row, Group, Footnote, Button, the scrap glyph.

**Rules.** [an ending leads home](../decisions/2026-09-15-an-ending-leads-home.md) ·
[the primary is pinned](../decisions/2026-09-15-the-primary-is-pinned.md) ·
[an art slot is the live board](../decisions/2026-09-15-an-art-slot-is-the-live-board.md) ·
what banks and opens is [the run's](../systems/run.md).
