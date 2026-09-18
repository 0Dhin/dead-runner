# The night — the run, the places, and what survives them

`docs/brief.md` covers one board. This covers everything above it: the route a
player walks between dusk and dawn, what a night gives that outlives it, and
the table a place is. It is the v3 designs (Figma ▸ *v3 — Apple-informed*,
sections 8–10) written down, plus the decisions taken to make them buildable.

## Three layers, and each may only change its own thing

| Layer | What it is | What it may change | Where it lives |
|---|---|---|---|
| **A place** | the set: the ground, the light, the murk, what stands beside the lane, and what the horde walks out of | the picture, always and as much as it likes — and at most **ONE rule of the lane** | `CONFIG.scenes` — one row. Adding a place is adding a row |
| **A board** | the encounter: which bodies, how many, in which waves, opening at which hour | the threat, and nothing else. **A board is where difficulty lives** | `CONFIG.run.encounters` — already a table |
| **A night** | the route: seven boards, the places they sit in, and where the branches are | nothing of its own. It only arranges the other two | the daily seed. Deterministic, so everyone walks the same route |

### The one-rule budget

A place may change the picture without limit and exactly **one** rule of the
lane. Never the paddle, never the ball, never the player.

- **Legal:** a barricade missing on one side · a pillar the ball can strike
  mid-lane · a parapet that stops anything being lost wide · a murk that
  closes two units earlier.
- **Illegal:** a wider paddle, a faster ball, an extra life, better drops,
  more scrap.

The reason is the one the paddles follow (`CONFIG.paddles`, every row a
sidegrade): a place must change the **skill being tested**, not the player's
strength. And because the route is
seeded, a place can be hard without ever being unfair — everyone gets it on
the same night.

**What a place is not:** not a difficulty tier (the threat is the board's
job — a hard night in the Park and an easy one are both possible); not a level
select (the night picks the route from the seed; choosing a place happens only
in Practice, which is not scored); not something you buy (scrap buys rows in
the collection, places are earned by surviving); and **not a new renderer** —
if a place needs new code rather than a new row, it is the wrong place, so cut
it or find the row.

## The launch set — five places, one shipped

| Place | Unlocks at | The one rule | New props | Hours |
|---|---|---|---|---|
| **Halloway Street** | from the start | none. It is the baseline every board is tuned against, and the only place a new player sees | shipped | 22:00–08:00 |
| **The Car Park** | reach 03:00 | two pillars stand IN the lane: the ball can come back off-axis, so a safe return is no longer a straight one | pillar, strip light (2 — cars and walls already exist) | any |
| **The Park** | reach 01:00 | **built 2026-09-18.** The terrace drops on the left: a ball down the steps by the shield costs the rally, not a life, and a body shoved into the edging above goes over. Open ground brings the horde as a crowd — three times the street's, ninety on the board at once, arriving over a longer time — and the tide streams a hundred and more through | railing, balustrade, edging, steps, retaining wall, lantern, oak, poplar, bare tree, treeline tree, hedge, bandstand, fountain, flowerbed, gate, obelisk, swings, slide, roundabout, kiosk, tuft, leaves, tent, cot, noticeboard (25) — all boxes | 23:00–05:00 |
| **The Underpass** | clear a Nest | the murk closes two units earlier — you see less road ahead, so the telegraph arrives later | tile grain, conduit (2) | any |
| **The Rooftop** | survive to morning | a low parapet all round: nothing is ever lost wide. In exchange the horde arrives from TWO edges | none — vent, tank, hatch and skylight are already in `PropKind` | 04:00–08:00 |

**A place unlocks by hour survived, never by scrap.** Until a place is
unlocked the route never enters it, so a new player's nights are all street. A
place is a feat, like a finish — which keeps scrap meaning "a choice" and
makes the map itself the record of how deep you have got.

