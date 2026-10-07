// The profile: what outlives a night. A save is never trusted: `read` takes
// `unknown` and always returns a valid Profile, salvaging field by field, so
// one corrupt number costs one number. The version is for renames, not
// validation — a field that changed meaning needs a `MIGRATIONS` row.
// Storage is `app/save.ts`. See docs/systems/profile-and-save.md.

import { BALL_KINDS, CONFIG, CONTRACT_IDS, DROP_KINDS, PADDLE_KINDS, PLACES, ROLE_KINDS, TIERS, ZOMBIE_TYPES, marksOf, verbOf, type BallKind, type MarkDef, type PackKind, type ContractOf, type ContractStat, type DropKind, type Earned, type PaddleKind, type RoleKind, type SceneKind, type Tier, type ZombieType } from '../config.ts';
import type { FallenOnRoad, Run, RunOpts, WalkLeg } from './run.ts';
import { bandOf, isSiege, lengthOf, levelsOf, pastDusk, type NightNode } from './night.ts';
import { NIGHT_BEST, addPlaceRecord, addRecord, ballsIn, besideBall, copyRecords, emptyNightRecord, emptyPlaceRecord, emptyRowRecord, noBalls, recordsFor, type NightRecord, type PlaceRecord, type RowRecord } from './record.ts';
import { count, ids, isCount, isObj, isRow } from './salvage.ts';
import { HOLD_MOST, bearerOf, cleanName, crew, grown, healOf, holdOf, hourFrom, livesOf, mix, person, personFrom, rankOf, rememberedFrom, type End, type Person, type Remembered, type SurvivorKit } from './people.ts';

export type { SurvivorKit } from './people.ts';

/** Bumped only when a field is renamed or changes meaning (`MIGRATIONS`). */
export const SAVE_VERSION = 7;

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
  /** per role, whoever held it; a person's own is on the roster */
  roles: Record<RoleKind, NightRecord>;
  perks: Record<string, number>;
  /** balls of the bag lost past the shield, fallen put down (the bag taken
   *  back), and bags lost with one */
  spent: number;
  recovered: number;
  lost: number;
  /** a record per place (`PlaceRecord`); its `overruns` are by node id */
  places: Record<SceneKind, PlaceRecord>;
}

export interface Profile {
  v: number;
  /** when the disk last took it (ms): under a host, the newer of the disk's
   *  copy and the cloud's wins (`app/cloud.ts`); 0 until written */
  savedAt: number;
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
  /** the survivors at the Camp, in bunk order, each with their own kit. The
   *  stash is shared; a shield may be on several, and losing it takes it
   *  from all. Never empty: a Camp with nobody left takes someone in */
  roster: Person[];
  /** the id of the survivor last chosen; the first on the roster is the fallback */
  survivor: string;
  /** what this game's people are drawn off, so no two games meet the same */
  seed: number;
  /** the bunk step built, an index into `people.bunks` */
  bunks: number;
  /** the day's recruits taken, by index, and the day they were for */
  recruits: { day: number; taken: number[] };
  /** everyone lost and everyone laid to rest, oldest first */
  memorial: Remembered[];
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
  /** the one survivor a night left on the road, and what they carry */
  fallen: Fallen | null;
  walks: { best: number; longest: number };
  /** per place, the highest Dread rung a dawn was reached on */
  dread: Partial<Record<SceneKind, number>>;
  dreadPick: number;
  /** paints bought (`CONFIG.wardrobe`) and worn; never a number the sim reads */
  looks: string[];
  worn: { paddles: Partial<Record<PaddleKind, string>> };
  /** the siege's record today; the all-time best is `bests[place]` */
  siege: SiegeRecord;
  stats: ProfileStats;
}

/** who a night left behind: the place and layer (either road), and what
 *  they carry (docs/systems/stash-and-fallen.md) */
export interface Fallen {
  place: SceneKind;
  depth: number;
  /** the hour they fell at */
  hour: number;
  balls: Record<BallKind, number>;
  scrap: number;
  paddle: PaddleKind;
  /** who fell, as they were; null for one who fell before survivors were people */
  who: Person | null;
  /** nights left holding out; 0 is turned, one more walker on their board */
  nights: number;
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

/** a new game; `seed` draws its people, and the app hands a fresh one */
export function emptyProfile(seed = 1): Profile {
  const roster = crew(seed);
  return {
    v: SAVE_VERSION,
    savedAt: 0,
    full: false,
    scrap: 0,
    owned: [],
    place: homePlace(),
    tier: 'easy',
    lost: [],
    marks: {},
    roster,
    survivor: roster[0].id,
    seed: seed >>> 0 || 1,
    bunks: 0,
    recruits: { day: 0, taken: [] },
    memorial: [],
    stock: noBalls(),
    granted: [],
    fallen: null,
    walks: { best: 0, longest: 0 },
    dread: {},
    dreadPick: 0,
    looks: [],
    worn: { paddles: {} },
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
      nights: 0, boards: 0, kills: 0, killsBy: { walker: 0, runner: 0, brute: 0, warden: 0 }, breaches: 0, best: 0,
      perfect: 0, drops: { multi: 0, pierce: 0, blast: 0 }, hits: 0, ballsLost: 0, ticks: 0,
      recent: [], overruns: bandArray(), spent: 0, recovered: 0, lost: 0,
      balls: recordsFor(BALL_KINDS, emptyRowRecord),
      paddles: recordsFor(PADDLE_KINDS, emptyRowRecord),
      roles: recordsFor(ROLE_KINDS, emptyNightRecord),
      perks: {},
      places: placeRecords(),
    },
  };
}

