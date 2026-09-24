---
kind: log
title: Campaigns — a place became a set of levels at three difficulties
status: current
updated: 2026-09-24
date: 2026-09-18
source:
  - src/config/night.ts
  - src/meta/night.ts
  - src/meta/profile.ts
  - src/app/unlock.ts
  - scripts/levels.ts
---

# Campaigns — a place became a set of levels at three difficulties

The levels felt mixed up because they were: a night drawn from the date
was two different sets of boards in two arrangements of places two
nights running, and "the Street" could not be beaten. This pass made a
place a CAMPAIGN ([decision](../decisions/2026-09-18-a-night-is-a-place-at-a-difficulty.md)).

**Six decisions, as taken.** The daily went (the scored attempt, *Walk it
again*, `Profile.daily`, `Run.day`, the calendar counters; `dailySeed`
stayed to seed the start menu's eyes). A place's tree and boards became
FIXED per (place, tier) — `nightFor` with no roll in it, the seeds off
`campaignSeed`, the jitter gone. Practice and the hour cards went; the
three pips became the three difficulties. Places opened in a LINE, each
by beating the one before it on Easy, Easy opening Medium and Medium
Hard ([decision](../decisions/2026-09-18-a-place-opens-by-beating-the-one-before.md)).
A beaten campaign paid at a rate
([decision](../decisions/2026-09-21-a-beaten-campaign-pays-at-a-rate.md)).
The word on screen stayed *place*.

**The tree stayed a law.** The diamond rule became a claim about the
table and `test/night.test.ts` walked every campaign against it: wide
layers never adjacent, a fork's two roads different kinds (the hard one
in the safe one's `against`), a special only on a hard road or Dawn, a
Nest never in the first two boards. The hard road became a big deal by
rule — +2 threat, 1.5× on every point through the sim's one `award`
door, scrap on clearing ([decision](../decisions/2026-09-18-the-hard-road.md)).
Specials became rows on a level: a picture without limit and one number
of the horde ([decision](../decisions/2026-09-18-a-special-round-is-a-row.md));
the nightly random sky went with the daily. The clock became the
place's (`CampaignDef.from`/`span`) with `CONFIG.night.from`/`span` kept
as the canonical night the bands are stated in, so nothing downstream
learned a second clock — a change from the plan's `SceneDef.bands` and
its fix-up pass.

**A difficulty became three numbers on the horde**
([decision](../decisions/2026-09-18-a-difficulty-is-zombies.md)): a
threat offset, a budget, a cap, streaming, a pace; Easy the identity.
`npm run levels` was written as the instrument and the Hard band went
through a draft that did not work — asking the reference to LOSE half the
deep levels came back 0 of 6 on the Street at every sane setting
([rejected](../decisions/2026-09-18-hard-loses-half-the-deep-levels.md)) —
so the instrument became damage, not defeat, and Hard landed at
+2.6 / ×2.0 / ×0.5 with its budget ×4.5 and Medium's ×1.8 at first.

**The hp pass a day later (2026-09-19)** doubled the work behind every
point (walkers two hits, brutes four), and the budgets came down against
the instrument, not by arithmetic — ×1.8 and ×4.5 to ×1.4 and ×2.0 —
while `board.cost` was re-priced for DANGER per point (walker 1, runner
2.2, brute 5: what fails a tier is a runner board) and the calibration
boards' implied threats moved to 1.0, 3.4 and 7.3 with them. A one-sided
Hard band walked past the top of the range (losing eight of ten with
every band green), so it gained its other half: still CLEAR half.

**The Park** was built the same day ahead of the plan's order — a
`scenes` row, a `campaigns` row, a `SceneDef.horde` (3 / 90 / 1.4, then
1.3 / 80 / 2.6 after the hp pass) and its one rule as a hazard row
merged onto every board by `laneOf` — and the tide shape streamed a board
past the live pool.

**The profile went v1 → v2.** A v1 dawn could only be reached down
Halloway Street on the only difficulty there was, so a player who ever
saw morning had beaten Street Easy — exactly the claim the chain needs —
and their lifetime best became that campaign's (found in review: without
it Tonight's card called itself a liar). `cleared` became a bitmask read
as a PREFIX (Hard without Medium is not a state the game can reach) and
the version stopped being salvaged — `count(v, 0)` had turned a corrupt
`v` into a destructive migration
([decision](../decisions/2026-09-18-the-version-is-not-salvaged.md)).
`held` folded `>>> 0`, since a bitwise OR yields a signed int.

**The shaped-run hole.** `?node=6` on the live site plus one cleared
board was a dawn, and a dawn opened the next difficulty, the next place,
three contracts and every `deepest` feat: `bankNight` learned to bank
nothing on a shaped run, and `?place=`/`?tier=` joined the shaping list
as the real thing rather than a dressing switch. `?unlock` arrived the
same day on a sealed profile ([decision](../decisions/2026-09-18-unlock-writes-nothing.md)).

**Left open then:** the economy's numbers (the hard road's scrap, the
repeat rate) as placeholders; a person beating the Street on Hard;
whether a beaten campaign should re-roll.

What it became: [night-and-board](../systems/night-and-board.md),
[difficulty-and-dread](../systems/difficulty-and-dread.md),
[profile-and-save](../systems/profile-and-save.md); the numbers,
[levels-bands](../measurements/levels-bands.md).
