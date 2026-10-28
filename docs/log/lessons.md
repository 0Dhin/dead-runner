---
kind: log
title: Lessons — how this repo learned to work
status: current
updated: 2026-10-27
date: 2026-09-24
source:
  - scripts/lib/server.mjs
  - scripts/levels.ts
  - .github/workflows/deploy.yml
---

# Lessons

Working-method lessons, not game facts: what a pass taught about HOW to
build and check this game. A game fact is a [system](../systems/) note, a
number a [measurement](../measurements/), a choice a [decision](../decisions/).

## Borrowing from `../dead`

- **Learn behaviour, never copy code** (09-13). Its animation clips did
  not cross over; their joint angles were measured and became a table.
- **A rule nothing checks is a wish** (09-13). The kit banned engine maths
  by rule; here it is `sim/exact.ts` and [engines](../instruments/engines.md).
- **A ported material carries its kit's assumptions** (09-14). The cel
  material came without its tone map and ACES turned every warm hour brown.
- **A desktop technique is not a phone budget** (09-14); read a kit for its
  ideas, not its draws (09-18).

## The harnesses

- **Make the still reproducible first** (09-13): a frame that depends on
  wall time cannot compare two runs.
- **The stills hold the frame clock and are blind to time** (09-15).
  Anything about time passing is [the smoke's](../instruments/smoke.md)
  ([decision](../decisions/2026-09-15-the-smoke-proves-time-passing.md)).
- **Measure sight, never reason it** (09-16): a 1.42-tall dumpster hid the
  ball completely.
- **A test may not lean on the reference being bad** (09-16), because the
  day it improves the rule it proved looks broken
  ([decision](../decisions/2026-09-16-the-autopilot-defends-the-line.md)).
- **A one-sided band walks past its ceiling unnoticed** (09-19).
- **Read the totals, not the bands** (09-20): one edge board flips on any
  change that reseeds the crowd, and the noise is about eight lives
  ([decision](../decisions/2026-09-18-tuning-is-measured-never-reasoned.md)).
- **A script outside every tsconfig drifts** (09-20,
  [decision](../decisions/2026-09-20-a-table-is-annotated-never-cast.md)).
- **A dev handle ships unless it is gated** (09-20), and a list of
  switches is recorded where it is read, never restated a hundred lines away.
- **The only test of a sound is hearing it** (09-21); the sheet says
  whether it is there and whether it clips, and static is a number.
- **The economy's player is a model, not a measurement** (09-21): what a
  board yields is measured, what a player does with a night is assumed and
  printed.
- **A write under `src/` reloads the page being shot** (09-22).
- **Headless keeps the real GPU and opens no window** (09-23): run
  harnesses one at a time, headless, beside someone working
  ([decision](../decisions/2026-09-15-the-smoke-proves-time-passing.md)).
- **Typed text is a different logo on every device** (09-23): draw it.
- **Measure allocation after a minute** (09-23): V8's warm-up allocates
  until each rare branch is recompiled.
- **The autopilot never pays for pace** (09-24): parity is measured on the
  reference that can miss ([decision](../decisions/2026-09-24-a-reference-that-can-miss.md)).
- **A small probe swings a row by half its cost** (09-24): a test holds
  what the instrument found, not a re-measurement.
- **Look at a head from the side and from behind** (09-25): from the front,
  the survivors' faces passed a look while the sides of their heads were
  bald, and their hair and straps floated on bare skin.
- **A scene's background paints over the clear** (09-25): a still matted off
  two clear colours came out the same picture twice until the haze was taken
  away; log each pass's pixels before believing a matte.
- **A proof that rides on one board flips with any change to the mods**
  (09-25): a trait reseeds the crowd, so a harness that must clear a board
  plays it bare, and a new game in a harness is a fixed seed.
- **Measure a dial alone before pricing with it** (09-25): a harder shove,
  written as a plus, cost the reference ten lives on its own.
- **A fresh game in a harness is a random person** (09-25): the save's seed
  is crypto-random, so a context that boots one plays someone new each
  run. Seed every context, and pin the day.
- **A check that reads a copy updated only at the end can never fail**
  (09-25): the run's `carried` mid-board is the bag as the board opened,
  whatever the sim has spent. Read the live one.
- **One tick's pace is the screen's rate, not the thumb** (09-26): a 60 Hz
  target moves every other tick, so a steady drag reads double, then
  nothing. Read travel over a window a whole number of frames long.
- **Nudge an irrelevant number before trusting a reference** (09-26): a
  thousandth of the shield's width moved the swinging autopilot ten lives
  and the plain one two. A reference built of thresholds is chaotic, and
  every table read on it is noise; the probe it failed (the Rift) passed
  on the plain one. Read the reference that can miss across `--salt`s too.
- **Holding the sim does not hold the sprites** (09-26): a staged still of a
  0.3 s streak finds nothing; stretch its life for the look, and spawn an
  effect where this camera sees — the face of a shield is hidden from behind.
- **Test the limb, not where it ends** (09-26): a reach whose palm landed
  off the chest passed its test while the upper arm ran through the chest.
  Pose it with the rig's own solve and measure every box it moves against
  every box it could enter.
- **Compare the whole still of the same seed, not the part you changed**
  (09-26): bigger leaf clumps passed every test and laid out a different
  park, because a crown's boxes are its footprint in the scatter. A crop of
  the corner, before and after, showed the trees gone.
- **Draw a box that will not show ten times too big** (09-26): an armband
  read as a sliver on one arm; blown up, it lay behind the chest, so the
  line-up's three-quarter lens sees that arm from outside and the sliver
  was the whole band. Find what hides a box before moving it.
- **A path is not its ends** (09-26): a yawn whose end pose passed every
  check swung round the back on the way there, since angles blended across
  a half-turn are not a turn. Test motion frame by frame as the rig runs
  it, and read the live rig's bones rather than a view that foreshortens.
- **A window behind another plays at a crawl** (09-26): a browser throttles
  the frames of one it cannot see, so a board on the autopilot barely moves
  and its result card lands only as screenshots force frames. Step it with
  `__zb.step` and let the card land.
- **A Relief night hands the shield over in real time** (10-27): a still
  staged by hand drew the unit at the shield, no ball in its hands, whenever
  the page sat a second before the frame loop stopped. Stop the loop and
  say `__zb.view.drive(false)` first.
- **Allocation is the inliner's to give** (10-27): the same frame boxed
  nothing or a hundred bytes as code around it moved what fit TurboFan's
  budget, since a number handed to a call left standing is a new heap
  number. Measure each case in its own process, and never swap a method
  mid-run: its caller deopts.

## The deploy

- **Verify by content-type, never by status code** (09-13), and **retry
  both halves**, because the edge is eventually consistent (09-15,
  [decision](../decisions/2026-09-13-the-deploy-runs-from-the-repo.md)).
- **A deploy that can fail invisibly is worse than one that costs a
  secret** (09-13): the pipeline lives in the repo, and a missing secret
  fails rather than skips.
- **A custom domain dropped from a config is deleted on the next deploy**
  (09-21, [decision](../decisions/2026-09-21-the-redirect-is-a-second-worker.md)),
  and **a save does not move with a site**: `localStorage` is per origin.
- **Bump `SIM_VERSION` and `api:deploy` in the same breath** (09-23).

## The code

- **A share of a turn is all of it or none at a half-turn** (10-27): read
  the short way round, a turn flips its axis at 180°, and a share `s` of
  it lands 2π(1 − s) away on the other side. A cap tuned to top out at
  0.95 popped both shoulders 18° whenever bare hands swayed across it. A
  turn's angle hides the flip (179° is 179° either way): measure the turn
  between two frames as drawn (`test/held.ts`), never the angle.
- **Pick a part by its index, never by where arithmetic put it** (09-26):
  a gate's ninth bar sits at 0.39999999999999991, so `x === 0.4` never
  matched, and its bent replacement drew beside it. Only a still of the
  worn shield showed two bars.

- **Reopen what has not ticked; never compare to decide** (09-25): a check
  that reopens a board when a few fields differ misses every field added
  after it. A board that has not ticked is simply opened again.
- **A migration names what it refunds** (09-25): one that pays back
  "anything not in today's table" mints value from junk a save happens to
  hold. Name the old ids.
- **A claim on a card is checked against every board** (09-26): *Far more
  of them* on the hard road was true on the Street and false on one Park
  fork (96 walkers on the safe road, 41 on the hard). Say what the table
  promises, and show what the board holds.

## The docs

- **Docs are part of a change** (09-13,
  [decision](../decisions/2026-09-13-docs-are-part-of-a-change.md)), and
  one fact has one home (09-24).
