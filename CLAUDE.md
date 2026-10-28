# Zombie Breakout — working notes

Touch-first 3D breakout vs a zombie horde. TypeScript + Vite + Three.js
(WebGL 2). THE DOCS ARE A VAULT at `docs/` — start at
[docs/Home.md](docs/Home.md) — and this file is the constitution: the
commands, every invariant in one line, and where the rest lives. A rule
here is a claim the code keeps; the story of how it came to be is a
[log](docs/log/) note, the numbers are a [measurement](docs/measurements/),
and the argument is a [decision](docs/decisions/).

## Commands

- `npm run dev` — dev server. `npm run check` — typecheck (three projects:
  `tsconfig.json`, `tsconfig.scripts.json`, `tsconfig.api.json`), tests,
  build and `docs:check`; must pass before a change ships (a push to
  `dev` or `main`), not after every edit — see [Working light](#working-light).
- `npm run docs:check` fails when the vault no longer matches the code: a
  note whose code changed since it was verified, a dead link, a missing
  source, a note over its cap, a date in a comment or a present-tense note,
  a canvas out of step with the tables, a screen missing from the screen
  flow. `node scripts/docs.ts --verify
  <note>` signs a note once you have read it and made it true.
  `npm run docs:canvas` redraws the game at a glance
  (`docs/canvases/game.canvas`) and the module map from the code.
- **Instruments** — each has a note in [docs/instruments](docs/instruments/)
  saying what it claims and what it cannot feel:
  - `npm run shots` / `node scripts/smoke.mjs` — a real browser on the real
    GPU: the stills, and the real-time proofs. `--headless` opens no window;
    run harnesses one at a time and edit nothing under `src/` while one runs.
  - `npm run levels` — every level of every place at every difficulty on the
    reference player, PASS/FAIL per band; `--ball`, `--paddle`, `--role`,
    `--trait`, `--human`, `--siege`, `--dread`. `npm run counters` — every ball against the
    Standard on the same boards, on the reference that can miss; `--marks`.
  - `npm run economy` — three players walk nine weeks; the pace of the shelf
    and whether scrap keeps a job. `npm run engines` — V8, Bun and
    JavaScriptCore play the same hashes.
  - `npm run studio` — the rows' portraits; `/people.html` on the dev
    server — the line-up, every way a survivor and a body of the horde
    varies; `npm run sounds` — every
    sound rendered and measured; `npm run kit`, `npm run logo`,
    `npm run icons`, `npm run lift`.
  - `npm run api:dev` / `api:smoke` / `api:deploy` — the standings' Worker.
  - `npm run wavedash:dev` — the built game under Wavedash's sandbox; needs
    the CLI signed in ([host](docs/systems/host-wavedash.md)).
    `npm run wavedash:setup` — the host's stats and feats from the tables;
    `npm run wavedash:art` — the store page's cover and clip
    ([wavedash art and setup](docs/instruments/wavedash-art-and-setup.md)).
- Under `npm run dev` only: the dev keys and `window.__zb` (`src/app/dev.ts`),
  and the URL switches — `?place`, `?tier`, `?paddle`, `?ball`, `?unlock`,
  `?free`, `?keep` and the rest. Every switch says whether it SHAPES the run
  as it is read, and a shaped run banks nothing
  ([params-and-dev](docs/systems/params-and-dev.md)).

## Verify your own change

Not an override of [Working light](#working-light): unless the user asks, a
small change still runs only `npm run typecheck`. This is what to reach for
when a change needs proving, and `npm run check` is before a ship.

- **The sim** (`src/sim`, or a table it reads): `npm test`, whose
  `SIM_VERSION` fingerprint fails until the bump; `npm run engines`; and
  `npm run levels` when it plays differently.
- **The picture**: `npm run shots -- --only <cases>`; anything about time
  passing, `node scripts/smoke.mjs`.
- **Balance and tuning**: `npm run levels`, `npm run counters` and
  `npm run economy` — read the totals.
- **The API** (`api/`): `npm run api:dev`, then `npm run api:smoke`.
- **The docs**: `npm run docs:check`; read each note it names, make it true,
  then `node scripts/docs.ts --verify <note>`.

## Invariants

One line each; the system note has the whole rule and the decision note
the reason.

**The sim** — [sim](docs/systems/sim.md), [horde](docs/systems/horde.md)
- `src/sim/*` never imports three: headless, fixed-step, allocation-free
  after construction, deterministic from (seed, input log).
- Every engine computes it alike (`sim/exact.ts`: no `Math.sin`/`cos`/
  `hypot`/`pow`), and `SIM_VERSION` bumps whenever the sim or a table it
  reads plays differently — `test/version.test.ts` fails until it does.
- The paddle is solid to the horde and never yields; a board can never
  deadlock (`slide` above zero on every row).
- The horde has no formation; every body owns its state and its `Prng`.
- The ball collides only with live, arcade-owned hitboxes.
- A timed window opens on the first body, not when the board does.
- No physics from render dt; a board under a screen does not tick.
- The thumb is read as the bar's travel over a window of whole frames,
  never one tick's pace; every catch but a held one can be swung.

**The tables** — [balls](docs/systems/balls.md), [shields](docs/systems/shields.md), [survivors](docs/systems/survivors.md)
- Tunable numbers live in `src/config`, a barrel over one module per
  family; a table is annotated, never cast; its keys are a table too.
- A ball and a shield are rows, a survivor a person in a ROLE; every row,
  role and trait is a SIDEGRADE of the Standard, the Cordon, the Sentry and
  none — measured, never reasoned.
- A row's verb is one number the sim copies as the row is put in play (a
  board's opening, a loss, a switch); a role's is one verb played where its
  kind says (`VERBS`) and paid for on the board; a second verb is a
  decision, not a row. The sim never learns a person's name, and a siege
  folds no traits.
- Hands are the floor every shield climbs from; a fall loses the shield to
  the fallen; the marks are a row's own upgrades, measured under a third.
- Paddle is the code's word, shield is the player's; pack the code's, bag
  the player's.

**The night and the meta** — [night-and-board](docs/systems/night-and-board.md), [run](docs/systems/run.md), [stash-and-fallen](docs/systems/stash-and-fallen.md), [economy](docs/systems/economy-and-contracts.md)
- A night is a place at a difficulty and its levels are a table; a night is
  a layered DAG of one or two, a fork is a diamond; a difficulty is zombies.
- Scrap buys progression in the story and never on a ranked board.
- The game is all free, on the web and on Wavedash; the one purchase is a
  seam that sleeps.
- A survivor carries a shield, a bag and the ball a night opens with; a ball
  is spent when it is lost, never by being played, and switched on the
  shield before a serve; the stash is settled only when a night is banked;
  a night that ends early leaves whoever went out on the road, missing and
  then turned (a machine scrapped); a wound is a life, and rest or scrap
  heals it; every survivor holds their own kit and picking a survivor is
  picking a loadout.
- The ledger has one owner at a time: the run between boards, the sim
  during one.
- A contract's progress is derived off a counter, never incremented; the
  dailies are contracts.
- A perk writes numbers into the mods (`RunMods`); the sim never learns its
  name.

**The save** — [profile-and-save](docs/systems/profile-and-save.md)
- A save is never trusted: salvaged field by field, and the version itself
  is not salvaged; `held` is node ids; a person is a seed and what the
  roster wrote over it; one tab at a time; under a host the newer of the
  disk and its cloud wins and nothing is merged, and the player is the
  host's user by its token, never a key.
- `?unlock` opens everything and writes nothing; `window.__zb` is the dev
  server's alone.

**The picture** — [stage and camera](docs/systems/render-stage-and-camera.md), [set](docs/systems/render-set.md), [light](docs/systems/render-light.md), [bodies](docs/systems/render-bodies.md), [bearer](docs/systems/render-bearer.md), [ball and vfx](docs/systems/render-ball-and-vfx.md), [performance](docs/systems/performance.md)
- The camera is perspective, low, straight up the lane, and slides — never
  turns.
- A scene changes the set, never the game; a hazard is the board's; a
  place's one rule is a hazard row.
- The chrome lift never carries the ball through the shield it strikes;
  a catch is staged on the rim, the one part of it this camera sees.
- A held ball's guide is the sim's own throw and path, never a drawing of
  one, and every bead of every frame is on it; only bare hands draw it,
  only for a ball they caught (a serve is a surprise), and only while the
  board is played.
- A lamp is not a GPU light and there will be none; the key has the one
  shadow map; the tone map is neutral, never filmic; no post-processing.
- The murk is stated up the lane, in two colours; nothing in play is fogged.
- Bodies are boxes in two draw calls, every joint closed as drawn and
  never skinned; dismemberment is masks and a pool; the floor has a budget.
- The horde is a cartoon, read by its silhouette, a lit face and a manner,
  every body its own; a look adds no bone, no draw and no attribute.
- The paddle is a shield-bearer and the shield is an object; the back is
  the pack's, fitted to whoever wears it; a survivor wears their own face
  and no hat, and the fallen wears your shield and the horde's face.
- A survivor moves as their role, build and traits say, and the board never
  sees how.
- The chrome hides under a screen; the live hero is the one renderer in
  the shell, and it faces the lens in the studio's light.
- The phone is the budget: nothing is built or thrown away mid-play, and a
  frame pays for what is seen.
- A row's art is a capture from the studio; a place's is the live board,
  or its poster; a person's is the app's rig, sat for at runtime.

**The sound** — [audio](docs/systems/audio.md)
- Synthesized, never recorded; a sound is a row of layers; silence is the
  default and music is an event; a contact is a note; nothing in flight is
  static; a sound never stops the game.

**The shell** — [shell-and-kit](docs/systems/shell-and-kit.md), [screens](docs/screens/)
- The shell is a kit and a colour lives once; a screen's own CSS is layout.
- Visible chrome is tappable chrome; a covered layer goes inert; chrome
  outranks content and says so; a replacement is not an arrival; every
  sheet is put away the same ways and goes the way it came.
- The HUD is the board's chrome, so the shell takes it away; the counting
  is the tray's but for the ball you switch
  ([hud](docs/screens/hud.md)); every transient card is a rail.
- Tonight is a deck and a card at rest is the choice; the Camp is three
  parts and a row has one home; one picker, and slots everywhere.
- One word per thing, and the game never explains its own design.
- An ending leads home; the app is never wider than the widest phone.

**Tuning** — [instruments](docs/instruments/), [measurements](docs/measurements/)
- Tuning is measured, never reasoned; read the totals, not the bands; the
  noise is eight lives either way.
- The autopilot defends the line and a test may not lean on it being bad;
  the reference that can miss is the instrument for pace.
- Anything about time passing is the smoke's to prove; a still cannot see
  a tenth of a second.

**Assets and deploy** — [deploy](docs/systems/deploy.md)
- Nothing binary ships without a row in `ASSETS.md`.
- `npm run deploy` is assets-only on Cloudflare; the redirect and the API
  are two more Workers, shipped by hand; never claim `dhin.dev`; verify by
  content type and retry; `dev` ships the site and `main` an unpublished
  Wavedash build, and publishing is by hand; the API follows `main`: a
  bumped `SIM_VERSION` ships with `api:deploy` when it reaches `main`, and
  until then the test site's runs get 409, which is accepted.
- The game runs under a host or as its own page, and only `src/app/host.ts`
  knows which; a host's loading screen lifts on `ready`; the standings'
  server answers a host's build frames; the host's board hears the
  replay's score and never the client's; a stat is derived like a contract
  and a feat is the host's to unlock ([host](docs/systems/host-wavedash.md)).

## Branches, deploy and machines

- Feature work is a branch and a pull request into `dev`, and nothing
  merges without Zero's go.
- `dev` deploys to breakout.dhin.dev on the push (`deploy.yml`); `main`
  uploads an unpublished Wavedash build that Zero publishes by hand after a
  playtest ([deploy](docs/systems/deploy.md)).
- A pull request's check is `.github/workflows/pr.yml`'s `check` job, from
  PR #8; until #8 merges a pull request runs none: run `npm run check`.
- **void**, Zero's GPU machine: `/home/dn/Projects/dead-runners`. The
  instruments that drive a browser (shots, smoke, studio, kit) want its GPU.
- **The agents' box**, no GPU: `/workspace/studio/dead-runner`. There run
  them `--headless`, `ZB_CHROME` (or shots' `--chrome`) naming a script that
  starts Playwright's Chromium with `--use-angle=swiftshader
  --enable-unsafe-swiftshader`; slower, and shots' `gpu:` line names SwiftShader.

## Style

2-space, single quotes, semicolons, ES modules, TypeScript strict. A
comment says what the code cannot: a constraint, a trap, a unit, what a
number means. Never its history: no dates, no "it used to", no tallies —
git and the log have those. Link the note that has the rest; don't narrate
the obvious.

## Working light

A small change is small: make the edit, run `npm run typecheck`, stop, and
say what changed in a few lines. Unless the user asks, a change runs no
harness, measurement, screenshot loop or reviewer, and writes no notes,
log or memory. The one exception is a change to how the sim plays, which
still needs its `SIM_VERSION` bump. Before building anything visual, ask
in one line what the user pictures, and show one still afterwards, not a
loop. The docs catch up in one batch before shipping, when `npm run check`
names what went stale.

## Docs are part of a ship

The vault's rules are [docs/Home.md](docs/Home.md): a system note says what
IS, a log note what WAS, a number lives in one measurement, a decision is
superseded and never edited, one fact has one home.

- **When the check names a note, read it.** Fix what the change made false,
  then `--verify` it. Never verify a note unread, and never to silence the
  check.
- **Write only what a reader will need.** A new note only for a new system,
  screen or instrument. A decision only for a real choice with a reason. A
  log note only for a pass, a paragraph for a small change. A number
  replaces the old one in its measurement note.
- **Don't restate.** A rule has one home; everywhere else links it. A
  working-method lesson goes in [docs/log/lessons.md](docs/log/lessons.md).

This file stays under 400 lines, and `README.md` is the player's. No
changelogs.
