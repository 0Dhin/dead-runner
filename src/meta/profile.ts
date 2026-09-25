// The profile: what outlives a night. A save is never trusted: `read` takes
// `unknown` and always returns a valid Profile, salvaging field by field, so
// one corrupt number costs one number. The version is for renames, not
// validation — a field that changed meaning needs a `MIGRATIONS` row.
// Storage is `app/save.ts`. See docs/systems/profile-and-save.md.

import { BALL_KINDS, CONFIG, CONTRACT_IDS, DROP_KINDS, PADDLE_KINDS, PLACES, SURVIVOR_KINDS, TIERS, ZOMBIE_TYPES, marksOf, type BallKind, type MarkDef, type PackKind, type ContractOf, type ContractStat, type DropKind, type Earned, type PaddleKind, type SceneKind, type SurvivorKind, type Tier, type ZombieType } from '../config.ts';
import type { FallenOnRoad, Run, WalkLeg } from './run.ts';
import { bandOf, isSiege, lengthOf, levelsOf, pastDusk, type NightNode } from './night.ts';
import { NIGHT_BEST, addPlaceRecord, addRecord, copyRecords, emptyNightRecord, emptyPlaceRecord, emptyRowRecord, recordsFor, type NightRecord, type PlaceRecord, type RowRecord } from './record.ts';
import { count, ids, isCount, isObj, isRow } from './salvage.ts';

/** Bumped only when a field is renamed or changes meaning (`MIGRATIONS`). */
export const SAVE_VERSION = 5;

/** every bit of the `cleared` ladder set — one per difficulty (`TIERS`) */
const ALL_TIERS = (1 << TIERS.length) - 1;
const tierIndex = (tier: Tier): number => Math.max(0, TIERS.indexOf(tier));

export interface ProfileStats {
  nights: number;
  boards: number;
  kills: number;
  /** older saves salvage to zeros, so the split can be behind `kills` */
  killsBy: Record<ZombieType, number>;
  breaches: number;
  best: number;
  /** boards cleared at three stars */
  perfect: number;
  /** drops caught, by kind */
  drops: Record<DropKind, number>;
  hits: number;
  ballsLost: number;
  /** sim ticks spent on boards, lifetime */
  ticks: number;
  /** the last twenty nights' scores, oldest first */
  recent: number[];
  /** overruns per hour band (`CONFIG.night.bands`) */
  overruns: number[];
  /** records per row (`meta/record.ts`); `perks` counts nights held to the end */
  balls: Record<BallKind, RowRecord>;
  paddles: Record<PaddleKind, RowRecord>;
  survivors: Record<SurvivorKind, NightRecord>;
  perks: Record<string, number>;
  /** balls played off the pack, recovered from a fallen, and lost with one */
  spent: number;
  recovered: number;
  lost: number;
  /** a record per place (`PlaceRecord`); its `overruns` are by node id */
  places: Record<SceneKind, PlaceRecord>;
}

/** what one survivor holds when they go out (`Profile.kits`) */
export interface SurvivorKit {
  /** checked against what is held when a night is made (`paddleFor`) */
  paddle: PaddleKind;
  /** checked against what is open (`packKindFor`) */
  packKind: PackKind;
  /** what was packed last, packed again as far as the stash allows */
  pack: Record<BallKind, number>;
}

export interface Profile {
  v: number;
  /** the full game: a cached receipt the store re-says at boot. Not
   *  progress (Start over keeps it); read only by the gates */
  full: boolean;
  scrap: number;
  owned: string[];
  /** the last choice, checked against what is open where a night is made */
  place: SceneKind;
  tier: Tier;
  /** shields unlocked but not in hand, until taken back or replaced */
  lost: PaddleKind[];
  /** marks held (`CONFIG.marks`), by row id */
  marks: Record<string, number>;
  /** the survivor last chosen; the Sentry is the fallback */
  survivor: SurvivorKind;
  /** hours past dusk, so it only grows */
  deepest: number;
  nests: number;
  dawns: number;
  /** the difficulties beaten per place, a bitmask over `TIERS`: the whole of
   *  progress */
  cleared: Partial<Record<SceneKind, number>>;
  bests: Partial<Record<SceneKind, Partial<Record<Tier, number>>>>;
  /** levels cleared by hand per place and tier, a bitmask of node ids — so a
   *  reshaped campaign must empty it in a migration */
  held: Partial<Record<SceneKind, Partial<Record<Tier, number>>>>;
  contracts: Record<string, number>;
  claimed: string[];
  /** the day's three dailies (`meta/dailies.ts`) and the streak */
  daily: Daily;
  /** a count per ball row (`CONFIG.stash`); the Standard's is always 0 */
  stock: Record<BallKind, number>;
  /** rows whose starter balls were handed over, once (`grantStarters`) */
  granted: BallKind[];
  /** each survivor's own kit. The stash is shared; a shield may be on
   *  several survivors, and losing it takes it from all */
  kits: Record<SurvivorKind, SurvivorKit>;
  /** the one bearer a night left on the road, and what they carry */
  fallen: Fallen | null;
  walks: { best: number; longest: number };
  /** per place, the highest Dread rung a dawn was reached on */
  dread: Partial<Record<SceneKind, number>>;
  dreadPick: number;
  /** looks bought (`CONFIG.wardrobe`) and worn; never a number the sim reads */
  looks: string[];
  worn: { survivors: Partial<Record<SurvivorKind, string>>; paddles: Partial<Record<PaddleKind, string>> };
  /** the siege's record today; the all-time best is `bests[place]` */
  siege: SiegeRecord;
  stats: ProfileStats;
}

/** who a night left behind: the place and layer (either road), and what
 *  they carry */
export interface Fallen {
  place: SceneKind;
  depth: number;
  balls: Record<BallKind, number>;
  scrap: number;
  survivor: SurvivorKind;
  paddle: PaddleKind;
}

export interface SiegeRecord {
  /** the local day (`dayIndex`) these belong to; 0 is never */
  day: number;
  best: number;
  wave: number;
  runs: number;
}

export interface Daily {
  /** the local day (`dayIndex`) the three were drawn for; 0 is never */
  day: number;
  /** each drawn daily's counter at the draw; progress counts from here */
  base: Record<string, number>;
  claimed: string[];
  streak: number;
  last: number;
}

