# Zombie Breakout — initial plan

**Status:** discovery plan, now in execution. M1 (the no-art playability
prototype) is built in this repo — see `README.md`, and `docs/brief.md` for
the M0 decisions as taken. Asset copying remains gated by `ASSETS.md`.

## 1. Product thesis

Zombie Breakout is a fast, touch-first breakout game in a shallow, readable 3D
zombie diorama. The player steers a survival paddle at the bottom of an arena,
keeps a lethal ball in play, and turns its rebounds, modifiers, and occasional
weapons against a moving horde. A level ends when its horde/objective is
cleared; losing the ball costs a life or ends a short run.

The game should feel closer to *DX-Ball*'s immediate “one more try” loop than
to a third-person zombie action game. Zombies are the targets and the pressure,
not player-controlled characters. Three dimensions are for silhouette,
animation, depth, hit feedback, and atmosphere—not for a free-roaming camera
or expensive physics.

### Recommended first presentation

- **Landscape, fixed, near-top-down orthographic camera.** The arena keeps the
  classic wide paddle/left-to-right read while a slight pitch gives zombies and
  impacts depth. The camera never rotates during play.
- **One-thumb drag control.** A player drags anywhere in the lower safe control
  band; the paddle tracks horizontal movement without letting a thumb hide the
  horde. Tap to launch; pause is a distinct, reachable button.
- **A small arena, a living formation.** Zombies shamble, bunch, and advance or
  reposition in deliberate patterns. Their collision shapes remain simple and
  predictable. Early levels should use 8–24 live enemies, not a simulated
  “endless” crowd.
- **Arcade violence, not gore-dependent realism.** Strong knockback, flashes,
  pop-off pieces, and dissolves can sell hits while preserving an age-rating
  choice for later.

This is a starting recommendation, not a locked art direction.

## 2. The core loop to prove

1. Start a 60–120 second arena.
2. Launch and steer the ball with the paddle.
3. Hit moving zombies; each hit damages, staggers, or kills according to the
   ball's current state.
4. Keep the horde above a visible **breach line**. Formations can advance in
   short, telegraphed beats; a living zombie that crosses the line damages the
   player's shield/life and leaves the board. It never obscures or physically
   attacks the paddle without a specifically designed boss rule.
5. Catch drops that alter the next few seconds of play: multi-ball, pierce,
   fire, slow time, rail shot, and a board-clearing weapon are candidate
   families. The first prototype uses only multi-ball, pierce, and one
   clear-and-readable weapon effect.
6. Clear the encounter before running out of balls/lives or shield; earn score, stars,
   and an unlock or modifier choice.
7. Advance to a new formation, hazard, or boss-like zombie.

### Normal zombie behaviour — initial rule set

Zombies are a downward-moving horde, not free-roaming enemies. They begin in
the upper arena in a readable formation and make slow, deliberate advances
toward the player in short, telegraphed beats. Within a formation they may
shuffle sideways, change lanes, bunch, split, or follow a small authored
pattern; their movement stays bounded so the fast ball has fair, legible
targets.

The visible breach line, positioned above the paddle's safe control band, is
the normal interaction between the horde and the player. A living zombie that
crosses it costs a fixed, clearly communicated amount of shield/life and is
removed from the board. Ordinary zombies do **not** reach, collide with, wait
under, or path around the paddle. This preserves a clean rebound area and
prevents the player's thumb, the ball, and a crowd from competing for the same
small space.

“Hold the horde back” is reserved for an explicitly announced, time-limited
defensive modifier—such as a barricade or shield projected above the paddle.
It can stagger zombies and divert them sideways for a few seconds, but does
not change the paddle's normal ball collision or make general pathfinding a
core system. Bosses may break this rule only with a separately designed,
telegraphed encounter mechanic.

Design guardrails:

- The ball must remain legible at full speed. Its trail, shadow/contact cue,
  contrasting material, and audio must always answer “where is it going?”
