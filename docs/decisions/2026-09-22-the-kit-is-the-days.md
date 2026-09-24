---
kind: decision
title: The siege's kit is the day's, and it is the run's
status: accepted
updated: 2026-09-24
decided: 2026-09-22
source:
  - src/meta/kit.ts
  - src/meta/lodge.ts
  - test/kit.test.ts
---

# The siege's kit is the day's, and it is the run's

**Decision.** A siege does not ask what to take in: `dailyKit(dayIndex)`
draws a survivor, a ball and a shield from the whole of the tables on a
stream salted off the day's seed (`KIT_SALT`), the same three for
everyone that day and new at midnight; hidden rows, the Relief and bare
hands stay out of the pool. The kit is handed to the RUN and never
written to what is owned.

**Why.** The siege is the free place and a free player owns nothing but
the rows the game shipped with, so a rota through the tables is how a
free player meets every shield and every ball — and the same kit for
everyone is what makes the day's board a fair contest. A hidden row is
revealed by its feat, never a rota; the Relief only ever holds boards
cleared by hand and a siege is never cleared, so it would hand over every
wave; hands are no shield. The draw is its own stream so it is not the
day's three contracts in a different hat.

**Not taken.** The player's own rows on the Lodge (a free player has
none; a ranked board on bought gear); writing the kit to `owned`.

**Consequences.** `siegeOpts` carries the kit, so the server replays on
it; what the kit's rows DO is recorded against them like any board's, so
a feat a free player earns is theirs the day they unlock; the loadout
shows the kit as value rows; a Lodge run carries no marks. Lives in
[lodge-and-siege](../systems/lodge-and-siege.md).
