---
kind: screen
title: Take one — the draft, W7
status: current
updated: 2026-09-24
figma: W7
source:
  - src/ui/screens/draft.ts
  - src/ui/screens/loadout.ts
  - src/main.ts
---

# Take one

The perk draft, between a cleared board and the map, when the node owed
one. It has NO FILLED BUTTON: there is no default choice in a draft, so
nothing may look like one.

**Top to bottom.**
- *Take one* and *Tap a card. It lasts until dawn.*
- THREE CARDS (`run.draft()`), each a button the whole of: the perk's
  FOOTPRINT glyph (shield, ball or night — `perkGlyph`), its name, a
  *Scarce* or *Prized* chip (a common carries no label), its line.
- At the foot, Gray: **Skip · ⬡ 30** — skipping pays.

**What a tap does.** A card takes it: it lifts, the others fall back and
all three are disabled, and a beat later (at once under reduced motion)
`run.keep(id)` and on to the map. Skip → `run.bank()` and on.

**Kit.** Chip, Button; the cards are the screen's own layout (`draft.css`).

**Rules.** [the card is the action](../decisions/2026-09-15-the-primary-is-pinned.md) ·
a tier is a chip, never a border · the draft's odds and a perk for one ball
are [the run's](../systems/run.md).
