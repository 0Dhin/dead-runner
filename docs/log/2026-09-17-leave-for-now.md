---
kind: log
title: Leave for now — a night that comes back exactly
status: current
updated: 2026-09-24
date: 2026-09-17
source:
  - src/meta/run.ts
  - src/sim/replay.ts
  - src/app/save.ts
  - src/meta/record.ts
---

# Leave for now — a night that comes back exactly

The design's Leave/Abandon pair and Tonight's Continue row both waited
on one thing: a run that survives leaving it. This pass built it on the
rule that a night is two things to save, and one of them was already a
replay ([decision](../decisions/2026-09-17-a-night-can-be-left-for-now.md)).

**Two exits.** *Leave for now* kept the night — the board stopped under
the tabs (the loop already refused to tick a board under a screen), the
run was written to `zb.run`, Tonight offered *Continue* — and *Give up
the night* became the old Leave, moved behind the game's one confirm
sheet because on a phone a Destructive button a row under Resume is a
slip away. The map's back slot said *Tonight* and kept the night too.

**Between boards the save was the ledger**: `Run.save()` — every decision
the night had made and nothing it could re-derive (the route came back
from the seed, the board from `boardFor`, the draft and the find from
their seeds). Written whenever the ledger changed hands and whenever the
player might not come back (pausing, leaving, the tab hidden,
`pagehide`), once per state since the tab going hidden fires blur,
visibilitychange and pagehide in a row.

**Mid-board the save was the ledger the board opened with plus its input
log.** `BoardLog` (`sim/replay.ts`): the tick it opened at, the ledger,
the recorder's sparse frames since, and `hashSim` of where it stood;
`rebuild` played the log into a fresh sim and handed it back only if the
hash agreed, else the board restarted as it opened — an honest restart,
never a silently wrong board, and the whole answer to a deploy changing
the sim under a saved night. The recorder became per-board. It had to be
the board's OWN opening ledger rather than `run.ledger()`, because a
shield swapped on a shelf mid-night is the next board's.

**Read like the profile, refused unlike it.** `Run.restore(unknown)`
checked every field but refused the night WHOLE where a field it could
not do without was wrong: a night with an unknown number of lives is not
a night, and the loss is one unfinished night. A row name off the
prototype chain was caught in review (`'constructor'` passed `in`) and
`isRow` became an OWN-key check shared with the profile (`meta/salvage.ts`).

**One run at a time.** Play was not offered while a night waited;
stashing a night to practise beside it was the alternative and was not
taken. *Continue* landed on the pause sheet, never mid-rally; a board
that ENDED before it was left was not settled at boot (review caught
that it would bank a finished night with its dawn never seen) — Continue
uncovers it and the ending lands through the frame loop's 900 ms.

**The record per row** (`meta/record.ts`, the same day): what each ball
and shield had done on the boards it was held on, tallied PER BOARD off
the row the sim held at `finish` since a night could now swap rows,
survivors per night, perks held to the end — the counters a future feat
or upgrade on a row would be written against. `addRecord` learned that a
`best` is the highest, never the sum (`NIGHT_BEST`).

**Proved in real time** by `scripts/smoke.mjs` booting `?seed=7&keep`: a
board that does not tick under the tabs, a reload bringing the board back
tick for tick, Continue on the pause sheet, and the confirm ending a
night with nothing left on the disk.

What it became: [run](../systems/run.md) and
[profile-and-save](../systems/profile-and-save.md). The saved run was
version 1 then; v2 came with the campaigns, v3 with the reshape, v4 with
the pack.
