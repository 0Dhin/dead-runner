# Dead Runners — working notes

Touch-first 3D breakout vs a zombie horde. TypeScript + Vite + Three.js
(WebGL 2). `plan.md` is the roadmap; `docs/brief.md` the decisions in force.

## Commands

- `npm run dev` — dev server
- `npm run check` — typecheck + tests + build; must pass before a change is done
- `npm run shots` / `node scripts/smoke.mjs` — real browser, real GPU. The
  picture and the feel are the things tests cannot see; look at the PNGs.

Under `npm run dev` only (`src/app/dev.ts`, compiled out of a build): `[` `]`
or `1`-`9` open a board, `,` `.` wind the clock an hour (`<` `>` six), and the
HUD toast says where you are. `?enc=`, `?hour=`, `?seed=`, `?auto`, `?play`
do the same from a URL.

## Invariants

- **The sim never imports three.** `src/sim/*` is headless, fixed-step,
  allocation-free after construction, deterministic from (seed, input log).
  Render code reads it; nothing writes back. Tests import only the sim.
- **Tunable numbers live in `src/config.ts`.** Not inline.
- **The paddle is SOLID to the horde, and the breach line is below it.**
  Bodies are blocked by the paddle, slide along it and come round the ends;
  they leave only by crossing the line beneath it. This replaced plan §2's
  rule that no ordinary zombie ever reaches the paddle (changed 2026-09-13 —
  blocking them is the point now, and paddle upgrades will build on it).
  The blocking lives in one place, `Sim.blockAtPaddle`, which is also where a
  future kill-on-contact upgrade hooks in.
- **The paddle never yields and a board can never deadlock.** The push is
  one-way — a body in the way is shoved, the paddle is not — so a held body
  must always be able to work its way off (`horde.paddleSlide`). A perfect
  wall stalls the encounter, and the test suite catches it.
- **The ball collides only with live, arcade-owned hitboxes.** Corpses and
  effects never change a rebound. Its stretch, squash and spin are
  presentation: `CONFIG.ball.r` is the hit shape for every variant.
- **A family of things is a table, not a code path.** `CONFIG.zombies` and
  `CONFIG.balls` are rows both halves read; a new zombie or ball is a new row.
  Paddle upgrades should follow the same shape when they arrive. Ball variants
  differ by hue, facet count and glow reach — never by a different kind of
  effect — and a STATE (pierce, blast) tints the glow, never the core, so an
  upgraded ball still reads as itself.
- **No physics from render dt.** The loop accumulates and steps `sim.dt`;
  fx are presentation-only.
- **Bodies are boxes, in two draw calls.** `render/body.ts` is the bone
  table; `render/puppet.ts` draws every zombie and corpse from one
  InstancedMesh (+ one for eyes). A new body feature is a pose generator in
  `render/gait.ts`, not a new mesh.
- **The murk is stated UP THE LANE, not in view depth** (`render/fog.ts`,
  a ShaderChunk patch so it reaches every material, reinterpreting three's
  `fogNear`/`fogFar` as arena units, and needing no uniform of its own).
  Depth fog is wrong under this pitched camera — a head is nearer than the
  feet below it, so it fogged legs and left heads clear. It THINS with
  height (`fog.half`), so it lies in the street: the road at the far end
  goes first, then the crowd on it. And its edge WANDERS (`fog.billow`,
  `fog.mottle`) — fog of one variable is a horizontal band however well the
  rest is shaped. Nothing in play is ever fogged: you must see what you are
  hitting.
- **Portrait.** The arena is 9 wide × 20 deep; the phone is held upright.
  `arena.h` is the BALL's ceiling — the set continues past it, and that is
  the corridor the horde walks in from.
- **The horde has no formation.** Every body owns its position, pace, drift
  target and breach commit, and carries its own `Prng`. Anything that would
  make them act together is the bug this replaced.
- **A base pose generator clears the array; an overlay adds.** See the note
  in `render/gait.ts` — the alternative is unbounded accumulation in the
  bones no base generator mentions. How a body comes to REST is a table of
  sprawls (`SPRAWLS`), not one generator with scalars on it; on a flattened
  corpse only Z is in the ground plane, so a bent elbow or knee cannot be
  read from above and a Y twist rolls the body up onto a shoulder. The
  shots harness fails a board whose corpses stand too tall.