export function emptyProfile(): Profile {
  return {
    v: SAVE_VERSION,
    full: false,
    scrap: 0,
    owned: [],
    place: homePlace(),
    tier: 'easy',
    lost: [],
    marks: {},
    survivor: 'sentry',
    stock: noBalls(),
    granted: [],
    kits: allKits(noKit()),
    fallen: null,
    walks: { best: 0, longest: 0 },
    dread: {},
    dreadPick: 0,
    looks: [],
    worn: { survivors: {}, paddles: {} },
    deepest: 0,
    nests: 0,
    dawns: 0,
    cleared: {},
    bests: {},
    held: {},
    contracts: {},
    claimed: [],
    daily: { day: 0, base: {}, claimed: [], streak: 0, last: 0 },
    siege: { day: 0, best: 0, wave: 0, runs: 0 },
    stats: {
      nights: 0, boards: 0, kills: 0, killsBy: { walker: 0, runner: 0, brute: 0 }, breaches: 0, best: 0,
      perfect: 0, drops: { multi: 0, pierce: 0, blast: 0 }, hits: 0, ballsLost: 0, ticks: 0,
      recent: [], overruns: bandArray(), spent: 0, recovered: 0, lost: 0,
      balls: recordsFor(BALL_KINDS, emptyRowRecord),
      paddles: recordsFor(PADDLE_KINDS, emptyRowRecord),
      survivors: recordsFor(SURVIVOR_KINDS, emptyNightRecord),
      perks: {},
      places: placeRecords(),
    },
  };
}

const bandArray = (): number[] => CONFIG.night.bands.map(() => 0);

/** a count of every ball row, all nothing — the stash's shape, and a pack's */
export const noBalls = (): Record<BallKind, number> => recordsFor(BALL_KINDS, () => 0);
/** every player begins bare-handed: the Cordon is at the first shelter */
const noKit = (): SurvivorKit => ({ paddle: 'hands', packKind: 'satchel', pack: noBalls() });
const allKits = (kit: SurvivorKit): Record<SurvivorKind, SurvivorKit> => recordsFor(SURVIVOR_KINDS, () => ({ ...kit, pack: { ...kit.pack } }));
/** the kits salvaged field by field: an unknown row costs that field */
function kitsFrom(raw: unknown): Record<SurvivorKind, SurvivorKit> {
  const table = isObj(raw) ? raw : {};
  return Object.fromEntries(SURVIVOR_KINDS.map((k) => {
    const kit = isObj(table[k]) ? table[k] : {};
    return [k, {
      paddle: isRow(CONFIG.paddles, kit.paddle) ? kit.paddle : 'hands',
      packKind: isRow(CONFIG.stash.packs, kit.packKind) ? kit.packKind : 'satchel',
      pack: noStandard(rebuilt(noBalls(), kit.pack)),
    }];
  })) as Record<SurvivorKind, SurvivorKit>;
}

export const ballsIn = (b: Record<BallKind, number>): number => BALL_KINDS.reduce((n, k) => n + (k === 'standard' ? 0 : b[k] ?? 0), 0);

function placeRecords(): Record<SceneKind, PlaceRecord> {
  const out = {} as Record<SceneKind, PlaceRecord>;
  for (const place of PLACES) out[place] = emptyPlaceRecord(levelsOf(place));
  return out;
}

/** the place records off a save, overruns rebuilt at each place's length now */
function rebuiltPlaces(base: Record<SceneKind, PlaceRecord>, raw: unknown): Record<SceneKind, PlaceRecord> {
  const src = isObj(raw) ? raw : {};
  const out = {} as Record<SceneKind, PlaceRecord>;
  for (const place of PLACES) {
    const from = isObj(src[place]) ? src[place] : {};
    const ended = Array.isArray(from.overruns) ? from.overruns : [];
    out[place] = {
      nights: count(from.nights),
      dawns: count(from.dawns),
      boards: count(from.boards),
      kills: count(from.kills),
      breaches: count(from.breaches),
      ticks: count(from.ticks),
      best: count(from.best),
      overruns: base[place].overruns.map((_, i) => count(ended[i])),
    };
  }
  return out;
}

/** a keyed counter table rebuilt at today's keys: a stranger key is
 *  forgotten, a missing one is zero, a poisoned count costs one number */
function rebuilt<K extends string>(base: Record<K, number>, raw: unknown): Record<K, number> {
  const src = isObj(raw) ? raw : {};
  const out = {} as Record<K, number>;
  for (const k of Object.keys(base) as K[]) out[k] = count(src[k]);
  return out;
}

/** the same rule for a keyed table of records, two levels down */
function rebuiltRecords<K extends string, R extends object>(base: Record<K, R>, raw: unknown): Record<K, R> {
  const src = isObj(raw) ? raw : {};
  const out = {} as Record<K, R>;
  for (const k of Object.keys(base) as K[]) {
    const rec = { ...base[k] } as Record<string, number>;
    const from = isObj(src[k]) ? src[k] : {};
    for (const f of Object.keys(rec)) rec[f] = count(from[f]);
    out[k] = rec as unknown as R;
  }
  return out;
}

// ── reading a save ────────────────────────────────────────────────────────

/** a record of counters, keeping the entries that are counters */
function counters(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n) && n >= 0) out[k] = Math.floor(n);
  return out;
}

/** Migrations by from-version, run in order; each only reshapes. */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  // v0 → v1: the bare `zb.best` number kept before there was a profile
  0: (raw) => ({
    ...raw,
    stats: { ...(isObj(raw.stats) ? raw.stats : {}), best: count(raw.best) },
  }),
  // v1 → v2: places became campaigns. A v1 dawn could only be the Street on
  // Easy, so any dawn is that beaten, with its best; the rest is dropped
  1: (raw) => {
    const beat = count(raw.dawns) > 0;
    const stats = isObj(raw.stats) ? raw.stats : {};
    return {
      ...raw,
      cleared: beat ? { street: 1 } : {},
      bests: beat ? { street: { easy: count(stats.best) } } : {},
      held: {},
    };
  },
  // v2 → v3: the campaigns were reshaped. `held` is node ids, so every id
  // names a different level now: it is emptied, and re-earned
  2: (raw) => ({ ...raw, held: {} }),
  // v3 → v4: balls became a thing spent (new fields salvage to nothing, and
  // `grantStarters` hands every owned row its starters). The Cordon was open
  // from the start before and is a find now, so it is written into `owned`
  3: (raw) => ({ ...raw, owned: [...ids(raw.owned), 'cordon'] }),
  // v4 → v5: the profile's one kit (`paddle`, `packKind`, `pack`) is handed
  // to every survivor
  4: (raw) => ({
    ...raw,
    kits: Object.fromEntries(SURVIVOR_KINDS.map((k) => [k, { paddle: raw.paddle, packKind: raw.packKind, pack: raw.pack }])),
  }),
};

