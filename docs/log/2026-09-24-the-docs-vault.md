---
kind: log
title: The docs became a vault — the carve of 2026-09-24
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - docs/Home.md
  - scripts/docs.ts
---

# The docs became a vault

**What was.** `CLAUDE.md` at 3,384 lines and `docs/architecture.md` at
5,090, with `docs/ui.md`, `docs/levels.md`, `docs/night.md`,
`docs/brief.md`, `docs/lessons.md` and `plan.md` beside them — every rule
written as a paragraph carrying its history, its numbers and its
alternatives, restated in two or three of the files, and no way to say
which sentence had gone stale.

**What was done.** The repo root became an Obsidian vault
([decision](../decisions/2026-09-24-the-docs-are-a-vault.md)); six note
kinds with templates and caps ([Home](../Home.md)); `scripts/docs.ts` as
the checker and the module-canvas generator; two canvases drawn by hand
(the night's loop, the screen flow). Six agents carved the monoliths in
parallel — the sim and its rows, the meta, the renderer, the audio, the
shell and its screens, the instruments and the repo — each writing only
its own planned files AGAINST THE CODE at `c5dc464`, with the old docs as
a source and never an authority, and reporting every claim the code did
not bear out. Then the monoliths were deleted (git history has them),
`CLAUDE.md` was rewritten as the constitution, the 101 code comments that
cited an old doc were pointed at the note that replaced it, and
`docs:check` joined `npm run check`.

## What the carve found false or stale

The claims below stood in the old docs on 2026-09-24 and the code said
otherwise. Each is fixed in the note that now owns it; the ones that were
CODE COMMENTS were fixed in the code the same day.

- **Numbers that had moved.** `SIM_VERSION` said 3, was 5. The hard road
  pays 30 scrap, not 40. The run save is version 4, not 3. The contracts
  are 70 rows, not fifty; the perk pool 22, not thirty. The Void's pull is
  rate 2.5, the Wildfire's panic 1.6 and drops 0.6, the Arc reach 2.1 at
  jolt 2.6 and drops 0.35, the Comet a point per twenty units to one over.
  The Ember is 500 and the Bowling 1,000 and the Arc 2,000 (the bands),
  and the Frame is priced beside the Ram. A body costs 1 / 2.2 / 5 and the
  calibration boards spend 10 / 24.4 / 48 (the board generator's own header
  still recited 10 / 23 / 43). The tide is 2.2× the budget, not 1.5. The
  pool is 96, where one heading said 64. A duplicate find pays 30, a board
  12 as it clears, a skip 30.
- **Things that no longer exist.** A sky cast drawn per night from
  `STREAM.sky`; `SceneDef.bands` and `placeBand`; the daily and Practice;
  `stash.pack`, `Profile.pack`, `Profile.packKind`, `Profile.paddle` (a
  kit per survivor since v5); the audio's `Settings.sound` as the one
  switch (four levels and `musicInPlay`); three buses (four); a drone in
  the air; the Standard's wake (silent since the third pass); the six
  ceremony sound rows; `RunActions.sound` for the endings.
- **Rules stated wrong.** A breach does not duck the world — a lost life,
  the overrun and a blast do. `paddleFor` falls back to hands, not the
  Cordon, and the Cordon is a find, not open from the start. A body's
  `Prng` is seeded off its index in schedule order, not its slot. The
  Relief's unit is the LEVEL at a difficulty, not the place and hour band.
  A heavy shield's top speed is over the ROOT of the weight. The Rift's
  `good` is `['hazard']`, not empty. The Lodge has no `unlocks` row either
  (it opens through `economy.free`). `shaped()` also records `?held`. The
  standings' upsert is a `D1.batch` with a separate placement select, and
  `runs` keeps every accepted run. `RunMods` is fifteen fields, not five
  or six. Places open by the chain alone; `deepest`, `nests` and `dawns`
  earn rows and contracts only. Scrap comes from seven sources mid-night,
  not two.
- **Instruments.** `npm run counters` HAS `--marks` and `--row` (the notes
  said a flag was owed); `npm run levels` has `--dread`. Headless Chromium
  keeps the real GPU (the README said SwiftShader). The stills run on six
  viewports, not five. The bone table is 32, not 27 or 31. `test/` covers
  far more than the sim.
- **Rejected paths that read as current.** The roadmap's landscape, ortho
  camera, formations, Rapier ragdolls, M1.5 spike, Car Park / Underpass /
  Rooftop, W20 Practice; the lessons' "a lint guard is owed" (the sim uses
  no `Math` trig at all).
- **Three bugs, not docs.** The *Full wall* contract said "every shield
  there is" with `n: 5`, and the counter includes bare hands: it paid at
  four shields. It is 11 now (ten rows plus hands, the way *The full rack*
  counts the Standard). The packs' portraits had no row in `ASSETS.md`
  (three tracked binaries since the morning). Three `Math.hypot` calls sat
  in per-frame paths (a stretched sprite, a corpse's stain, a ball's wake)
  against the frame-hygiene rule; they are `sqrt` now.
- **Stale code comments** — about forty across `config/`, `render/`,
  `studio/`, the tests and the harnesses (the bone count, the atlas's
  cells, a bolt's life, the shield's lean-back that never shipped, the
  canisters' home, the studio's boxes and file type, the sky's history) —
  were fixed the same day. The tone helpers were no longer last in
  `kit.css`; they are again.

## Owed

- The shields' measurement table was taken against the pre-lean baseline
  (35 / 180); the baseline is 28 / 170 since the board pass and the hands.
  [measurements/shields](../measurements/shields.md) says so; re-run
  `npm run levels -- --paddle <row>` across the table.
- The sounds sheet was last run 2026-09-22; `recover`, `catchHands` and
  `holdHands` have no numbers yet ([measurements/sounds](../measurements/sounds.md)).
- The hand-drawn canvases are drawings; only the module canvas is
  generated. Redraw them when a screen or a phase of the night changes.