**The Park was built first (2026-09-18)**, ahead of the plan's order, and it
proved the row claim the hard way: twenty-five props, one rule, and NO new
renderer — the drop is a row of the hazard vocabulary the street already
had (`SceneDef.lane`, merged onto every board by the generator), the sunken
garden is a ground height per side, the tide is a flag on a shape, and how
much horde a place brings is two numbers on its row (`SceneDef.horde`).
What it cost that was not a row: the live and corpse pools tripled to 96,
the sim learned to QUEUE a board past the live pool, and the reference
player learned that an open wall is open. A crowd fed as fast as it is put
down is a short round however big it is, so a place also sets the PACE its
waves arrive at (`horde.pace`) — the park's rounds run 70–130 seconds and
past 170 on the tide. A far crowd of silhouettes beside
the lane was built and cut the same day: a crowd is bodies on the board.

**The one rule, as measured.** The design said "no barricade on the left: the
ball can be lost wide". Built as a three-unit hole mid-lane it cost the
reference player 1.4 to 2 balls a board against none on the street — a
night-ender, since lives are the night's — and took a body every ten boards.
Moved to a short flight of steps beside the shield it still cost a ball a
board, every one a ricochet coming down that nobody could have played and
not one a serve. So the price changed, not the hole: a ball down the steps
costs THE RALLY and the respawn, never a life, and the horde does not wait;
and the long edging above the steps is where the upside lives — a body
whose centre crosses it, or one within reach shoved toward it, goes over
(half its score, no drop). Water was designed for the open side and
declined: a drop reads from this camera as a lip, a dark garden below, and a
body going over.

**The Car Park is next**: two props, no new systems.

Two to watch. **The Rooftop** is the only place whose one rule is generous
(nothing is lost wide), so its board must carry the cost — two entry edges —
or it becomes the place everyone routes through; check its clear rate before
it ships. **The Underpass** has no sky, and the sky clock IS the run
structure: it needs the hour shown another way (the strip light warms toward
dawn) and the map still shows the clock. Never remove the clock, only move it.

## What a place is made of

The anatomy is the `CONFIG.scenes` row. Only one field costs real art.

| Field | What it sets | Cost |
|---|---|---|
| `card` | the name, and the line shown when a board opens somewhere new. This is also the collection entry — write it once | copy only |
| `grain` | the ground: tile period, slow mottling, per-texel grit, hue tint, flecks, grout lines and how dark they cut | numbers. A new ground is a new grain row, not a texture |
| `light` | lamp colour and reach, the key and fill, and how many REAL point lights the scene may spend | numbers. The pool of light is free; the light is not |
| `fog` | where the murk begins past the ball's ceiling, how deep it closes, how hard | numbers. The Underpass's one rule is nothing but these three |
| `dress` | the rules the dresser runs in order — place, repeat, line, scatter, cluster, facade — each seeded by the encounter | numbers plus a prop list. Same seed, same dressing; two boards in one place never look identical |
| `props` | the box lists every prop is built from | **the only real art cost.** A place that reuses the street's props costs nothing but numbers |
| `entry` | what the horde walks out of, and from how far beyond the ceiling | numbers. Bodies must never pop into existence on screen |
| `lane` | THE ONE RULE, as a row of the board's hazard vocabulary — a gap, a trip — merged onto every board played here (`meta/board.ts`, 2026-09-18) | numbers, plus the line W6 says it with. The sim never learns the place's name |
| `horde` | how much horde the place brings: a multiplier on every board's budget, a cap on the board at once under the live pool, and the pace its waves arrive at (2026-09-18) | three numbers. The clear rate is measured against the reference |
| `ground.drop` | a flank that sits BELOW the road — the park's sunken garden (2026-09-18) | one number; everything on the flanks asks `groundHeightAt` |

Three tests every place has to pass, and they are the same three the paddle
finishes had to pass:

- **The ball test.** The cream ball must be the brightest object on screen at
  every hour the place can open at. The morning Rooftop and the lit Car Park
  are the two that will fail this first; the fix is always to darken the
  ground, never to brighten the ball.