/** Any input at all → a valid Profile. Never throws, never returns null. */
export function read(input: unknown): Profile {
  let parsed = input;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed) as unknown; } catch { return emptyProfile(); }
  }
  if (!isObj(parsed)) return emptyProfile();

  // The version is not salvaged: absent is v0, a count is itself, anything
  // else is this build's — salvaging it to 0 would run destructive migrations
  let raw: Record<string, unknown> = parsed;
  let at = raw.v === undefined ? 0 : isCount(raw.v) ? raw.v : SAVE_VERSION;
  while (at < SAVE_VERSION && MIGRATIONS[at]) {
    raw = MIGRATIONS[at](raw);
    at++;
  }

  const base = emptyProfile();
  const stats = isObj(raw.stats) ? raw.stats : {};
  const overruns = Array.isArray(stats.overruns) ? stats.overruns : [];

  return derive({
    v: SAVE_VERSION,
    // only the literal `true` is a purchase
    full: raw.full === true,
    scrap: count(raw.scrap),
    owned: ids(raw.owned),
    place: isRow(CONFIG.scenes, raw.place) ? raw.place : homePlace(),
    tier: isRow(CONFIG.difficulty, raw.tier) ? raw.tier : 'easy',
    lost: ids(raw.lost).filter((id): id is PaddleKind => isRow(CONFIG.paddles, id) && id !== 'hands'),
    // a mark past a row's ladder is its top; an unknown row is forgotten
    marks: Object.fromEntries(Object.entries(counters(raw.marks)).filter(([id]) => marksOf(id).length > 0).map(([id, n]) => [id, Math.min(n, marksOf(id).length)])),
    survivor: isRow(CONFIG.survivors, raw.survivor) ? raw.survivor : 'sentry',
    stock: noStandard(rebuilt(base.stock, raw.stock)),
    granted: ids(raw.granted).filter((id): id is BallKind => isRow(CONFIG.balls, id)),
    kits: kitsFrom(raw.kits),
    fallen: fallenOf(raw.fallen),
    walks: { best: count(isObj(raw.walks) ? raw.walks.best : 0), longest: count(isObj(raw.walks) ? raw.walks.longest : 0) },
    // a rung past the ladder's top is the top
    dread: dreadsOf(raw.dread),
    dreadPick: Math.min(count(raw.dreadPick), CONFIG.dread.rungs.length),
    // each look worn only where it is owned and is that row's own
    looks: ids(raw.looks).filter((id) => isRow(CONFIG.wardrobe.outfits, id) || isRow(CONFIG.wardrobe.paints, id)),
    worn: wornOf(raw.worn, ids(raw.looks)),
    deepest: Math.min(CONFIG.night.span, count(raw.deepest)),
    nests: count(raw.nests),
    dawns: count(raw.dawns),
    // masked to the ladder this build has
    cleared: places(counters(raw.cleared), ALL_TIERS),
    bests: perTier(raw.bests),
    held: perTier(raw.held),
    contracts: counters(raw.contracts),
    claimed: ids(raw.claimed),
    daily: dailyOf(raw.daily),
    siege: siegeOf(raw.siege),
    stats: {
      nights: count(stats.nights),
      boards: count(stats.boards),
      kills: count(stats.kills),
      killsBy: rebuilt(base.stats.killsBy, stats.killsBy),
      breaches: count(stats.breaches),
      best: count(stats.best),
      perfect: count(stats.perfect),
      drops: rebuilt(base.stats.drops, stats.drops),
      hits: count(stats.hits),
      ballsLost: count(stats.ballsLost),
      ticks: count(stats.ticks),
      recent: (Array.isArray(stats.recent) ? stats.recent : []).slice(-20).map((v) => count(v)),
      spent: count(stats.spent),
      recovered: count(stats.recovered),
      lost: count(stats.lost),
      // the band table can grow between builds: rebuilt at today's length
      overruns: base.stats.overruns.map((_, i) => count(overruns[i])),
      balls: rebuiltRecords(base.stats.balls, stats.balls),
      paddles: rebuiltRecords(base.stats.paddles, stats.paddles),
      survivors: rebuiltRecords(base.stats.survivors, stats.survivors),
      // a perk this build no longer has is forgotten with its count
      perks: Object.fromEntries(Object.entries(counters(stats.perks)).filter(([id]) => isRow(CONFIG.perks, id))),
      places: rebuiltPlaces(base.stats.places, stats.places),
    },
  });
}

/** a poisoned day is 0, and the next boot draws afresh */
function dailyOf(raw: unknown): Daily {
  const d = isObj(raw) ? raw : {};
  return { day: count(d.day), base: counters(d.base), claimed: ids(d.claimed), streak: count(d.streak), last: count(d.last) };
}

function siegeOf(raw: unknown): SiegeRecord {
  const d = isObj(raw) ? raw : {};
  return { day: count(d.day), best: count(d.best), wave: count(d.wave), runs: count(d.runs) };
}

/** each row wears only a look that is owned and is its own */
function wornOf(raw: unknown, owned: string[]): Profile['worn'] {
  const src = isObj(raw) ? raw : {};
  const sv = isObj(src.survivors) ? src.survivors : {};
  const pd = isObj(src.paddles) ? src.paddles : {};
  const out: Profile['worn'] = { survivors: {}, paddles: {} };
  for (const k of SURVIVOR_KINDS) {
    const id = sv[k];
    if (typeof id === 'string' && owned.includes(id) && isRow(CONFIG.wardrobe.outfits, id) && CONFIG.wardrobe.outfits[id].survivor === k) out.survivors[k] = id;
  }
  for (const k of PADDLE_KINDS) {
    const id = pd[k];
    if (typeof id === 'string' && owned.includes(id) && isRow(CONFIG.wardrobe.paints, id) && CONFIG.wardrobe.paints[id].paddle === k) out.paddles[k] = id;
  }
  return out;
}

