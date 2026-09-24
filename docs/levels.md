# Levels — a place is a set of levels, at three difficulties

*Built 2026-09-18 on `dev`. This was the build plan; it is now the record of
what shipped. `docs/night.md` stays the authority on what a PLACE and a BOARD
are — the two layers underneath. Where it and this file disagree about the
ROUTE, this one wins, and `docs/night.md` says so at the top.*

## What was wrong, in one paragraph

A night was drawn from the DATE. The seed picked seven node types, scattered
the route across whatever places were unlocked, rolled a sky and jittered
every threat — so the levels felt mixed up because they were: two nights in a
row were two different sets of boards in two different arrangements of places,
and "the Street" was not a thing you could beat, only a thing you passed
through. The only screen where a player chose a level was Practice, which paid
nothing. The Park's crowd, the tide, the hazards, the shapes, the ledger, the
map's drawing and the endings were all fine and all stayed. What changed is
WHO ARRANGES THE SEVEN BOARDS: a table per place, not the calendar.

## The model, in the player's words

| Word on screen | What it is | Where it lives |
|---|---|---|
| **A place** | the set, and its one rule of the lane. Unchanged | `CONFIG.scenes` — one row, as before |
| **A level** | one node of a place's tree: a board at a depth, of a type, at an hour, on the safe or the hard road | `CONFIG.campaigns[place].layers` — a fixed table, as deep as the place says |
| **A night** | one walk through a place's tree at one difficulty: the place's boards — six on the Street, eight in the Park — dusk to dawn, three lives | `nightFor(place, tier)` — no seed from the clock |
| **A difficulty** | Easy · Medium · Hard. More horde, harder kinds, denser arrival. Never a wider shield or a faster ball: difficulty is zombies | `CONFIG.difficulty` — three rows |
| **A siege** | a place whose campaign is ONE board that never ends (2026-09-22): the waves fed one at a time, each heavier than the last, until you are put down. The Illuminati, and the free game | `CONFIG.campaigns[place].kind === 'siege'`, `siegeBoard`, `EncounterDef.feed` — below |
| **The free game** | the places a profile without the ONE purchase may play, and the home every new player lands on | `CONFIG.economy.free`, `Profile.full`, `app/store.ts` |
| **Beating a place** | clearing Dawn on a difficulty. Beating Easy opens the next place and this place's Medium; beating Medium opens Hard | `Profile.cleared`, `CONFIG.unlocks` |

The three-layer law holds: a place changes the picture and one rule of the
lane, a board is where difficulty lives, a night owns nothing. A difficulty is
a NUMBER ON THE BOARD, the way threat is — the sim never learns the tier's
name, only the waves it bought.

## The six decisions, as taken

**D1 — The daily is gone.** It was the thing mixing the levels up: a route
drawn from the date cannot also be a fixed set of levels. Removed: the scored
attempt, "spent", *Walk it again*, `Profile.daily`, `Run.day`, the date
eyebrow, and the two calendar counters on the stats page. `meta/daily.ts`
survives with `dailySeed` alone, because the start menu's eye field is drawn
from it. A daily can come back as a fourth card on Tonight when there is a
field to rank against, which needs a server the game has not got. **What did
come back (2026-09-21) is the DAILY CONTRACT** (`docs/night.md`, *Dailies*):
three small asks a day, drawn by the date, done on whichever night you chose
— the calendar reads the counters and never touches the levels.

**D2 — A place's tree and boards are FIXED per (place, tier).** The same
layers, the same boards, every time. `nightFor` has no roll in it at all; the
board seeds hang off `campaignSeed(place, tier)`, and the jitter is gone.
`test/night.test.ts` holds it: the same campaign walked twice is the same
night, and no two campaigns share a seed.

**D3 — Practice and the hour cards are gone; the three pips are the three
difficulties.** Practice existed because the route was random and unscored
play was the only way to choose a level; Tonight is the level select now. Hour
cards measured where you had BEEN by hour; a place's progress is what you have
BEATEN, and the row of three pips is exactly that. The stats page's night dial
keeps its hours and reads them off `deepest` instead.

**D4 — Places open in a LINE, each by beating the one before it on Easy.**
Street from the start → Park → Car Park → Underpass → Rooftop as they are
built. Within a place: Easy → Medium → Hard. Beating Street Easy opens two
things at once, and Dawn's screen lists them.

**D5 — A place already beaten pays scrap at a reduced rate.**
`CONFIG.night.pay.repeat` (0.5) on the NIGHT'S OWN PAY — `night.pay.board`
per board survived and `night.pay.dawn` at dawn, since 2026-09-21; the
choices (a skip, a duplicate, the hard road) pay in full — applied by the
run at its ending (`Run.again`) so the ending screen says what lands. Score,
finds and perks are unaffected — it is the currency that thins out, never
the run. What the rate means in days is `npm run economy`'s to say.

**D6 — The word on screen stays *place*.** Tonight's picker is titled *Where*.

## The tree, and what changed in it

Layers of one or two nodes; every node of a layer leads to every node of the
next, so each fork is a diamond — no road crossing, every route the whole
night and every route reaching Dawn. **All of that structure stayed.** What
changed:

