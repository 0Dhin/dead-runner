---
kind: decision
title: The Camp is three parts, a row has one home, and playing is Tonight's
status: accepted
updated: 2026-09-25
decided: 2026-09-25
supersedes: 2026-09-24-the-camp-is-three-parts.md
superseded-by:
source:
  - src/ui/screens/camp.ts
  - src/ui/screens/between-shell.ts
---

# The Camp is three parts, a row has one home, and playing is Tonight's

**Decision.** The second tab is the Camp: a Segmented control pinned under
its title picks **Survivors** (the roster and the dock: the kit strip, or
the way to the one on the road), **Gear** (what is yours) or **Shop** (what
is not: for sale, restock, still to earn). A row is in Gear or in the Shop,
never both; the scrap in a nav bar opens the Shop. Every survivor still
holds their own kit. There is no Play at the Camp: a night starts on
[Tonight](../screens/tonight.md). Lives in [the Camp](../screens/camp.md).

**Why.** The three parts were the user's call ("we like camp and sub-tabs"):
the Collection was three screens tall doing four jobs, and one row sat in
two or three places. A tab named for a place can hold several jobs; one
named Loadout would collide with [the loadout](../screens/loadout.md) that
Play opens. The Play under the roster went on the user's word: "it seems
redundant because we can just go back to the tonight page to play". Two
doors to one night made the Camp a second Tonight; without one, the Camp is
where the crew is kept and Tonight is where they go out.

**Not taken.**
- *Loadout* as the name, or the Shop as a fifth tab: the loadout screen keeps
  its name, and the tab bar keeps four.
- One page, tightened: the jobs would still share a scroll.
- The Places list: Tonight's deck already holds every place, and its card
  opens [the place's page](../screens/place.md).
- A smaller Play, or *Continue the night* alone: still a second door.