- **The hour test.** Every place must be captured at both ends of its band
  before it ships. A place that only works at midnight is not finished.
- **The murk test.** Nothing in play may ever be fogged. This is a fairness
  rule, not a look: you must see what you are hitting. The Underpass closes
  the murk earlier and still may not fog the lane.

## The night itself

Seven boards between 22:00 and dawn, laid out as a branching map. The sky
clock runs across the top as a hairline progress with dawn marked on it; the
gutter carries a **place band** naming the stretch of night each run of boards
sits in, and the tint marks where the route crosses into a new place. That
band costs one label per transition and it is the only thing on the map that
says a night is a journey rather than seven boards in a row.

Node types, which are the `Node` component's variants: **Start · Horde ·
Brutes · Cache · Shelter · Nest · Dawn.** Tapping a road opens the node
preview — the place as a capture, the horde line and threat pips, what it
pays, and the road not taken, because showing the other road is what makes
routing a decision.

**Where the seven boards come from (decided 2026-09-14, built 2026-09-15):**
generated from a threat number, not hand-authored. A small table of wave
*shapes* scaled by threat, so the route can pick freely and "a board is where
difficulty lives" stays a table rather than twenty-one rows to retune. The
three boards in `CONFIG.run.calibration` are the shapes' calibration cases,
and the autopilot clear-time test now runs at every threat a night uses.

What building it added to the model:

- **Every node is a board.** A Cache, a Shelter and a Nest are played, not
  walked through; the type changes what the node PAYS and how its threat
  sits, never whether there is a board. That is what keeps the night seven
  boards and difficulty in the board's hands.
- **A shape is allowed in a threat BAND, not just above a floor.** The body
  cap is 28, so a walker-heavy arrangement saturates: at threat 5 it spends
  its whole budget and at threat 7 it is trimmed back to the same 28 bodies,
  and the board is no harder, only longer. Cheap arrangements have to bow
  out, or the difficulty dial turns into a queue.
- **A fork's two roads are always different kinds of thing.** Each node type
  names what it may be offered `against` — pressure against pay — because a
  fork of two hordes is not a decision, and W6's whole job is showing the
  road not taken.

**The street fights back (2026-09-16):** a generated board may also carry
HAZARDS — `CONFIG.board.layouts`, the shapes' law applied to what stands
still. A layout is a threat band, a weight and what it puts in the lane: a
wreck or dumpsters the ball rebounds off and the horde streams around
(circles), a barrier across half the street with the paddle's own
no-deadlock slide (a bar), or — rare, deep-night, weight 1 — a FAILING
CORDON: a boarded stretch of wall that loses a plank to every ball hit
inside its span, and once open loses the ball exactly as the bottom does.
The player can refuse to feed it, which is what makes it a skill test
rather than an ambush. `clear` at weight 10 keeps hazards occasional,
nothing spawns one before threat 2.2, the calibration boards never carry
one, and a gap's own threat is REBATED off the body budget, so a gap board
walks in lighter — the hole is danger already paid for. Every hazard is
said on W6's preview before it is walked into (`hazardLine`; a gap wears the
*Weak* danger chip and shows as a plywood patch between two blinking
warning lamps), because a hole the ball dies through has to be a choice,
never an ambush. The deepest boards may also draw the FLOOD — walkers and
runners at half everyone's arrival gaps, the 28-body cap reached fast —
so the small hours read as a crowd, not a queue.
- **The shield carries across boards** and only a Shelter gives pips back.
  That is what a Shelter is FOR; refilling at every board made it a node type
  with nothing to do.
- **The ledger has one owner at a time.** The run owns lives, score and
  shield between boards and the sim owns them while one is played — see
  `docs/architecture.md`. There is no `Sim.next()` any more: which board
  follows which is the night's business.

### Between boards

