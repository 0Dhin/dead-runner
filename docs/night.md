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

The reason is the one the paddles already follow: a place must change the
**skill being tested**, not the player's strength. And because the route is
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
| **The Park** | reach 01:00 | no barricade on the left: the ball can be lost wide, so your angles matter more than your reach | railing, tree, bench (3) | 23:00–05:00 |
| **The Underpass** | clear a Nest | the murk closes two units earlier — you see less road ahead, so the telegraph arrives later | tile grain, conduit (2) | any |
| **The Rooftop** | survive to morning | a low parapet all round: nothing is ever lost wide. In exchange the horde arrives from TWO edges | none — vent, tank, hatch and skylight are already in `PropKind` | 04:00–08:00 |

**A place unlocks by hour survived, never by scrap.** Until a place is
unlocked the route never enters it, so a new player's nights are all street. A
place is a feat, like a finish — which keeps scrap meaning "a choice" and
makes the map itself the record of how deep you have got.

**Build the Car Park second**: it costs two props and no new systems, so it
proves the row-not-code-path claim before any real art is commissioned. The
Park is third because its railings are the first genuine art bill.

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

**Where the seven boards come from (decided 2026-09-14):** generated from a
threat number, not hand-authored. A small table of wave *shapes* scaled by
threat, place and hour, so the route can pick freely and "a board is where
difficulty lives" stays a table rather than twenty-one rows to retune. The
three boards in `CONFIG.run.encounters` today become the shapes' calibration
cases, and the existing autopilot clear-time test is what keeps a generated
board honest.

### Between boards

- **Take one.** A draft of three perks, each card carrying a Small Tinted
  *Take*; there is deliberately no Filled button, because there is no default
  choice. *Skip* is Gray and banks scrap. **Perks vanish at dawn; scrap does
  not** — that sentence is the whole economy in six words.
- **The find.** The one permanent moment in a run, so the one moment with a
  flourish. An item enters your pool for good; a duplicate pays scrap instead.
  Then you choose a drop to carry into the next board.
- **Overrun.** The night you lose. What you KEEP is listed before what you
  lost, and on the daily the button reads *Practice This Seed* — the scored
  attempt is spent, the night is not.

## What outlives a night

| | What it is | Earned by |
|---|---|---|
| **Scrap** | the currency. Buys rows in the collection, never power | skipping a draft, duplicate finds, banking on a loss |
| **Finds** | balls, paddles, perks entering your permanent pool | surviving the board that holds them |
| **Hour cards** | per place, per hour band — the collection's progress pips | playing a place in that band |
| **Places** | the five above | hours survived, never scrap |
| **Contracts** | Reminders-style tasks that pay in scrap; one always steers at the collection, which is a contract selling the collection — the healthiest kind of ad | play |
| **The daily** | everyone walks the same seeded route and is scored against the field | one scored attempt a day |
| **Practice** | any unlocked place, any hour band it can open at, on demand. **Pays zero** — zero scrap, zero finds, zero hour cards | unlocking a place |

Practice paying nothing is load-bearing: it keeps the collection fillable only
by real nights and keeps the daily a fair contest. What it gives instead is
what a skill player actually wants — the Park at 04:00 until the left side
stops costing you balls. A band a place cannot open at is shown and disabled,
never hidden, so the player learns the place's shape.

## Open

The economy's numbers — scrap prices, find rates, the perk pool's thirty rows,
contract pay — are on a Figma page this tooling cannot reach. Everything above
is the model; the numbers land in `src/config.ts` when that page does.