- Each zombie must have a clear hit shape. A pretty animated mesh never gets
  to change a collision result unexpectedly.
- Movement makes rows interesting, but should not make the ball feel unfair.
  Start with authored lanes/patterns, bounded speed, and scheduled advance
  beats; add reactive steering or general pathfinding only after playtests
  demonstrate that it helps.
- The breach line is the horde's pressure mechanism. It must be visually and
  audibly telegraphed and cost a bounded, learnable amount; it cannot be a
  surprise failure caused by a zombie hidden under the player's thumb. The
  paddle's lower rebound zone stays free of ordinary zombies.
- Weapons amplify the ball game; they must not replace it with a twin-stick
  shooter.

## 3. Technical direction

### Separate the game from the picture

Build a compact, headless 2D arcade simulation and render it as a 3D scene.
The simulation owns arena coordinates, fixed-timestep movement, paddle/ball
state, zombie hitboxes/health, drops, score, and seeded level state. Three.js
only reads the simulation and presents it.

Use continuous/swept circle collision for the fast ball against arena bounds,
paddle, and zombie collision volumes. Use a uniform spatial grid for candidate
zombie hits. Do **not** begin with a general-purpose 3D rigid-body engine:
breakout needs exact, tunable rebound rules, and 2D swept tests avoid tunneling
without importing a large, harder-to-control simulation.

Run gameplay at a fixed rate (begin by testing 120 Hz and 60 Hz), render with
interpolation, and make all random level/power-up choices seedable. This makes
replays, balance tests, and later daily challenges practical without committing
to multiplayer.

### Web-first renderer and native path

- Start with TypeScript, Vite, and Three.js. Target **WebGL 2** for the first
  playable build, with a deliberately modest post-processing budget. It is the
  safest common baseline for Safari/iOS web views and Android devices.
- Keep the renderer adapter-shaped so a future WebGPU path can be evaluated,
  rather than making it a launch requirement. Three's `WebGPURenderer` can
  fall back to WebGL 2, but it has asynchronous startup and material
  restrictions that are needless risk for this first arcade game.
- Ship the web version as the source of truth; add PWA installability once the
  touch loop is pleasant and offline assets are defined.
- Do a small Capacitor Android/iOS wrapper **smoke test during the vertical
  slice**, then add the wrapper for real only once that slice is stable. Bundle
  the playable game and essential assets locally. Native haptics, notifications,
  purchases, analytics, and ads are future adapters behind interfaces—not
  prototype dependencies.
- Treat the wrapper as a real app: Apple requires functionality beyond a
  repackaged website, and both stores require a stable, meaningful experience.
  A touch-native game with offline play, haptics, game-state persistence, and
  native lifecycle handling is a stronger store submission than a URL in a
  shell.

### Zombie representation ladder

| Stage | Zombie body and motion | Why it exists |
| --- | --- | --- |
| Greybox | coloured capsules/boxes and simple bob/turn | prove ball feel before art costs |
| Vertical slice default | procedural “prim” puppet: a few shared box/capsule pieces, pose parameters, tint variants, instanced by part | carries forward the old project's readable low-cost body language without a skinned-mesh crowd |
| Hit/death signature | pooled, jointed 3D prim ragdoll, driven by the impact that killed it | makes a ball strike feel consequential and leaves a body where it fell |
| Optional close-up hero | one approved, optimized GLB zombie with a small authored animation set | title/boss/defeat moments where an individual mesh earns its cost |
| Later crowd escalation | billboard/mesh LOD or GPU-skinned experiment, only if a measured device budget needs it | never build crowd technology pre-emptively |

The default game needs **good hit-driven ragdolls and persistent corpses**. It
does not need active ragdolls for every enemy for the entire level, full
humanoid retargeting, multiplayer replication, a dynamic camera, or hundreds
of separately animated models. The system below makes that distinction
explicit.

### Physical hit and corpse system — a launch pillar

