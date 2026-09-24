# The night — the run, the places, and what survives them

`docs/brief.md` covers one board. This covers everything above it: the route a
player walks between dusk and dawn, what a night gives that outlives it, and
the table a place is. It is the v3 designs (Figma ▸ *v3 — Apple-informed*,
sections 8–10) written down, plus the decisions taken to make them buildable.

> **THE ROGUELIKE (2026-09-24)** — a ball spent from a pack, the fallen, the
> walk, the trader, Dread and the wardrobe — is `docs/brief.md`'s *The
> roguelike* row and CLAUDE.md's *A ball is a thing spent*; what here
> contradicts them is older.
>
> **The ROUTE half of this page was replaced on 2026-09-18.** A night was the
> DATE's — a seeded route through whatever places were unlocked, one scored
> attempt a day — and that is what made the levels feel mixed up. A place is a
> CAMPAIGN now: its levels in a table, the same every time, at one of
> three difficulties, and you beat one place to open the next. **`docs/levels.md`
> is the authority on the route, the difficulties, the hard road, the specials
> and what opens what.** What is still true here, and still where it is
> written down, is what a PLACE and a BOARD are — the two layers underneath.

## Three layers, and each may only change its own thing

| Layer | What it is | What it may change | Where it lives |
|---|---|---|---|
| **A place** | the set: the ground, the light, the murk, what stands beside the lane, and what the horde walks out of | the picture, always and as much as it likes — and at most **ONE rule of the lane** | `CONFIG.scenes` — one row. Adding a place is adding a row |
| **A board** | the encounter: which bodies, how many, in which waves, opening at which hour | the threat, and nothing else. **A board is where difficulty lives** | `CONFIG.run.encounters` — already a table |
| **A night** | the route: the levels of ONE place — six on the Street, eight in the Park — and where the branches are | nothing of its own. It only arranges the other two | `CONFIG.campaigns[place]` — a table (docs/levels.md). Deterministic, so a level can be learned |

### The one-rule budget

A place may change the picture without limit and exactly **one** rule of the
lane. Never the paddle, never the ball, never the player.

- **Legal:** a barricade missing on one side · a pillar the ball can strike
  mid-lane · a parapet that stops anything being lost wide · a murk that
  closes earlier and harder.
- **Illegal:** a wider paddle, a faster ball, an extra life, better drops,
  more scrap.

The reason is the one the paddles follow (`CONFIG.paddles`, every row a
sidegrade): a place must change the **skill being tested**, not the player's
strength. And because the route is
seeded, a place can be hard without ever being unfair — everyone gets it on
the same night.

**What a place is not:** not a difficulty tier (the threat is the board's job
— the same place is played at Easy, Medium and Hard, and it is the BOARD that
changes); not something you buy (scrap buys rows in the collection, places are
earned by beating the place before them); and **not a new renderer** — if a
place needs new code rather than a new row, it is the wrong place, so cut it
or find the row. It *is* a level select, since 2026-09-18: choosing where to
play is what Tonight is for.

**A place may be a SIEGE (2026-09-22).** A campaign is a ROUTE (`kind:
'route'`, the tree above) or a SIEGE (`kind: 'siege'`): one node, one board
that never ends, fed a wave at a time, the day's for everyone, its clock
standing still under a sky of its own. The Illuminati
is the first, and it is the free game. It obeys the three-layer law
exactly: the picture is the place's, the threat is the WAVE's (it climbs
without end, which is the whole of its difficulty — a siege has no tiers
that mean anything, and Easy is the one it is played at), and the one rule
of the lane is a hazard row like any other, the void on both edges.
`docs/levels.md` has the engine, the band it is held to, the day's kit and
what the profile keeps of it.

## The launch set — five places, one shipped