const bandArray = (): number[] => CONFIG.night.bands.map(() => 0);


function placeRecords(): Record<SceneKind, PlaceRecord> {
  const out = {} as Record<SceneKind, PlaceRecord>;
  for (const place of PLACES) out[place] = emptyPlaceRecord(levelsOf(place));
  return out;
}

/** the place records off a save, overruns rebuilt at each place's length
 *  now and per difficulty. A bare list names no difficulty, so it is not
 *  placed on one. */
function rebuiltPlaces(base: Record<SceneKind, PlaceRecord>, raw: unknown): Record<SceneKind, PlaceRecord> {
  const src = isObj(raw) ? raw : {};
  const out = {} as Record<SceneKind, PlaceRecord>;
  for (const place of PLACES) {
    const from = isObj(src[place]) ? src[place] : {};
    const ended = isObj(from.overruns) ? from.overruns : {};
    const overruns = recordsFor(TIERS, (t) => {
      const at = Array.isArray(ended[t]) ? ended[t] : [];
      return base[place].overruns[t].map((_, i) => count(at[i]));
    });
    out[place] = {
      nights: count(from.nights),
      dawns: count(from.dawns),
      boards: count(from.boards),
      kills: count(from.kills),
      breaches: count(from.breaches),
      ticks: count(from.ticks),
      best: count(from.best),
      overruns,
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
  // to every survivor, who were the rows `sentry`, `keeper` and `relief`
  4: (raw) => ({
    ...raw,
    kits: Object.fromEntries(['sentry', 'keeper', 'relief'].map((k) => [k, { paddle: raw.paddle, packKind: raw.packKind, pack: raw.pack }])),
  }),
  // v5 → v6: survivors became people. The save is given the start crew, and
  // the first of each role takes that row's kit and record; a Relief opened
  // (by a dawn) is a machine who joins them. Outfits are gone, and handed
  // back as scrap. The fallen was a row, so they are turned with nobody inside
  5: (raw) => {
    const seed = seedOf(raw);
    const stats = isObj(raw.stats) ? raw.stats : {};
    const records = isObj(stats.survivors) ? stats.survivors : {};
    const kits = isObj(raw.kits) ? raw.kits : {};
    const people = crew(seed);
    if (count(raw.dawns) > 0) people.push(person(mix(seed, people.length), { kind: 'robot', role: 'relief', joined: 'start' }, people.map((x) => x.name)));
    const heirs = new Map<string, Person>();
    for (const x of people) if (!heirs.has(x.role)) heirs.set(x.role, x);
    // written as a save would be: `personFrom` salvages the row's record
    const roster = people.map((x) => (heirs.get(x.role) === x ? { ...x, kit: kits[x.role], record: records[x.role] } : x));
    const was = typeof raw.survivor === 'string' ? heirs.get(raw.survivor) : undefined;
    const outfits = new Set(ids(raw.looks).filter((id) => V5_OUTFITS.includes(id))).size;
    return {
      ...raw,
      seed,
      roster,
      survivor: (was ?? roster[0]).id,
      scrap: count(raw.scrap) + outfits * CONFIG.wardrobe.outfitRefund,
      looks: ids(raw.looks).filter((id) => isRow(CONFIG.wardrobe.paints, id)),
      fallen: isObj(raw.fallen) ? { ...raw.fallen, who: null, nights: 0 } : null,
      stats: { ...stats, roles: records },
    };
  },
  // v6 → v7: a kit is a shield, a bag and a ball. The first ball packed that
  // the stash holds is the one a night opens with, and the bag keeps what its
  // new size holds; the stash keeps every ball, since a bag only reserves
  6: (raw) => {
    const stock = isObj(raw.stock) ? raw.stock : {};
    const kit = (k: unknown): unknown => {
      if (!isObj(k) || !isObj(k.pack)) return k;
      const want = k.pack;
      const ball: BallKind = BALL_KINDS.find((b) => b !== 'standard' && count(want[b]) > 0 && count(stock[b]) > 0) ?? 'standard';
      const pack: Record<string, number> = {};
      for (const b of BALL_KINDS) if (b !== 'standard') pack[b] = count(want[b]) - (b === ball ? 1 : 0);
      let room = CONFIG.stash.packs[isRow(CONFIG.stash.packs, k.packKind) ? k.packKind : 'satchel'].slots;
      for (const b of BALL_KINDS) {
        if (b === 'standard') continue;
        pack[b] = Math.min(pack[b], room);
        room -= pack[b];
      }
      return { ...k, pack, ball };
    };
    const kitted = (x: unknown): unknown => (isObj(x) ? { ...x, kit: kit(x.kit) } : x);
    return {
      ...raw,
      roster: Array.isArray(raw.roster) ? raw.roster.map(kitted) : raw.roster,
      fallen: isObj(raw.fallen) && isObj(raw.fallen.who) ? { ...raw.fallen, who: kitted(raw.fallen.who) } : raw.fallen,
    };
  },
};

/** the outfits a v5 save could own, handed back as scrap by the v6 save */
const V5_OUTFITS = ['sentryOlive', 'sentryNight', 'keeperAway', 'keeperClub', 'reliefRust', 'reliefWhite'];

/** a save's seed, or for one without, one off the save itself */
const seedOf = (raw: Record<string, unknown>): number => (isCount(raw.seed) && raw.seed > 0 && raw.seed <= 0xffffffff ? raw.seed : seedFrom(raw));

/** a legacy save's seed, off the save itself, so the same save is the same
 *  people on every read until one is written back */
function seedFrom(raw: Record<string, unknown>): number {
  const text = JSON.stringify(raw);
  let h = 0;
  for (let i = 0; i < text.length; i++) h = mix(h, text.charCodeAt(i));
  return h;
}

/** Any input at all → a valid Profile. Never throws, never returns null.
 *  `seed`: whose people a save that is no save at all meets (the app's fresh
 *  one, so two corrupted games never meet the same crew) */
export function read(input: unknown, seed = 1): Profile {
  let parsed = input;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed) as unknown; } catch { return emptyProfile(seed); }
  }
  if (!isObj(parsed)) return emptyProfile(seed);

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
    savedAt: count(raw.savedAt),
    // only the literal `true` is a purchase
    full: raw.full === true,
    scrap: count(raw.scrap),
    owned: ids(raw.owned),
    place: isRow(CONFIG.scenes, raw.place) ? raw.place : homePlace(),
    tier: isRow(CONFIG.difficulty, raw.tier) ? raw.tier : 'easy',
    lost: ids(raw.lost).filter((id): id is PaddleKind => isRow(CONFIG.paddles, id) && id !== 'hands'),
    // a mark past a row's ladder is its top; an unknown row is forgotten
    marks: Object.fromEntries(Object.entries(counters(raw.marks)).filter(([id]) => marksOf(id).length > 0).map(([id, n]) => [id, Math.min(n, marksOf(id).length)])),
    ...rosterOf(raw),
    stock: noStandard(rebuilt(base.stock, raw.stock)),
    granted: ids(raw.granted).filter((id): id is BallKind => isRow(CONFIG.balls, id)),
    fallen: fallenOf(raw.fallen),
    walks: { best: count(isObj(raw.walks) ? raw.walks.best : 0), longest: count(isObj(raw.walks) ? raw.walks.longest : 0) },
    // a rung past the ladder's top is the top
    dread: dreadsOf(raw.dread),
    dreadPick: Math.min(count(raw.dreadPick), CONFIG.dread.rungs.length),
    // each paint worn only where it is owned and is that shield's own
    looks: ids(raw.looks).filter((id) => isRow(CONFIG.wardrobe.paints, id)),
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
      roles: rebuiltRecords(base.stats.roles, stats.roles),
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