The player should be able to read a strike in the body: a ball hitting a
shoulder spins the zombie differently from a centre-mass hit; a lethal hit
releases it into a fall; and the end of a successful level shows the evidence
of the fight in bodies on the floor. This is a launch feature, not post-launch
polish.

Keep three concerns separate:

| Layer | Owns | Must not own |
| --- | --- | --- |
| Arcade simulation | swept ball/paddle/zombie-hitbox collision, damage, score, and the exact outgoing ball direction | ragdoll contacts or frame-rate-dependent physics |
| Presentation controller | live pose, hit location, death state, sound/particles, and the hand-off to/from physics | whether the ball hit or how it rebounded |
| Ragdoll physics | a zombie's segmented body, joints, floor/wall contacts, gravity, and visual impulse | gameplay collision, score, or ball velocity |

Use a small, pooled 3D Rapier world exclusively for active death ragdolls.
Each initial body should have a deliberately low segment count (pelvis/torso,
head, upper/lower arms, and upper/lower legs), primitive colliders, joint
limits, tuned mass distribution, damping, and a simple arena floor/boundary.
The render prim pieces follow those physics bodies. Do not use a skinned model
as the physics body; it may be layered on later only if it can follow the same
joint transforms.

Step the arcade simulation and the ragdoll world at fixed, independently
measured rates (initially evaluate 120 Hz/60 Hz for arcade collision and 60 Hz
for ragdolls); interpolate both only for rendering. No physics work is driven
by render-frame delta. The game remains fully playable if the ragdoll quality
tier lowers active-body count or the device falls back to 30 fps.

On a hit, the arcade collision chooses the hit point and normal. The
presentation maps that to a body region and applies a clamped impulse at that
point, with a directional spin component. A non-lethal hit normally plays a
short authored/procedural stagger so the live enemy remains readable; a
lethal/overkill hit releases its ragdoll. Power-ups may deliberately override
this policy (for example, an explosive shot launches a corpse) but every such
rule remains data-driven and bounded.

#### Corpse lifecycle

```text
live prim puppet → hit reaction → dynamic ragdoll → settled-pose snapshot → retiring/fading
                              \→ (non-lethal) recover to live puppet
```

1. **Dynamic:** the body tumbles, collides with the floor and other *active*
   ragdolls, and receives its initial impact. Keep this short and pool it.
2. **Settled-pose snapshot:** after stable low velocity for a defined window,
   record the segment transforms into a static, pooled corpse representation;
   then remove/disable the Rapier bodies and joints. The visible corpse stays
   exactly where it landed but costs no physics step.
3. **Retiring:** retain enough frozen bodies to make a cleared board feel
   earned; when over the visual cap, retire the oldest/farthest one with a
   readable fade, sink, or ash effect rather than a pop.

Initial budget to validate—not a promise until real-device profiling—is **6–8
active dynamic ragdolls and at least 24 frozen visible corpses** in the
vertical slice. The normal 24-zombie encounter must be clearable with those
24 bodies visible after the last kill. Production can raise the frozen-corpses
cap only after measurements; static prim snapshots are far cheaper than a
solver full of supposedly sleeping joints.

The ball initially collides only with live, arcade-owned zombie hitboxes. A
falling or frozen corpse may be visually struck and react with a tiny local
effect, but it does not change the ball's deterministic rebound. This protects
the skill game from unpredictable body piles. “Ball bounces through corpses”
or corpse-pushing can be a later, separately tested game modifier.

Ragdoll acceptance tests are visual as well as numerical: no joint separation,
no persistent jitter, no floor tunnelling, a readable fall direction for each
cardinal hit, no body teleport/pop at the live-to-physics hand-off, and no
physics objects retained after a snapshot or restart. Test the physics at a
fixed timestep; use real device captures to judge feel. Rapier's sleep state
is helpful for short-lived active bodies, but is not the corpse-retention
strategy.

### Performance and UX budgets to set before production

- 60 fps on two named mid-range phones for the normal encounter; a stable 30
  fps graceful tier is acceptable only as an explicit fallback.
