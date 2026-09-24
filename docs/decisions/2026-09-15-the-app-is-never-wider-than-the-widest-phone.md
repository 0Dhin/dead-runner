---
kind: decision
title: The app is never wider than the widest phone
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/tokens.css
  - src/ui/shell.css
  - src/styles.css
---

# The app is never wider than the widest phone

**Decision.** The shell's panel and the in-play HUD are capped at
`--app-max` (430) and centred; the BOARD is not capped. Below 430 nothing
changes, so every phone renders as designed. (The source carries no date;
this is the shell's pass.)

**Why.** Every screen in the kit is measured at 393 and none is a desktop
layout; stretched across a window the score and the hearts sat a thousand
pixels apart from a board 390 wide in the middle. The diorama already
fills a wide window properly — the set spreads and the lane stays in the
middle — so a centred column over a full-bleed street is the honest way to
show a phone design on a desktop. The scrim stays full-bleed, because what
it dims is the whole board.

**Not taken.** Sizing the column to the board's drawn lane (about 390 on a
desktop, within forty pixels of the cap; worth it only if the camera ever
frames differently).

**Consequences.** `.sh-panel`, `.hud__margin`, `.tray` and `.rail` all read
`--app-max`; the stills at 430 are what a desktop sees. Lives in
[the shell and the kit](../systems/shell-and-kit.md).
