---
kind: decision
title: A night is a place at a difficulty
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 2026-09-14-the-night-is-the-dates.md
source:
  - src/config/night.ts
  - src/meta/night.ts
---

# A night is a place at a difficulty

**Decision.** A place is a CAMPAIGN — its levels in a table
(`CONFIG.campaigns[place]`), the same boards every time — walked at one of
three difficulties; `nightFor(place, tier)` has no roll in it, the board
seeds hang off `campaignSeed(place, tier)`, and there is no jitter.

**Why.** A night drawn from the date made the levels feel mixed up because
they were: two nights in a row were two sets of boards in two arrangements
of places, "the Street" could not be beaten, and the only screen where a
player chose a level was Practice, which paid nothing. A level you can
learn is a level that is the same twice.

**Not taken.** Keeping the daily beside the campaigns (a route drawn from
the date cannot also be a fixed set of levels); re-rolling a beaten
campaign's boards (open — ask after it has been played for a week); a
scored attempt limit against farming (a RATE instead:
[a beaten campaign pays at a rate](2026-09-21-a-beaten-campaign-pays-at-a-rate.md)).

**Consequences.** The daily night, Practice, the hour cards, `Night.day`,
`Night.sky`, `SceneDef.bands` and `night.threat.jitter` went; Tonight is
the level select; progress is what you have BEATEN (`Profile.cleared`);
a place opens by beating the one before it
([decision](2026-09-18-a-place-opens-by-beating-the-one-before.md)); a
daily came back three days later as a CONTRACT, never a night
([dailies are contracts](2026-09-21-dailies-are-contracts.md)). Lives in
[night-and-board](../systems/night-and-board.md).