- First vertical-slice benchmark: 24 visible prim zombies, 3 balls, drops,
  particles, HUD, intended lighting, 8 tumbling ragdolls, and 24 frozen
  corpses. Measure frame time, draw calls, physics-step time, JS heap, texture
  memory, boot time, and input latency on real iPhone and Android hardware.
- Create a dedicated “corpse storm” benchmark: kill an encounter rapidly,
  snapshot every corpse, restart, and repeat. It must prove that bodies,
  joints, render instances, audio voices, and particles return to their pools
  without growing memory or degrading later runs.
- One directional light, baked/simple arena shading, no real-time shadows from
  every zombie, and no full-screen effect unless it clears the target budget.
- Cap device pixel ratio/render scale; pause on loss of visibility; respect
  safe-area insets; do not depend on browser fullscreen or orientation lock on
  iPhone. The native wrapper may control orientation later.
- Pool balls, zombies, drops, particles, and audio voices. No per-frame object
  allocation in collision or render-update paths.

## 4. What to learn from `../dead`

The older project is a valuable laboratory, but it solves a much bigger and
different problem. Reuse its lessons selectively, after permission and asset
review—not by copying its entire engine.

### Reusable knowledge

| Old project evidence | Lesson for Zombie Breakout | Planned use |
| --- | --- | --- |
| `content/creatures/*` shares zombie definitions, speed rows, view code, corpse rules, and variant skins | Separate shared archetype rules from each variant's numbers/art | `zombies/` data describes health, radius, movement pattern, hit response, drop table, and presentation key |
| Old prim bodies are composed from shared geometry and posed procedurally | A stylized body can read without a separate skinned draw per enemy | build a much smaller, top-down-oriented prim puppet after greybox validation |
| `content/creatures/corpse.ts` measured settled jointed corpses as expensive and moves them through physical, frozen, and retiring states | Sleeping alone is not a sufficient large-corpse strategy | capture a settled pose, remove it from the solver, retain it as a static corpse visual, and cap/retire it deliberately |
| `packages/body` and `docs/ragdoll.md` separate hit impulses, muscle/pose control, ragdoll hand-off, rest, and recovery | Believable reactions require explicit state transitions and tests, not merely enabling gravity | make impact-to-body-region mapping, hand-off transforms, impulse tuning, and settle detection first-class systems |
| `docs/animation-scale.md` and performance measurements find skinned characters cannot be cheaply instanced in the ordinary path | Count visual bodies and bone work, not just triangles | use instancing/pooled primitives as default; reserve a skinned model for rare close-up moments |
| Old performance notes find extra scene passes, loose scene objects, and unmeasured optimizations costly | A “nice” effect is not free on phones | build a device test scene and make every visual feature tierable/measurable |
| The old game has fixed ticks, tests, replay-oriented state, and startup/pipeline warm-up lessons | Game feel should be reproducible and first-use hitches should be caught early | headless collision tests, seeded encounter test cases, preloading before a run |
| Existing mobile display code documents iPhone fullscreen/orientation limits | Browser capability must not be mistaken for a promise | responsive landscape UX with a visible rotate prompt, no blocked launch flow |

### Deliberately not carrying forward

- The old game's WebGPU-only, authoritative multiplayer, active-ragdoll
  implementation, open-world, avatar retargeting, wallet, and Cloudflare
  game-server machinery. Zombie Breakout will take the *corpse lifecycle lesson*,
  then build a smaller isolated ragdoll system for its fixed arena.
- A free 3D camera, physical limb dismemberment, generic terrain, or its large
  post-processing chain.
- Any model or audio binary merely because it happens to be present locally.

### Asset and rights gate — required before copying

The currently found reference material is useful for inspection only:

