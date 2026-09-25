---
kind: decision
title: The shell is a stack — covered layers inert, a scrim stated against the board, a replacement never animated
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/ui/shell.css
---

# The shell is a stack — covered layers inert, a scrim stated against the board, a replacement never animated

**Decision.** Screens are pushed, replaced and popped, each declaring its
chrome for the shell to draw. Covered layers are `inert`; a page over a page
gets black behind it, a sheet never; a replacement is unanimated; a rebuild
keeps scroll. Lives in [the shell](../systems/shell-and-kit.md).

**Why.** A sheet's point is the screen still visible above it, so what is
under stays in the DOM — and a covered button is still focusable (a harness
pressed the covered *Into the night*). Over another page a scrim shows its
text through the gaps. The fade runs on the whole layer, scrim included, so
fading in a replacement flashed the street to full brightness for 180 ms on
every re-dress. A switch at a page's foot jumped it to its top.

**Not taken.**
- A single slot; exit animations; a screen owning its chrome.
- Removing covered layers from the DOM; a scrim chosen per layer by the screen.
- Fading the panel alone; patching a changed control in place.

**Consequences.** The shell remembers the screen that just left until the next
microtask, so clear-then-mount is a replacement too; `scripts/smoke.mjs` holds
the flash.
