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

# The docs became a vault (2026-09-24, the evening)

**What was.** `CLAUDE.md` at 3,384 lines and `docs/architecture.md` at
5,090, with `ui.md`, `levels.md`, `night.md`, `brief.md`, `lessons.md` and
`plan.md` beside them — every rule a paragraph carrying its history, its
numbers and its alternatives, restated in two or three files, and no way
to say which sentence had gone stale.

**What was done.** `3af840f` made the repo an Obsidian vault
([decision](../decisions/2026-09-13-docs-are-part-of-a-change.md)): six note
kinds with templates and caps ([Home](../Home.md)) and `scripts/docs.ts`
as the checker and the module canvas. `c5dc464` was the carving brief; six
agents carved the monoliths in parallel, each writing its own files
against the code with the old docs as a source and never an authority, and
reporting every claim the code did not bear out. `2cbb3f4` deleted the
monoliths (git history has them), rewrote `CLAUDE.md` as the constitution
and put `docs:check` in `npm run check`; `636ba03` fixed the renderer's
findings in the code.

**What the carve found false or stale**, each fixed in the note that owns
it now:

- **Numbers that had moved**: `SIM_VERSION` 5, not 3; the hard road's 30
  scrap, not 40; the run save v4; seventy contracts, not fifty; 22 perks;
  the retuned ball rows; the prices on the bands; a body's cost and the
  calibration boards' spend; the tide at 2.2×; the pool at 96.
- **Things that no longer exist**: a sky cast per night, `SceneDef.bands`,
  the daily and Practice, `Profile.pack`/`packKind`/`paddle`, one sound
  switch, three buses, the drone, the Standard's wake, the ceremony's sound
  rows.
- **Rules stated wrong**: a breach does not duck the world; `paddleFor`
  falls back to hands, not the Cordon; a body's `Prng` is seeded off its
  schedule index, not its slot; the Relief's unit is the level at a
  difficulty; a heavy shield's cap is over the root of the weight; the
  Rift's `good`; the Lodge has no `unlocks` row; `shaped()` records
  `?held`; `RunMods` is fifteen fields; scrap has seven sources mid-night.
- **Instruments**: `counters` has `--marks` and `--row`, `levels` has
  `--dread`, headless keeps the real GPU, six viewports, 32 bones.
- **Three bugs, not docs**: *Full wall* paid at four shields because its
  counter includes bare hands (it is 11 now); the packs' portraits had no
  row in `ASSETS.md`; three `Math.hypot` calls in per-frame paths.
- **About forty stale code comments** across `config/`, `render/`,
  `studio/`, the tests and the harnesses.

**The trim, the same evening.** Nine agents on disjoint paths. Seven cut
the code's comments from about 16,600 lines to about 7,000 — what stops a
wrong edit stays, history and tallies went — each proving with a guard that
printed every file's syntax tree without comments before and after. Two
merged the vault: decisions 245 → 103 (a rejection keeps its own note only
when it was a real fork), logs 49 → 43 true passes, systems and screens to
about two thirds, measurements to their table and command.

**The game at a glance.** `docs/canvases/game.canvas` replaced the
hand-drawn night loop: drawn by `scripts/overview.ts` from the tables and
the portraits, with the night, the places and ladders, the survivors,
packs, horde and drops, every shield and ball, scrap in and out, and what
opens what. The module map now draws the layers, what each folder reads,
and in red the five imports that reach up a layer. The checker fails
either canvas when its words drift from the code, and a code comment that
cites a missing note.

**Bugs the trim found, fixed the same evening**: a night left for now
after putting down a fallen who carried your shield came back without it
(`Run.save` dropped `recovered.paddle`); a saved night with no pack size
restored one slot; the drop halos faced the camera as it was at boot; the
runner's page described the Frost as half pace for two seconds; audio
sources stopped outside `stopAt`; the warning-lamp colour and the piece cap
were copied between the dresser and the reactions; a `Math.hypot` per
planned event; the studio's frames keyed by any string.

**Keeping it true, and small, without being asked.** The date-based stale
report could not see a same-day change and never failed, so every system,
screen and instrument note now carries `verified:`, a fingerprint of the
code its `source:` names with comments stripped (`scripts/fingerprint.ts`).
The check fails a note whose code changed until it is read and signed
again (`--verify`). The source lists were cut to what each note describes,
with `file#name` for one declaration of a big file, and a declaration
another note cites is a boundary, so a change inside the ball page flags
the ball page's note and nothing else. The no-history rule fails a date in
a comment, a test title or a present-tense note, which took 22 dated test
titles with it. A Stop hook in `.claude/settings.json` runs the check when
a turn ends with changes in the tree and hands problems back once.

**Owed**: the shields' table against today's baseline
([shields](../measurements/shields.md)); numbers for the three newest
sound rows ([sounds](../measurements/sounds.md)); the screen flow redrawn
by hand when a screen changes.