| Asset group | Location in `../dead` | Current finding | Plan status |
| --- | --- | --- | --- |
| Four zombie VRMs | `content/creatures/{zombie,tinyzombie,tankzombie,superzombie}/*.vrm` | No redistribution provenance is recorded in `ASSETS.md`; embedded VRM metadata says redistribution/commercial use is disallowed | **Deferred.** Do not copy or ship now; revisit only with a written commercial redistribution grant or replacements |
| Zombie sounds | `content/creatures/*.mp3`, `content/creatures/zombie/*.mp3` | `ASSETS.md` explicitly says later MP3 provenance is not recorded | **Deferred.** Do not copy or ship now; revisit only with documented rights |
| Prim body/animation implementation | `packages/body`, `packages/client`, `content/creatures/clip-gait.view.ts` | Technically informative, but this separate repository's source-license/owner approval has not been established | Inspect and document patterns; obtain owner approval before copying code; otherwise reimplement from the documented behaviour |

Before asset work, create `dead-runners/ASSETS.md` with a source URL or owner
grant, license, permitted platforms/commercial use, modification rights,
attribution requirement, and checksum for every non-original binary. This is a
release gate, not paperwork to defer to store submission.

## 5. Milestones

### M0 — decisions and reference audit

Deliverables: this plan refined into a one-page game brief; written answer on
asset/code rights; target-phone list; content rating direction; a small visual
reference board; and a testable definition of “fun” for the first run.

Exit criteria: we can state the initial arena dimensions, expected session
length, launch/control scheme, maximum normal live-zombie count, and which
assets are actually approved.

### M1 — no-art playability prototype

Implement a browser-only page with the headless simulation and flat/debug
rendering: paddle, ball, walls, three zombie hitbox types, health, a moving
formation with bounded lane movement and telegraphed downward advance beats,
breach line/shield, launch/recover/loss, score, pause, and touch/mouse/keyboard
input. Ordinary zombies are removed at the breach; they do not collide with or
path around the paddle.

Tests: swept collision edge cases, paddle rebound angles, ball speed cap,
multi-ball cleanup, deterministic replay of a seeded encounter, and no zombie
double-hit in one collision step. Add breach timing, shield loss, and a
zombie's removal at the breach to that test suite.

Exit criteria: a new player can understand and complete three short encounters
on a phone without instruction, can identify an advancing/breaching horde at a
glance, and never has an ordinary zombie obstructing the paddle's rebound
zone; gameplay is evaluated before any asset port.

### M1.5 — ragdoll feasibility spike

Build one prim zombie, its limited jointed ragdoll, the fixed arena floor, and
the live-pose-to-ragdoll hand-off. Fire representative front/back/side/low/high
hits, freeze a settled pose, and recycle it repeatedly. Use debug draw and
real-device video to tune joint limits, damping, impulse mapping, and the
hand-off before it lands in the game loop.

Tests: hit-region-to-impulse mapping; fixed-step reproducibility on the chosen
Rapier version; no leaked body/collider/joint handles across 100 pooled
deaths; settle snapshot reproduces segment transforms; and all ragdoll groups
are excluded from arcade-ball collision.

Exit criteria: ragdolls look intentional in all representative impacts, settle
without visible jitter or separation, and the active/frozen corpse budget
meets frame time on both target phones.

### M2 — vertical slice

Add one coherent environment, prim-zombie presentation, hit/kill feedback,
the full active-ragdoll → frozen-corpse lifecycle, three modifiers, sound
placeholders with known rights, local settings and saved progression, basic
accessibility options (reduced flash/shake, mute, left/right control
accommodation), a results screen, and a performance HUD available in
development. A completed slice board must visibly retain its defeated zombies.

Include the Capacitor smoke test on one Android and one iOS device. Test
interruption/resume, audio unlock, safe areas, rotation, cold start, and loss
of network.

Exit criteria: a polished five-to-ten-minute web session is stable on target
devices, benchmarks meet the budget, and testers ask for another level.

### M3 — production foundation

