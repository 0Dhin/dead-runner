---
kind: log
title: The floating tab bar, and a rebuild that keeps its scroll
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/ui/kit/tabbar.ts
  - src/ui/kit/kit.css
  - src/ui/shell.ts
---

# The floating tab bar — 2026-09-23

`79efec4`, with the title.

- **The bar.** Once Tonight was a deck of photographs the stock bar was the
  flattest thing in the app: a full-width slab, four generic glyphs, the
  chosen tab told by colour alone and the others at 32 % white, below a
  label's contrast. It became a capsule of glass with a sliding lens and
  the game's own glyphs ([decision](../decisions/2026-09-23-the-tab-bar-floats.md)).
- **The crash it found.** A tab tapped as the window went to the
  background: a hidden document skips the view transition and its `ready`
  rejects, which the error traps took for a crash and put the fatal screen
  over a working app. And a covered layer's lens, still named, cancelled
  the whole transition.
- **A rebuild keeps where you were.** A switch at the foot of the Game page
  jumped it to its top under the thumb
  ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).

Not taken: [collapsing to icons on scroll, a bar styled after the props](../decisions/2026-09-23-the-tab-bar-floats.md).
System: [shell-and-kit](../systems/shell-and-kit.md).
