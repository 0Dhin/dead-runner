# Dead Runners — game brief (M0 decisions, as built in M1)

The plan (`../plan.md`) asked M0 to turn itself into a one-page brief with
the decisions stated. These are the values M1 was built on. Every number is
in `src/config.ts`; this page is the *why*. Anything marked **assumption**
was decided to unblock the prototype and is cheap to change.

## The pitch, in one line

Keep a lethal ball in play, turn its rebounds against a shambling horde, and
hold the breach line — 60–120 second boards with a *DX-Ball* "one more try"
loop, in a shallow 3D diorama.

## Decisions in force

| Question | Decision | Why |
|---|---|---|
| Arena | 9 × 20 units, **portrait** (decided 2026-09-13, replacing the plan's landscape recommendation), fixed near-top-down orthographic camera pitched 34° from vertical, never rotates. The horde lives in the lower two thirds; the depth behind it is ricochet space | One-handed play on a phone held upright; the pitch gives bodies a silhouette without breaking "where is the ball going" |
| Session length | one board ≈ 60–120 s; a run is 3 boards | Plan §2 |
| Controls | one-thumb **relative** drag anywhere on screen; tap to launch; pause is a button. Mouse tracks absolutely after the first click (a touch switches it off); keyboard ← → Space P | The thumb must never cover the horde and the paddle must never jump under it (plan §1). **Assumption** pending the plan's 2–3-person control test |
| Max live zombies | 24 (board 3 is exactly 24; pool 32); rows are 3–4 wide in the 9-unit arena | Plan §1's 8–24 band, and the benchmark case |
| Bodies | the dead kit's 27-box prim humanoid (the user's own; ported 2026-09-13 with approval), at 1.6 / 1.35 / 2.05 units for walker / runner / brute with the kit's rot palettes and ember eyes; a procedural shamble **tuned to measurements taken off the kit's own zombie clips** (`docs/lessons.md`): a folded chest with the head cranked back level, a locked 54° elbow, a leg that never travels behind the hip, per-arm asymmetry, a per-body signature, an idle with breaks, a coil and lunge at the line, a directional flinch, and a collapse into a splayed limp pose on death. Cel-shaded, two draw calls for the whole horde and every corpse | "the boxy style we like" — the plan's ladder stage two, without a skinned crowd. The clip DATA stays deferred for want of a rights record (`ASSETS.md`); what crossed over is a table of angles |
| Arm carriage | reach is a function of what the body is DOING: arms low while milling in the crowd, up while pressing, out at full stretch on the commit, eased so the change is visible | "arms out like zombies do sometimes" — a pose a body arrives at reads as intent; one it holds forever reads as a prop |
| Horde behaviour | **every body walks its own walk** (decided 2026-09-13, replacing the plan's formation-and-beat model — see below). Bodies enter from beyond the ball's ceiling in authored waves, advance continuously at their own pace, stop and start on their own clock, wander toward their own drift targets, are solid to each other, and commit to the breach line one at a time with their own telegraph | Plan §2's goals — legible targets, bounded speed, telegraphed pressure — reached per body instead of per formation. Its fourth goal, "no zombie under the thumb", was given up when the line moved below the paddle (see the Breach line row) |
| Breach line | **below the paddle** (moved there 2026-09-13, replacing plan §2's rule that ordinary zombies never reach the paddle at all). Line at y = 0.5, paddle at y = 2.2, so there is ~1.5 units of floor for a body that gets past to be visibly past in. The paddle is solid: bodies are blocked by it, lose their forward speed against it, and slide along to come round the ends | Blocking the horde with the paddle is a mechanic we want, and the upgrade path — paddles that block harder, paddles that kill — builds on it. The cost is the one plan §2 named: thumb, ball and crowd now share the bottom of the screen, which is the thing to watch in the phone playtest |
| Breach cost | −1 shield pip (3 pips); at 0 pips −1 life and the pips refill; the zombie leaves the board | "bounded, learnable" (plan §2) |
| Lives | 3; losing every ball costs one | Plan §1 |
| Hits | 1 damage per contact; walkers/runners 1 hp, brutes 3; non-lethal = 0.3–0.6 s stagger + a shove; lethal = the body drops where it stood and stays | Plan §6 recommendation: stagger by default |
| Drops | 28 % per kill: multi-ball (+2 balls per live ball, cap 6) / pierce (8 s, all balls) / blast (one charge; the next contact hits everything within 1.9 units for 3) | Plan §2's first-prototype trio |
| Ball | r 0.17, 10 u/s launch, +0.25 per paddle catch, cap 16; anti-stall floor keeps \|vy\| ≥ 22 % of speed | Legible at full speed; no sideways crawl |
| Ball variants | `CONFIG.balls`, one row each, same table shape as `zombies`. A ball carries its kind; the sim takes `damage` from the row, the renderer everything else. Shared grammar: faceted **core** (identity) inside an additive **glow** (energy) with a tapering trail of the glow colour. Variants differ by hue, facets and glow reach — never by a different kind of effect. Pierce and blast tint the glow, never the core | Upgrades are coming, and a set of balls has to look like a set. Adding one should be adding a row, not a code path |
| Paddle rule | catch offset −1..1 → outgoing angle ±62° from vertical, regardless of arrival angle | It's breakout |
| Tick rate | 120 Hz sim, interpolated render; 60 Hz was tested by config and works but 120 keeps the paddle rule feeling exact at cap speed | Plan §3 asked for both to be tried |
| Determinism | seeded PRNG for launch angle / drops / sway phase; no wall clock in the sim; (seed, sparse input log) replays bit-for-bit on the same engine | Replays, balance tests, later dailies |
| Corpses | frozen pose records, cap 32, oldest slot reused; the ball ignores them. The puppet carries the body's live pose into a 0.5 s pivot-at-the-feet fall and eases it into a per-corpse limp sprawl, then freezes. A body falls **backwards, away from the blow**, so it always lands on its back; the sprawl is pressed into the ground plane and the whole body is lifted to rest on it (`docs/architecture.md`) | Plan §3 corpse lifecycle, ahead of the M1.5 physical ragdoll. The landing was sideways until 2026-09-13, which buried every settled body — a brute by 40 % of its height |
| Tone / rating | **assumption:** arcade, teen-safe — knockback, flashes, debris cubes, bodies that drop; no gore | Keeps the rating choice open (plan §1) |
| Run structure | **assumption:** hand-authored boards, authored as waves (type, count, when they walk in, how far apart, which lanes); no procedural runs yet | Plan §6 recommendation |
| Board sizes | 10 / 16 / 24 bodies, the last of each entering at 13 / 22 / 28 s | the 8–24 band, and a board that is walked into still has to feel like a board |
| Business model | none; nothing in M1–M2 | Plan §6 |
| Scenes | **a board is set in a place** (decided 2026-09-13): `CONFIG.scenes` rows, an encounter names one, the set is dressed from the board's own seed. Built: **Halloway Street** — a moonlit road between two **barricade lines** (Jersey barriers, sandbags, plywood, abandoned cars, flush to the lane so the ball visibly hits them), sodium lamps on the kerbs with three real lights (one stuttering), a dead signal blinking amber at the corridor's corner, a dashed centre line, stains, ground mist, litter on the wind; pavements, fronts, cars and street furniture behind the barricade for the wide screens. Settled corpses fade toward the road over 10 s. **Lighting (2026-09-13):** a low raking key (24° elevation, from up the arena) so everything standing throws a long shadow down the street toward the player — a body's shadow arrives out of the fog before the body does. No shadow map: a shadow is a stretched silhouette sprite, baked once for the props and re-aimed each frame for the horde, summed over the key and the three real lamps so it swings as a body walks past one. The cel ramp's shade floor is the scene's to set (0.3 here, against the kit's soft 0.45) — that one number is what makes the place harsh. Every light draws a pool on the ground AND a halo in the air at its source, and a scene may have a **backlight**: something burning up the street past where the camera can see, never drawn, whose glow the horde walks out of as silhouettes. Not taken, on taste: lightning (no rain), a searchlight (fights readability), red/blue strobes (red is the breach's language). **Time of day (2026-09-14):** the run is played through a night into morning — board 1 by moonlight, board 2 opening before dawn and seeing the sun come up, board 3 by daylight. `CONFIG.sky.frames` is the day as keyframes (midnight, predawn, sunrise, morning, day, afternoon, dusk, night); an encounter names its opening `hour` and the clock runs on at `sky.rate` (about an hour a board), so a board's light moves while it is played. The place (`scenes`) keeps what stands where and what colour its lamps are; the sky owns the light — key, fill, fog and how far it reaches, cel shade floor, body tint, how far on the lamps are. Daylight was pushed back on (the dark is the reveal: bodies out of black, eyes carrying the read) and taken anyway as the run's arc; what makes it work is a hard low sun across the lane at sunrise and a clean bright road by morning. **A lamp is not a GPU light (2026-09-14):** the three scene point lights are gone. `set/light.ts` is one field, three users — baked into a lightmap the road multiplies itself by (so a pool sits IN the road and the grain shows through it, where the old additive sprite sat on it and flattened it), added onto props and bodies as an emissive float per instance (a body walking under a lamp lights up on its shade side too), and aimed into every shadow. Every lamp is real now, at no draw cost; painted glows (the signal, the fire) keep their sprites. The road's albedo came up from a night colour to a road's, because a lit road has to be able to take the sun. The horde is lit by the hour — `sky.frames[].bodies` is a light colour and a gain multiplied into the one set of rot palettes, never a repaint — so a walker is the same walker at midnight and at nine. All three boards play on the street for now, each a different dressing at a different hour. **The murk (2026-09-14):** fog is stated up the lane and thins with height (`render/fog.ts`), not three's view-depth fog — under this pitched camera a head is nearer than the feet below it, so depth fog ate the road and the legs and left the horde standing clear on top of it, which is what it looked like. Now the road at the far end goes first, then the crowd on it, and bodies arrive as silhouettes; nothing in play is ever fogged. What separates night from day is the murk's COLOUR, not how much of it there is — aerial perspective is as strong at nine as at midnight. Its edge wanders (a standing wave field in world xz, moving near and far together) because fog of one variable is a horizontal band however well the rest is shaped; the mist quads give the murk its texture and a smooth gradient alone reads as a wash. **Corpses (2026-09-14):** a table of five sprawls (`SPRAWLS`) rather than one generator with scalars on it, which gave a cleared board of identical starfish — thrown back, crumpled, twisted, bowled over, rolled onto a side, each with a roll off the back it can afford, and the old per-body variation running within whichever row a body drew. What it taught: on a body pressed flat only Z is in the ground plane, X and Y both leave it, and a bent elbow or knee cannot be read from above at all. **Dev keys (2026-09-14):** `[` `]` / `1`-`9` for a board and `,` `.` for the clock under `npm run dev` only, so any level can be looked at in any light without editing a table — a day cycle is not much use if seeing it takes a rebuild. **The look pass (2026-09-14)**, against Breath of the Wild as the reference — what it does that transfers to a box world on a phone, and what does not. Taken: shadows are a COLOUR (the ground multiplied by the hour's shadow colour — blue by day, indigo at night — never a black quad); a rim of sky on every face edge-on to the camera, which on boxes is the sides of everything; hue mottling in the ground grain, warm against cool; cloud shadows drifting over the road, the moon behind them at night; wind on things (a tarp lifting off a dumpster); a muted world with a few saturated accents (the tarps' blue, the patrol car's white, a red newsbox). Not taken: bloom and colour grading (the halos and the sky table are ours), ink outlines (BotW has none either), terrain and vistas. **The street tells a story:** an evacuation corridor cordoned down the lane — which is why a barricade runs ALONG a road — so the cars are nosed toward the player because that is the way everyone ran, a dead patrol car sits on the pavement, and the sandbag checkpoint with its floodlight on the apron below the breach line is the cordon's last line; the paddle is what is left of it. Bodies leave blood where they fall. Tried and taken out the same day, on taste: painted arrows and a crossing on the road (clutter in the one place the phone looks), police tape along the kerbs (read as broken yellow lines, not tape), hair on the horde (read as hats). **Models:** a car's top is five values (bonnet, windscreen, roof, rear window, boot) because from this camera a car is its top; the horde got a maw, a slack jaw and a tone of its own per body, so a crowd is not clones. **Placement:** every box has a quaternion, so a post leans and a bin lies on its side (`topple`) and is dropped until it touches the ground; footprints are rectangles, not discs, which is what let cars park at all; and a `cluster` rule stands things that are found together — bins round a dumpster, a bus stop, cones round a sawhorse. **Roofs** are what a building is from this camera: a surface of their own colour with a parapet and clutter (AC, vents, tanks, hatches, skylights). Next: a park, then an underground car park — outdoor-hard, outdoor-soft, indoor-tight | Levels have to look like somewhere, and many levels are coming; a table plus a seed scales where hand placement does not. **A scene changes the set, never the game** — see `architecture.md` for the rule and for why the far end is light rather than geometry |
| Target phones | **open** — not named yet; the harness stands in with an iPhone 15 Pro Max PORTRAIT viewport, 430 × 932 at DPR 2, and since 2026-09-13 also photographs a 19.5:9 iPhone, a 20:9 Android, the 16:9 SE and an iPad at the same moment. The fit is CONTAIN: the arena and corridor are always whole, scale comes from whichever axis binds, slack shows more world. It balances exactly on the 430 × 932 target; tall Androids bind on width at the same scale; the SE binds on height with a 305 px lane and an 11 px ball. The canvas is `100dvh`, because `100vh` on iPhone Safari put the breach line under the toolbar | Real-device numbers are M2's job |
| Assets | none approved; everything procedural; the `../dead` VRMs/MP3s stay deferred | `ASSETS.md` |

## The horde's movement, and why the plan changed

The plan asked for "authored lanes/patterns, bounded speed, and scheduled
advance beats", and said to add reactive steering "only after playtests
demonstrate that it helps". That is what M1 built, and looking at it the
verdict was that the beat reads as one animation rather than a crowd: every
zombie stepped forward on the same tick, and between beats each one paced
left and right on a triangle wave. Both complaints are about the same thing —
the horde had one behaviour and 24 copies of it.

So the formation is gone. What replaced it, and what each piece buys:

| | |
|---|---|
| **Entry from off screen** | Bodies are scheduled, not placed. They appear 4.5 units beyond the ball's ceiling, inside the fog, and walk down into play. Nothing is ever standing there when a board starts. |
| **Continuous advance** | Each body carries its own pace (its type's speed ± up to 22 %). No beat, so no two bodies step forward together. |
| **Its own clock** | Every so often a body decides whether to stand or walk, and for how long. A walker stands about 30 % of the time, a runner 10 %, a brute almost never. |
| **Drift targets, not sway** | Instead of oscillating, a body picks a place near its entry lane, walks there, and stops. The pull toward the paddle is small and per type (a runner 0.42, a walker 0.12, a brute 0). Intent, not pathfinding — the plan's guardrail, kept. |
| **Solidity, by mass** | Bodies push each other apart, and the overlap is split by the inverse of their weight. A brute takes 23 % of a collision with a walker and the walker takes 77 %, so the crowd visibly parts around it. It never touches the ball's rebound. |
| **A crowd, not a queue** | A body walks to its OWN hold line, then stops and mills there. The bands are narrow per type, so a mass forms rather than bodies scattering down the alley — and brutes draw near the front, so they arrive as the vanguard with the walkers milling behind them. |
| **Peeling off** | Each decision while holding, a body may give up holding and press on alone (a walker about one time in four, a runner one in two, a brute four in five). A clock forces it eventually — 12 s for a walker, 3 s for a brute — which is the guarantee a board cannot stall. A pressing body walks 18 % faster and leans into it. |
| **Arcs, not marches** | Each body carries a sideways drive with its own sign, flipped now and then. A runner's is most of its lateral cap, so it curves in; a brute's is zero and it comes straight down the alley. |
| **They notice the ball** | A ball passing within 0.8 units of a body startles it: the body recoils and takes a small sideways cower, on a 0.55 s cooldown so a multi-ball storm cannot flood. Bounded by the same decay a hit uses, and the ball never learns about any of it. |
| **A telegraph per body** | Within 2.2 units of the line a body commits: it gathers for 0.55 s, its ring goes red, its whole silhouette coils, and then it drives across. The pressure the beat used to provide, now legible one body at a time. |

Bounds the ball still relies on, all pinned by tests: lateral speed never
exceeds the type's drift cap, forward speed never exceeds the commit speed, a
live body is never below the line and none is ever inside the paddle, every
breach is preceded by its own telegraph, and every body that holds gives up
holding inside its own clock — including one held against the paddle, which
must be able to slide round it even when the paddle is jammed into a corner.

**Pace, walked back 15 % (2026-09-13).** The horde covered ground faster than
a player could clear it, so `speed` came down 15 % on every type and
`breach.commitSpeed` with it — forward travel is the only thing that reaches
the line, so it is the only dial that really buys time. `drift` and `orbit`
came down 10 %, together, because sideways wander costs no time but does
decide how hard a body is to aim at. The type ratios are untouched: a runner
is still most of twice a walker, a brute still the slowest thing on the board.

A 25 % cut was tried first and broke the crowd — at that pace too few bodies
reach their hold lines before the board resolves, and `test/horde.test.ts`
caught it. That is the ceiling on this dial: the hold bands sit at fixed
depths, so pace and whether a mass forms at all are the same number. Slower
than this means bringing `holdNear`/`holdFar` down to meet it.

Measured pacing, median of three seeds, on the geometry as it now stands (the
breach line below the paddle): the autopilot clears the three boards in 32 /
38 / 44 s and loses no life on any of them. With no input at all the horde
resolves a board in 80 / 63 / 54 s.

## What "fun" means for the first run (testable)

1. A new player understands drag + tap without instruction and clears
   *Shamblers* on the first or second try.
2. They can say, at a glance, that the horde is about to move (the line
   flares, the bodies crouch) and roughly where the ball will land.
3. No death feels like it came from under the thumb.
4. After *Shamblers* they press Next without being asked.

Proxy already in place: the autopilot clears all three boards in 32–44 s of
sim time without losing a life (`test/encounters.test.ts`, `scripts/smoke.mjs`).
The human test is still owed.

## Milestone status

- **M0** — this page. Open: target phone list, control test with people.
- **M1** — built, then re-laid for portrait, given the prim bodies, and then
  given the per-body horde (all 2026-09-13). Exit criteria met by machine
  (tests, harness); owed: the three-encounter phone playtest with a new
  player.
- **M1.5** — next: the pooled Rapier ragdoll spike behind the corpse
  records the sim already keeps.
- **M2** — begun out of order: the street is its "one coherent environment"
  (2026-09-13), built as the first row of a scene table so the park and the
  car park are rows too.
- **M2+** — per `plan.md`.
