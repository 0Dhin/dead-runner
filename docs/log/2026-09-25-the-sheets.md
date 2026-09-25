---
kind: log
title: The sheets
status: current
updated: 2026-09-25
date: 2026-09-25
source:
  - src/ui/shell.ts
  - src/ui/sheet-drag.ts
  - src/ui/kit/sheet.ts
---

# The sheets — 2026-09-25

The user found the sheets that rise from the bottom unfinished: a bar at the
top said it could be dragged down, and it could not. Four options were
ranked. The user took all four and asked that they be built DRY, with the
UX made really good ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).

**What they were.** Thirteen sheets, each writing its own head and layout
in one of five near-copies, two of which padded the home indicator twice.
- The grabber was drawn and `aria-hidden`.
- Seven sheets put themselves away on a tap on their LAYER, so a tap on a
  picker's own text or rows closed it. The pause and the give-up confirms
  did not close on a tap at all.
- The pack sheet reached the top of the screen, and its only way out was a
  Done at the foot of a scroll.
- Nothing answered Escape or back.
- Every sheet vanished the instant it closed.

**What was built.**
- **The kit:** one head (`sheetHead`) and one body (`sheetBody`).
- **The drag:** `sheet-drag.ts`, its release rule pure and tested.
- **The shell:** it draws every sheet from a declaration and puts it away
  six ways through one `onClose`, and plays every exit from `.sh-exits`.
- **The screens:** *Back to the map* and *Back to* a place went for the
  head's ×, and the pack's Done moved into its head.

**Found on the way.**
- A redraw was replaying its arrival. `enterOf` checked for a sheet or a
  pushed page before it checked for a replacement, so every tap in the
  pack picker re-rose the sheet, and every pick re-slid the loadout in. The
  same screen redrawn is not an arrival now, and keeps its scroll.
- The board's own Escape toggles the pause. Heard after the shell's, it
  paused the board again the moment the sheet resumed it. The shell now
  hears Escape first and keeps it.
- The smoke and the shots find the top screen by `.sh-layer:last-child`. A
  layer left in the stack to animate would have taken their taps, so a
  leaving layer plays its exit outside the stack.

**Measured.** A probe in a real browser covered:
- the drag: 80 px of pull put the sheet down 74 px (the slop is 6), a
  short let-go sprang back, and a long one or a flick put it away;
- Escape, a tap outside, the ×, back, a pick and Done;
- a redrawn pack sheet held its 300 px scroll;
- a touch pulled down from the top of the list carried the sheet away,
  and one pushed up the list scrolled it.

The smoke gained its sheet checks and ran all clean, 187 checks.

**Still owed.** A finger on a phone: the smoke drags with a mouse.
