# Dead Runners — working notes

Touch-first 3D breakout vs a zombie horde. TypeScript + Vite + Three.js
(WebGL 2). `plan.md` is the roadmap; `docs/brief.md` the decisions in force.

## Commands

- `npm run dev` — dev server
- `npm run check` — typecheck + tests + build; must pass before a change is done
- `npm run shots` / `node scripts/smoke.mjs` — real browser, real GPU. The
  picture and the feel are the things tests cannot see; look at the PNGs.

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
- **Portrait.** The arena is 9 wide × 20 deep; the phone is held upright.
  `arena.h` is the BALL's ceiling — the set continues past it, and that is
  the corridor the horde walks in from.
- **The horde has no formation.** Every body owns its position, pace, drift
  target and breach commit, and carries its own `Prng`. Anything that would
  make them act together is the bug this replaced.
- **A base pose generator clears the array; an overlay adds.** See the note
  in `render/gait.ts` — the alternative is unbounded accumulation in the
  bones no base generator mentions.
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
  not geometry. The horde is LIT by a scene (`scenes[].bodies`, a normalised
  light multiplied into the one set of rot palettes), never repainted for
  one.
- **A shadow is a stretched sprite, not a shadow map** — one piece of maths
  (`shadowAt`), baked for the props at dress time and re-aimed for the horde
  each frame. Every caster pulls at once so nothing snaps. Ground order is
  load-bearing (`LAYER` in `stage.ts`): light pools are additive, so a shadow
  under one cannot cut it.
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
