---
kind: decision
title: A contract's progress is derived, never incremented
status: accepted
updated: 2026-09-24
decided: 2026-09-15
source:
  - src/config/perks.ts
  - src/meta/profile.ts
---

# A contract's progress is derived, never incremented

**Decision.** Every contract names a counter the profile ALREADY keeps
(`ContractStat`) and a number; its progress is re-read off the counters
(`statOf`, `contractsAfter`) at every read of the save and every fold of
a night, never incremented; `claimed` is what makes a pay-out happen
once. The same shape earns a row (`Earned.unlock`), draws a daily and
gates a mark.

**Why.** A contract added in a later build is then already as far along
as the player's history says, at boot and not after the next night —
fifty rows arriving at "0 of 200" over a history of thousands was the
tell — and a row can never introduce a new thing to measure, which is
what stops the table growing code.

**Not taken.** Counters incremented by the app at each event (a contract
added later starts at zero; a missed event is lost for ever).

**Consequences.** A stat may be QUALIFIED (`ContractOf`) only by a record
the profile keeps per row, so the record per row (2026-09-17) and per
place (2026-09-20) are what a qualified contract, a feat on a row and a
mark's gate read; a row's own feat may never ask how much of a table is
yours (`test/profile.test.ts`). Lives in
[economy-and-contracts](../systems/economy-and-contracts.md).
