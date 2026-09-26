---
kind: screen
title: The board preview — W6
status: current
updated: 2026-09-25
verified: f18d91b52c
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

**Top to bottom** (the head underlined toward danger on a hard road).
- The head, pinned (`levelChrome`, shared with the place's): the node as
  the map draws it, its label, the place and hour, ONE chip — *Hard road*
  outranks what it pays — and the ×.
- The fallen, when they are on this road: *Lee is holding out here* —
  clear it yourself to bring them home, with what they carry — or *Lee has
  turned*, walking with them; put them down to take it back.
- The level's rows: *The hard road* (*Far more of them, for 1.5× the score
  and 30 scrap on clearing it*); the special in its own words; *Threat* as
  five pips; *What walks in*; *The lane* with a *Weak* or *Drop* chip on a
  cordon or an open edge; *What it pays* — a bare bearer's shelter pays a
  find, and says so here and on the head's chip (`paysFor`).
- *Who holds it*, with the Relief along.
- *Scouted*, with the Scout out (`Run.ahead`): the row found here (*The
  Cordon — a shield, found here and yours for good*), or the cache, or the
  scrap when nothing is left to find; *The trader’s stall* and its wares at
  their prices; *Someone is sheltering here* with who they are (*Human
  Brawler*), or *Nobody is sheltering here*. A draft is never scouted
  ([survivors](../systems/survivors.md)).
- *In the bag*: the ball in play as its detail, and under it *Good here:
  Frost* when a ball the bag holds suits the board, else what the bag holds
  beside the ball, else *Only the Standard, which never runs out* or
  *Nothing beside it*. On a board the Relief holds: *The Relief plays it on
  the Standard, and opens no bag*, the Standard its detail. A fact, not a
  choice — the ball is switched on the shield before a serve ([hud](hud.md)).
  None on a siege.
- *The other road* at a fork, a navigation row shared with the place's
  level sheet (`otherRoadRow`): its label, what walks in and its hazard,
  and its chip (*Hard road*, or what it pays). The hard road's own row
  inside a level carries no chip: the head wears it.
- **Walk this road** (Filled). The head's × is the way back to the map.

**What a tap does.** *Walk this road* opens the board. The other road
→ this sheet for it. The ×, a drag, a tap outside, Escape or back → the
map ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).

**Kit.** Sheet head, Node, Section header, Row, Chip, Group, Button.

**Rules.** a hazard and a special are said before they are walked into
([night and board](../systems/night-and-board.md)) · a sheet is felt over
what is beneath ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