| Place | Opens by | The one rule | New props | Hours |
|---|---|---|---|---|
| **The Illuminati** | from the start — the FREE game, and the home every new player lands on | the void on both sides: a trip at both edges and no gap, so the ball never leaves and a body shoved against the balustrade goes over. **Built 2026-09-22**, a SIEGE — one board that never ends, the day's board and the day's kit under a sky of its own, a daily record. Eight props of its own: the ledge and the flat margin, the balustrade's rail, the two pillars (the sun's globe and the moon's, both lit), the colonnade's column, the torchère, the pedimented door; and past the edges, not dressed but drawn (`render/beyond.ts`), the world coming apart: a Penrose terrace dissolving into cyan outlines, a half-rendered colonnade with Platonic capitals and Penrose's triangle on the pair by the porch, Metatron's Cube and the grid far below | 8 | one hour, 00:00, and the clock does not run |
| **Halloway Street** | from the start | none. It is the baseline every board is tuned against, and the only place a new player sees | shipped | 22:00–08:00 |
| **The Car Park** | beating the Park on Easy | two pillars stand IN the lane: the ball can come back off-axis, so a safe return is no longer a straight one | pillar, strip light (2 — cars and walls already exist) | any |
| **The Park** | beating Halloway Street on Easy | **built 2026-09-18.** The terrace drops on the left: a ball down the steps by the shield costs the rally, not a life, and a body shoved into the edging above goes over. Open ground brings the horde as a crowd — three times the street's, ninety on the board at once, arriving over a longer time — and the tide streams a hundred and more through | railing, balustrade, edging, steps, retaining wall, lantern, oak, poplar, bare tree, treeline tree, bush, hedge, bandstand, fountain, flowerbed, gate, obelisk, tuft, leaves, tent, cot, noticeboard (22 of its own, plus the street's bench, bin, kerb, barricade and floodlight) — all boxes | 23:00–05:00 |
| **The Underpass** | beating the Car Park on Easy | the murk closes earlier — you see less road ahead, so the telegraph arrives later. **Its rule was built ahead of the place (2026-09-18)** as the `fog` special: measured live, it takes the visible road past the ceiling from 3.07 units to 1.75 | tile grain, conduit (2) | any |
| **The Rooftop** | beating the Underpass on Easy | a low parapet all round: nothing is ever lost wide. In exchange the horde arrives from TWO edges | none — vent, tank, hatch and skylight are already in `PropKind` | 04:00–08:00 |

**A place opens by BEATING THE ONE BEFORE IT, on Easy, never by scrap**
(2026-09-18; `CONFIG.unlocks` is `{ after }`, a chain). It unlocked by hour
survived until then, which was the right shape while the route was seeded and
a place was a stretch of somebody else's night; with a campaign the ladder can
be the thing itself. Beating a place on Easy opens two things at once — the
next place, and this place's Medium — which keeps scrap meaning "a choice" and
makes the map a ladder whose next rung you can see.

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
| the campaign | its levels and its own clock (`CONFIG.campaigns`, docs/levels.md) — how many, which types, where the forks are, which road is the hard one, and which levels carry a special | a table row |
| `grain` | the ground: tile period, slow mottling, per-texel grit, hue tint, flecks, grout lines and how dark they cut | numbers. A new ground is a new grain row, not a texture |
| `light` | lamp colour and reach, the key and fill, and how many REAL point lights the scene may spend | numbers. The pool of light is free; the light is not |
| `fog` | where the murk begins past the ball's ceiling, how deep it closes, how hard | numbers. The Underpass's one rule is nothing but these three |
| `dress` | the rules the dresser runs in order — place, repeat, line, scatter, cluster, facade — each seeded by the encounter | numbers plus a prop list. Same seed, same dressing; two boards in one place never look identical |
| `props` | the box lists every prop is built from | **the only real art cost.** A place that reuses the street's props costs nothing but numbers |
| `entry` | what the horde walks out of, and from how far beyond the ceiling | numbers. Bodies must never pop into existence on screen |
| `lane` | THE ONE RULE, as a row of the board's hazard vocabulary — a gap, a trip — merged onto every board played here (`meta/board.ts`, 2026-09-18) | numbers, plus the line W6 says it with. The sim never learns the place's name |
| `bands` | GONE (2026-09-18). A place said which hour bands it could open at, and the seeded route was fixed up afterwards to honour it; a campaign names its own `from` and `span` and there is nothing to fix up | — |
| `horde` | how much horde the place brings: a multiplier on every board's budget, a cap on the board at once under the live pool, and the pace its waves arrive at (2026-09-18) | three numbers. The clear rate is measured against the reference |
| `ground.drop` | a flank that sits BELOW the road — the park's sunken garden (2026-09-18); `sides: 'both'` drops the right flank too, and `void` says THE FLANKS ARE NOTHING: the pavements are not drawn at all, so the platform stands in whatever the sky is — the temple's stars (2026-09-22) | numbers and a flag; everything on the flanks asks `groundHeightAt` |
| `sky` | A PLACE'S OWN DAY (2026-09-22): its own frames and its own rate, in place of `CONFIG.sky`'s — for a place whose clock does not run. The Illuminati's is one frame at rate 0, a cold moon over nothing | numbers. The dawn's air, the birds and the sweep to morning never come, because the hour never moves |
| `stars` | THE SKY of a place in space (`render.stars`, `render/stars.ts`): a shell of points laid out from the camera — the stars and their band, a nebula, a ringed planet, meteors — and the backdrop gone while they are on | one flag |
| `lamp.fire` | the place's lamps are FIRES (2026-09-22): the lightmap's flickering group breathes as a fire rather than stuttering as a dying lamp, and a real fire (`PropGlow.mode: 'fire'`) burns with the fire rows of `vfx` from the set's own sprite pool | one flag, and `SET.torch` |
| `lane.trip.wall` | `'both'` (2026-09-22): the trip on both edges at once — the Illuminati's one rule, which is the Park's edging on both sides and no steps | in the `lane` row |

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

