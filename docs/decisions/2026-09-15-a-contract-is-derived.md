---
kind: decision
title: A contract is derived, never incremented — the hub's chains and the dailies too
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/config/perks.ts
  - src/meta/profile.ts
---

# A contract is derived, never incremented — the hub's chains and the dailies too

**Decision.** A contract names a counter the profile already keeps and a
number, re-read at every read and fold, never incremented. The hub shows them
in chains; a daily is the counter now less where it stood at the draw. Lives
in [economy-and-contracts](../systems/economy-and-contracts.md).

**Why.** A contract added in a later build is already as far along as the
history says, at boot — fifty rows arriving at "0 of 200" over thousands of
kills was the tell — and a row can never add a new thing to count. A chain
keeps a list of fifty short. A daily is a thing to do tonight on whatever night
you were walking, never a detour.

**Not taken.**
- Counters incremented per event (a later contract starts at zero; a missed event is lost).
- A daily NIGHT (the Lodge became the day's contest instead).
- Place- or row-scoped dailies (a daily for a place you have not opened is a wall).