/** buy a look for a row that is yours, once, and wear it at once */
export function buyLook(p: Profile, id: string): Profile {
  const outfit = isRow(CONFIG.wardrobe.outfits, id) ? CONFIG.wardrobe.outfits[id] : null;
  const paint = isRow(CONFIG.wardrobe.paints, id) ? CONFIG.wardrobe.paints[id] : null;
  const look = outfit ?? paint;
  if (!look || p.looks.includes(id) || look.price > p.scrap) return p;
  if (outfit && !unlockedSurvivors(p).includes(outfit.survivor)) return p;
  if (paint && !unlockedPaddles(p).includes(paint.paddle)) return p;
  return wearLook({ ...p, scrap: p.scrap - look.price, looks: [...p.looks, id] }, id);
}

/** wear a look you own on its row — or, with `id` null and the row named,
 *  the row as issued */
export function wearLook(p: Profile, id: string | null, row?: SurvivorKind | PaddleKind): Profile {
  const worn = { survivors: { ...p.worn.survivors }, paddles: { ...p.worn.paddles } };
  if (id === null) {
    if (row && isRow(CONFIG.survivors, row)) delete worn.survivors[row];
    else if (row && isRow(CONFIG.paddles, row)) delete worn.paddles[row];
    return { ...p, worn };
  }
  if (!p.looks.includes(id)) return p;
  if (isRow(CONFIG.wardrobe.outfits, id)) worn.survivors[CONFIG.wardrobe.outfits[id].survivor] = id;
  else if (isRow(CONFIG.wardrobe.paints, id)) worn.paddles[CONFIG.wardrobe.paints[id].paddle] = id;
  return { ...p, worn };
}

/** the look worn, or the row as issued */
export const paletteOf = (p: Profile, k: SurvivorKind): [number, number, number] => {
  const id = p.worn.survivors[k];
  return id ? CONFIG.wardrobe.outfits[id].palette : CONFIG.survivors[k].palette;
};
export const paintOf = (p: Profile, k: PaddleKind): number => {
  const id = p.worn.paddles[k];
  return id ? CONFIG.wardrobe.paints[id].body : CONFIG.paddles[k].body;
};

function dreadsOf(raw: unknown): Partial<Record<SceneKind, number>> {
  const src = isObj(raw) ? raw : {};
  const out: Partial<Record<SceneKind, number>> = {};
  for (const place of PLACES) {
    const n = Math.min(count(src[place]), CONFIG.dread.rungs.length);
    if (n > 0 && !isSiege(place)) out[place] = n;
  }
  return out;
}

/** how far up the Dread ladder a place is open: nothing until beaten on
 *  Hard, then one rung past the highest dawn, never past the top */
export function dreadOpen(p: Profile, place: SceneKind): number {
  if (isSiege(place) || !beaten(p, place, 'hard')) return 0;
  return Math.min(CONFIG.dread.rungs.length, (p.dread[place] ?? 0) + 1);
}

/** the Standard is never a count: it never runs out */
function noStandard(b: Record<BallKind, number>): Record<BallKind, number> {
  return { ...b, standard: 0 };
}

/** the fallen, whole or not at all: anything less is no fallen, which costs
 *  what they carried and nothing else */
function fallenOf(raw: unknown): Fallen | null {
  if (!isObj(raw)) return null;
  if (!isRow(CONFIG.scenes, raw.place) || isSiege(raw.place)) return null;
  if (!isCount(raw.depth) || raw.depth >= lengthOf(raw.place)) return null;
  const balls = noStandard(rebuilt(noBalls(), raw.balls));
  const scrap = count(raw.scrap);
  const paddle: PaddleKind = isRow(CONFIG.paddles, raw.paddle) ? raw.paddle : 'hands';
  if (ballsIn(balls) === 0 && scrap === 0 && paddle === 'hands') return null;
  return {
    place: raw.place,
    depth: raw.depth,
    balls,
    scrap,
    survivor: isRow(CONFIG.survivors, raw.survivor) ? raw.survivor : 'sentry',
    paddle,
  };
}

/** a counter table keyed by place, rebuilt at today's places, each masked */
function places(src: Record<string, number>, mask: number): Partial<Record<SceneKind, number>> {
  const out: Partial<Record<SceneKind, number>> = {};
  for (const place of PLACES) {
    const n = (src[place] ?? 0) & mask;
    if (n > 0) out[place] = ladder(n);
  }
  return out;
}

/** A ladder is a prefix: Hard without Medium is unreachable, so the highest
 *  bit wins and everything under it is filled in. */
function ladder(mask: number): number {
  return (1 << (32 - Math.clz32(mask))) - 1;
}

/** a table keyed by place then tier, the same rule two levels down */
function perTier(raw: unknown, mask = 0): Partial<Record<SceneKind, Partial<Record<Tier, number>>>> {
  const src = isObj(raw) ? raw : {};
  const out: Partial<Record<SceneKind, Partial<Record<Tier, number>>>> = {};
  for (const place of PLACES) {
    const from = isObj(src[place]) ? src[place] : null;
    if (!from) continue;
    const row: Partial<Record<Tier, number>> = {};
    for (const tier of TIERS) {
      const n = count(from[tier]);
      if (n > 0) row[tier] = mask ? n & mask : n;
    }
    if (Object.keys(row).length) out[place] = row;
  }
  return out;
}

// ── what a night does to it ───────────────────────────────────────────────

// re-exported from `meta/night.ts` for the profile's callers and tests
export { bandOf, pastDusk };

/** what a night opened: a new place, the next difficulty, or a Dread rung */
export interface Opened {
  place: SceneKind;
  tier?: Tier;
  dread?: number;
}

/**
 * Fold a finished night into the profile: the one place a night's earnings
 * land, and the one moment the stash is settled. Pure, so the app can project
 * a night in progress. Easy beaten opens the next place and Medium; Medium
 * opens Hard; Hard opens Dread.
 */
