---
kind: log
title: Burn, the box rule written once, the annotated tables, the ball pool (2026-09-20)
status: current
updated: 2026-09-24
date: 2026-09-20
source:
  - src/config/balls.ts
  - src/sim/sim.ts
  - src/config.ts
  - src/config/rows.ts
  - scripts/levels.ts
---

# Burn, the box rule written once, the annotated tables, the ball pool (2026-09-20)

**Burn was the third verb, and it was the decision.** Chill and plough are
instant and single-body; a fire acts OVER TIME and BETWEEN bodies, which is
why it earned a row (the Wildfire, hidden off `kills`) rather than a bigger
number. Nine knobs keep it: seconds, dps spent a whole point at a time
(`scorch` — hp is an integer everywhere else), reach, every, chance off
the BURNING body's own stream (so a spread roll shifts nobody else), decay
per generation with a floor under which a generation never catches (a
chain is three deep and dies), a cap on bodies alight, and PANIC — a
burning body stops holding and runs at the row's pace, the verb's honest
cost. A fire's kill drops nothing. The trail sets nothing alight, on
purpose: live fire on the road is a wall across the lane in ten seconds.
MEASURED on `npm run levels --ball wildfire` (the flag was built for it)
against the Standard's 35 lives and 180 through: 3 s at 0.7 hp/s with
panic 1.3 was a third stronger (22 and 131); 2.5 s at 0.5, cap 16, panic
1.3 was parity (33 and 183) and shipped. Panic 1.5 tipped the Park's Easy
Nest and 1.25 flipped a different edge board the other way — the bands
flip one board on any change, the totals are the instrument. (The row's
panic and drops moved again on 2026-09-24.)

**The box rule was written once.** CLAUDE.md had said a hazard bar is a
box with the paddle's slide rule since the bars were built, and for two
builds it was two copies drifted apart in three places. `Sim.outOfBox` is
it once — the broad reject, the nearest-face escape, the push along the
line from the nearest point — with `keepClear` the paddle's one
difference. Held to being a no-op by fingerprinting 90 boards (every
calibration row × every hazard layout × three seeds, played by the
reference) on phase, tick, kills, breaches, falls and `hashSim`.

**A table is annotated, never cast.** Seven core tables ended in
`as Record<K, V>`, which is comparability: measured on `CONFIG.paddles`,
`slide` dropped from a row and the `net` row deleted outright both passed
`npm run check`. `const X: Record<Kind, XDef>` catches both. `satisfies`
was tried and is not the fix — 227 errors across 39 files, because it keeps
each row's literal type and every optional field stops existing on the
rows that lack it. Nested tables were lifted to their own consts. And the
key of every table was derived once in `config/rows.ts`, replacing
fifty-one `Object.keys(...) as K[]` at call sites.

**The ball pool is slots, not a list.** `multiBall` had walked
`for (i < aliveBalls())`, a COUNT used as an INDEX BOUND, and live balls
are not packed at the front — so after a split whose low balls went down
first the survivor sat above the bound and the drop spawned nothing.
Reported from play as "multi works for a while and then stops"; a harness
that plays well cannot find a bug that needs playing badly. The sources
are snapshotted into a preallocated `splitSrc` now.

Decisions: [burn is the third verb](../decisions/2026-09-20-burn-is-the-third-verb.md),
[the box rule is written once](../decisions/2026-09-20-the-box-rule-is-written-once.md),
[a table is annotated, never cast](../decisions/2026-09-20-a-table-is-annotated-never-cast.md).
Systems: [balls](../systems/balls.md), [the sim](../systems/sim.md).
