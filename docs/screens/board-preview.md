---
kind: screen
title: The board preview — W6
status: current
updated: 2026-09-24
verified: 7a6d5c2b25
figma: W6
source:
  - src/ui/screens/night.ts#nodePreview
  - src/ui/screens/level.ts
---

# The board preview

A sheet over the map (the map visible above it): what a road holds before
it is walked. Everything is read straight off the generated board, so the
horde named is the horde met; the rows are `level.ts`'s, shared with
[the place's level sheet](place.md), so two screens never disagree about
what a Nest is.

**Top to bottom** (tinted toward danger on a hard road).
- The head: the node as the map draws it, its label, the place and hour,
  and ONE chip — *Hard road* outranks what it pays.
- *Your fallen Keeper*, when they walk this road: what they carry.
- The level's rows: *The hard road* (*Far more of them, for 1.5× the score
  and 30 scrap on clearing it*); the special in its own words; *Threat* as
  five pips; *What walks in*; *The lane* with a *Weak* or *Drop* chip on a
  cordon or an open edge; *What it pays*.
- *Who holds it*, with the Relief along.
- The **Ball** row: the pick and the pack, *Good here: Frost* when a packed
  ball suits the board and the pick does not.
- *The other road* as a navigation row.
- **Walk this road** (Filled) and *Back to the map*.

**What a tap does.** *Walk this road* opens the board. The Ball row →
[the picker](picker.md), the preview rebuilt with the pick. The other road
→ this sheet for it. The ground → back to the map.

**Kit.** Node, Row, Chip, Group, Button.

**Rules.** a hazard and a special are said before they are walked into
([night and board](../systems/night-and-board.md)) · a sheet is felt over
what is beneath ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