export function recordNight(p: Profile, run: Run): { profile: Profile; opened: Opened[] } {
  const place = run.place;
  const tier = run.tier;
  const bit = 1 << tierIndex(tier);
  // read before the fold sets the bit: only a first dawn opens anything
  const again = ((p.cleared[place] ?? 0) & bit) !== 0;

  const out: Profile = {
    ...p,
    cleared: { ...p.cleared },
    bests: { ...p.bests, [place]: { ...(p.bests[place] ?? {}) } },
    held: { ...p.held, [place]: { ...(p.held[place] ?? {}) } },
    contracts: { ...p.contracts },
    stats: {
      ...p.stats, killsBy: { ...p.stats.killsBy }, drops: { ...p.stats.drops }, overruns: [...p.stats.overruns],
      balls: copyRecords(p.stats.balls), paddles: copyRecords(p.stats.paddles), survivors: copyRecords(p.stats.survivors), perks: { ...p.stats.perks },
      places: copyRecords(p.stats.places),
    },
  };

  // what the night banks (`Run.takings`): all at dawn or on a siege, a share
  // if it ends early, the rest on the fallen
  const early = run.early;
  const take = run.takings();
  out.scrap += take.banked;
  out.stock = { ...p.stock };
  out.stats.spent += run.spent;
  out.lost = p.lost.slice();
  if (run.recovered) {
    out.scrap += run.recovered.scrap;
    for (const k of BALL_KINDS) if (k !== 'standard') out.stock[k] += run.recovered.balls[k] ?? 0;
    if (run.recovered.paddle) out.lost = out.lost.filter((k) => k !== run.recovered!.paddle);
    out.stats.recovered++;
    out.fallen = null;
  } else if (run.fallenMet && p.fallen) {
    out.stats.lost += ballsIn(p.fallen.balls);
    out.fallen = null;
  }
  // what was played is spent; what is left comes home at dawn only
  for (const k of BALL_KINDS) {
    if (k === 'standard') continue;
    const was = out.stock[k];
    out.stock[k] = Math.max(0, early ? was - run.reserved[k] : was + run.carried[k] - run.reserved[k]);
  }
  // a night that ends early leaves a fallen carrying the pack, the unbanked
  // scrap and the shield; an unmet earlier fallen is gone for good
  if (early) {
    const balls = { ...run.carried, standard: 0 };
    const scrap = take.left;
    const shield = run.paddleKind !== 'hands' ? run.paddleKind : null;
    if (shield && !out.lost.includes(shield)) out.lost = [...out.lost, shield];
    if (ballsIn(balls) > 0 || scrap > 0 || shield) {
      if (out.fallen) out.stats.lost += ballsIn(out.fallen.balls);
      out.fallen = { place, depth: run.node.depth, balls, scrap, survivor: run.survivorKind, paddle: run.paddleKind };
    }
  }
  // records keep the night's own score: a walk's runs on across places
  const score = Math.max(0, run.score - run.scoreFrom);
  if (run.leg > 0 || run.outcome === 'dawn') {
    out.walks = {
      best: run.leg > 0 ? Math.max(p.walks.best, run.score) : p.walks.best,
      longest: run.outcome === 'dawn' ? Math.max(p.walks.longest, run.leg + 1) : p.walks.longest,
    };
  }
  out.stats.nights++;
  out.stats.boards += run.totals.boards;
  out.stats.kills += run.totals.kills;
  for (const t of ZOMBIE_TYPES) out.stats.killsBy[t] += run.totals.killsBy[t];
  for (const k of DROP_KINDS) out.stats.drops[k] += run.totals.drops[k];
  out.stats.perfect += run.totals.perfect;
  out.stats.hits += run.totals.hits;
  out.stats.ballsLost += run.totals.ballsLost;
  out.stats.ticks += run.totals.ticks;
  out.stats.breaches += run.totals.breaches;
  out.stats.best = Math.max(out.stats.best, score);
  out.stats.recent = [...p.stats.recent, score].slice(-20);
  for (const k of BALL_KINDS) addRecord(out.stats.balls[k], run.totals.byBall[k]);
  for (const k of PADDLE_KINDS) addRecord(out.stats.paddles[k], run.totals.byPaddle[k]);
  const who = out.stats.survivors[run.survivorKind];
  // a whole NightRecord, so a field added to the type is a compile error here
  if (who) {
    addRecord(who, {
      nights: 1,
      dawns: run.outcome === 'dawn' ? 1 : 0,
      boards: run.totals.boards,
      kills: run.totals.kills,
      best: score,
    }, NIGHT_BEST);
  }
  for (const id of run.perks) if (isRow(CONFIG.perks, id)) out.stats.perks[id] = (out.stats.perks[id] ?? 0) + 1;
  // a whole `PlaceNight` for the same reason; a dawn ends on no level
  addPlaceRecord(out.stats.places[place], {
    nights: 1,
    dawns: run.outcome === 'dawn' ? 1 : 0,
    boards: run.totals.boards,
    kills: run.totals.kills,
    breaches: run.totals.breaches,
    ticks: run.totals.ticks,
    best: score,
    endedAt: run.outcome === 'overrun' || (run.siege && run.outcome !== 'running') ? run.node.id : -1,
  });

  if (run.siege) {
    const fresh = run.day > p.siege.day;
    const s = fresh ? { day: run.day, best: 0, wave: 0, runs: 0 } : { ...p.siege };
    s.best = Math.max(s.best, run.score);
    s.wave = Math.max(s.wave, run.wave);
    s.runs++;
    out.siege = s;
  } else {
    for (const node of run.path) {
      out.deepest = Math.max(out.deepest, pastDusk(node.hour));
      if (node.type === 'nest') out.nests++;
    }
    if (run.outcome === 'overrun') out.stats.overruns[bandOf(pastDusk(run.node.hour))]++;
  }
  const row = out.bests[place]!;
  row[tier] = Math.max(row[tier] ?? 0, score);
  const watch = out.held[place]!;
  // `>>> 0`: a bitwise OR is signed, and a negative `held` would be salvaged
  // to zero on the next read, wiping every watch
  watch[tier] = ((watch[tier] ?? 0) | run.held) >>> 0;

  const opened: Opened[] = [];
  if (run.outcome === 'dawn') {
    out.dawns++;
    out.cleared[place] = (p.cleared[place] ?? 0) | bit;
    if (tier === 'hard' && !run.siege) {
      const was = dreadOpen(p, place);
      out.dread = { ...p.dread, ...(run.dread > 0 ? { [place]: Math.max(p.dread[place] ?? 0, run.dread) } : {}) };
      const now = dreadOpen(out, place);
      if (now > was) opened.push({ place, dread: now });
    }
    if (!again) {
      const next = TIERS[tierIndex(tier) + 1];
      if (next) opened.push({ place, tier: next });
      // the chain opens only off Easy
      if (tier === 'easy') {
        for (const k of PLACES) {
          if (CONFIG.unlocks[k]?.after === place) opened.push({ place: k });
        }
      }
    }
  }

  return { profile: derive(out), opened };
}

