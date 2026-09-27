// `?unlock`: everything open, for looking at the half of the app that is about
// owning things (docs/systems/params-and-dev.md). The profile lives in memory
// and `app/save.ts` stops every write, so the player's save is untouched. Dev
// server only: the one call site folds out of a deploy build, and this module
// with it.

import { BALL_KINDS, CONFIG, PACK_KINDS, PADDLE_KINDS, PLACES, ROLE_KINDS, TIERS, type SceneKind, type BallKind, type PackKind, type PaddleKind } from '../config.ts';
import { dayIndex } from '../meta/daily.ts';
import { dailyDraw } from '../meta/dailies.ts';
import { isSiege, levelsOf, nightFor } from '../meta/night.ts';
import { derive, emptyProfile, type Profile } from '../meta/profile.ts';
import { grown, mix, noKit, person, type Draw, type Person, type Remembered } from '../meta/people.ts';
import { recordsFor, type NightRecord, type PlaceRecord, type RowRecord } from '../meta/record.ts';

/** enough to buy every priced row several times over */
const SCRAP = 19_999;

/** every difficulty beaten and every level held by hand (`Profile.cleared`,
 *  `Profile.held`); the level mask is the place's own length */
const ALL_TIERS = (1 << TIERS.length) - 1;
const allLevels = (place: SceneKind): number => (1 << levelsOf(place)) - 1;

/** a record per place, the nights that ended put on Dawn at Easy, the hard
 *  roads at Medium, and both at Hard */
function placeRecord(place: SceneKind, i: number): PlaceRecord {
  const night = nightFor(place, 'easy');
  const on = { easy: [false, true], medium: [true, false], hard: [true, true] } as const;
  const ended = recordsFor(TIERS, (t): number[] => night.nodes.map((n) => ((n.hard && on[t][0]) || (n.roads.length === 0 && on[t][1]) ? 1 : 0)));
  const nights = 14 - i * 4;
  return {
    nights,
    dawns: nights - TIERS.reduce((s, t) => s + ended[t].reduce((a, n) => a + n, 0), 0),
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

/** a roster with one of everything: each kind, both bodies, every role, a
 *  recruit, a veteran and a legend, someone wounded and a machine damaged,
 *  each in a kit of their own */
function roster(seed: number): Person[] {
  const kit = (paddle: PaddleKind, packKind: PackKind, balls: Partial<Record<BallKind, number>>, ball: BallKind = 'standard'): Person['kit'] =>
    ({ ...noKit(), paddle, packKind, pack: { ...noKit().pack, ...balls }, ball });
  const who: [Draw, number, number, Person['kit']][] = [
    [{ kind: 'human', body: 'masc', role: 'sentry', joined: 'start' }, 12, 0, kit('cordon', 'rucksack', { frost: 2, wildfire: 1 }, 'ember')],
    [{ kind: 'human', body: 'fem', role: 'keeper', joined: 'start' }, 6, 1, kit('net', 'backpack', { arc: 2 }, 'ember')],
    [{ kind: 'cyborg', role: 'sentry', joined: 'recruit' }, 20, 0, kit('blade', 'satchel', { lantern: 1 }, 'bowling')],
    [{ kind: 'robot', role: 'relief', joined: 'shelter' }, 3, 2, kit('ram', 'satchel', {})],
    [{ kind: 'human', body: 'fem', role: 'sentry', joined: 'recruit' }, 0, 0, noKit()],
    [{ kind: 'human', body: 'masc', role: 'brawler', joined: 'recruit' }, 9, 0, kit('barrier', 'backpack', { bowling: 2 }, 'frost')],
    [{ kind: 'cyborg', body: 'fem', role: 'scout', joined: 'shelter' }, 2, 0, kit('gate', 'satchel', { ember: 1 }, 'void')],
  ];
  const out: Person[] = [];
  who.forEach(([draw, dawns, wounds, k], i) => {
    const p = person(mix(seed, i), draw, out.map((x) => x.name));
    out.push(grown({ ...p, wounds, kit: k, record: { nights: dawns + 3, dawns, boards: dawns * 5 + 7, kills: dawns * 120 + 40, best: 4000 + dawns * 600 } }));
  });
  return out;
}

/** the memorial with each ending on it */
function memorial(seed: number, taken: string[]): Remembered[] {
  const ends: [Draw, Remembered['end'], SceneKind, number][] = [
    [{ kind: 'human', role: 'sentry' }, 'lost', 'street', 1.5],
    [{ kind: 'human', role: 'keeper' }, 'rest', 'park', 3.2],
    [{ kind: 'robot', role: 'relief' }, 'scrapped', 'street', 4.6],
  ];
  return ends.map(([draw, end, place, hour], i) => {
    const who = person(mix(seed, 100 + i), draw, taken);
    taken.push(who.name);
    return { who: grown({ ...who, record: { nights: 9, dawns: 5, boards: 40, kills: 600, best: 9000 } }), end, place, hour, night: 20 + i * 7 };
  });
}

/** Everything open, on a profile that has plainly been played. Built on
 *  `emptyProfile()` so a field added later arrives with its default. Every
 *  number clears a gate with room over. `claimed` stays empty, so every
 *  contract sits ready to claim. */
export function unlockedProfile(): Profile {
  const p = emptyProfile(0x5eed);
  const today = dayIndex();
  const crew = roster(p.seed);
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
    // a few paints owned and one worn
    looks: ['cordonBlack', 'doorRed'],
    lost: [],
    roster: crew,
    survivor: crew[0].id,
    bunks: 2,
    memorial: memorial(p.seed, crew.map((x) => x.name)),
    marks: { cordon: 2, ember: 1, frost: 1 },
    worn: { paddles: { cordon: 'cordonBlack' } },
    // the day's three counted from zero, so each is done; a week's streak behind
    daily: { day: today, base: Object.fromEntries(dailyDraw(today).map((id) => [id, 0])), claimed: [], streak: 6, last: today - 1 },
    stats: {
      ...p.stats,
      // past the kills feat and the longest contract chain's last step
      nights: 60, boards: 260, kills: 6000,
      killsBy: { walker: 3600, runner: 1500, brute: 900, warden: 120 },
      breaches: 46, best: 18400, perfect: 31,
      drops: { multi: 48, pierce: 37, blast: 32 },
      hits: 12000, ballsLost: 63, ticks: 520_000, spent: 140, recovered: 6, lost: 5,
      balls: recordsFor(BALL_KINDS, rowRecord),
      paddles: recordsFor(PADDLE_KINDS, rowRecord),
      roles: recordsFor(ROLE_KINDS, nightRecord),
      recent: [9100, 11200, 7400, 15300, 12800, 18400, 10600, 13900],
      overruns: CONFIG.night.bands.map((_, i) => [8, 5, 3][i] ?? 2),
      places: Object.fromEntries(PLACES.map((place, i) => [place, placeRecord(place, i)])) as Record<SceneKind, PlaceRecord>,
    },
  });
}