/** The roster and what hangs off it. A person is kept whole or not at all,
 *  and never twice; a roster that salvages to nobody is the crew again, and
 *  the chosen survivor is someone on it. */
function rosterOf(raw: Record<string, unknown>): Pick<Profile, 'roster' | 'survivor' | 'seed' | 'bunks' | 'recruits' | 'memorial'> {
  const seed = seedOf(raw);
  const seen = new Set<string>();
  const once = <T>(id: string, x: T): T | null => (seen.has(id) ? null : (seen.add(id), x));
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  let roster = list(raw.roster).map(personFrom).filter((x): x is Person => x !== null && once(x.id, x) !== null);
  if (roster.length === 0) roster = crew(seed);
  const rec = isObj(raw.recruits) ? raw.recruits : {};
  return {
    roster,
    survivor: typeof raw.survivor === 'string' && roster.some((x) => x.id === raw.survivor) ? raw.survivor : roster[0].id,
    seed,
    bunks: Math.min(count(raw.bunks), CONFIG.people.bunks.length - 1),
    recruits: { day: count(rec.day), taken: [...new Set(list(rec.taken).filter((i): i is number => isCount(i) && i < CONFIG.people.recruits))] },
    memorial: list(raw.memorial).map(rememberedFrom).filter((x): x is Remembered => x !== null).slice(-MEMORIAL_MAX),
  };
}