export const endsEarly = (run: Run): boolean => run.early;

// ── who holds a board ─────────────────────────────────────────────────────

/** cleared by hand at this difficulty, in the record or tonight's */
export function heldByHand(p: Profile, run: Run, node: NightNode): boolean {
  const bit = 1 << node.id;
  return ((((p.held[run.place] ?? {})[run.tier] ?? 0) | run.held) & bit) !== 0;
}

/** The Relief holds only a board already cleared by hand — never the
 *  fallen's, never one with Dread. Read where a board opens. */
export const reliefHolds = (p: Profile, run: Run, node: NightNode = run.node): boolean =>
  CONFIG.survivors[run.survivorKind].relief === true && heldByHand(p, run, node)
  && !run.fallenOn(node)
  && run.dread === 0;

export const heldFor = (p: Profile, place: SceneKind): { tier: Tier; at: number; of: number }[] => {
  const of = levelsOf(place);
  return TIERS.map((tier) => ({ tier, at: bitsIn((p.held[place] ?? {})[tier] ?? 0, of), of }));
};

/** bits set below `of`: a mask off a disk may name levels this build lacks */
function bitsIn(mask: number, of: number): number {
  let n = 0;
  for (let i = 0; i < of; i++) if (mask & (1 << i)) n++;
  return n;
}

/** The counter each contract stat and each row's feat reads — one resolver,
 *  so a row can never name what the profile does not keep. A qualifier a
 *  stat has no use for is ignored. */
export function statOf(p: Profile, stat: ContractStat, of: ContractOf = {}): number {
  const rec = of.ball ? p.stats.balls[of.ball] : of.paddle ? p.stats.paddles[of.paddle] : null;
  const who = of.survivor ? p.stats.survivors[of.survivor] : null;
  const here = of.place ? p.stats.places[of.place] : null;
  switch (stat) {
    // a row's boards are the ones cleared on it
    case 'boards': return rec ? rec.cleared : who ? who.boards : here ? here.boards : p.stats.boards;
    case 'kills': return of.type ? p.stats.killsBy[of.type] : rec ? rec.kills : who ? who.kills : here ? here.kills : p.stats.kills;
    case 'dawns': return who ? who.dawns : here ? here.dawns : p.dawns;
    case 'nights': return who ? who.nights : here ? here.nights : p.stats.nights;
    case 'nests': return p.nests;
    case 'deepest': return p.deepest;
    case 'collection': return p.contracts.collection ?? 0;
    case 'overruns': return p.stats.overruns.reduce((s, n) => s + n, 0);
    case 'hits': return rec ? rec.hits : p.stats.hits;
    case 'perfect': return p.stats.perfect;
    case 'drops': return of.drop ? p.stats.drops[of.drop] : DROP_KINDS.reduce((s, k) => s + p.stats.drops[k], 0);
    case 'cleared':
      if (of.place && of.tier) return beaten(p, of.place, of.tier) ? 1 : 0;
      if (of.place) return bitsIn(p.cleared[of.place] ?? 0, TIERS.length);
      return PLACES.reduce((s, k) => s + bitsIn(p.cleared[k] ?? 0, TIERS.length), 0);
    case 'held': {
      if (!of.place) return 0;
      const row = p.held[of.place] ?? {};
      const of_ = levelsOf(of.place);
      if (of.tier) return bitsIn(row[of.tier] ?? 0, of_);
      return bitsIn(TIERS.reduce((m, t) => (m | (row[t] ?? 0)) >>> 0, 0), of_);
    }
    // a row's own feat may never name these, or the read would ask itself
    case 'balls': return unlockedBalls(p).length;
    case 'shields': return unlockedPaddles(p).length;
    case 'spent': return p.stats.spent;
    case 'recovered': return p.stats.recovered;
    case 'walked': return p.walks.longest;
  }
}

/** contracts are derived, never incremented, so a new one is already as far
 *  along as history says */
export function contractsAfter(p: Profile): Profile {
  const contracts = { ...p.contracts };
  for (const [id, def] of Object.entries(CONFIG.contracts)) {
    contracts[id] = Math.min(def.n, statOf(p, def.stat, def.of));
  }
  return { ...p, contracts };
}

/** everything derived off the counters; run wherever they can have moved */
export function derive(p: Profile): Profile {
  return grantStarters(contractsAfter(p));
}

/** a ball row becoming yours brings `stash.starter` balls, once (`granted`) */
export function grantStarters(p: Profile): Profile {
  const due = unlockedBalls(p).filter((k) => k !== 'standard' && !p.granted.includes(k));
  if (due.length === 0) return p;
  const stock = { ...p.stock };
  const pack = { ...kitOf(p).pack };
  // and into the pack where there is room, so a new ball gets played
  let room = packSlots(p) - ballsIn(pack);
  for (const k of due) {
    stock[k] += CONFIG.stash.starter;
    const n = Math.max(0, Math.min(room, CONFIG.stash.starter));
    pack[k] = (pack[k] ?? 0) + n;
    room -= n;
  }
  return withKit({ ...p, stock, granted: [...p.granted, ...due] }, { pack });
}

/** the fallen this place holds, as a night meets them, or null */
export function fallenIn(p: Profile, place: SceneKind): FallenOnRoad | null {
  const f = p.fallen;
  if (!f || f.place !== place || isSiege(place)) return null;
  return { depth: f.depth, balls: { ...f.balls }, scrap: f.scrap, survivor: f.survivor, paddle: f.paddle };
}

/** the next place on the chain at the same difficulty, if open — read after
 *  the dawn is banked, so a first dawn can walk into what it opened */
