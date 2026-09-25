---
kind: decision
title: The Camp is three parts — Survivors, Gear, Shop — and a row has one home
status: superseded
updated: 2026-09-24
decided: 2026-09-24
supersedes: 2026-09-24-the-collection-is-a-roster.md
superseded-by: 2026-09-25-playing-is-tonights.md
source:
  - src/ui/screens/camp.ts
  - src/ui/screens/between-shell.ts
---

# The Camp is three parts — Survivors, Gear, Shop — and a row has one home

**Decision.** The second tab is the Camp: a Segmented control pinned under
its title picks **Survivors** (the roster, the dock, Play), **Gear** (what is
yours) or **Shop** (what is not: for sale, restock, still to earn). A row is
in Gear or in the Shop, never both; the scrap in a nav bar opens the Shop.
Every survivor still holds their own kit. Lives in [the Camp](../screens/camp.md).

**Why.** The user's call ("we like camp and sub-tabs"): the Collection was
three screens tall doing four jobs, and one row sat in two or three places
— a ball in Restock and on its shelf, a shield in For sale and on its shelf.
A tab named for a place can hold several jobs; one named Loadout would
collide with [the loadout](../screens/loadout.md) that Play opens.

**Not taken.**
- *Loadout* as the name, or the Shop as a fifth tab: the loadout screen keeps
  its name, and the tab bar keeps four.
- One page, tightened: the jobs would still share a scroll.
- The Places list: Tonight's deck already holds every place, and its card
  opens [the place's page](../screens/place.md).