/** names the memorial keeps, newest */
const MEMORIAL_MAX = 200;

/** each shield wears only a paint that is owned and is its own */
function wornOf(raw: unknown, owned: string[]): Profile['worn'] {
  const src = isObj(raw) ? raw : {};
  const pd = isObj(src.paddles) ? src.paddles : {};
  const out: Profile['worn'] = { paddles: {} };
  for (const k of PADDLE_KINDS) {
    const id = pd[k];
    if (typeof id === 'string' && owned.includes(id) && isRow(CONFIG.wardrobe.paints, id) && CONFIG.wardrobe.paints[id].paddle === k) out.paddles[k] = id;
  }
  return out;
}

/** buy a paint for a shield that is yours, once, and wear it at once */
export function buyLook(p: Profile, id: string): Profile {
  const paint = isRow(CONFIG.wardrobe.paints, id) ? CONFIG.wardrobe.paints[id] : null;
  if (!paint || p.looks.includes(id) || paint.price > p.scrap || !unlockedPaddles(p).includes(paint.paddle)) return p;
  return wearLook({ ...p, scrap: p.scrap - paint.price, looks: [...p.looks, id] }, id);
}

/** wear a paint you own on its shield — or, with `id` null and the shield
 *  named, the shield as issued */
export function wearLook(p: Profile, id: string | null, row?: PaddleKind): Profile {
  const paddles = { ...p.worn.paddles };
  if (id === null) {
    if (row) delete paddles[row];
    return { ...p, worn: { paddles } };
  }
  if (!p.looks.includes(id) || !isRow(CONFIG.wardrobe.paints, id)) return p;
  paddles[CONFIG.wardrobe.paints[id].paddle] = id;
  return { ...p, worn: { paddles } };
}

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
 *  what they carried and nothing else. Nobody inside and nothing carried is
 *  no one at all; a machine is never turned, so one at 0 nights holds out a
 *  night more */
