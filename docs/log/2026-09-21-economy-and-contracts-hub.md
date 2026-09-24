---
kind: log
title: The economy's ladder, the contracts hub and the dailies
status: current
updated: 2026-09-24
date: 2026-09-21
source:
  - src/config/economy.ts
  - src/config/perks.ts
  - src/meta/dailies.ts
  - src/meta/run.ts
  - scripts/economy.ts
---

# The economy's ladder, the contracts hub and the dailies

The economy's numbers had been placeholders on a Figma page this
tooling could not reach. This pass gave them an instrument and a shape.

**A price became a band** (`CONFIG.economy.bands`: 500 · 1,000 · 2,000,
about two, four and eight nights), a future row picking a band rather
than a number, `test/economy.test.ts` holding every priced row to one
([decision](../decisions/2026-09-21-a-price-is-a-band.md)).

**The night's own pay was made whole.** `night.pay.board` had been the
overrun's alone, so a night walked to morning banked less than one lost
on board five; every board survived now paid it on every ending, dawn
included, with `dawn` on top, times the difficulty's `pay` (1 · 1.5 · 2 —
a harder night pays more, a reason to climb and never an advantage). The
repeat rate moved from `recordNight` to the RUN (`Run.again`, set by
`newNight` off `beaten`) so the ending screen says what lands.
`Run.income` became the ledger by source (`boards · dawn · hardRoad ·
skips · duplicates · perks`) and the endings said it in a line; the
give-up sheet previewed what leaving would bank.

**The contracts became a hub** ([decision](../decisions/2026-09-21-the-contracts-are-a-hub.md)):
five rows became fifty, in groups the tab reads as sections and in
chains shown a step at a time; a stat could be QUALIFIED by a kind, a
drop, a place and tier, a ball, a shield or a survivor, each a record the
profile already kept; `read()` ended in `contractsAfter` so a row added
in a build was as far along as the save said at boot — fifty rows
arriving at "0 of 200" over a history of thousands was the tell; a
finished one was said on the cleared card off a projection of the night
(`noteDone`), never for a shaped run. The Void's feat, the one written
against LOSING, took a new `overruns` stat summed off the per-band chart.

**The dailies came back as contracts, not a night**
([decision](../decisions/2026-09-21-dailies-are-contracts.md)): three a day
drawn by the local date (`dayIndex`, `daySeed`), progress the counter now
less where it stood at the draw, a streak of days kept paying on the
first taken, a pure `rolloverDaily` at boot and before every tab draw.
`test/dailies.test.ts` held midnight.

**`npm run economy` was written**: three kinds of player walking nine
weeks with every night played for real on the reference, buying the
cheapest row the day they could. Its first verdicts set the split the
bands target (about 40 / 30 / 30 nights / contracts / dailies over a
nightly player's first month) and found what the roguelike would answer
three days later: with the shelf bought out in about twenty nights,
8,630 scrap sat idle by day 63 ([economy](../measurements/economy.md)).

**Start over** landed the same day (`clearAll`, Settings → Account): the
profile, the night AND the legacy `zb.best` removed — `load()` folds that
key in when there is no profile, so a reset that left it behind would
hand the "new" player their old best — the settings kept, a fresh profile
with today's dailies drawn, and a new night made and shown. Guarded by
the sandbox like every write. The copy pass (one word per thing; the
game never explains its own design) was the shell's and is logged there.

What it became: [economy-and-contracts](../systems/economy-and-contracts.md),
[run](../systems/run.md).