Add data-driven encounter definitions, a small zombie family, progression and
economy only after the core loop supports them, full asset pipeline, device
quality tiers, crash/error reporting with consent, privacy documentation, and
native lifecycle/haptic adapters.

Exit criteria: 15–30 varied, replayable encounters; all release assets have
rights records; real-device compatibility matrix is green.

### M4 — web and store release preparation

Produce web distribution/PWA, signed Android and iOS builds, icons,
screenshots/video, store copy, privacy disclosures, age-rating answers,
offline/error-state behavior, and reviewer notes. Add platform purchases/ads
only with a separate product and policy plan.

Exit criteria: store builds are feature-complete, locally playable, tested
from clean install, and clearly more than a wrapped website.

## 6. Decisions to refine next

1. **Deferred reference assets:** zombie VRMs and sounds are intentionally out
   of scope now. If revisited, first capture the owner grant and exact allowed
   files; until then, make original/appropriately licensed equivalents while
   retaining only behavioural lessons.
2. **Ragdoll intent:** should a non-lethal ball hit merely stagger a zombie, or
   can high-speed/weapon-modified impacts knock it down temporarily? The
   recommendation is stagger by default, knockdown only for clearly announced
   heavy effects, so the board stays readable.
3. **Tone and rating:** family-friendly arcade undead, teen action, or a more
   graphic horror presentation? This changes effects, store age ratings, art,
   and marketing.
4. **Run structure:** fixed handcrafted levels, roguelite runs assembled from
   encounter rooms, or both? Recommendation: hand-authored levels first;
   procedural runs only once the formation vocabulary is proven.
5. **Business model:** premium, free with cosmetics, free with ads, or undecided?
   Keep M1–M2 monetization-free so it cannot distort the fun test.
6. **Control confirmation:** validate the recommended landscape drag-paddle
   scheme with two or three people before committing UI/art to it. A portrait,
   one-handed variant is possible but changes the classic breakout geometry.

## 7. Research basis