1. **The layers are a table, not a draw.** The diamond rule became a claim
   about `CONFIG.campaigns` rather than a property of a generator, and
   `test/night.test.ts` walks every campaign against it: the wide layers are
   never adjacent, a fork's two roads are different kinds of thing (the hard
   one must be in the safe one's `against` list), a special only ever sits on
   a hard road or on Dawn, a pinned shape names a row that exists, and a Nest
   is never one of the first two boards.
2. **The hard road is a big deal, by rule** (`CONFIG.night.hardRoad`): +2
   threat on top of the node type's own bias — more than a Nest's spike —
   1.5× on every point the board scores, and 40 scrap for clearing it. The
   score half is a number on the board (`EncounterDef.scoreMult`), spent
   through the sim's one `award()` door so it cannot be forgotten at a fifth
   scoring site; the scrap half lands in `Run.finish`. The type's own pay
   stands, so no new screen was needed.
3. **Jitter is gone.** A fixed level is the same level.
4. **The DEPTH is the place's, and so is the silhouette (2026-09-20).**
   Every night was seven layers with forks at 1, 3 and 5, and the Street and
   the Park drew as one map with the paint changed. A campaign says how many
   layers it has and where its forks fall: the Street is six boards, walking
   you in before its first fork; the Park is eight, forking straight out of
   Start. `test/night.test.ts` holds a floor of five (Start, a fork, a
   rejoin, a fork, Dawn), a ceiling of eight (the map's pitch bottoms out at
   the 76 px its labels need), and that NO TWO PLACES SHARE A LENGTH OR A
   SHAPE — the next place has to find a third. **The threat CLIMB is the
   night's, not the board's:** `night.threat` went from a step of 0.9 a layer
   to a climb of 5.4 across the night, spread over however many layers there
   are, so a six-board night and an eight-board one both open at 1 and reach
   Dawn at 6.4. What a longer night adds is boards, never a harder morning.
   The Nest still had to move a layer up in the Park: at depth 4 of 7 it
   asked 8.1 and cost the reference three lives on Easy; at depth 3 it asks
   7.3, under the 7.7 it was tuned at.
5. **The clock is the place's** (`CampaignDef.from`/`span`) — and
   `CONFIG.night.from`/`span` STAYED as the canonical night. That is a change
   from the plan, and it earns its keep: `pastDusk`, the hour bands, the
   overrun chart and the stats dial are all stated against the canonical
   night, and a place's hours sit inside it, so nothing downstream had to
   learn a second clock. The Park's levels land in the first two bands with
   its dawn just into the third.

### The two trees, as shipped

**Halloway Street** — 22:00 to 08:00, six boards two hours apart. The short
night, and the one a new player learns on: it walks you in before it asks
anything, both specials sit in the dark, and the last road before Dawn is a
TRADER (2026-09-24; it was a plain horde): a lighter board with a stall at
its end, where the night's scrap buys what the pack faces the morning with.

| Depth | Hour | Safe road | Hard road | Special |
|---|---|---|---|---|
| 0 | 22:00 | Start | | |
| 1 | 00:00 | Shelter | Brutes | Blackout |
| 2 | 02:00 | Horde | | |
| 3 | 04:00 | Cache | Nest | Blood moon |
| 4 | 06:00 | Trader | | |
| 5 | 08:00 | Dawn | | |

**The Park** — 23:00 to 05:00. The most horde of any place and by far the
longest rounds: its row (`horde: { budget: 1.3, cap: 80, pace: 2.6 }`) and
the tide shape, and the difficulty multiplies on top. The budget was 3 and
the pace 1.4 until the horde's hp went up (2026-09-19) — **a budget is a
claim about WORK, and the walker's second hit doubled the work behind every
point**, so the crowd came down a step (×3 → ×1.3) and every arrival gap
got near twice as long (×1.4 → ×2.6). Its boards run 66–273 s now against
55–149 s before, and its Dawn still walks in more bodies than the live
pool, which is what makes it a siege rather than a big board (`streams`,
held by `test/park.test.ts`).

| Depth | Hour | Safe road | Hard road | Special |
|---|---|---|---|---|
| 0 | 23:00 | Start | | |
| 1 | 23:51 | Cache | Horde | |
| 2 | 00:43 | Brutes | | |
| 3 | 01:34 | Shelter | Nest | Blood moon |
| 4 | 02:26 | Horde | | |
| 5 | 03:17 | Trader | | |
| 6 | 04:09 | Cache | Horde | The murk |
| 7 | 05:00 | Dawn | | *(the tide, pinned)* |

Eight boards fifty-one minutes apart: the long night, forking straight out of
Start, a plain board and then the TRADER through the small hours (2026-09-24;
the second of two plain boards until then).

**THE TRADER'S THREAT IS −0.8, MEASURED** (`npm run levels`, 2026-09-24): at
−0.5 the Park's cost the reference two lives on Easy, over that tier's band;
at −0.8 every tier is back in band and the totals are the baseline's. Its
stall (`CONFIG.stash.trade`) sells one ball of a row the player has at the
stash's price, two pips for 30 and a drop for 25, out of the night's own
scrap, which lands as each board clears.

