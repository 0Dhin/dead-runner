---
kind: decision
title: A scrim is stated against the board; a sheet is felt over what is beneath
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/ui/shell.css
---

# A scrim is stated against the board; a sheet is felt over what is beneath

**Decision.** A screen declares ONE number, its scrim, stated against the
board. The shell decides what it is really stated against: a PAGE above
the bottom layer gets the base black behind it (`sh-layer--over`); a SHEET
never does.

**Why.** Over the diorama a translucent page is atmosphere and the game is
never gone. Over ANOTHER page the same scrim shows that page's text through
the gaps between its groups, which reads as a rendering fault rather than
as depth. A sheet is the opposite case: it is felt over what is beneath,
and the node preview's whole point is the map still visible above it —
the first shell put black behind every layer above the bottom and hid the
map under its own preview (found in the review against the frames).

A sheet carries a grabber, the one piece of chrome that says "this sits
over something, and it goes away". A sheet risen over a tabbed page pads
its foot clear of the bar (`sh-layer--overtabs`), because the material
showed the bar through itself under the sheet's own button (2026-09-17).

**Not taken.** A scrim per layer chosen by the screen (a screen cannot
know what is under it). One flat scrim for the map (its corpses and lamps
came through the middle of the route; the map has a gradient veil instead).

**Consequences.** Every page is `scrim: 0.82`, the endings 0.6–0.66, the
map 0.34, a sheet 0.4; the numbers are the screens' and the ground is the
shell's. Lives in [the shell and the kit](../systems/shell-and-kit.md).
