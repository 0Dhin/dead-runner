---
kind: decision
title: Tuning is measured, never reasoned
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 
superseded-by: 
source:
  - scripts/levels.ts
  - scripts/counters.ts
  - scripts/economy.ts
---

# Tuning is measured, never reasoned

**Decision.** No number in `CONFIG` that shapes play is moved on argument:
it is moved and then PLAYED by a reference player on the real sim, by the
instrument for that number ([levels](../instruments/levels.md) for a
board and a tier, [counters](../instruments/counters.md) for a ball row
and a mark, [economy](../instruments/economy.md) for a price), and the
instrument says PASS or FAIL against a band written down in advance.

**Why.** Every reasoned number was wrong somewhere: the difficulty rows
were placeholders "until something measures them"; a hard band written
one-sided let a retune shut a whole tier with every check green (the
ceiling was added 2026-09-19); an Ember that reasoned as parity was 65 %
strong; a pull at rate 1.0 measured parity and read as nothing. What a
board does to a player is bodies on the line, and the reference takes
those breaches and loses those lives like anyone — so the instrument for
a hard tier is damage, not defeat.

**Not taken.** Tuning by hand-played sessions alone (a dozen boards swing
a row by half its cost); a band stated in one direction (walks past its
ceiling unnoticed).

**Consequences.** Every instrument prints its bands and its TOTALS; a
tuning change is not done until its instrument has run; the numbers it
last produced live in a [measurement](../measurements/) note, replaced
when re-run. What no instrument can say — "very hard" against
"impossible" — is a person's: the gate for shipping Hard is a person
beating Halloway Street on it.
