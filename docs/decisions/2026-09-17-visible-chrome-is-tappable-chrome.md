---
kind: decision
title: Visible chrome is tappable chrome
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes:
superseded-by:
source:
  - src/ui/screens/between-shell.ts
  - src/ui/shell.ts
  - src/main.ts
  - src/ui/screens/fullgame.ts
---

# Visible chrome is tappable chrome

**Decision.** A page pushed over a tab KEEPS the tab bar live
(`PageOpts.tab`); a tab tapped from a pushed page unwinds the stack first
(`showTab` pops to depth 1 — `Shell.depth` exists for exactly this); a
sheet risen over a tabbed page pads its foot clear of the bar
(`sh-layer--overtabs`). And, on the free side (2026-09-22), a locked tab is
not a dead one: Collection and Contracts open a PAGE that says what is
behind them.

**Why.** The covered layer's bar showed through the scrim as dead buttons,
which reads as a broken app, not a hierarchy. A button sitting on a bar it
could not reach read as blocked.

**The rule's other face.** Tappable chrome nobody can see is just as
broken: the top-edge pause got a visible glyph for it
([no pause button](2026-09-15-no-pause-button.md)), and a bar that can be
seen and not pressed was the paint bug of 2026-09-18
([chrome outranks content](2026-09-16-chrome-outranks-content.md)).

**Consequences.** Every item page and shelf page names `tab: 'collection'`;
Stats, Account, Game and Sound name `settings`; a place's page names the
tab it came from. Lives in [the shell and the kit](../systems/shell-and-kit.md)
and [the full game](../screens/full-game.md).