The Park's Dawn pins the `tide` shape by name rather than drawing it by
weight: the siege is what the place is for, and "usually" is not something a
campaign's last level may be.

## Difficulty — three rows, and what each number does

```
         threat   budget   cap   streams   pace
easy       +0      ×1       28     no      ×1
medium     +1      ×1.3     44     no      ×0.85
hard       +2.6    ×2.0     96     yes     ×0.5
```

Medium's budget was ×1.4 until 2026-09-24: the Park's own seed draws the
TIDE on five of Medium's eleven levels (weighted two, and a Brutes node leans
on shapes with a brute in them, which the tide has), and at ×1.4 those were
116–202 bodies — the reference lost safe levels 2, 6 and 7 while Hard, which
drew the tide twice, cleared eight of eleven. The ladder had inverted on one
seed: over eight campaign seeds Medium was always the middle rung (94 % of
safe levels cleared against Hard's 53 %). ×1.3 is the smallest step that
clears that seed's tides, and they still sit near the edge.

The two budgets were ×1.8 and ×4.5 until 2026-09-19. Nothing about the
tiers changed; the HORDE did — a walker takes two hits now and a brute
four — so the same multipliers were buying half again as much work, and
Hard was losing four of the street's ten levels three lives at a time. A
budget is work, not head count.

- **threat** is added to every level's, which buys harder KINDS as well as
  more of them: the shapes are banded by threat and the dear arrangements are
  only allowed high up.
- **budget** multiplies what the threat buys — more bodies.
- **cap** is how many may be scheduled at once on a street board; a place with
  a crowd of its own (`SceneDef.horde.cap`) scales by the same ratio against
  Easy's, and neither ever passes the live pool. It is the crowd STANDING
  there, never the board's total — a streaming board re-arms a freed slot,
  so the cap is a picture and a CPU budget rather than a difficulty dial
  (measured 2026-09-19: moving the Park's between 56 and 90 barely moved a
  tier's verdict, where its budget and pace moved it every time).
- **streams** lets a board schedule past the live pool, queued (the tide's own
  law, applied to a whole tier). `board.maxTotal` went 200 → 600 with it.
- **pace** multiplies every arrival gap. Under 1 is denser.

**Easy changes nothing at all** — threat 0, budget 1, pace 1, cap
`board.maxBodies` — so every number the calibration boards were tuned against
still means what it meant, and `test/night.test.ts` holds that row in place.

### What they measure to

`npm run levels` plays every level of every place at every difficulty with the
reference player and holds each tier to a band. **`--ball <row>` plays it on a
ball row** (2026-09-20), which is the SIDEGRADE instrument: every row is a
sidegrade by law, and a row whose totals come out easier than the Standard's
is strength, not skill. Read a row's TOTALS and not its bands — a single edge
board (the Park's streaming Dawn, a Nest) flips between cleared and lost on
any change that reseeds the crowd's decisions, and it flipped a different one
on each of five passes tuning the Wildfire. The Wildfire shipped at parity:
33 lives and 183 through to the Standard's 35 and 180, over both places at
every tier. As shipped, on the Standard:

| | bodies | seconds | lives the reference lost | bodies past the line | levels it lost |
|---|---|---|---|---|---|
| Street · Easy | 7–28 | 51–129 | 1 | 8 | 0 |
| Street · Medium | 16–42 | 50–100 | 1 | 8 | 0 |
| Street · Hard | 36–74 | 53–87 | 4 | 32 | 0 |
| Park · Easy | 9–130 | 54–297 | 1 | 15 | 0 |
| Park · Medium | 21–187 | 83–280 | 11 | 56 | 1 |
| Park · Hard | 42–335 | 77–153 | 10 | 51 | 2 |

(2026-09-24, after the boards were made what they are called — the lean,
below. Every tier stayed in its band with no threat, budget or tree moved:
28 lives and 170 through over the 57 levels, against 37 and 204 on the same
build without the lean. The lean made the boards HEAVIER per body and
FEWER in bodies — a brute is five walkers' worth of budget — and the
reference, which never misses, is better at few heavy bodies than at many
light ones.)

Against the same table before the hp pass (2026-09-19), which is the useful
comparison: every round is about half again as long, and the pressure on
the line is two to five times what it was. Street · Hard used to clear all
ten levels for three lives across the night; the Park used to clear all ten
for none at all, which is what "the game is too easy" meant in a number.

The bands each tier has to land in:

| Tier | The reference must… |
|---|---|
| Easy | clear every level, and lose no more than one life on any |
| Medium | clear every SAFE level, and END every level inside 400 s. A hard road it may lose — that road is meant to be the one you think twice about |
| Hard | clear the first level, end every level inside 600 s, BE HURT (at least half the levels at depth 3 and deeper cost it a life or let one through) — **and still CLEAR half of them** |

**The Hard band went through a draft that did not work, and the reason is the
useful part.** It first asked the reference to LOSE half the deep levels.
Halloway Street came back 0 of 6 at every setting that was otherwise sane, and
pushing until it lost produced boards the reference only cleared by luck —
which is a board no person could clear either, since the reference does not
miss balls. What separates a hard board from an easy one for a PLAYER is
pressure on the line, and the reference feels that the same way anyone does:
it takes breaches and it loses lives. **So the instrument is damage, not
defeat.** Hard's three numbers were tuned against it and landed at
+2.6 / ×2.0 / ×0.5.

**And a one-sided claim is how a retune walks past the top of the range.**
The damage claim has no ceiling in it, so when the horde's hp went up in
2026-09-19 the tier went from clearing every level to losing eight of ten
with every band still green. A level the reference cannot clear is a level
nobody clears, and a tier of those is not a hard tier, it is a shut door —
so the band gained its other half: it must still clear half of them.

**What no test can tell you** is the difference between "very very difficult"
and "impossible". The gate for shipping Hard is still a person beating
Halloway Street on it.

### The reference that can miss, and the right ball for the board (2026-09-24)

The reference above never misses a ball, so it is blind to three things half
the ball and shield rows are priced in: pace, width, and the dark. The Ember
was the proof — four damage to everything, its whole price being pace, and it
measured as a third of the Standard's damage. So there is a second reference,
`sim/human.ts`, which plays the same catches with a person's limits
(`HUMAN`): it keeps its old plan for `reaction` (0.2 s) after the ball turns,
re-judges the landing every `replan` with an error that grows with the ball's
speed and the fall still to come, drags no faster than a `thumb` (24 u/s),
aims a little off, and on a dark board (a blackout's lamps, the murk) sees
the bounce later and the bodies worse — less so under a ball that throws more
light. Calibrated on whole nights on the Standard and the Cordon: Halloway
Street reaches dawn about three nights in four on Easy, two in ten on Medium,
never on Hard. **Reaction is the term pace pays in**; a large landing error
costs balls at any pace and teaches nothing about a row. `npm run levels --
--human` plays the table on it; its bands are stated for the autopilot, so
read its totals.

`npm run counters` is the instrument the stash is priced against: every
route level at every tier over several campaign seeds, played on every ball
row by the reference that can miss, each ball compared with the Standard ON
THE SAME BOARD (the board's luck cancels), cost = 5 × lives + bodies through
+ 15 for a board lost, grouped by what the preview SHOWS — the node type, the
mix (a third runners, four brutes, or neither), the crowd's size, whether it
streams, the lane, the dark, the road. `--patch` and `--set` sweep a row or
any CONFIG number without an edit, `--human` moves the reference's limits,
`--all` prints every group. The claim it holds each ball to: within 15 % of
the Standard overall, 25 % BETTER on some kind of board and 25 % worse on
another, both beyond two standard errors.

**A BOARD IS WHAT IT IS CALLED** (`board.lean`, `leansOf` in
`meta/board.ts`, 2026-09-24). The first pass found the table could not show a
right ball for a board, and the reason was the boards: a node's `favours`
only FILTERED the shapes, so a Nest was 30 % runners and a Brutes board 5 %
brutes, and runners carried the cost everywhere (per body, a walker costs the
Standard 0.05, a runner 0.47 and a brute 0.66 — a least-squares fit over 342
boards). Now the generator spends a SHARE of the budget on the favoured kind
BEFORE the shape spends the rest — `lean.node` per kind (a brute half of it,
a runner 0.55) and `lean.special` 0.3 for a special's own favours, the two
compounding on one kind and never more than 0.85 between them — and when the
body cap trims, the leaned kind is trimmed LAST. Over 40 seeds a Brutes board
is 52 % brute by cost (about ten brutes in fifty), a Nest under the blood moon
59 % runner, and a Horde, a Cache, a Shelter, a Start and a Dawn exactly what
they were. **NOTHING LEANS TO WALKERS**, and that is measured: a walker costs
one, so a walker-leaned Horde met the body cap and the trim then took its
runners and brutes — a Horde at threat 7 came out cheaper than one at threat 5,
the "more threat is more board" guardrail failed, and the Park's cap was
passed. A plain Horde is the horde as it comes, which is 84 % walkers already.

**AND A DARK BOARD IS THE DARK.** `npm run counters` groups a blackout or a
murk board as `the dark` and nothing else, because on the Street the dark IS
the Brutes hard road: until it was split out, the dark moved a ball's "small"
and "brutes" groups by thirty points a side.

**The right ball for the board, measured** (16 seeds, the reference that can
miss, cost against the Standard's 15.2 a board on the same board; * is beyond
two SE; six of nine rows PASS the instrument's claim):

| Ball | overall | better on | worse on | `good` |
|---|---|---|---|---|
| Ember | +7 % | brutes −42 %* | a Horde +25 %*, walkers +21 %* | brutes |
| Frost | −10 % | a lane with a hazard −32 to −52 %* (few boards), a Nest −23 %* | the dark +26 %* | runners |
| Bowling | −8 % | walkers −52 %*, streams −34 %*, a Horde −27 %* | a Nest +33 %*, the dark +28 %* | crowd |
| Lantern | ±0 | the dark −15 to −19 % | — | dark |
| Wildfire | −11 % | brutes −45 %* | nothing clearly | brutes |
| Arc | +6 % | a Nest −29 %* | brutes +41 %*, walkers +29 %* | runners |
| Void | −2 % | small boards −33 %* | the dark +32 %* | sparse |
| Comet | −3 % | small boards −29 %* | the dark +30 %* | sparse |
| Rift | −5 % | a wreck in the lane −35 %* (35 boards) | nothing clearly | — |

What moved to get there: the Ember's pace went back to the Standard's with its
drops at a quarter (a slowed Ember lost its brute edge — for the reference that
can miss, **pace is strength**, more contacts a second); the Frost chills to
0.35 of a body's pace and gained the one new verb, the SHATTER
(`chill.burst`: a body it puts down chills every body within 3 of it, because
a runner has one point and the hit that kills it can never chill it — so a
chill that only landed on survivors could never slow the pack a Nest brings);
the Bowling puts a WALKER down in one (`vs`) and is slow; the Arc's hops kill
a RUNNER and nothing heavier (`arc.vs`, over a hop that otherwise does no
damage), paid in drops at 0.35; the Wildfire's panic went 1.3 → 1.6 and its
drops to 0.6; the Lantern, the Void and the Comet took their light down (the
Lantern up to 3.6) so the dark is where two of them pay. Three rows do not
meet the whole claim, and they are said here rather than forced: **the
Lantern's ceiling is the dark itself** — even a ball of infinite light buys
19 % there, because the dark costs the reference lateness, not blindness;
**the Wildfire is worse on nothing** (every way of pricing it on a board kind
took its brute edge with it); and **the Rift has no board it is clearly right
for**, so its `good` is empty and the preview never marks it.

**`BallDef.good` is that table as a claim** (`brutes · runners · crowd ·
sparse · dark`), and `goodOn(ball, node, board)` in `meta/board.ts` is what
the preview reads: the dark for a blackout or the murk and nothing else; a
Brutes node is `brutes`, a Nest `runners`; a streaming board, or thirty
bodies or more with under a third of them runners and fewer than four brutes,
is `crowd`; under thirty is `sparse`. `test/counters.test.ts` holds it on a
fast probe — on the first sixteen boards `goodOn` marks for a ball, the ball
costs the reference less than the Standard does on the same boards (the
margins were Ember −28 %, Frost −34, Bowling −25, Lantern −15, Wildfire −70,
Arc −43, Void −55, Comet −28). The full measurement stays the instrument's.

## Bare hands — the first two boards (2026-09-24)

Every player begins with no shield: a catch 1.1 wide (half the Cordon), no
pips, a life for every body through. The Cordon is found at the first
SHELTER, which on the Street is the second board, so a new player's first
night is bare-handed for Start and the Shelter and never past them.
Measured on the reference that can miss (`scripts/levels.ts --paddle hands
--human`, Street Easy): at 0.9 wide it lost two of three lives on Start; at
1.1 it clears both boards with nothing lost, and the boards after — which a
player only meets bare-handed after a fall — cost 15 lives over the night
against the Cordon's handful, which is the point. A fall loses the shield
to the fallen; hands are what is left.

## Dread — the ladder past Hard (2026-09-24)

A place beaten on Hard opens rung one of DREAD, and a dawn at a rung opens
the next (`dreadOpen`, `Profile.dread`), five in all (`CONFIG.dread`):

| Rung | Name | What it adds | Cumulative with |
|---|---|---|---|
| 1 | Restless | ×1.12 every board's body budget | — |
| 2 | Hungry | ×0.92 every arrival gap | 1 |
| 3 | Heavy | +0.4 threat — heavier shapes, brutes earlier | 1–2 |
| 4 | Sleepless | ×1.1 budget | 1–3 |
| 5 | Swarming | ×0.92 gaps | 1–4 |

Each rung pays `dread.pay` (0.25) more of a night's own rate and `dread.score`
(0.15) more on every point, so a place's best is set high on the ladder. It
is Hard's alone — `nightFor` folds the threat into every node and `boardFor`
the budget and pace (`dreadOf`) — never a siege's, and the Relief never holds
a board with Dread on it.

**THE LADDER IS MEASURED** (`npm run levels -- --dread all --seeds 6`, the
perfect reference, since the bands are stated on it). The claim: over both
places together each rung costs more than the one under it, and the top
still clears half of what Hard itself clears in each place — a ladder a
player chooses, never a wall. Cost is 5 × lives + bodies through over 114
nights a rung:

| Rung | Street cost (cleared of 48) | Park cost (cleared of 66) | Both |
|---|---|---|---|
| 0 | 471 (42) | 1027 (36) | 1498 |
| 1 | 429 (42) | 1204 (32) | 1633 |
| 2 | 457 (39) | 1249 (28) | 1706 |
| 3 | 462 (43) | 1377 (23) | 1839 |
| 4 | 455 (39) | 1389 (22) | 1844 |
| 5 | 590 (36) | 1321 (22) | 1911 |

Three lessons. ONE SEED CANNOT READ A RUNG: the Street's own campaign seed
swung 52 → 122 → 107 → 110 → 108 down the first table, which is the crowd's
eight-lives-either-way noise over a few percent of rung, so the instrument
walks six campaign seeds and judges the climb over both places summed. THE
PARK'S HARD IS ITS OWN FLOOR: its Hard clears 36 of 66 before any rung, so
a top held to a flat half of its levels was a wall on a place that already
is one — the top is held to half of what Hard clears THERE. And the first
table (×1.2, ×0.85, +0.8, +0.6 and ×1.1, ×0.85 and ×1.15) climbed cleanly
and walled the Park's top at 16 of 66; a ladder players climb for pay has
to leave the last rung a road. `test/marks.test.ts` holds that every rung
folds at least as heavy as the last in every dial, and that the top costs
the autopilot more than the bottom on a probe.

## Specials — a row a level may name

| Special | The card's line | The picture | The one number of play |
|---|---|---|---|
| **Blood moon** | The moon is wrong tonight. They come heavier. | the `blood` sky cast | budget ×1.3, leans brute |
| **Blackout** | The lamps are out. The ball is the only light you have. | lamps at 12 % of the hour's | leans runner |
| **The murk** | The fog is down the lane. You see less of the road ahead. | the murk begins 0.9 past the ceiling rather than 1.2, and closes in 1.0 rather than 2.2 | pace ×0.85 |
| **Hard frost** | A cold snap. They are quick tonight. | the `frost` sky cast | pace ×0.8, leans runner |

- **Always on a road you chose** — a hard road, or Dawn. A test holds it.
- **The picture without limit, one number of play.** Never the paddle, the
  ball, the lives, the drops.
- **Said twice before it is played:** the node preview names it with a chip,
  and the board card says its line as the board opens.
- The two new renderer knobs are the same shape as the cast, and the murk's
  is bounded at both ends: `from` must stay clear of the SILL (at 0.4 the
  murk's leading edge and the one hard bright horizontal the game draws
  landed on each other and read as a single cut across the picture) and
  `from + depth` must not pass `spawn.at − jitter`, or a body appears before
  the curtain has closed instead of walking out of it. `test/sky.test.ts`
  holds every special to both — and to closing EARLIER than the place it is
  cast over, since a fog row that opened the lane up would be a bug the name
  could not catch. Measured live, the murk takes the visible road past the
  ceiling from 3.07 units to 1.75.
  `EncounterDef.lamps` scales the hour's lamp gain, applied BEFORE the cast so
  both agree about how dark it is — and the ground's pools, the sprite
  shadows, the mist and the balls' glow all follow, because every one of them
  reads `sky.lamps`. `EncounterDef.fog` overrides where the murk begins and
  how deep it closes, through `setMurk` in `render/fog.ts` — a module-level
  override rather than an argument, because `fogNear`, `fogFar` and `hazeAt`
  have to agree and one of them reading the place's numbers while another read
  the board's is the bug that shape cannot have.
- **The nightly random sky went with the daily.** `SkyVariant.weight` is gone;
  a clear night is clear.

## A siege — one board that never ends (2026-09-22)

The Illuminati is the free game, and a free game whose whole purpose is a
high score wants ONE board that goes on for ever and gets harder for ever.
That is a third kind of campaign beside the route: `CampaignDef` is
`RouteDef | SiegeDef`, a siege is `{ kind: 'siege' }` and nothing more, and
`nightFor` answers a night of one node (`siegeNode` — the instrument and
the tests build on the same one): type `siege`, no roads, its hour the
night's dusk, which a siege place with a sky of its own never reads. Everything that walks a route (`lengthOf`,
`clockOf`, the map, the itinerary) already answers sensibly for a tree of
one; what had to be built is the board.

**THE BOARD IS FED.** `siegeBoard(runSeed, node)` is an ordinary
`EncounterDef` carrying wave 0 and a `feed(k)` — a pure function of (seed,
k) that spends the k-th wave — AND THE SEED IS THE DAY'S: `newNight` seeds
a siege from `daySeed`, so the waves are the same for everyone today and
new tomorrow, like the kit (it was the campaign's seed for a day, one
board for ever, while three comments said otherwise — found in review).
`feed(k)`: threat `climb.base + climb.step × k` over the
place's, a shape drawn for that threat by the same `shapeFor` every level
uses (so the vocabulary is the game's, and the DELUGE — runners and brutes
only, weight 2, threat 14 up — is the one shape written for the top of the
climb), a body cap of `(wave.cap + wave.grow × k)`, every fifth wave a
SURGE (`surge.every`: budget × 1.2, rate × 1.3). The sim keeps its queue
as a RING over `board.maxTotal` slots now; `spawnDue` asks for the next
wave whenever pending plus queued falls under `feedAt`, and a fed board
never resolves as cleared — it ends when the run's lives do. Waves are
CHAINED IN TIME: each starts where the last one's final body entered
(`lastEnter`), so a small early wave never lands on top of the next.

**THE PACE IS SOLVED FROM A RATE.** A route's wave is a list of entry
times; a siege's is a budget and a RATE in bodies a second
(`rate.start + rate.per × k`, capped at `rate.max`, × the surge's), and the
pace is whatever spreads that wave's bodies over its span at that rate.
Three things this replaced, each measured on the instrument below: a feed
that counted only what was queued (five waves armed at t = 0, a wall at
wave 10); waves stacked from the board's own clock (the same wall, later);
and a shape's own density deciding the arrival (a dense shape at threat 12
is a wall whatever the budget). A rate is the one number that says how
hard a wave PRESSES, and the shape says what it is made of.

**WHAT CLIMBS.** The score multiplier: `baseMult × (1 + score.perWave × k)`
on the wave you are on, so a point at wave 25 is worth three at wave 0.
Every `rest.every` waves the shield's pips are relit (`rest`, a card and a
chime) — the one thing a siege gives back, because pips that never return
on a board that never ends is a clock, not a test. The HUD's hairline is
off (`Sim.endless`: there is no total to be a fraction of); `wave` cards say
the number from the second wave on.

**THE LAW** is `NIGHT.siege`: `climb { base 1, step 0.6 }`, `wave { cap 40,
grow 2 }`, `rate { start 0.5, per 0.06, max 4 }`, `surge { every 5, rate
1.3, budget 1.2 }`, `rest { every 5 }`, `score { perWave 0.08 }`, `feedAt
20`; and `pay.wave` (4 scrap a wave reached, the night's pay for a board
with no boards). Tunable, all of it, and none of it a tier: a siege is
played at Easy, and the difficulty is the wave.

**THE BAND, AND THE INSTRUMENT.** `npm run levels -- --siege` plays the
climb with the reference over several seeds (`--seeds`, `--patience` for
how long it may run) and prints the wave it was put down on, the seconds,
the kills, the bodies through and the wave each life went on; then PASS or
FAIL against `SIEGE_BAND`: the first 5 waves cost it nothing, it reaches
wave 12 every time, it never reaches wave 45. Measured: 22–32 over six
seeds on the street's set while it was tuned, and 24–29 (mean 26.3) on the
temple's own set. The reference cannot feel the kit — it plays every row
well — so the kit's rows are not in the band; a person is.

**THE DAY'S KIT** (`meta/kit.ts`). A siege does not ask what to take in:
`dailyKit(dayIndex())` draws a survivor, a ball and a shield from the whole
of the tables on a stream salted off the day's seed (`KIT_SALT`, so it is
not the dailies wearing a hat), the same three for everyone that day and
new at midnight. Two rows stay out: a HIDDEN row (the collection's secrets
are revealed by their feats, never a rota) and the Relief (a siege is never
cleared, so it would hand over every wave). The kit is handed to the RUN
and never written to what is owned — `newNight` passes it as the run's
rows, the sim copies them at the opening, and the profile's remembered
rows are the campaigns' (`equippedRows` is what a shelf calls equipped
while a siege waits). What the kit's rows DO is recorded against them like
any board's, so a feat a free player earns is theirs the day they unlock.
NO PERKS on a siege: the loadout shows the kit as value rows under
*Today's kit* and no draft is ever dealt.

**THE RECORD.** A siege is a SITTING, never a night: it is not written to
`zb.run` (there is nothing to come back to mid-wave), and leaving it is
giving it up. Its ending records `Profile.siege` — `{ day, best, wave,
runs }`, reset when the day moves on — and the all-time best in
`bests[place][tier]` like any campaign's. A board left with the app shut
mid-wave is a NOTE (`zb.siege`, `meta/siege.ts`: totals, score, wave, the
day) folded at the next boot as a run that ended where it stood, so a
closed tab is a score and never a lost one. `recordNight` skips the bands,
the deepest hour and the overrun-by-node chart for a siege, since none of
them mean anything on a board of one at one hour; boards, kills, breaches
and the row records count as they always did.

**THE ENDINGS.** One, the overrun, in a siege shape: *Score* with *Your
best today.* or *Your best ever.*, *Reached* (the wave), *Put down*, *Scrap
banked* (the waves' pay), and *The day* (today's best, runs today, best
ever). The pause sheet's *Leave for now* is *End the run* on a siege,
behind the same confirm, because there is no leaving for now — and
`Run.leave(sim)` FOLDS the open board before the pay, since one board is
the whole run: ended by hand it banked a score of zero for a day, while
the note the phone writes was right all along (found in review, and a
test holds both). A siege has ONE difficulty: `tierOpen` answers Easy
alone for it, it is never beaten, and `beatable()` is the count of pairs
there are to beat, which the Account and Collection pages read.

## What the profile keeps

```ts
full:    boolean;                                                        // the ONE purchase (2026-09-22): on the web, true
siege:   { day, best, wave, runs };                                      // today's record on the endless board (2026-09-22)
cleared: Partial<Record<SceneKind, number>>;                              // tiers beaten, a bitmask
bests:   Partial<Record<SceneKind, Partial<Record<Tier, number>>>>;       // best per campaign
held:    Partial<Record<SceneKind, Partial<Record<Tier, number>>>>;       // levels held by hand, by node id
place, tier;                                                             // the remembered choice
unlocks: { park: { after: 'street' } };                                  // the chain
```

`SAVE_VERSION` went 1 → 2. **The migration strands nobody:** a v1 dawn could
only be reached down Halloway Street, on the only difficulty there was, so a
player who ever saw morning has beaten Street Easy — which is exactly the
claim the chain needs to let them into the Park and into Medium. The hour
cards and the daily are dropped rather than guessed at, and the old watches
(kept by hour band) fall away on their own, because the Relief's unit is a
LEVEL now and there is nothing to migrate a band to.

`recordNight` returns `{ profile, opened }`. Only a dawn opens anything, and
only the first dawn on a given (place, tier): the bit is read before it is
set, so walking a campaign again opens nothing.

## What went

`meta/night.ts`'s `placeBand`, `spine`, `forkedDepths`, `skyFor`, the seed
streams and `tonight()`; `Night.day` and `Night.sky`. `meta/profile.ts`'s
`cards`, `cardsFor`, `daily`, `recordDaily`, `dailyOpen`, `bandsOf`, and
unlock-by-hour. `meta/run.ts`'s `practice`, `places`, `day`. `CONFIG`'s
`night.places`, `night.forks`, `night.threat.jitter`, `SceneDef.bands`,
`SkyVariant.weight`, and `ComingPlace.feat` (now `after`). `main.ts`'s
`freshSeed` and `startPractice`. The Practice screen and its row, Tonight's
daily section, the endings' "spent" wording, the map's gutter band, and the
stats page's two calendar rows. `ProfileStats.days` and `.firstDay` went with
them: a counter nothing can increment is the dead thing to delete.

**`?keep` stayed**, against the plan's removal list. It existed to work around
the daily-only keep rule, and the rule is gone — but `scripts/smoke.mjs` uses
it to prove a night comes back across a reload without ever writing over the
player's own, and that is worth one parameter.

## Where to look

- **`npm run levels`** — the whole game's difficulty on one screen. Start here.
  **`npm run levels -- --siege`** is the endless board's climb against its band
  (2026-09-22); the ordinary walk skips a siege, and so does `npm run economy`.
- **`npm run check`** — typecheck, the whole suite, build. (A count here would be wrong the next time anyone adds a test; the commits carry the numbers as facts of their day.)
- **`DISPLAY=:0 npm run shots`** — the new cases are `tonight` (a new
  player's ladder: the Park locked, Medium and Hard shut), `tonight-park`
  (the Park on Hard, every pip lit), `place-tiers`, `preview-hard`,
  `dawn` / `dawn-again` (the Opened list, and the same card with nothing left
  to open), and six `special-*` at both ends of their bands. The free game's
  are `free-tonight` / `free-collection` / `free-contracts` / `free-unlock` /
  `free-account` (booted `?free`), and the temple's `temple-night` (the ball
  test), `temple-siege` (grounded), `temple-wide`, `temple-entering` and
  `temple-fall` (2026-09-22). The old
  `practice` case went with the screen. Note the harness dies around ninety
  headed WebGL contexts in one run — "Execution context was destroyed", which
  is the machine and not a regression — so a full sweep may need `--only` for
  the tail.
- **`DISPLAY=:0 node scripts/smoke.mjs`** — the picker really moves the board
  behind Tonight's window, and the ladder holds on a fresh save.

## Open

- The economy's numbers — the hard road's 40 scrap, the repeat rate, whether a
  special should pay extra — are still on a Figma page this tooling cannot
  reach. All three are marked as placeholders.
- **The Park on Hard reaches `board.maxTotal` on four of its ten levels**, so
  past that point the threat buys a different COMPOSITION rather than more
  bodies. That is the shapes' band law showing up at the top of the range; it
  is not wrong, but it means the cap is the real dial up there.
- A phone check of Park Hard with the `f` readout. 600 bodies queued behind a
  pool of 96 is the heaviest board the game will ever draw, and posing is CPU.
- A person beating Halloway Street on Hard.
- Whether a beaten campaign should re-roll its boards (D2's alternative). Ask
  after it has been played for a week.
- **The siege has no field to rank against.** The daily record is local
  (`Profile.siege`); a leaderboard is what makes a daily score a contest,
  and it needs the server W16 has always needed. The kit and the board are
  already the same for everyone that day, so the day it arrives nothing
  about the run changes.
- **The purchase is a seam, not a store** (`app/store.ts`): a phone build
  needs the SDK behind it, and `Profile.full` stays a cached answer that a
  restore can re-ask.
- The Illuminati has no contracts of its own yet, and `npm run economy`
  models no siege player — the free side pays scrap it cannot spend, which
  is the design, but nobody has measured what a free week banks.
- A person on the siege's climb. The band (put down between 12 and 45) is
  the reference's; what a thumb reaches, and whether the wave-25 deluge is
  a wall or a peak, is a playtest.
- A phone check of the temple with the `f` readout: two draws of points,
  and nothing else the street does not already draw.
- The three coming places' trees. Each is a `scenes` row plus a `campaigns`
  row when it lands; the Car Park is still next and still two props.
