// `?unlock` — EVERYTHING OPEN, FOR LOOKING AT IT (2026-09-18).
//
// The other dev switches shape the RUN: `?paddle=blade` plays the Blade
// whether or not it is earned, `?node=3` opens at the fourth board. None of
// them touches what you OWN, so the half of the app that is about owning
// things — the shelves, the pages' states, buying, the two hidden rows, the
// contracts, the stats — could only be reached by playing for it, or by
// editing `zb.profile` by hand. This is that, as a switch.
//
// THE PLAYER'S SAVE IS NOT TOUCHED. The profile below exists in memory for
// the session and nothing writes it down: `app/save.ts` swaps its sink under
// this flag, so `save()` is a no-op and `load()` never reads the real one.
// That is the same rule `shaped()` keeps for runs — a dev switch may not
// spend the daily or overwrite the night that is waiting — applied to the
// other half of the save.
//
// DEV SERVER ONLY, and for real: `import.meta.env.DEV` is a compile-time
// constant, so the one call site folds to `if (false)` in a deploy build and
// this module falls out of the bundle with it (`dev.ts` has the same
// standing). It is the one dev switch that is genuinely not in the live
// game — the run-shaping params above it are read unconditionally and do
// ship, harmless because a shaped run is nobody's daily, but present.

import { CONFIG, type SceneKind } from '../config.ts';
import { contractsAfter, emptyProfile, type Profile } from '../meta/profile.ts';

/** scrap enough to buy every priced row several times over and still be
 *  looking at an affordable one — the prices today add up to 1,240 */
const SCRAP = 9999;

/** a full bitmask of the hour bands, for `cards` and `held` */
const ALL_BANDS = (1 << CONFIG.night.bands.length) - 1;

/**
 * Everything open, on a profile that has plainly been played.
 *
 * Built ON `emptyProfile()` rather than written out, so a field added to the
 * Profile later arrives here with its real default instead of being missing —
 * the same reason `read()` salvages field by field rather than trusting a
 * shape. Every number is chosen to clear a gate rather than to look like a
 * record: the feats are the largest any row asks for, with room over.
 *
 * TWO THINGS ARE DELIBERATELY NOT DONE. `claimed` stays empty, so every
 * contract sits ready to claim and the claim flow is the thing you can
 * actually look at — a profile with them already banked shows nothing. And
 * `daily` stays unspent, so Tonight offers Play rather than a night already
 * walked.
 */
export function unlockedProfile(): Profile {
  const p = emptyProfile();
  const places = Object.keys(CONFIG.scenes) as SceneKind[];
  const cards: Partial<Record<SceneKind, number>> = {};
  for (const place of places) cards[place] = ALL_BANDS;
  return contractsAfter({
    ...p,
    scrap: SCRAP,
    // every row of every earned table. `owned` is one flat list of ids across
    // the three tables, which is why this is a concat and not three fields
    owned: [
      ...Object.keys(CONFIG.paddles),
      ...Object.keys(CONFIG.balls),
      ...Object.keys(CONFIG.survivors),
    ],
    // the feats every `unlock` row reads (`statOf`), clear of the largest
    // any of them asks: three dawns reveals the Lantern, one the Relief,
    // 03:00 — five hours past dusk — the Blade
    deepest: 12,
    nests: 10,
    dawns: 10,
    // the hour cards, and the watches the Relief may stand: every band of
    // every place, so W19's marks and its *watches it can take* list have
    // something in them
    cards,
    held: { ...cards },
    // THE ONE COUNTER THAT IS NOT A STAT. Stocktake asks whether you have
    // looked through the collection, and `statOf` reads that straight off
    // `contracts.collection` — a flag the app ticks the first time the tab
    // opens. Seeded here so the contract is done from boot like the rest,
    // rather than only after you happen to visit; `contractsAfter` reads it
    // on the way past and leaves it alone.
    contracts: { collection: 1 },
    stats: {
      ...p.stats,
      // enough history for the stats page to draw and for the kills feat
      // (the Barrier's 150) to be long past
      nights: 24, boards: 140, kills: 2400,
      killsBy: { walker: 1500, runner: 640, brute: 260 },
      breaches: 46, best: 18400, perfect: 31,
      drops: { multi: 38, pierce: 27, blast: 22 },
      hits: 9100, ballsLost: 63, ticks: 520_000,
      recent: [9100, 11200, 7400, 15300, 12800, 18400, 10600, 13900],
      days: 24, firstDay: 20260801,
      overruns: CONFIG.night.bands.map((_, i) => [8, 5, 3][i] ?? 2),
    },
  });
}