- **Take one.** A draft of three perks, each card carrying a Small Tinted
  *Take*; there is deliberately no Filled button, because there is no default
  choice. *Skip* is Gray and banks scrap. **Perks vanish at dawn; scrap does
  not** — that sentence is the whole economy in six words. *(Built 2026-09-15.
  A perk is a row that writes into a bag of six floats the sim applies and
  cannot name — `CONFIG.perks`, and `docs/architecture.md` for the join. The
  draft is stable for (run, node), so leaving the screen is not a reroll.)*

  **Tiers, and the footprint (2026-09-16).** A perk names a TIER — Common ·
  Scarce · Prized — and the draft deals by it, 6:3:1, weighted without
  replacement and still seeded per (run, node): a prized row is the same
  rare sight for everyone on the same night. On screen a tier is a chip and
  a tone (Scarce violet, Prized gold; a common carries no label), never a
  border or a bigger card. Rarity lives on perks ONLY — a shield or a ball
  is a sidegrade by law, and a rarity frame on one would promise power the
  table does not hold; perks are the game's one strength axis, which is
  what makes a rarer tier honest there. A row also names its FOOTPRINT —
  Shield, Ball or Night, the surface you watch it work on — drawn as a
  glyph (teal shield, white ball, violet diamond) that leads every card,
  tile and sheet that names a perk. The rule under the pool: EVERY ROW MUST
  LAND ON SOMETHING DRAWN — a wider bar, a harder shove, a canister on the
  pack — because a perk the player cannot see working is a number they
  forget they took.
- **The find.** The one permanent moment in a run, so the one moment with a
  flourish. An item enters your pool for good; a duplicate pays scrap instead.
  Then you choose a drop to carry into the next board. *(Built 2026-09-15 —
  the halo, the pay-out and the drop; and the permanent ITEM the same day
  the paddles landed: a find hands over a paddle row marked `find` that the
  player does not own (`Run.find`, stable for the node like the draft;
  `keepFind` writes it into the profile), and once there is nothing left to
  find it is the duplicate case, which pays scrap. The drop FALLS at the
  next board's opening rather than being applied on the paddle: a multi-ball
  applied at serve would launch the ball before the player had touched it.
  The picker draws each drop AS ITSELF — the silhouette its row cuts in the
  street (`CONFIG.drops.kinds`): the cluster, the lance, the canister — so
  the card teaches the shape before the board shows it.)*
- **Overrun.** The night you lose. What you KEEP is listed before what you
  lost, and once the day's attempt is spent the button reads *Walk it again*
  — the scored attempt is spent, the night is not. Every ending spends it: a
  dawn, an overrun, and giving the night up alike.
- **Leaving for now (2026-09-17).** Not an ending. From the pause sheet or
  the map the night is kept exactly where it is — the board paused under
  the tabs, the run written down — and Tonight's hero card becomes
  *Continue*, saying where it stands. It survives closing the tab: a board
  in progress is saved as the ledger it opened with plus every input since,
  and is rebuilt from them tick for tick (`docs/architecture.md`). The
  night spends ITS OWN day's attempt when it ends, however many days later
  that is; today's stays open behind it, but Play is not offered while a
  night waits — one run at a time, and practice is shown disabled until it
  is finished or given up. *Give up the night* is the old Leave, behind the
  game's one confirm: scrap kept, score and perks gone, the attempt spent.
  Between boards the loadout is a row on the map, and the shelves equip
  onto the waiting night: a row swapped mid-night is the NEXT board's, and
  since every row is a sidegrade it changes the skill tested, never the
  strength.

## What outlives a night

