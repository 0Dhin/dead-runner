---
kind: log
title: Bare hands, lost shields, the marks and the packs as objects
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/config/paddles.ts
  - src/config/stash.ts
  - src/config/marks.ts
  - src/meta/run.ts
  - src/render/paddle.ts
  - src/render/puppet.ts
  - test/marks.test.ts
---

# Bare hands, the marks and the packs (2026-09-24, midday)

The roguelike's second half, under a restated law: scrap buys progression
in the story and never on a ranked board
([decision](../decisions/2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md)).
`f6c4a30`, `b2ebced`, `490d6aa` (the meta), `bf6466d`, `351b6f8` (the
rig), `858aa3e`, `2947929` (measured), `5496d8e` (sticky), `c4ce544`,
`f708a76` (the packs rebuilt and photographed).

- **Every player begins bare-handed**
  ([decision, the Cordon is a find](../decisions/2026-09-24-hands-are-the-floor.md)).
  The width was measured on the reference that can miss: 0.9 lost two of
  three lives on the Street's first board; 1.1 clears both bare boards with
  nothing lost ([hands](../measurements/hands.md)). A v3 save was handed the
  Cordon, or its next night would have been bare-handed for no fault of its
  own. `SIM_VERSION` 4.
- **A fall loses the shield.** The replacement was 0.4 of its band until
  `npm run economy` found the shield tax — the nightly player bought
  shields back eighteen times in nine weeks for 6,000 scrap and never
  finished the shelf — so it is 0.25, and the Cordon is never bought back:
  a shelter hands it over again (`b2ebced`).
- **Then the hands became sticky**, the user's call — "catching the ball
  similar to how the net does" ([decision](../decisions/2026-09-24-hands-are-the-floor.md)).
  The width stayed: the reference taps a held ball at once, so the hold is
  a thumb's gain it cannot feel. `SIM_VERSION` 5.
- **The marks** ([decision](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md)),
  measured on `npm run counters -- --marks`, every row against itself: the
  ceiling held, every ball's own verb registered, knock registered on
  nothing ([decision](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md)), the
  Ember's `vs` was no mark ([decision](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md)),
  and a shield's width and pips barely registered for a reference that
  cannot feel width ([decision](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md)).
  A probe of two dozen human-played boards read the Rift 62 % stronger
  against the instrument's 13 %, so `test/marks.test.ts` holds what the
  instrument found ([marks](../measurements/marks.md)).
- **The rig.** Hands as a row with no object, the held ball over the head
  in both hands where this camera sees it clear of the helmet
  ([decision](../decisions/2026-09-24-hands-are-the-floor.md));
  the fallen wears your shield on a 32nd bone, rigid, because plumb on two
  bones drifted a tenth with the hunch
  ([decision](../decisions/2026-09-24-a-night-that-ends-early-leaves-a-fallen.md)).
- **The packs as objects**: a strap as one bar stuck out like a plank and a
  box round the waist was a slab from above, so both are pieces; the
  satchel hid the Keeper's number and the Sentry's band, so the number went
  to her shorts and the band to a duty belt, and the Sentry got a skin (he
  had been painted his jacket's slate)
  ([decision](../decisions/2026-09-24-the-pack-is-the-rigs.md)). The packs
  were photographed alone and the survivors re-shot with none
  ([decision](../decisions/2026-09-18-a-rows-art-is-a-capture.md)).

Systems: [stash-and-fallen](../systems/stash-and-fallen.md),
[shields](../systems/shields.md), [the bearer](../systems/render-bearer.md).
