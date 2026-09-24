---
kind: decision
title: Chrome outranks content, and says so — and a layer contains its own paint order
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes:
superseded-by:
source:
  - src/ui/kit/kit.css
  - src/ui/shell.css
---

# Chrome outranks content, and says so — and a layer contains its own paint order

**Decision.** Content scrolls UNDER the tab bar on purpose, so the bar's
place in the paint order is STATED (`.k-tabs { z-index: 1 }`, absolute
since it floats), never inherited from an effect; `.sh-body` is a stacking
context (`isolation: isolate`) so nothing a screen stacks inside the
scroller can climb out over the chrome; and (2026-09-18) `.sh-layer` is a
stacking context too, so a rank stated inside a screen stops at that
screen.

**Why.** For two days nothing but `backdrop-filter` incidentally making a
stacking context held the bar above the scroll, so anywhere the filter did
not run — hardware acceleration off, reduced transparency, a browser
without it — the bar fell into normal flow and the scrolling text painted
over the tabs. Hit-testing still said the bar was on top, which is why it
read as a paint bug, and why it was found by LOOKING: turning the blur off
in the Browser pane put "The horde" on top of "Tonight". Then the second
half: a layer was `position: absolute; z-index: auto` and a panel
`relative; auto`, neither a stacking context, so the bar's 1 resolved all
the way up in `.sh-root` and painted above every SIBLING layer — Tonight's
bar drawn across the loadout's *Into the night* on a 375 × 667, the exact
inverse of [visible chrome is tappable chrome](2026-09-17-visible-chrome-is-tappable-chrome.md):
a bar you can see and cannot press.

**Not taken.** Relying on the filter. One global z-index scale.

**Consequences.** A bar whose blur cannot run takes `--bg-material-opaque`
(also under `prefers-reduced-transparency`), because frosted glass with
nothing blurred behind it is 12 % of the text showing through. Lives in
[the shell and the kit](../systems/shell-and-kit.md).