| | What it is | Earned by |
|---|---|---|
| **Scrap** | the currency. Buys rows in the collection, never power | skipping a draft, duplicate finds, banking on a loss. *(Built 2026-09-15 — `Profile.scrap`, and `spend` never lets it go on credit.)* |
| **Finds** | balls, paddles, perks entering your permanent pool | surviving the board that holds them. *(Built: the Net and the Frost are `find` rows, one pool across both tables.)* |
| **Balls** | `CONFIG.balls` — five rows, every one a SIDEGRADE like a paddle: a different skill tested (pace, control, momentum), never a stronger player | a scrap price (Ember 400, Bowling 600), a find on the road (Frost), or a feat off a counter the profile keeps (the Lantern, hidden until three dawns). The Standard is open from the start |
| **Paddles** | `CONFIG.paddles` — five rows, every one a SIDEGRADE: a different skill tested, never a stronger player | a feat off a counter the profile keeps (The Barrier: 150 put down; The Blade: reach 03:00), a find on the road (The Net), or a scrap price (The Ram, 240 — a placeholder until the economy page lands). The Cordon is open from the start |
| **Survivors** | `CONFIG.survivors` — who stands behind the shield. THREE ROWS (2026-09-18), every one a SIDEGRADE like a shield or a ball: a different way to hold the line, never a stronger player. The Sentry brings nerve alone; the Keeper DIVES for a ball about to miss the shield's edge when the thumb is already moving hard toward it, and is down for half a second after with the line open (a sim verb, `SurvivorDef.dive`); the Relief takes the watch you have already stood — on a board whose place and hour you have cleared by hand it plays itself (the reference player) and BANKS NOTHING (no score, no finds, no draft), and hands over any other; your thumb outranks it. A row is also its model: build, kit, morph and motion tics the rig dresses | the same `Earned` shape as a ball or a shield: the Sentry open from the start, the Keeper a find on the road, the Relief hidden until one dawn by hand |
| **A record per row** | `meta/record.ts` — what each ball and shield has done on the boards it was held on, what each survivor has done on their nights, how many nights each perk was held to the end. The item pages read it; a future feat on a row can be written against it, the way a contract is written against the profile's counters | play. Tallied per BOARD off the row the board was held on, because a night can swap rows between boards |
| **Hour cards** | per place, per hour band — the collection's progress pips | playing a place in that band. *(Built: three bands (`CONFIG.night.bands`) as a bitmask per place, so W19's row of three is a lookup.)* |
| **Places** | the five above | hours survived, never scrap. *(Built: `CONFIG.unlocks` is a row per place against `deepest` / `nests` / `dawns`; a place with no row is open from the start. P8 fills it as the places land.)* |
| **Contracts** | Reminders-style tasks that pay in scrap; one always steers at the collection, which is a contract selling the collection — the healthiest kind of ad | play |
| **The daily** | everyone walks the same seeded route and is scored against the field | one scored attempt a day — spent when the night ENDS, and scored to the day the night began, so a night left for now on the 15th and finished on the 16th spends the 15th |
| **Practice** | any unlocked place, any hour band it can open at, on demand. **Pays zero** — zero scrap, zero finds, zero hour cards | unlocking a place |

Practice paying nothing is load-bearing: it keeps the collection fillable only
by real nights and keeps the daily a fair contest. What it gives instead is
what a skill player actually wants — the Park at 04:00 until the left side
stops costing you balls. A band a place cannot open at is shown and disabled,
never hidden, so the player learns the place's shape.

## Open

The economy's numbers — scrap prices, find rates, the perk pool's thirty rows,
contract pay — are on a Figma page this tooling cannot reach. Everything above
is the model; the numbers land in `src/config.ts` when that page does. The
four that could not wait are placeholders in `CONFIG.night.pay` (a skipped
draft 30, a duplicate find 45, an overrun 15 a board survived, a shelter 2
pips) and should be the first thing that page replaces.

Both of P4's open questions are answered: a carried drop falls at the next
board's opening, and the map chooses the road. The permanent half of a find
is answered too, now that the paddle rows are items worth finding.

**The economy's one open hole (2026-09-15).** The daily is one SCORED attempt
a day, but a replayed night still folds its scrap into the profile, so scrap
can be farmed by replaying a night you already know. The fix is one of three —
pay scrap only on the scored attempt, decay it on repeats, or let Practice's
"pays zero" rule cover a repeat of the same seed — and all three are economy
NUMBERS, which are on the Figma page this tooling cannot reach. Noted here
rather than guessed at.