Seven boards between the place's dusk and its dawn, laid out as a branching
map. **Where they come from changed on 2026-09-18** — they are a place's
CAMPAIGN table now, not a seeded draw, and `docs/levels.md` is where that
lives. The shape is unchanged and the reasons below still hold.

The sky clock runs across the top as a hairline progress with dawn marked on
it, stated against the PLACE's own clock (the Park runs 23:00 to 05:00, the
Street 22:00 to 08:00). The gutter's place band is gone with the seeded
route: a night is one place now, and the nav bar names it — *Halloway Street ·
Medium*.

Node types, which are the `Node` component's variants: **Start · Horde ·
Brutes · Cache · Shelter · Nest · Dawn.** Tapping a road opens the node
preview — the place as a capture, the horde line and threat pips, what it
pays, and the road not taken, because showing the other road is what makes
routing a decision.

**THE SHAPE IS A LAYERED DAG**, layers of one or two, every node of a layer
leading to every node of the next. Some layers fork, and a fork rejoins at the
layer after it. That single constraint is why "every route is the whole night"
and "every route reaches Dawn" are facts about the shape rather than
properties a table has to be careful enough to have: there is no dead end to
author and none to test for. It also gives the preview the ONE road not taken
it wants to show beside the road taken. **HOW DEEP, AND WHERE THE FORKS FALL,
IS THE PLACE'S** (2026-09-20): the Street is six boards with two forks, the
Park eight with three, and no two places may share a length or a silhouette
(docs/levels.md).

**AND A FORK IS A DIAMOND** — it opens from one node and closes into one, so
the wide layers are every other layer. This began as a drawing complaint and
turned out to be a modelling one: a wide layer leading to a wide layer is
all-to-all, which is four roads that CROSS, and no amount of curve-fitting
fixes it because the crossing is in the GRAPH. It was enforced by generating
the wide layers every other layer; it is a claim about the TABLE now, and
`test/night.test.ts` holds every campaign to it.

