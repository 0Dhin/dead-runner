---
kind: decision
title: The tab bar floats, and the lens slides
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/kit/tabbar.ts
  - src/ui/kit/kit.css
---

# The tab bar floats, and the lens slides

**Decision.** A capsule of glass, inset and lifted over the home indicator,
replaces the full-width bar; the chosen tab sits in a lens that slides by a
view transition while the pages swap unanimated. The glyphs are this game's.
Lives in [the shell and the kit](../systems/shell-and-kit.md).

**Why.** Once Tonight was a deck of photographs the stock slab was the flattest
thing in the app, the chosen tab told by colour alone and the others below a
label's contrast. A floating capsule lets the street show at its sides for the
same height. A hidden document skips the transition and a skipped one's `ready`
REJECTS, which the error traps took for a crash; a hidden page swaps without one.

**Not taken.**
- A bar that collapses to icons on scroll (a bar that changes shape under the thumb).
- A bar styled after the game's props (chrome that competes cheapens the pictures).

**Consequences.** A covered layer's lens has no transition name; a page pads
by `--tabbar-clear`.