function fallenOf(raw: unknown): Fallen | null {
  if (!isObj(raw)) return null;
  if (!isRow(CONFIG.scenes, raw.place) || isSiege(raw.place)) return null;
  if (!isCount(raw.depth) || raw.depth >= lengthOf(raw.place)) return null;
  const balls = noStandard(rebuilt(noBalls(), raw.balls));
  const scrap = count(raw.scrap);
  const paddle: PaddleKind = isRow(CONFIG.paddles, raw.paddle) ? raw.paddle : 'hands';
  const who = personFrom(raw.who);
  if (!who && ballsIn(balls) === 0 && scrap === 0 && paddle === 'hands') return null;
  const nights = Math.min(who ? count(raw.nights) : 0, HOLD_MOST);
  return {
    place: raw.place,
    depth: raw.depth,
    hour: hourFrom(raw.hour),
    balls,
    scrap,
    paddle,
    who,
    nights: who && !CONFIG.people.kinds[who.kind].turns ? Math.max(1, nights) : nights,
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
      balls: copyRecords(p.stats.balls), paddles: copyRecords(p.stats.paddles), roles: copyRecords(p.stats.roles), perks: { ...p.stats.perks },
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
    // the contracts count the turned put down; one brought home alive is not
    if (!run.rescued) out.stats.recovered++;
  }
  // what was played is spent; what is left comes home at dawn only
  for (const k of BALL_KINDS) {
    if (k === 'standard') continue;
    const was = out.stock[k];
    out.stock[k] = Math.max(0, early ? was - run.reserved[k] : was + run.carried[k] - run.reserved[k]);
  }
  if (!run.siege) roadAndRoster(p, out, run);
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
  addRecord(out.stats.roles[run.role], nightOf(run), NIGHT_BEST);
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
    tier,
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

/** What a banked night did to the people, for its ending to say: read off
 *  the profile before and after `recordNight`, never kept. */
export interface News {
  /** who went out, as they are now */
  out: Person | null;
  /** …left on the road tonight, holding out */
  fell: boolean;
  /** a rank reached tonight, and the trait it brought */
  rank: { name: string; trait: string | null } | null;
  /** brought home off the road */
  home: Person | null;
  /** on the road, turned tonight */
  turned: Person | null;
  /** names the memorial gained tonight */
  ended: Remembered[];
  /** newcomers: a stranger from a shelter, someone in off the road */
  joined: Person[];
}

export function newsOf(before: Profile, after: Profile, run: Run): News {
  const id = run.bearer.id;
  const out = after.roster.find((x) => x.id === id) ?? (after.fallen?.who?.id === id ? after.fallen.who : null);
  const was = before.roster.find((x) => x.id === id) ?? null;
  const rose = out && was ? rankOf(out) > rankOf(was) : false;
  const home = run.rescued ? before.fallen?.who ?? null : null;
  const f = before.fallen;
  const turned = f?.who && f.nights > 0 && after.fallen?.who?.id === f.who.id && after.fallen.nights === 0 ? after.fallen.who : null;
  const known = new Set([...before.roster.map((x) => x.id), ...(home ? [home.id] : [])]);
  return {
    out,
    fell: !!out && after.fallen?.who?.id === out.id,
    rank: rose && out ? { name: CONFIG.people.ranks[rankOf(out)].name, trait: out.traits.length > was!.traits.length ? CONFIG.traits[out.traits[out.traits.length - 1]].name : null } : null,
    home,
    turned,
    // the fold keeps each name the same object, so a new one is one not there before
    ended: after.memorial.filter((m) => !before.memorial.includes(m)),
    joined: after.roster.filter((x) => !known.has(x.id)),
  };
}

/** the night as a person's record adds it; a whole NightRecord, so a field
 *  added to the type is a compile error here */
function nightOf(run: Run): NightRecord {
  return {
    nights: 1,
    dawns: run.outcome === 'dawn' ? 1 : 0,
    boards: run.totals.boards,
    kills: run.totals.kills,
    best: Math.max(0, run.score - run.scoreFrom),
  };
}

/**
 * What a night on the road does to the people (docs/systems/survivors.md),
 * folded into `out`:
 * - the one who went out adds the night to their record and a wound a life
 *   lost; everyone else who heals rests one off;
 * - the fallen is brought home, put down and laid to rest, met and lost, or
 *   holds out a night less and then turns (a machine is scrapped);
 * - a night that ends early leaves the one who went out on the road, and
 *   an earlier fallen is lost for good;
 * - a stranger found at a shelter comes home at dawn if there is a bunk;
 * - a Camp left with nobody takes someone in.
 */
function roadAndRoster(p: Profile, out: Profile, run: Run): void {
  const P = CONFIG.people;
  const night = p.stats.nights + 1;
  const memorial = p.memorial.slice();
  const remember = (f: Fallen, end: End): void => {
    if (f.who) memorial.push({ who: f.who, end, place: f.place, hour: f.hour, night });
  };
  // a machine's every ending is the scrapyard, where its core waits
  const endOf = (f: Fallen, end: End): End => (f.who && !P.kinds[f.who.kind].turns ? 'scrapped' : end);

  // the one who went out, and the rest who rested
  let went: Person | null = null;
  let roster: Person[] = [];
  for (const x of p.roster) {
    if (x.id === run.bearer.id) {
      const record = { ...x.record };
      addRecord(record, nightOf(run), NIGHT_BEST);
      went = grown({ ...x, record, wounds: Math.min(P.wounds, x.wounds + run.wounds) });
      roster.push(went);
    } else roster.push(x.wounds > 0 ? { ...x, wounds: Math.max(0, x.wounds - healOf(x)) } : x);
  }

  // the fallen this night could have met
  let fallen = p.fallen;
  if (fallen && run.rescued) {
    if (fallen.who) roster.push(grown({ ...fallen.who, wounds: P.wounds }));
    fallen = null;
  } else if (fallen && run.recovered) {
    remember(fallen, 'rest');
    fallen = null;
  } else if (fallen && run.fallenMet) {
    out.stats.lost += ballsIn(fallen.balls);
    remember(fallen, 'lost');
    fallen = null;
  } else if (fallen && fallen.nights > 0) {
    const nights = fallen.nights - 1;
    if (nights > 0 || !fallen.who || P.kinds[fallen.who.kind].turns) fallen = { ...fallen, nights };
    else {
      out.stats.lost += ballsIn(fallen.balls);
      remember(fallen, 'scrapped');
      fallen = null;
    }
  }

  // a night that ends early leaves whoever went out on the road, carrying
  // the pack, the unbanked scrap and the shield
  if (run.early) {
    const balls = { ...run.carried, standard: 0 };
    const scrap = run.takings().left;
    const shield = run.paddleKind !== 'hands' ? run.paddleKind : null;
    if (shield && !out.lost.includes(shield)) out.lost = [...out.lost, shield];
    const who = went;
    if (who || ballsIn(balls) > 0 || scrap > 0 || shield) {
      if (fallen) {
        out.stats.lost += ballsIn(fallen.balls);
        remember(fallen, endOf(fallen, 'lost'));
      }
      if (who) roster = roster.filter((x) => x.id !== who.id);
      fallen = { place: run.place, depth: run.node.depth, hour: run.node.hour, balls, scrap, paddle: run.paddleKind, who, nights: who ? holdOf(who) : 0 };
    }
  }

  // a stranger brought home, if there is a bunk
  out.roster = roster;
  out.fallen = fallen;
  if (run.outcome === 'dawn' && run.stranger !== null && bunkFree(out)) {
    const joined = person(run.stranger, { joined: 'shelter' }, namesOf(out));
    if (!roster.some((x) => x.id === joined.id)) out.roster = [...roster, joined];
  }
  // nobody left: someone comes in off the road, free
  if (out.roster.length === 0) out.roster = [person(mix(p.seed, night, 0xf100), { kind: 'human', role: 'sentry', joined: 'recruit' }, namesOf(out))];
  if (!out.roster.some((x) => x.id === out.survivor)) out.survivor = out.roster[0].id;
  out.memorial = memorial.slice(-MEMORIAL_MAX);
}

// ── who holds a board ─────────────────────────────────────────────────────

/** cleared by hand at this difficulty, in the record or tonight's */
export function heldByHand(p: Profile, run: Run, node: NightNode): boolean {
  const bit = 1 << node.id;
  return ((((p.held[run.place] ?? {})[run.tier] ?? 0) | run.held) & bit) !== 0;
}

/** The Relief holds only a board already cleared by hand — never the
 *  fallen's, never one with Dread. Read where a board opens. */
export const reliefHolds = (p: Profile, run: Run, node: NightNode = run.node): boolean =>
  verbOf(run.role) === 'relief' && heldByHand(p, run, node)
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
  const who = of.role ? p.stats.roles[of.role] : null;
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
  const kit = kitOf(p);
  const pack = { ...kit.pack };
  let ball = kit.ball;
  // and one into the kit, so a new ball gets played: the one the night opens
  // with where that is the Standard, else the bag where it has room
  let room = packSlots(p) - ballsIn(pack);
  for (const k of due) {
    stock[k] += CONFIG.stash.starter;
    if (ball === 'standard') ball = k;
    else if (room > 0) { pack[k] = (pack[k] ?? 0) + 1; room--; }
  }
  return withKit({ ...p, stock, granted: [...p.granted, ...due] }, { pack, ball });
}