**ONE ROAD IS CONSIDERABLY HARDER** (2026-09-18, the user's ask): at a fork
the second road carries +2 threat on top of its node type's own bias — more
than a Nest's spike — and pays 1.5× on every point the board scores plus 40
scrap for clearing it. What it PAYS otherwise is the node type's, so a hard
road needs no new screen. The map rings it in the game's danger red, names it,
and dashes the road into it; the preview leads with what it costs beside what
it pays. A fork where both roads cost the same is a tap, not a decision.

What building the route taught, and all of it survived the change:

- **Every node is a board.** A Cache, a Shelter and a Nest are played, not
  walked through; the type changes what the node PAYS and how its threat
  sits, never whether there is a board. That is what keeps a night the
  length its place says and difficulty in the board's hands.
- **A shape is allowed in a threat BAND, not just above a floor.** A
  walker-heavy arrangement saturates against the body cap: at one threat it
  spends its whole budget and at a higher one it is trimmed back to the same
  bodies, and the board is no harder, only longer. Cheap arrangements have to
  bow out, or the difficulty dial turns into a queue. *(This is also why
  Hard STREAMS — past the live pool the cap is `board.maxTotal`, so a bigger
  budget buys more bodies over more time rather than the same crowd again.)*
- **A fork's two roads are always different kinds of thing.** Each node type
  names what it may be offered `against` — pressure against pay — because a
  fork of two hordes is not a decision. A hand-written campaign is held to
  that rule by a test.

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
said on the preview before it is walked into (`hazardLine`; a gap wears the
*Weak* danger chip and shows as a plywood patch between two blinking
warning lamps), because a hole the ball dies through has to be a choice,
never an ambush. THE WRECK STILL HAS AN ALARM (2026-09-22): a ball on it
sets it wailing for 3.5 s (not again for 12 after), and every body within
earshot that has not committed walks to the noise — a trade the reference
player measured as a trade, not a gift (docs/architecture.md). The deepest boards may also draw the FLOOD — walkers and
runners at half everyone's arrival gaps, the body cap reached fast — so the
small hours read as a crowd, not a queue.

- **The shield carries across boards** and only a Shelter gives pips back.
  That is what a Shelter is FOR; refilling at every board made it a node type
  with nothing to do.
- **The ledger has one owner at a time.** The run owns lives, score and
  shield between boards and the sim owns them while one is played — see
  `docs/architecture.md`. There is no `Sim.next()`: which board follows which
  is the night's business.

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
  flourish. An item enters your pool for good; with nothing left to find it is
  a CACHE of two balls of a row that is yours, into the pack (2026-09-24),
  and scrap only for a player with no ball but the Standard.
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
  lost, and the button under it reads *Try again* — the same campaign at the
  same difficulty, because that is the thing you set out to beat. It said
  *Walk it again* while there was a scored attempt to spend (2026-09-18).
- **Leaving for now (2026-09-17).** Not an ending. From the pause sheet or
  the map the night is kept exactly where it is — the board paused under
  the tabs, the run written down — and Tonight's deck becomes that night's
  one card over *Continue*, saying where it stands. It survives closing the tab: a board
  in progress is saved as the ledger it opened with plus every input since,
  and is rebuilt from them tick for tick (`docs/architecture.md`). The
  ONE RUN AT A TIME: Tonight's picker is shown and DISABLED while a night
  waits, with the reason under it, so a second campaign cannot take the board
  out from under the first. *Give up the night* is the old Leave, behind the
  game's one confirm — and since 2026-09-24 it is FALLING: half the night's
  scrap banks, the rest and the pack stay on the fallen, score and perks
  gone.
  Between boards the loadout is a row on the map, and the shelves equip
  onto the waiting night: a row swapped mid-night is the NEXT board's, and
  since every row is a sidegrade it changes the skill tested, never the
  strength.

## What outlives a night

| | What it is | Earned by |
|---|---|---|
| **Scrap** | the currency. Buys rows in the collection, BALLS for the stash a ball at a time and LOOKS from the wardrobe (2026-09-24 — `docs/brief.md` *The roguelike*), never power. **ITS FIRST JOB IS PACE (2026-09-21):** a priced row sits on one of three BANDS (`CONFIG.economy.bands`, 500 · 1,000 · 2,000 — about two, four and eight nights of play), a future row picks a band and not a number, and `npm run economy` measures what the bands mean in DAYS for three kinds of player. The glyph is a hex nut (`ui/icon.ts`, the kit's `scrap`), worn by every VALUE — a price, a pay, the nav bar's balance, the endings' ledger — while prose keeps the word. Buying ASKS FIRST: a sheet with the price and the balance either side of it (W13). A balance that changed ROLLS to its new number in the nav bar | **the night's own pay** (`night.pay`): every board survived pays `board` on every ending, dawn included, and dawn pays `dawn` on top, both × the difficulty's `pay` (Easy 1, Medium 1.5, Hard 2) and at `repeat` (half) on a campaign beaten before — applied by the RUN at its ending, so the screen says what lands; **the choices**: a skipped draft, a duplicate find, the hard road cleared, a perk paid once; **the contracts and the dailies**. Over a nightly player's first month the split is about 40 / 30 / 30, nights / contracts / dailies — a night is always worth playing for its own sake and never the only way. `Run.income` is the ledger, by source, and the endings say it in a line. *(Built 2026-09-15 — `Profile.scrap`, and `spend` never lets it go on credit.)* |
| **Finds** | balls, paddles, perks entering your permanent pool | surviving the board that holds them. *(Built: the Net and the Frost are `find` rows, one pool across both tables.)* |
| **Balls** | `CONFIG.balls` — ten rows, every one a SIDEGRADE like a paddle: a different skill tested (pace, control, momentum, a rush, placing the killing blow, shepherding, patience, a mirrored geometry), never a stronger player | a scrap price (Ember 500, Bowling 1,000, Arc 2,000 — the three bands), a find on the road (Frost, Comet), or a feat off a counter the profile keeps (the Lantern, hidden until three dawns; the Wildfire, hidden until four hundred put down; the Void, hidden until ten nights have ended; the Rift, in the open, at forty boards survived). The Standard is open from the start |
| **Paddles** | `CONFIG.paddles` — TEN rows since 2026-09-22, every one a SIDEGRADE (a different skill tested, never a stronger player) and every one an OBJECT a survivor could have picked up on the street, with a build, a material and a catch of its own (`PaddleDef.build`): the Cordon's riot shield, the Barrier's road-works barrier, the Blade's guardrail, the Net's cargo net, the Ram's cruiser door, the Gate's folding grille (unfolds with the rally), the Frame's sash window (open in the middle), the Beacon's lit shelter panel (draws the horde), the Door's front door (a moving catch bends the return), the Mattress (the ball never comes off it at full pace) | a feat off a counter the profile keeps (The Barrier: 150 put down; The Blade: reach 03:00; The Gate: five boards with none through; The Door: 500 hits; The Mattress: eight nights), a find on the road (The Net, The Beacon), or a scrap price (The Ram, 500; The Frame, 1,000). The Cordon is open from the start |
| **Survivors** | `CONFIG.survivors` — who stands behind the shield. THREE ROWS (2026-09-18), every one a SIDEGRADE like a shield or a ball: a different way to hold the line, never a stronger player. The Sentry brings nerve alone; the Keeper DIVES for a ball about to miss the shield's edge when the thumb is already moving hard toward it, and is down for half a second after with the line open (a sim verb, `SurvivorDef.dive`); the Relief takes the watch you have already stood — on a board whose place and hour you have cleared by hand it plays itself (the reference player) and BANKS NOTHING (no score, no finds, no draft), and hands over any other; your thumb outranks it. A row is also its model: build, kit, morph and motion tics the rig dresses | the same `Earned` shape as a ball or a shield: the Sentry open from the start, the Keeper a find on the road, the Relief hidden until one dawn by hand |
| **A record per row** | `meta/record.ts` — what each ball and shield has done on the boards it was held on, what each survivor has done on their nights, how many nights each perk was held to the end. The item pages read it; a future feat on a row can be written against it, the way a contract is written against the profile's counters | play. Tallied per BOARD off the row the board was held on, because a night can swap rows between boards |
| **Difficulties beaten** | per place, one bit per tier — the collection's progress pips, and the whole of progress (`Profile.cleared`) | reaching Dawn there. *(2026-09-18. It replaced the HOUR CARDS, which counted where you had been by hour band; a campaign makes "beaten" countable, and that is the better thing to count.)* |
| **A best per campaign** | `Profile.bests` — the best score on each place at each difficulty, which is what the place's card on Tonight says | play |
| **Places** | the five above | beating the one before it on Easy, never scrap. *(Built: `CONFIG.unlocks` is `{ after }`, a chain; a place with no row is open from the start.)* |
| **Contracts** | Reminders-style tasks that pay in scrap; one always steers at the collection, which is a contract selling the collection — the healthiest kind of ad. **THE OVERHAUL (2026-09-21):** fifty rows in `CONFIG.contracts`, in GROUPS the tab reads as sections — the night, the horde, one per place, your kit, the collection — and in CHAINS (`ContractDef.after`: Cullers → Reapers → Legion), each shown only once the one before it is PAID, so a player reads the next step and never the ladder. A stat may be QUALIFIED (`ContractOf`): kills of one kind, boards cleared on one ball, dawns in one place, nights as one survivor — every one a record the profile already keeps per row, so a qualified contract is still a read and never a new thing counted. A place's contracts appear when the place opens; a row's when the row is yours. Scrap stays small on purpose — it buys rows, never power, and the rows are the prize | play. Progress is DERIVED off the counters (`statOf`), never incremented; a finished one is taken on the tab, and the tab bar wears a dot while one waits |
| **The full game** | `Profile.full` (2026-09-22) — the cached answer to whether the ONE purchase has been made. Off it, the places past the free ones and their difficulties, the collection's buying and equipping, the contracts and the dailies are shut, and the Collection and Contracts tabs show what is banked toward them behind a gate. On the web it is true for everyone (`webStore`); a store SDK will answer it on a phone | the purchase, when there is one to make. `app/store.ts` is where it lands |
| **The day's siege** | `Profile.siege` (2026-09-22) — on the endless board, today's best score, the wave it reached and the runs it took, reset at midnight; the all-time best sits in `bests` beside every campaign's. A siege is a SITTING, never a night: it is not written to `zb.run`, and a board left mid-wave is a note (`zb.siege`) folded into the record at the next boot as a run that ended where it stood | play, today |
| **Dailies** | THREE SMALL CONTRACTS A DAY (`CONFIG.dailies`, `meta/dailies.ts`, 2026-09-21), drawn by the date so everyone has the same three, counted from where the counters stood at the draw (`Profile.daily.base`), gone at midnight. Small asks all met inside a night or two — a reason to open the app, never a detour, which is why the pool has no place- or row-scoped rows. A STREAK is days KEPT in a row (one of the three finished), and it pays on the first daily taken each day, a little more per day up to a week. Midnight is pure (`rolloverDaily`): yesterday's untaken pay is banked, the streak credited, today's three drawn | play, today |
**THE DAILY NIGHT AND PRACTICE ARE BOTH GONE (2026-09-18) — and what came back on 2026-09-21 is a daily CONTRACT, not a daily night (the row above).** They were one idea
between them: the route came from the date, so it had to be scored once a day
to be a fair contest, and Practice existed because a random route meant
choosing a level was otherwise impossible. A campaign answers both — Tonight
is the level select, and every night is worth playing because a campaign is a
thing to beat rather than a draw to be lucky in. What stops the easiest place
becoming a scrap farm is not an attempt limit now but a RATE: a night on a
(place, difficulty) you have already beaten banks `night.pay.repeat` of its
scrap. Score, finds and perks are untouched — it is the currency that thins
out, never the run. A daily can come back as a fourth card on Tonight when
there is a field to rank against, which needs a server the game has not got.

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

**The economy's one open hole is CLOSED (2026-09-18).** It was this: a
replayed night folded its scrap into the profile, so scrap could be farmed by
replaying a night you already knew. Of the three fixes noted then — pay only
on the scored attempt, decay on repeats, or let Practice's "pays zero" rule
cover a repeat — the daily and Practice both went, so the second is the one
left standing and it is what shipped: `night.pay.repeat`, a fraction of the
scrap on a campaign already beaten. The RATE is still an economy number and
still a placeholder (0.5).

**What the levels pass left open** (docs/levels.md's own Open section has the
rest): the hard road's scrap, the repeat rate and whether a special should pay
extra are all economy numbers on the Figma page this tooling cannot reach; and
the Park on Hard reaches `board.maxTotal` on four of its ten levels, which
means the threat above that point buys a different COMPOSITION rather than
more bodies. That is the shapes' band law showing up at the top of the range,
and it is worth a look when the cap next moves.
