---
kind: decision
title: The dailies are contracts, not a night
status: accepted
updated: 2026-09-24
decided: 2026-09-21
source:
  - src/meta/dailies.ts
  - src/config/perks.ts
---

# The dailies are contracts, not a night

**Decision.** Three small contracts a day, drawn by the local date so
everyone has the same three, with progress the counter NOW less where it
stood at the draw (`Profile.daily.base`) — still a read, never an
increment — gone at midnight; a STREAK is days kept in a row and pays on
the first daily taken each day, up to a week's worth; the rollover is
pure and runs at boot and before every tab draw.

**Why.** A reason to open the app that is not a level: the campaign is
the long game, a daily is a thing to do TONIGHT on whichever night you
were going to walk anyway, so it never asks for a detour. The daily NIGHT
went with the seeded route and cannot come back beside campaigns; the
calendar reads the counters and never touches the levels.

**Not taken.** A daily night as a fourth card on Tonight (needs a field to
rank against — which the Lodge became on 2026-09-22); place- or row-scoped
rows in the pool; a streak credited off a claim rather than off the day
that ended (the pay is what a tap is for, the streak what showing up is
for).

**Consequences.** `dailiesReady` answers nothing without `full`; a daily
with no base counts from now; yesterday's done-and-untaken pay is banked
at rollover (a player who forgot to tap is not fined); `test/dailies.test.ts`
holds midnight. Lives in [economy-and-contracts](../systems/economy-and-contracts.md).
