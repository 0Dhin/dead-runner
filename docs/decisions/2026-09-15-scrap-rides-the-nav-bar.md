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
  - src/ui/screens/loadout.ts
---

# Scrap rides the nav bar

**Decision.** The balance sits in the nav bar of every between-night page,
in the bar above the large title that was otherwise empty, as an action
that goes where scrap is spent (the Collection). It is drawn by one
component (`scrap`: the hex nut and the number as one span, 2026-09-21)
and ROLLS from the value the bar last showed (`scrapFrom`) after a claim, a
buy or a night.

**Why.** It is the one number a player carries between screens, and it was
a row on one of the four tabs. A balance that changed should be felt at
the number and not only at the button.

**Two exceptions.** On the ROAD the loadout's scrap is a `detail`, not an
action — tapping it left the night for the collection, off a counter
nobody reads as an exit (2026-09-21). On the FREE SIDE it is not on the bar
at all, since scrap is spent nowhere there; the locked collection says what
has been banked toward the full game (2026-09-22).

**Consequences.** Every VALUE wears the glyph (a price, a pay, a ledger
line) and prose keeps the word. Lives in [the shell and the kit](../systems/shell-and-kit.md).