export function walkTo(p: Profile, run: Run): SceneKind | null {
  if (run.siege || run.outcome !== 'dawn') return null;
  const next = PLACES.find((k) => CONFIG.unlocks[k]?.after === run.place && !isSiege(k));
  return next && tierOpen(p, next, run.tier) ? next : null;
}

/** Walking on: the walk's scrap is taken back out of the balance the dawn
 *  banked it into, since carried on it is at risk again. */
export function walkOn(p: Profile, run: Run): { profile: Profile; leg: WalkLeg } {
  const scrap = Math.min(p.scrap, run.scrap + run.carriedScrap);
  const carried = noBalls();
  for (const k of BALL_KINDS) if (k !== 'standard') carried[k] = Math.min(run.carried[k], p.stock[k]);
  return {
    profile: { ...p, scrap: p.scrap - scrap },
    leg: { leg: run.leg + 1, score: run.score, lives: run.lives, shield: run.shield, perks: run.perks.slice(), reserved: { ...carried }, carried, scrap },
  };
}

export function buyBalls(p: Profile, kind: BallKind, n: number): Profile {
  const cost = CONFIG.stash.price[kind] * n;
  if (kind === 'standard' || n <= 0 || cost > p.scrap || !unlockedBalls(p).includes(kind)) return p;
  return { ...p, scrap: p.scrap - cost, stock: { ...p.stock, [kind]: p.stock[kind] + n } };
}

/** the pack a night can take: what was packed, as far as the stash holds it
 *  and the pack has room */
export function packFor(p: Profile, want?: Record<BallKind, number>, who: SurvivorKind = p.survivor): Record<BallKind, number> {
  const w = want ?? kitOf(p, who).pack;
  const out = noBalls();
  let room = packSlots(p, who);
  for (const k of BALL_KINDS) {
    if (k === 'standard' || !unlockedBalls(p).includes(k)) continue;
    const n = Math.min(w[k] ?? 0, p.stock[k], room);
    out[k] = n;
    room -= n;
  }
  return out;
}

/** On the tab: a chained contract once the one before is paid, a place's
 *  once it opens, a row's once it is yours. Visibility only. */
export function contractShown(p: Profile, id: string): boolean {
  const def = CONFIG.contracts[id];
  if (!def) return false;
  // the contracts are the full game's
  if (!p.full) return false;
  if (def.after && !p.claimed.includes(def.after)) return false;
  const of = def.of ?? {};
  if (of.place && !placeOpen(p, of.place)) return false;
  if (of.place && of.tier && !tierOpen(p, of.place, of.tier)) return false;
  if (of.ball && !unlockedBalls(p).includes(of.ball)) return false;
  if (of.paddle && !unlockedPaddles(p).includes(of.paddle)) return false;
  if (of.survivor && !unlockedSurvivors(p).includes(of.survivor)) return false;
  return true;
}

/** contracts shown, done and not yet paid — the tab bar's dot */
export const contractsReady = (p: Profile): string[] =>
  CONTRACT_IDS.filter((id) => contractShown(p, id) && contractDone(p, id) && !p.claimed.includes(id));

export const contractDone = (p: Profile, id: string): boolean =>
  (p.contracts[id] ?? 0) >= (CONFIG.contracts[id]?.n ?? Infinity);

export function claim(p: Profile, id: string): Profile {
  const def = CONFIG.contracts[id];
  if (!def || !contractDone(p, id) || p.claimed.includes(id)) return p;
  // a contract on a ball row pays some of that row too (`ContractDef.balls`)
  const ball = def.of?.ball;
  const stock = def.balls && ball && ball !== 'standard' ? { ...p.stock, [ball]: p.stock[ball] + def.balls } : p.stock;
  return { ...p, scrap: p.scrap + def.pay, stock, claimed: [...p.claimed, id] };
}

// ── what it opens ─────────────────────────────────────────────────────────

export const beaten = (p: Profile, place: SceneKind, tier: Tier): boolean =>
  ((p.cleared[place] ?? 0) & (1 << tierIndex(tier))) !== 0;

export const clearedFor = (p: Profile, place: SceneKind): boolean[] =>
  TIERS.map((tier) => beaten(p, place, tier));

export const bestOf = (p: Profile, place: SceneKind, tier: Tier): number =>
  (p.bests[place] ?? {})[tier] ?? 0;

// ── the free game and the full one ────────────────────────────────────────

/** the entitlement, distinct from the chain; read where a night is made too */
export const entitled = (p: Profile, place: SceneKind): boolean => p.full || freePlace(place);

/** a place in the free game (`CONFIG.economy.free`) */
export const freePlace = (place: SceneKind): boolean => CONFIG.economy.free.includes(place);

/** where every new player lands: the first place of the free game */
export const homePlace = (): SceneKind => CONFIG.economy.free[0] ?? PLACES[0];

/** What was asked if entitled (or on the dev server), else the remembered
 *  choice. A `?place=` past the chain is a shaped run and banks nothing. */
export const placeAllowed = (p: Profile, asked: SceneKind | null | undefined, dev: boolean): SceneKind => {
  const place = asked ?? chosenPlace(p);
  return dev || entitled(p, place) ? place : chosenPlace(p);
};
/** the (place, tier) pairs there are to beat; a siege is never beaten */
export const beatable = (): number => PLACES.filter((k) => !isSiege(k)).length * TIERS.length;
/** the places as a screen lists them: the free game first. `PLACES` keeps
 *  table order, since a campaign's seed hashes its index */
export const placeOrder = (): SceneKind[] => [...PLACES.filter(freePlace), ...PLACES.filter((k) => !freePlace(k))];

/** A chain: each place opened by beating the one before on Easy, never by
 *  scrap, and only for a player entitled to it. */
export function unlockedPlaces(p: Profile): SceneKind[] {
  return PLACES.filter((place) => placeOpen(p, place));
}

export const placeOpen = (p: Profile, place: SceneKind): boolean => {
  if (!entitled(p, place)) return false;
  const by = CONFIG.unlocks[place];
  return !by || beaten(p, by.after, 'easy');
};

