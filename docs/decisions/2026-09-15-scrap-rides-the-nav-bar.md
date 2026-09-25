---
kind: decision
title: Scrap rides the nav bar
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/screens/between-shell.ts
  - src/ui/kit/scrap.ts
---

# Scrap rides the nav bar

**Decision.** The balance rides every between-night page's nav bar as an
action to where scrap is spent, and rolls from the value last shown; on the
road it is a detail, and on the free side it is absent. Lives in [the shell
and the kit](../systems/shell-and-kit.md).

**Why.** It is the one number a player carries between screens, and a balance
that changed should be felt at the number. Tapping it on the road left the night
off a counter nobody reads as an exit.

**Not taken.**
- The balance as a row on one tab.