/** the fallen this place holds, as a night meets them, or null */
export function fallenIn(p: Profile, place: SceneKind): FallenOnRoad | null {
  const f = p.fallen;
  if (!f || f.place !== place || isSiege(place)) return null;
  return { depth: f.depth, balls: { ...f.balls }, scrap: f.scrap, paddle: f.paddle, turned: f.nights === 0 };
}

/** a night's strangers are not its recruits in a different hat */
const STRANGER_SALT = 0x5157;

/** A route night's options off the profile: who goes out and with what, their
 *  wounds, the repeat rate, the fallen, a shelter's strangers. The app and
 *  `npm run economy` make every night from this, so the two cannot drift. */
export function nightOpts(p: Profile, place: SceneKind, tier: Tier, o: { walk?: WalkLeg; dread?: number } = {}): RunOpts {
  const who = personOf(p);
  return {
    place, tier, ...kitForRun(p, who.id), again: beaten(p, place, tier),
    bearer: bearerOf(who), lives: livesOf(who, CONFIG.run.lives),
    strangers: mix(p.seed, p.stats.nights, STRANGER_SALT),
    fallen: fallenIn(p, place),
    ...(o.walk ? { walk: o.walk } : {}),
    dread: o.dread ?? 0,
    marks: p.marks,
  };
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

/** the ball a night opens with: the kit's, while the stash has one of it */
export function ballFor(p: Profile, who: string = p.survivor): BallKind {
  const k = kitOf(p, who).ball;
  return k !== 'standard' && unlockedBalls(p).includes(k) && p.stock[k] > 0 ? k : 'standard';
}

/** the balls a night takes: the one it opens with, then the kit's bag, as
 *  far as the stash holds them and the bag has room */
export function packFor(p: Profile, who: string = p.survivor): Record<BallKind, number> {
  const w = kitOf(p, who).pack;
  const out = noBalls();
  const opening = ballFor(p, who);
  if (opening !== 'standard') out[opening] = 1;
  let room = packSlots(p, who);
  for (const k of BALL_KINDS) {
    if (k === 'standard' || !unlockedBalls(p).includes(k)) continue;
    const n = Math.min(w[k] ?? 0, p.stock[k] - out[k], room);
    out[k] += n;
    room -= n;
  }
  return out;
}

/** the bag's balls a night takes, the one it opens with not among them */
export const bagOf = (p: Profile, who: string = p.survivor): Record<BallKind, number> => besideBall(packFor(p, who), ballFor(p, who));

/** how many of a ball the stash has past what someone's kit already takes */
export const freeStock = (p: Profile, k: BallKind, who: string = p.survivor): number =>
  k === 'standard' ? Infinity : p.stock[k] - packFor(p, who)[k];

/** a change from a picker: the bag's balls, or the ball the night opens with */
export type KitPatch = { pack: Record<BallKind, number> } | { ball: BallKind };

/** A picker's change to someone's kit, made on the kit as it will be taken
 *  (`packFor`), so a kit never asks for more than it shows. A ball it adds
 *  that the stash cannot spare is bought, one a tap; with the scrap short,
 *  or no room in the bag, nothing changes. */
export function kitSet(p: Profile, patch: KitPatch, who: string = p.survivor): Profile {
  const ball = 'ball' in patch ? patch.ball : ballFor(p, who);
  const bag = 'pack' in patch ? patch.pack : bagOf(p, who);
  if (ball !== 'standard' && !unlockedBalls(p).includes(ball)) return p;
  if (ballsIn(bag) > packSlots(p, who)) return p;
  let out = p;
  for (const k of BALL_KINDS) {
    if (k === 'standard') continue;
    // what the kit wants past what the stash holds (a night takes no more
    // than the stash has, so the stash is the whole shortfall)
    const want = (bag[k] ?? 0) + (ball === k ? 1 : 0);
    const short = want - out.stock[k];
    if (short <= 0) continue;
    const bought = buyBalls(out, k, short);
    if (bought === out) return p;
    out = bought;
  }
  const pack = noBalls();
  for (const k of BALL_KINDS) if (k !== 'standard') pack[k] = bag[k] ?? 0;
  return withKit(out, { pack, ball }, who);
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
  if (of.role && !p.roster.some((x) => x.role === of.role)) return false;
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

/** the shields in hand: unlocked and not lost (bare hands can never be) */
export const heldPaddles = (p: Profile): PaddleKind[] => unlockedPaddles(p).filter((k) => !p.lost.includes(k));
/** someone on the roster by id, or the chosen survivor */
export const personOf = (p: Profile, who: string = p.survivor): Person => p.roster.find((x) => x.id === who) ?? p.roster.find((x) => x.id === p.survivor) ?? p.roster[0];
export const kitOf = (p: Profile, who: string = p.survivor): SurvivorKit => personOf(p, who).kit;
/** the one writer of a person: `patch` over whoever `who` names, and nobody
 *  when no one on the roster is (never the chosen survivor instead) */
const withPerson = (p: Profile, patch: Partial<Person>, who: string = p.survivor): Profile =>
  (p.roster.some((x) => x.id === who) ? { ...p, roster: p.roster.map((x) => (x.id === who ? { ...x, ...patch } : x)) } : p);
/** the one writer of a kit */
export const withKit = (p: Profile, patch: Partial<SurvivorKit>, who: string = p.survivor): Profile =>
  withPerson(p, { kit: { ...kitOf(p, who), ...patch } }, who);
/** the survivor's shield if in hand, else bare hands — never another */
export const paddleFor = (p: Profile, who: string = p.survivor): PaddleKind => (heldPaddles(p).includes(kitOf(p, who).paddle) ? kitOf(p, who).paddle : 'hands');
export const heldBy = (p: Profile, k: PaddleKind): Person[] => p.roster.filter((x) => x.kit.paddle === k);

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
export const packKindFor = (p: Profile, who: string = p.survivor): PackKind => (unlockedPacks(p).includes(kitOf(p, who).packKind) ? kitOf(p, who).packKind : 'satchel');
export const packSlots = (p: Profile, who: string = p.survivor): number => CONFIG.stash.packs[packKindFor(p, who)].slots;
/** buy a pack, worn at once by the equipped survivor */
export function buyPack(p: Profile, k: PackKind): Profile {
  const def = CONFIG.stash.packs[k];
  if (def.cost === undefined || p.owned.includes(k) || def.cost > p.scrap) return p;
  return withKit({ ...p, scrap: p.scrap - def.cost, owned: [...p.owned, k] }, { packKind: k });
}
export const wearPack = (p: Profile, k: PackKind, who: string = p.survivor): Profile => (unlockedPacks(p).includes(k) ? withKit(p, { packKind: k }, who) : p);
/** what a night takes of someone's kit: the shield, room for the bag's
 *  balls and the one it opens with, those balls, and that one */
export const kitForRun = (p: Profile, who: string = p.survivor): { paddle: PaddleKind; slots: number; pack: Record<BallKind, number>; ball: BallKind } =>
  ({ paddle: paddleFor(p, who), slots: packSlots(p, who) + 1, pack: packFor(p, who), ball: ballFor(p, who) });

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

// ── the roster ────────────────────────────────────────────────────────────

/** everyone this game has known: at the Camp, on the road, on the memorial */
const everyone = (p: Profile): Person[] => [...p.roster, ...(p.fallen?.who ? [p.fallen.who] : []), ...p.memorial.map((m) => m.who)];

/** every name worn by them: a drawn name is never one of these */
const namesOf = (p: Profile): string[] => everyone(p).map((x) => x.name);

/** choose who goes out next */
export const choose = (p: Profile, id: string): Profile => (p.roster.some((x) => x.id === id) ? { ...p, survivor: id } : p);

/** the bunks built, and how many are taken: one missing keeps theirs */
export const bunksOf = (p: Profile): number => CONFIG.people.bunks[p.bunks];
export const bunksUsed = (p: Profile): number => p.roster.length + (p.fallen?.who && p.fallen.nights > 0 ? 1 : 0);
export const bunkFree = (p: Profile): boolean => bunksUsed(p) < bunksOf(p);

/** the next bunks to build, or null at the top */
export function nextBunks(p: Profile): { to: number; price: number } | null {
  const at = p.bunks + 1;
  const B = CONFIG.people;
  return at < B.bunks.length ? { to: B.bunks[at], price: B.bunkPrice[at] } : null;
}

export function buildBunks(p: Profile): Profile {
  const next = nextBunks(p);
  if (!next || next.price > p.scrap) return p;
  return { ...p, scrap: p.scrap - next.price, bunks: p.bunks + 1 };
}

/** The day's recruits, `people.recruits` of them off this game's seed and the
 *  day, each one taken at most once. A name is drawn clear of everyone else
 *  and of the recruits before it, never of a recruit already taken in. */
export function recruitsOn(p: Profile, day: number): Person[] {
  const seeds = Array.from({ length: CONFIG.people.recruits }, (_, i) => mix(p.seed, day, i));
  const ids = new Set(seeds.map((n) => n.toString(36)));
  const names = everyone(p).filter((x) => !ids.has(x.id)).map((x) => x.name);
  const out: Person[] = [];
  for (const seed of seeds) out.push(person(seed, { joined: 'recruit' }, [...names, ...out.map((x) => x.name)]));
  return out;
}

export const recruitTaken = (p: Profile, day: number, i: number): boolean =>
  p.recruits.day === day && p.recruits.taken.includes(i);

export const recruitPrice = (who: Person): number => CONFIG.people.kinds[who.kind].price;

/** take the day's `i`th recruit in, for their price, into a free bunk */
export function recruit(p: Profile, day: number, i: number): Profile {
  const who = recruitsOn(p, day)[i];
  if (!who || recruitTaken(p, day, i) || !bunkFree(p) || recruitPrice(who) > p.scrap) return p;
  if (p.roster.some((x) => x.id === who.id)) return p;
  const taken = p.recruits.day === day ? p.recruits.taken : [];
  return { ...p, scrap: p.scrap - recruitPrice(who), roster: [...p.roster, who], recruits: { day, taken: [...taken, i] } };
}

/** a new name or nickname; empty, or anything not a name, is no change */
export function rename(p: Profile, id: string, to: { name?: string; nickname?: string }): Profile {
  const x = p.roster.find((y) => y.id === id);
  if (!x) return p;
  const name = to.name !== undefined ? cleanName(to.name) || x.name : x.name;
  const nickname = to.nickname !== undefined ? cleanName(to.nickname) : x.nickname;
  return withPerson(p, { name, nickname }, id);
}

/** someone leaves the Camp for good, and is not remembered; never the last */
export function dismiss(p: Profile, id: string): Profile {
  if (p.roster.length <= 1 || !p.roster.some((x) => x.id === id)) return p;
  const roster = p.roster.filter((x) => x.id !== id);
  return { ...p, roster, survivor: p.survivor === id ? roster[0].id : p.survivor };
}

/** what mending every wound at once costs (a machine's repair, the only
 *  way it mends); 0 for someone whole */
export const mendPrice = (who: Person): number => who.wounds * CONFIG.people.kinds[who.kind].mend;

export function mend(p: Profile, id: string): Profile {
  const x = p.roster.find((y) => y.id === id);
  if (!x || mendPrice(x) === 0 || mendPrice(x) > p.scrap) return p;
  return withPerson({ ...p, scrap: p.scrap - mendPrice(x) }, { wounds: 0 }, id);
}

/** a scrapped machine rebuilt off its core, into a free bunk: the same unit,
 *  its record and traits kept, and nothing in its hands */
export function rebuild(p: Profile, index: number): Profile {
  const m = p.memorial[index];
  if (!m || m.end !== 'scrapped' || !bunkFree(p) || CONFIG.people.rebuild > p.scrap) return p;
  if (p.roster.some((x) => x.id === m.who.id)) return p;
  const who: Person = { ...m.who, wounds: 0, joined: 'rebuilt', kit: { ...m.who.kit, paddle: 'hands', pack: noBalls(), ball: 'standard' } };
  return { ...p, scrap: p.scrap - CONFIG.people.rebuild, roster: [...p.roster, who], memorial: p.memorial.filter((_, i) => i !== index) };
}