export function tierOpen(p: Profile, place: SceneKind, tier: Tier): boolean {
  if (!placeOpen(p, place)) return false;
  // a siege has one difficulty: the climb is its difficulty
  if (isSiege(place)) return tier === 'easy';
  const i = tierIndex(tier);
  return i === 0 || beaten(p, place, TIERS[i - 1]);
}

/** what opens a tier, in the player's words */
export const tierWayIn = (tier: Tier): string | null => {
  const i = tierIndex(tier);
  return i === 0 ? null : `Beat ${CONFIG.difficulty[TIERS[i - 1]].name} to open ${CONFIG.difficulty[tier].name}`;
};

/** the remembered choice if still open, else the defaults */
export const chosenPlace = (p: Profile): SceneKind => (placeOpen(p, p.place) ? p.place : homePlace());
export const chosenTier = (p: Profile, place: SceneKind = chosenPlace(p)): Tier =>
  (tierOpen(p, place, p.tier) ? p.tier : 'easy');

/** The rows of an earned table the player has, derived: no way in is open
 *  from the start, a feat row when its counter says so, else `owned`. */
export function unlockedIn<K extends string>(table: Record<K, Earned>, p: Profile): K[] {
  const out: K[] = [];
  for (const id of Object.keys(table) as K[]) {
    const def = table[id];
    if (p.owned.includes(id)) { out.push(id); continue; }
    if (def.cost !== undefined || def.find) continue;
    if (def.unlock && statOf(p, def.unlock.stat) < def.unlock.n) continue;
    out.push(id);
  }
  return out;
}

export const unlockedPaddles = (p: Profile): PaddleKind[] => unlockedIn(CONFIG.paddles, p);
export const unlockedBalls = (p: Profile): BallKind[] => unlockedIn(CONFIG.balls, p);
export const unlockedSurvivors = (p: Profile): SurvivorKind[] => unlockedIn(CONFIG.survivors, p);

/** the shields in hand: unlocked and not lost (bare hands can never be) */
export const heldPaddles = (p: Profile): PaddleKind[] => unlockedPaddles(p).filter((k) => !p.lost.includes(k));
export const kitOf = (p: Profile, who: SurvivorKind = p.survivor): SurvivorKit => p.kits[who];
/** the one writer of a kit */
export const withKit = (p: Profile, patch: Partial<SurvivorKit>, who: SurvivorKind = p.survivor): Profile =>
  ({ ...p, kits: { ...p.kits, [who]: { ...p.kits[who], ...patch } } });
/** the survivor's shield if in hand, else bare hands — never another */
export const paddleFor = (p: Profile, who: SurvivorKind = p.survivor): PaddleKind => (heldPaddles(p).includes(kitOf(p, who).paddle) ? kitOf(p, who).paddle : 'hands');
export const heldBy = (p: Profile, k: PaddleKind): SurvivorKind[] => SURVIVOR_KINDS.filter((who) => kitOf(p, who).paddle === k);

/** a lost shield's replacement: `stash.replace` of its band, or of the
 *  lowest band for a row found or earned */
export const replacePrice = (k: PaddleKind): number =>
  Math.round((CONFIG.paddles[k].cost ?? CONFIG.economy.bands[0]) * CONFIG.stash.replace);

export function replaceShield(p: Profile, k: PaddleKind): Profile {
  if (!p.lost.includes(k) || replacePrice(k) > p.scrap) return p;
  return { ...p, scrap: p.scrap - replacePrice(k), lost: p.lost.filter((x) => x !== k) };
}

export const unlockedPacks = (p: Profile): PackKind[] => unlockedIn(CONFIG.stash.packs, p);
/** the survivor's pack if open, else the satchel */
export const packKindFor = (p: Profile, who: SurvivorKind = p.survivor): PackKind => (unlockedPacks(p).includes(kitOf(p, who).packKind) ? kitOf(p, who).packKind : 'satchel');
export const packSlots = (p: Profile, who: SurvivorKind = p.survivor): number => CONFIG.stash.packs[packKindFor(p, who)].slots;
/** buy a pack, worn at once by the equipped survivor */
export function buyPack(p: Profile, k: PackKind): Profile {
  const def = CONFIG.stash.packs[k];
  if (def.cost === undefined || p.owned.includes(k) || def.cost > p.scrap) return p;
  return withKit({ ...p, scrap: p.scrap - def.cost, owned: [...p.owned, k] }, { packKind: k });
}
export const wearPack = (p: Profile, k: PackKind, who: SurvivorKind = p.survivor): Profile => (unlockedPacks(p).includes(k) ? withKit(p, { packKind: k }, who) : p);
export const kitForRun = (p: Profile, who: SurvivorKind = p.survivor): { paddle: PaddleKind; slots: number; pack: Record<BallKind, number> } =>
  ({ paddle: paddleFor(p, who), slots: packSlots(p, who), pack: packFor(p, undefined, who) });

/** a row's next mark (`CONFIG.marks`): bought in order, once the row has
 *  cleared the boards it asks and the scrap is there */
export function markPrice(p: Profile, row: string): { mark: MarkDef; at: number; boards: number; can: boolean } | null {
  const at = p.marks[row] ?? 0;
  const mark = marksOf(row)[at];
  if (!mark) return null;
  const rec = (p.stats.balls as Record<string, RowRecord>)[row] ?? (p.stats.paddles as Record<string, RowRecord>)[row];
  const boards = rec?.cleared ?? 0;
  return { mark, at, boards, can: boards >= mark.boards && p.scrap >= mark.cost };
}
export function buyMark(p: Profile, row: string): Profile {
  const next = markPrice(p, row);
  if (!next || !next.can) return p;
  return { ...p, scrap: p.scrap - next.mark.cost, marks: { ...p.marks, [row]: next.at + 1 } };
}
export const survivorFor = (p: Profile): SurvivorKind => (unlockedSurvivors(p).includes(p.survivor) ? p.survivor : 'sentry');

/** a find kept for good; idempotent */
export function keepFind(p: Profile, id: string): Profile {
  if (p.owned.includes(id)) return p;
  return derive({ ...p, owned: [...p.owned, id] });
}

/** buy a row in the collection; idempotent */
export function spend(p: Profile, cost: number, id: string): Profile {
  if (cost > p.scrap || p.owned.includes(id)) return p;
  return derive({ ...p, scrap: p.scrap - cost, owned: [...p.owned, id] });
}

