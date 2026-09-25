// `?unlock`: everything open, for looking at the half of the app that is about
// owning things (docs/systems/params-and-dev.md). The profile lives in memory
// and `app/save.ts` stops every write, so the player's save is untouched. Dev
// server only: the one call site folds out of a deploy build, and this module
// with it.

import { BALL_KINDS, CONFIG, PACK_KINDS, PADDLE_KINDS, PLACES, SURVIVOR_KINDS, TIERS, type SceneKind, type BallKind } from '../config.ts';
import { dayIndex } from '../meta/daily.ts';
import { dailyDraw } from '../meta/dailies.ts';
import { isSiege, levelsOf, nightFor } from '../meta/night.ts';
import { derive, emptyProfile, type Profile } from '../meta/profile.ts';
import { recordsFor, type NightRecord, type PlaceRecord, type RowRecord } from '../meta/record.ts';

/** enough to buy every priced row several times over */
const SCRAP = 19_999;

/** every difficulty beaten and every level held by hand (`Profile.cleared`,
 *  `Profile.held`); the level mask is the place's own length */
const ALL_TIERS = (1 << TIERS.length) - 1;
const allLevels = (place: SceneKind): number => (1 << levelsOf(place)) - 1;

/** a record per place, the nights that ended put on the hard roads and Dawn */
function placeRecord(place: SceneKind, i: number): PlaceRecord {
  const night = nightFor(place, 'easy');
  const ended: number[] = night.nodes.map((n) => (n.hard ? 2 : n.roads.length === 0 ? 1 : 0));
  const nights = 14 - i * 4;
  return {
    nights,
    dawns: nights - ended.reduce((s, n) => s + n, 0),
    boards: nights * 5,
    // past every place contract's kills
    kills: nights * 130,
    breaches: nights * 2,
    ticks: nights * 20_000,
    best: 18400 - i * 3000,
    overruns: ended,
  };
}

/** a record per row, so every kit contract is done from boot */
const rowRecord = (): RowRecord => ({ boards: 30, cleared: 24, kills: 400, hits: 900, breaches: 12, ballsLost: 6, points: 60_000 });
const nightRecord = (): NightRecord => ({ nights: 8, dawns: 4, boards: 40, kills: 700, best: 12_000 });

/** Everything open, on a profile that has plainly been played. Built on
 *  `emptyProfile()` so a field added later arrives with its default. Every
 *  number clears a gate with room over. `claimed` stays empty, so every
 *  contract sits ready to claim. */
export function unlockedProfile(): Profile {
  const p = emptyProfile();
  const today = dayIndex();
  const cleared: Profile['cleared'] = {};
  const bests: Profile['bests'] = {};
  const held: Profile['held'] = {};
  for (const place of PLACES) {
    // a siege is never beaten: it has one difficulty and no ladder
    cleared[place] = isSiege(place) ? 0 : ALL_TIERS;
    // a best on every tier, so the picker and the place's page have a number
    bests[place] = Object.fromEntries(TIERS.map((t, i) => [t, 9400 + i * 5200]));
    held[place] = Object.fromEntries(TIERS.map((t) => [t, allLevels(place)]));
  }
  return derive({
    ...p,
    // the full game: the locked half is `?free`'s to show
    full: true,
    scrap: SCRAP,
    // every row of every earned table (`owned` is one flat list of ids)
    owned: [
      ...PADDLE_KINDS,
      ...BALL_KINDS,
      ...SURVIVOR_KINDS,
      ...PACK_KINDS,
    ],
    // past every feat any earned row reads (`statOf`) and every contract chain
    deepest: 12,
    nests: 10,
    dawns: 24,
    // every place beaten at every difficulty, and every level held by hand
    cleared,
    bests,
    held,
    // Stocktake's flag, which the app ticks the first time the tab opens
    contracts: { collection: 1 },
    // a stash worth packing: a dozen of every ball
    stock: Object.fromEntries(BALL_KINDS.map((k) => [k, k === 'standard' ? 0 : 12])) as Profile['stock'],
    granted: BALL_KINDS.filter((k) => k !== 'standard'),
    walks: { best: 31_000, longest: 2 },
    // a few looks owned and one worn
    looks: ['sentryOlive', 'cordonBlack', 'doorRed'],
    lost: [],
    // a different kit on each survivor, so the roster has three to show
    kits: {
      sentry: { paddle: 'cordon', packKind: 'rucksack', pack: Object.fromEntries(BALL_KINDS.map((k) => [k, k === 'frost' || k === 'wildfire' ? 2 : 0])) as Record<BallKind, number> },
      keeper: { paddle: 'net', packKind: 'backpack', pack: Object.fromEntries(BALL_KINDS.map((k) => [k, k === 'ember' ? 2 : k === 'arc' ? 1 : 0])) as Record<BallKind, number> },
      relief: { paddle: 'blade', packKind: 'satchel', pack: Object.fromEntries(BALL_KINDS.map((k) => [k, k === 'bowling' ? 2 : 0])) as Record<BallKind, number> },
    },
    marks: { cordon: 2, ember: 1, frost: 1 },
    worn: { survivors: {}, paddles: { cordon: 'cordonBlack' } },
    // the day's three counted from zero, so each is done; a week's streak behind
    daily: { day: today, base: Object.fromEntries(dailyDraw(today).map((id) => [id, 0])), claimed: [], streak: 6, last: today - 1 },
    stats: {
      ...p.stats,
      // past the kills feat and the longest contract chain's last step
      nights: 60, boards: 260, kills: 6000,
      killsBy: { walker: 3600, runner: 1500, brute: 900 },
      breaches: 46, best: 18400, perfect: 31,
      drops: { multi: 48, pierce: 37, blast: 32 },
      hits: 12000, ballsLost: 63, ticks: 520_000, spent: 140, recovered: 6, lost: 5,
      balls: recordsFor(BALL_KINDS, rowRecord),
      paddles: recordsFor(PADDLE_KINDS, rowRecord),
      survivors: recordsFor(SURVIVOR_KINDS, nightRecord),
      recent: [9100, 11200, 7400, 15300, 12800, 18400, 10600, 13900],
      overruns: CONFIG.night.bands.map((_, i) => [8, 5, 3][i] ?? 2),
      places: Object.fromEntries(PLACES.map((place, i) => [place, placeRecord(place, i)])) as Record<SceneKind, PlaceRecord>,
    },
  });
}