- **A scene changes the set, never the game.** `CONFIG.scenes` is a row per
  place; an encounter names one; `render/set/` dresses it from the board's
  own `Prng`, into meshes built once at `pools` sizes. The arena, camera,
  paddle, ball, sill and breach line are the same in every scene. Nothing
  dressed may stand where the ball flies or the horde walks — flat things
  only inside the lane, nothing below head height in the corridor
  (`test/dress.test.ts`). Under this camera a face toward the lane is
  invisible, so the walls are a BARRICADE LINE of pieces with visible tops
  laid flush to the lane (the test walks it for gaps); and a tall thing at
  the far end projects off the top of the frame, so the far anchor is light,
  not geometry. The horde is LIT by the hour (`sky.frames[].bodies`, a
  normalised light multiplied into the one set of rot palettes), never
  repainted for a place.
- **A shadow is a stretched sprite, not a shadow map** — one piece of maths
  (`shadowAt`), baked for the props at dress time (and thrown again when the
  hour moves the key) and re-aimed for the horde each frame. Every caster
  pulls at once so nothing snaps. Ground order is load-bearing for PAINTED
  light (`LAYER` in `stage.ts`): a painted pool is additive, so a shadow
  under one cannot cut it. A real lamp's pool is in the road itself.
  **A shadow is a colour, never black**: the ground MULTIPLIED by the hour's
  `shadow` (`render/shadow.ts` — blue by day, indigo at night), tone mapping
  and fog off on the material, or every quad draws its rectangle.
- **The set is painted, not rendered.** The cel shade side is colour; a rim
  of sky lights every face edge-on to the camera (`set.rim`); the ground's
  grain has a hue (`GrainDef.tint`); clouds drift over the road (`set.cloud`,
  `SkyDef.cloud`); and things move on the wind (`PropBox.flap`). Bloom,
  outlines and post remain off the table.
- **The street has a story and every prop serves it.** Halloway Street is an
  evacuation corridor cordoned down the lane: barriers line the route, what
  fled is nosed toward the player (`PropDef.flee`), the checkpoint on the
  apron is the cordon's last line. A prop that does not belong to that does
  not go in — and the road itself stays plain: painted arrows and a crossing
  were tried and read as clutter. Every box the dresser stands has
  a QUATERNION (`Dressing.qx..qw`): a prop can lean (`Tilt`) or lie on its
  side (`PropDef.topple`) and is dropped to the ground; `boxBounds` is how a
  test reads its footprint. Things found together are a `cluster` rule.
- **A lamp is not a GPU light, and the hour is a table.** `set/light.ts` is
  one field with three users: baked into the ground as a lightmap the road
  multiplies itself by, added onto props and bodies as one float per
  instance (`lampLight`, emissive so it lights the shade side), and aimed
  into every shadow. The only point light in the scene is the breach's.
  `CONFIG.sky.frames` is the day as keyframes; an encounter names the hour
  it opens at and the clock runs on at `sky.rate`. A place says what stands
  where and what colour its lamps are; the sky says everything about the
  light — key, fill, fog, cel floor, body tint, how far on the lamps are.
  The run is authored night → dawn → morning.
- **Assets:** nothing binary ships without a row in `ASSETS.md`. Everything
  currently on screen is procedural.

## Deploying

`npm run deploy` → Cloudflare Workers static assets at `runner.dhin.dev`
(account `7mears@gmail.com`; GitHub is `0Dhin` — they do not match).
Assets-only: no `main`, no bindings, nothing to run at the edge.

- **Never claim `dhin.dev` or `www.dhin.dev`.** They are custom domains on a
  different Worker (`web`). This one owns a subdomain and nothing else.
- **Verify by content-type, not status code.** `not_found_handling` is
  `single-page-application`, so every missing path answers 200 `text/html`.
  Check that the built bundle filenames are the served ones.

## Style

2-space, single quotes, semicolons, ES modules, TypeScript strict. Comments
explain *why* — tuning history, the plan section a rule comes from, a
constraint the code is working around. Don't narrate the obvious.

## Docs are part of a change

`README.md` for players/controls; `docs/architecture.md` when a module or
invariant changes; `docs/brief.md` when a decision changes. No changelogs.
