---
kind: log
title: Bare hands, lost shields, the marks and the pack as an object — the meta half
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/config/paddles.ts
  - src/config/stash.ts
  - src/config/marks.ts
  - src/meta/profile.ts
  - src/meta/run.ts
  - scripts/counters.ts
---

# Bare hands, lost shields, the marks and the pack as an object — the meta half

The roguelike's second half the same day, under a restated law: scrap
buys progression in the story and never on a ranked board
([decision](../decisions/2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md)).
The rig's half — the hands drawn, the fallen's slung shield, the packs
built and photographed — is the bearer's log.

**Every player began bare-handed** ([decision](../decisions/2026-09-24-the-cordon-is-a-find.md)).
`hands` joined `CONFIG.paddles` with an empty build, a catch 1.1 wide and
`pips` 0 — a cap the sim reads before the perks' `shield` — so every body
through costs a life; a new profile's kit names it. The Cordon became a
FIND, and a shelter's pay became a find for a bare bearer (its pips would
land on nothing), `Run.find` handing the Cordon over first and `keep`
taking it up for the night; the app writes it into the kit and out of
`lost`. The width was measured on the reference that can miss
(`--paddle hands --human`): 0.9 lost two of three lives on Start, 1.1
clears both bare boards with nothing lost, and the boards after cost 15
lives over the night against the Cordon's handful. A v3 save was handed
the Cordon in `owned` (v3 → v4), or its next night would have been
bare-handed for no fault of its own.

**A fall lost the shield** (`Profile.lost`): `heldPaddles` is unlocked
minus lost, `paddleFor` falls back to hands, a lost row's page sells a
replacement at `stash.replace` of its price or the lowest band, and
putting the fallen down brings it back. The replacement was 0.4 until
`npm run economy` found the shield tax — the nightly player bought
shields back eighteen times in nine weeks for 6,000 scrap and never
finished the shelf — and it went to 0.25, with the Cordon never bought
back at all.

**The marks** ([decision](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md)):
two past the row on every ball and shield, each a `Partial<RunMods>`
folded by `Run.mods` for that row alone, bought in order (250 then 600)
once the row had cleared 6 then 15 boards; `run.marks` copied off the
profile wherever it changes and never saved with the run. `RunMods` grew
the shield's three dials (`contact`, `charges`, `paddleGain`). Measured
on `npm run counters -- --marks --seeds 6`: every ball's own verb
registered when it was the verb turned, `knock` on nothing, and a
shield's width and pips barely for a reference that cannot feel width —
so a shield's ladder is a tenth of width and a pip, held to the ceiling
(under a third stronger at mark III) and to costing nothing
([marks](../measurements/marks.md)). A probe of two dozen human-played
boards was tried and read the Rift 62 % stronger against the instrument's
13 %; `test/marks.test.ts` holds the dials in a second.

**The pack became an object** (`CONFIG.stash.packs`): three tiers earned
like any row — the satchel (3) every player's, the backpack (4) for
twelve boards survived, the rucksack (6) for 1,000 — `buyPack` buying and
wearing, `packSlots` the count, `Run.slots` fixed when a night is packed
so a bigger pack bought mid-walk does not grow a pack on the road, and a
page of its own in the collection.

**`SIM_VERSION` 5**, the same day: bare hands became STICKY (a catch
holds the ball, a tap throws it — the Net's rule), and the fingerprint
plays every shield row, hands included.

What it became: [stash-and-fallen](../systems/stash-and-fallen.md); the
day's third pass, the kits, is [its own log](2026-09-24-kits-and-the-roster-meta.md).
