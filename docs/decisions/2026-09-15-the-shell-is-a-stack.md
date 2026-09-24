---
kind: decision
title: The shell is a stack, not a slot
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/ui/shell.css
---

# The shell is a stack, not a slot

**Decision.** Screens are pushed, replaced and popped on a stack; a screen
is `{ id, chrome, body }` that DECLARES a nav bar, a tab bar, a sheet or a
scrim and never paints its own; the shell draws the chrome, keeps what is
underneath in the DOM, and knows nothing of a board, a night or a run.

**Why.** The v3 flow is a stack: the map presents a node preview over
itself, the loadout presents a picker, and both dismiss to what was
underneath — a sheet's whole point is the screen still visible above it. A
screen that painted its own chrome would be a screen that could paint it
differently, and the tab bar, the nav bar and the grabber have to be the
same object on every screen.

Three arrivals and nothing else: a sheet rises, a pushed page slides in, a
page over the bare board fades — transform and opacity only, none under
Reduce Motion, no exit animations. "Tap anywhere" is the whole layer, since
a page panel covers the scrim entirely. A screen may hand the shell a
`back` — a full-bleed layer behind the panel — which the title's eye
field, the map's veil and the find's halo use.

**Not taken.** A single slot (the map could not sit behind its own sheet).
Exit animations. A screen owning its chrome.

**Consequences.** `Shell.top()` is what the frame loop's "is the board
covered" keys off; `clear()` uncovers the board; `depth()` exists so a tab
can unwind a pushed page; `rebuild()` remakes the whole stack for a change
made on top of it. Every later rule about layers — inert, the scrim's
ground, the paint order, a replacement not arriving — is a rule about this
stack. Lives in [the shell and the kit](../systems/shell-and-kit.md).
