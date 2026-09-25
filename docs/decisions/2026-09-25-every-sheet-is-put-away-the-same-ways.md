---
kind: decision
title: Every sheet is put away the same ways, and goes the way it came
status: accepted
updated: 2026-09-25
decided: 2026-09-25
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/ui/sheet-drag.ts
  - src/ui/kit/sheet.ts
---

# Every sheet is put away the same ways, and goes the way it came

**Decision.** A sheet is declared, never built: a screen hands the shell its
head (a title, a line, art, a trail, what is pinned, one control) and what
putting it away means (`onClose`). The shell draws it and puts it away six
ways, all that one call: a drag down (from its head, or from the top of its
list), its grabber, its control, a tap outside it, Escape, the system's
back. It leaves the way it arrived, from wherever a drag left it; its head
stays pinned while the list scrolls; it stops short of the top of the
screen. Lives in [the shell and the kit](../systems/shell-and-kit.md).

**Why.** The user saw a grabber that promised a drag and could not be
dragged: visible chrome that was not tappable
([decision](2026-09-17-visible-chrome-is-tappable-chrome.md)). Around it:
some of thirteen sheets closed on a tap outside and some did not, and the
tap was the whole layer, so a tap on a sheet's own text put it away. The
full-height pack sheet's only way out was a Done at the foot of a scroll.
Nothing answered Escape or back. Every sheet vanished the instant it
closed, and five screens each wrote the same head and layout.

**Consequences.**
- One visible control a sheet: × on one that chooses or tells, Done on one
  that edits (the pack), none where its foot names the way back (a confirm,
  the pause). *Back to the map* and *Back to* a place went for the ×.
- The pause is never put away by a tap outside, where a thumb reaching for
  the board would land.
- A leaving layer plays its exit outside the stack, so `.sh-layer:last-child`
  is always the live top.
- The same screen redrawn is not an arrival and keeps its scroll.

**Not taken.**
- More than one height to drag between: it suits maps and documents, not a
  grid of eight shields.
- The screen behind scaled back, iOS's stack of cards: one platform's
  mannerism, and the board's canvas cannot follow it cheaply.
- A close and a Done on one sheet.
- Taking the grabber away and keeping sheets tap-only: honest, but a thumb
  reaches for a sheet's top first.