- [Three.js WebGPURenderer guide](https://threejs.org/manual/en/webgpurenderer)
  — WebGPU initialization, WebGL 2 fallback, and material limitations.
- [Three.js GLTFLoader documentation](https://threejs.org/docs/pages/GLTFLoader.html)
  — planned future GLB loading/compression path.
- [Three.js update guidance](https://threejs.org/manual/en/how-to-update-things.html)
  and [cleanup guidance](https://threejs.org/manual/en/cleanup.html) — instance
  bounds and explicit GPU-resource lifetime.
- [Capacitor documentation](https://capacitorjs.com/docs) — a web-first route
  to iOS and Android wrappers with native plug-in seams.
- [Apple App Review Guidelines, 2.1 and 4.2](https://developer.apple.com/app-store/review/guidelines/)
  and [Google Play functionality policy](https://support.google.com/googleplay/android-developer/answer/9898783)
  — completeness, stability, and meaningful native-app experience expectations.
- [Rapier JavaScript sleeping guidance](https://rapier.rs/docs/user_guides/javascript/rigid_body_sleeping/),
  [joint guidance](https://rapier.rs/docs/user_guides/javascript/joints/), and
  [simulation structures](https://rapier.rs/docs/user_guides/javascript/simulation_structures/)
  — active-body sleep, ragdoll joint types, and the fixed-step/solver tradeoff.
- Local evidence reviewed: `../dead/ASSETS.md`, `../dead/docs/performance.md`,
  `../dead/docs/animation-scale.md`, `../dead/docs/horde-procgen.md`,
  `../dead/site/display.ts`, and the zombie/prim implementation folders named
  above.

## 8. The v3 build — the app around the board

The designs in Figma ▸ *v3 — Apple-informed* add an **app** to a game that
currently has a HUD and one modal card: about twenty screens on a twelve-piece
kit, and a meta-layer the code has none of — nights, routes, perks, finds,
scrap, contracts, a daily seed, a collection, places. `docs/ui.md` is the kit
and the screens; `docs/night.md` is the model above the board. This is the
order we build them in.

### The shape

A fourth layer beside sim/render/app, with the invariant that makes it
testable — the same one the sim already keeps:

```text
src/meta/   the night, the run, the profile. Never imports three, never
            touches the DOM. Deterministic from (daily seed, choices).
src/ui/     tokens.css — the only place a colour lives; kit/ — the twelve,
            named as in Figma; screens/ — one file per screen; shell.ts —
            the stack, the chrome, the sheets.
```

And the rules that keep twenty screens from becoming twenty dialects:

- **A screen never paints its own chrome.** It declares a nav bar, a tab bar,
  a material; the shell draws them.
- **A screen's own CSS is LAYOUT only.** A new look is a new kit variant.
  The three exceptions are the screens that ARE art: the start menu's eye
  field, the map, and the find's halo.
- **A screen is a row in a table**, the same as a zombie or a ball.

### The phases

- [x] **P1 · Tokens and the kit.** *(2026-09-14)* `ui/tokens.css` from the Figma variables;
      the twelve components; `kit.html`, a dev-only page showing every
      component in every state. *Exit:* the kit page photographs the same as
      the Figma kit stage at 393 wide, and `npm run check` is green.
- [x] **P2 · The shell.** *(2026-09-14)* The screen stack, chrome, material sheets and the
      screens' data contract; today's five screens (title / pause / cleared /
      over / won) moved onto it, and `app/hud.ts` left holding only the
      in-play HUD. *Exit:* the game plays exactly as it does now, with none of
      its DOM left in `index.html`.
- [x] **P3 · The start menu.** *(2026-09-14)* S1 and S2, the eye field seeded by the date.
      S2 replaces W1. *Exit:* a phone capture matches the Figma; the field
      costs 48 circles and animates on transform only.
- [x] **P4 · The night, headless.** *(2026-09-15)* `meta/night.ts` — a seeded
      route of seven nodes through the places; `meta/board.ts` — a threat
      number spent into a board; `meta/run.ts` — lives, shield, perks held,
      drops carried, scrap banked. The run took the ledger off the sim, so
      `Sim.next()` and `Phase`'s `'won'` are gone and a Sim plays whichever
      board it is handed. *Exit met:* same seed → same route; every route
      reaches Dawn, proved over all 2⁵ paths rather than sampled; the
      autopilot plays a whole night to dawn in `test/run.test.ts`.
- [x] **P5 · The night's screens.** *(2026-09-15)* W5 map, W6 node preview,
      W3 loadout, W7 take one, W8 find, W9 paused, W10 overrun, W11 dawn —
      and the draft's mechanism under them: `CONFIG.perks`, a bag of five
      floats the sim applies without learning a perk's name, and a drop
      carried out of a find that falls at the next board's opening. The pause
      button came off the HUD and the top edge became the gesture.
      *Exit met:* `scripts/smoke.mjs` plays a whole night start to dawn
      through the real screens, pressing what a player would press.
- [x] **P6 · The profile.** *(2026-09-15)* `meta/profile.ts` — a versioned
      save read defensively and salvaged field by field, scrap, ownership,
      unlocks by feat, hour cards as a bitmask per place, contracts whose
      progress is DERIVED off counters, and the stats W17 draws. `app/save.ts`
      is the only half that touches localStorage. The night is seeded by the
      DATE now, which is what `daily.ts` was built for. *Exit met:*
      `test/profile.test.ts` throws truncated, hand-edited, future-versioned
      and NaN-poisoned saves at it and proves the v0 → v1 migration off the
      pre-profile `zb.best`; `scripts/smoke.mjs` plays a night, reloads, and
      then corrupts the save and boots again.
- [x] **P7 · Between-night screens.** *(2026-09-15)* W2 Tonight, W12
      Collection, W14 The horde, W15 Contracts, W17 Stats, W18 Places,
      W19 a place and W20 Practice, on the tab bar's four. Practice pays zero
      and the rule lives in `recordNight`, not in whoever starts one.
      **W13 and W16 are not built and each for a reason:** an item's product
      page needs more than one item to own (P9), and the daily's histogram
      needs a field to rank against, which is a server this game does not
      have. Both are in `docs/ui.md`'s Open.
- [x] **P7b · A night can be left and come back to.** *(2026-09-17)* The
      design's Leave/Abandon pair and W2's Continue row, which waited on a
      run that survives leaving it: `Run.save/restore` (a saved night read
      like the profile, refused whole when a field it cannot do without is
      wrong), a board in progress kept as its opening ledger plus input log
      and REBUILT from them on reload (`sim/replay.ts`, hash-checked, an
      honest restart when a build changed the sim), the loadout on the
      map between boards, and the attempt scored to the night's own day.
      *Exit met:* `scripts/smoke.mjs` leaves a board mid-play, reloads, and
      comes back tick for tick; leaves on the map and comes back to it; and
      gives a night up through its confirm.
- [x] **P7c · The collection's pages.** *(2026-09-17)* W12 rebuilt as
      shelves (a new kit Shelf), W13 built for every table — a ball, a
      shield, a perk, the survivor — with the trade as paired bars, a record
      per row (`meta/record.ts`, tallied per board), the way in and one
      pinned action; W22 Drops; and `CONFIG.survivors`, a table of one that
      the rig wears, the profile remembers and the run carries, so the
      characters to come are rows. *Exit met:* `scripts/smoke.mjs` equips
      and buys through the pages and sees the hub beneath redrawn;
      `npm run shots` photographs the hub and every kind of page.
- [ ] **P8 · The places.** The Car Park, then the Park, then the Underpass,
      then the Rooftop — one `CONFIG.scenes` row each, one rule of the lane
      each, enforced by a test the way `test/dress.test.ts` already enforces
      the lane. *Exit:* the ball, hour and murk tests in `docs/night.md` pass
      for each. **The Park landed first (2026-09-18):** the terrace drop as
      a row of the hazard vocabulary (`SceneDef.lane`), the sunken garden as
      a ground height per side, a bigger horde (the pools went to 64), the tide (the sim streams a
      board past the live pool), the night's sky casts, and the route keeping
      a place to its hours; `test/park.test.ts` and the `park-*` stills hold
      it, the ball test passes in its lamps and under every cast.
- [ ] **P9 · The content tables.** The perk pool's remaining rows (the
      mechanism and the first eight landed with P5), and the ball rows the
      collection sells — rows in `CONFIG`, not code paths. **The paddles
      landed first (2026-09-15):** `CONFIG.paddles`, five rows, every one a
      sidegrade, earned by feat, find or price, one with the tap active (one
      verb, a shove); the loadout's paddle slot, W4's
      sheet for it, a Paddles shelf, and W8's permanent item. With them the
      paddle's finish and the HUD moving onto it (the two Figma pages,
      `docs/brief.md`). **The balls landed second (2026-09-16):**
      `CONFIG.balls`, five rows on the paddles' law, two verbs (a chill, a
      plough), the ball slot and W4's sheet for it, the Balls shelf, a hidden
      row, the find pool widened — and the ball rebuilt as a rig with one
      material for the set (`render/ball.ts`, `docs/brief.md`). **The
      survivors landed third (2026-09-18):** `CONFIG.survivors`, three rows
      on the paddles' law — the Keeper's dive (a sim verb) and the Relief's
      watch (input, and a rule about what a board banks) — the rig dressed
      by the row (build, gear, morph, motion), W4's sheet for the slot, the
      Relief's page and the map's preview; `test/survivors.test.ts`, `npm
      run shots` photographs both rigs and the dive's three beats, and
      `scripts/smoke.mjs` proves a Relief board plays itself and the thumb
      outranks it.

P1–P3 are the shell standing up with nothing new behind it. P4–P5 are the run
becoming a night. P6–P9 are content, and they are the part that scales with
time rather than with risk.
