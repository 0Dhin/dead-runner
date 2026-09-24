---
kind: template
title: The carving brief (2026-09-24)
status: current
updated: 2026-09-24
---

# The carving brief — read before writing a note

Read `docs/Home.md` (the six kinds, the five rules) and the templates here.

**What you are doing.** Turning the old monoliths — `docs/architecture.md`
(5,090 lines), `CLAUDE.md` (3,383), `docs/ui.md`, `docs/levels.md`,
`docs/night.md`, `docs/brief.md`, `docs/lessons.md`, `plan.md` — into small
typed notes that are TRUE AGAINST THE CODE AT THIS COMMIT. The old docs are
your SOURCE, never your authority: every claim you keep, verify in `src/`
(or `scripts/`, `api/`, `test/`); a claim the code does not bear out is
either dropped or, if it was true once, moved to a log note as history and
said as such. Report every such falsehood you find.

**Rules, exactly.**
- Frontmatter as the template: `kind`, `title`, `status`, `updated:
  2026-09-24`, and `source:` — code paths that EXIST (check with `ls`).
  Decisions add `decided:` (the date in the source, else the pass date),
  `supersedes:`/`superseded-by:` where they apply, and `status: rejected`
  for anything "not taken". Logs add `date:`. Screens add `figma:` (W2 …).
  Instruments add `command:`. Measurements add `instrument:`.
- Links are RELATIVE MARKDOWN LINKS (`[the sim](../systems/sim.md)`), never
  wikilinks. Link to notes other agents will write by the planned filenames
  below; they will exist.
- A system note is PRESENT TENSE and says what IS. History → a log note
  (past tense, dated). Numbers → a measurement note (one table, the command
  above it). Reasons and alternatives → a decision note.
- Size caps: system ≤ 300 lines, screen ≤ 120, decision ≤ 60, log ≤ 200,
  measurement as long as its table. Over the cap, split.
- The repo's voice: short, concrete, WHY first, no filler, no narration of
  the obvious, no "this document describes". One fact has one home — link
  to it from everywhere else rather than restating it.
- Filenames are kebab-case. Decisions: `decisions/YYYY-MM-DD-slug.md`.
  Logs: `log/YYYY-MM-DD-slug.md`. Everything else as listed below.
- Write ONLY under your assigned files. Never edit the old docs, `CLAUDE.md`,
  `README.md`, any code, or another agent's notes. Keep tool output small
  (grep and sed ranges, never cat a monolith whole).

**The planned files** (every agent links to these by name):

systems/: sim.md · horde.md · balls.md · shields.md · survivors.md ·
night-and-board.md · difficulty-and-dread.md · run.md · profile-and-save.md ·
stash-and-fallen.md · economy-and-contracts.md · standings.md ·
lodge-and-siege.md · params-and-dev.md · render-stage-and-camera.md ·
render-set.md · render-light.md · render-bodies.md · render-bearer.md ·
render-ball-and-vfx.md · studio-and-art.md · performance.md · audio.md ·
shell-and-kit.md · deploy.md

screens/: title.md · tonight.md · loadout.md · picker.md · map.md ·
board-preview.md · hud.md · pause.md · draft.md · find.md · trader.md ·
cleared.md · dawn.md · overrun.md · walk.md · collection.md · item-ball.md ·
item-shield.md · item-survivor.md · item-pack.md · item-perk.md · drops.md ·
horde.md · places.md · place.md · contracts.md · standings.md · settings.md ·
account.md · stats.md · how-to-play.md · sound.md · full-game.md

instruments/: levels.md · counters.md · economy.md · shots.md · smoke.md ·
studio.md · sounds.md · engines.md · lift.md · kit-logo-icons.md ·
api-smoke.md

measurements/: balls.md · shields.md · marks.md · hands.md · dread.md ·
levels-bands.md · economy.md · siege.md · ball-test.md · lift.md ·
night-luma.md · sounds.md · performance.md

decisions/ and log/: each agent names its own, in its domain.
