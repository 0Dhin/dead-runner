---
kind: decision
title: Settings is a router, and a switch rebuilds the stack
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/ui/screens/between.ts
  - src/ui/screens/between-shell.ts
  - src/meta/settings.ts
  - src/main.ts
---

# Settings is a router, and a switch rebuilds the stack

**Decision.** The fourth tab carries NO control: navigation rows in two
groups — *The game* (Game, Sound, How to play) and *You* (Account, Stats)
— and every control lives on the page it belongs to. A switch thrown on a
pushed page rebuilds the STACK (`onSettings`'s second argument, the rule
`onProfile` already had) rather than redrawing the tab. A setting is on a
page only because the loop, the stage or the input reads it live — no
dead toggles.

**Why.** The five switches sat on top of the two navigation rows: five
section headers, five footnotes and two rows on one scroller, a settings
page nobody can scan. The split is the honest one — two pages about the
game and two about the player — and it gave Account somewhere to grow
(the reset, the full game, the standings). Redrawing the tab on a switch
unwound the page out from under the thumb that threw it.

**Not taken.** Switches on the tab. Toggles for things nothing reads (the
design's three switches on the pause sheet waited on something to switch,
and the sound came as a page of its own the day the music arrived).

**Consequences.** `Between.onSettings(next, stack?)`; the Game page, the
Sound page, Account and Stats all name `tab: 'settings'` and *Settings* as
their back; a rebuild keeps the page's scroll ([2026-09-23](2026-09-23-a-rebuild-keeps-where-you-were.md)).
Stats was the fourth tab until 2026-09-17. Lives in [Settings](../screens/settings.md).
