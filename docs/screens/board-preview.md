---
kind: screen
title: The board preview — W6
status: current
updated: 2026-09-24
figma: W6
source:
  - src/ui/screens/night.ts
  - src/ui/screens/level.ts
  - src/main.ts
---

# The board preview

A sheet over the map (scrim 0.4, the map still visible above it): what a
road holds before it is walked. Everything is read STRAIGHT OFF THE
GENERATED BOARD (`boardFor`), so the horde named is the horde met. The rows
are `level.ts`'s, shared with [the place's level sheet](place.md), so two
screens can never disagree about what a Nest is.

**Top to bottom** (`levelSheetBody`, tinted toward danger on a hard road).
- The head: the node as the map draws it, its label, *Halloway Street ·
  02:00*, and ONE chip — *Hard road* in danger outranks what it pays
  (*Draft*, *Find*, *+2 shield*, *Trader*).
- *Your fallen Keeper* first, when they walk this road: what they carry and
  *Put them down to take it back*, a *Fallen* chip.
- The level's rows: *The hard road* (*Far more of them, for 1.5× the score
  and 40 scrap on clearing it*, a *Danger* chip); the SPECIAL in its own
  words (a *Special* chip); *Threat* as five pips; *What walks in* (*12
  walkers · 3 runners · 1 brute*); *The lane* with the hazard's line and a
  *Weak* or *Drop* chip on a cordon or an open edge; *What it pays*.
- *Who holds it*, with the Relief along: *The Relief. You have cleared this
  board, so it plays itself and counts for nothing.* or *You.*
- The **Ball** row: the one picked and what is in the pack, *Good here:
  Frost* when a packed ball suits the board and the one picked does not.
- *The other road*: the other node at the fork as a navigation row with its
  horde line and hazard, *Hard* or its pay chip.
- **Walk this road** (Filled) and *Back to the map* (Plain).

**What a tap does.** *Walk this road* → `walk(node)`: the board opens,
dressed for its place and hour. The Ball row → [the picker](picker.md) for
this board, the preview rebuilt with the pick. The other road → this sheet
for the other node. The ground → back to the map.

**Kit.** Node, Row, Chip, Group, Button.

**Rules.** a hazard and a special are said before they are walked into
([night and board](../systems/night-and-board.md)); the hard road leads
([log](../log/2026-09-18-the-pushed-pages-and-the-settings-tab.md)); a sheet
is felt over what is beneath ([decision](../decisions/2026-09-15-a-scrim-is-stated-against-the-board.md)).

**Replaced** nothing: built 2026-09-15 with the map ([log](../log/2026-09-15-the-shell.md));
the fallen row and the Ball row landed 2026-09-24.
