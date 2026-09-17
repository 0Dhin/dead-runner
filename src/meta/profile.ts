// THE PROFILE — what outlives a night (plan §8 P6, docs/night.md).
//
// Scrap, what you own, which places are open, the hour cards, the contracts
// and the stats. It is the only long-lived state the game has, and the one
// piece of it a player would be genuinely upset to lose.
//
// SO IT IS READ DEFENSIVELY AND NEVER TRUSTED. A save comes back off a
// player's disk: it may be from an older build, a newer one they rolled back
// from, a hand-edited one, or half a write that a killed tab left behind.
// `read` takes `unknown` and always returns a valid Profile — it validates
// and SALVAGES field by field rather than parsing all-or-nothing, so one
// corrupt number costs one number and not the collection behind it.
//
// The version exists for RENAMES, not for validation. A field that simply
// appeared gets its default from the salvage pass without a migration; a
// field that changed meaning needs a row in `MIGRATIONS`, because no amount
// of type checking can tell you that `best` used to mean something else.
//
// Headless, like all of `src/meta/`: no three and no DOM, which is why the
// localStorage half lives in `app/save.ts` and this half is a pure function
// of its input. That is what lets `test/profile.test.ts` throw a hundred
// mangled saves at it without a browser.

import { CONFIG, type BallKind, type ContractStat, type Earned, type PaddleKind, type SceneKind, type DropKind, type ZombieType } from '../config.ts';
import type { Run } from './run.ts';

/** Bumped only when a field is renamed or changes meaning. v0 is the bare
 *  `zb.best` number the game kept before there was a profile at all. */
export const SAVE_VERSION = 1;

export interface ProfileStats {
  nights: number;
  boards: number;
  kills: number;
  /** …and who they were. Older saves salvage to zeros, so the split can be
   *  BEHIND `kills` — the stats page says "counted from your next night"
   *  rather than lying with a bar that adds up. */
  killsBy: Record<ZombieType, number>;
  breaches: number;
  best: number;
  /** boards cleared at three stars: no life lost, not one through */
  perfect: number;
  /** drops CAUGHT, by kind — the saves the road offered and you took */
  drops: Record<DropKind, number>;
  /** ball hits landed, and balls lost past the shield */
  hits: number;
  ballsLost: number;
  /** sim ticks spent ON boards, lifetime — what "time on the boards" means */
  ticks: number;
  /** the last twenty nights' scores, oldest first — the Your-nights spark */
  recent: number[];
  /** scored DAYS showed up, and the first of them (YYYYMMDD) — how long
   *  this player has been surviving, in calendar terms */
  days: number;
  firstDay: number;
  /** overruns per hour band — W17's one chart that teaches, which is why it
   *  is counted per band rather than as a total */
  overruns: number[];
}

export interface Profile {
  v: number;
  /** the currency. Buys rows in the collection, never power */
  scrap: number;
  /** ids owned for good: balls, paddles, the items a find hands over */
  owned: string[];
  /** the paddle the loadout takes in, kept between nights. Salvaged to the
   *  Cordon if the save names a row this build does not have — and checked
   *  against what is unlocked when a night is made, not here */
  paddle: PaddleKind;
  /** …and the ball, on the same terms; the Standard is the fallback */
  ball: BallKind;
  /** THE FEATS PLACES UNLOCK ON. `deepest` is hours past dusk, so it is one
   *  number that only grows rather than a clock that wraps at midnight. */
  deepest: number;
  nests: number;
  dawns: number;
  /** hour cards: a bitmask of the bands played, per place */
  cards: Partial<Record<SceneKind, number>>;
  /** how far each contract has got, by id, and which have been paid */
  contracts: Record<string, number>;
  claimed: string[];
  stats: ProfileStats;
  /** the daily is one scored attempt a day: which day, and what it scored */
  daily: { day: number; score: number };
}

export function emptyProfile(): Profile {
  return {
    v: SAVE_VERSION,
    scrap: 0,
    owned: [],
    paddle: 'cordon',
    ball: 'standard',
    deepest: 0,
    nests: 0,
    dawns: 0,
    cards: {},
    contracts: {},
    claimed: [],
    stats: {
      nights: 0, boards: 0, kills: 0, killsBy: { walker: 0, runner: 0, brute: 0 }, breaches: 0, best: 0,
      perfect: 0, drops: { multi: 0, pierce: 0, blast: 0 }, hits: 0, ballsLost: 0, ticks: 0,
      recent: [], days: 0, firstDay: 0, overruns: bandArray(),
    },
    daily: { day: 0, score: 0 },
  };
}

const bandArray = (): number[] => CONFIG.night.bands.map(() => 0);

/** a keyed counter table rebuilt at TODAY's keys off whatever the save has */
function rebuilt<K extends string>(base: Record<K, number>, raw: unknown): Record<K, number> {
  const src = isObj(raw) ? raw : {};
  const out = {} as Record<K, number>;
  for (const k of Object.keys(base) as K[]) out[k] = count(src[k]);
  return out;
}

// ── reading a save ────────────────────────────────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** a finite, non-negative integer, or the default. NaN and Infinity are the
 *  two that survive `typeof v === 'number'` and then poison every sum they
 *  reach, which is exactly the shape of bug a save file introduces. */
function count(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

/** the strings in a list, deduped. Anything else in it is dropped rather than
 *  dropping the list */
function ids(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 64))];
}

/** a record of counters, keeping the entries that are counters */
function counters(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n) && n >= 0) out[k] = Math.floor(n);
  return out;
}

/**
 * MIGRATIONS BY FROM-VERSION, each a reshape and nothing else — the salvage
 * pass below does all the type checking, so a migration only ever has to move
 * or rename. They run in order, so a save three versions old walks forward
 * one step at a time rather than every migration knowing about every past.
 */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  // v0 → v1: before there was a profile the game kept one number under its
  // own key, `zb.best`. A player who has been playing since then has a best
  // score and nothing else, and losing it to "no save found" would be the
  // first thing the profile ever did to them.
  0: (raw) => ({
    ...raw,
    stats: { ...(isObj(raw.stats) ? raw.stats : {}), best: count(raw.best) },
  }),
};

/**
 * Any input at all → a valid Profile. This never throws and never returns
 * null: the worst case is a fresh profile, and the common case is a fresh
 * profile with whatever of the old one made sense.
 */
export function read(input: unknown): Profile {
  let parsed = input;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed) as unknown; } catch { return emptyProfile(); }
  }
  if (!isObj(parsed)) return emptyProfile();

  // walk the versions forward. A save from the FUTURE gets no migrations and
  // falls straight through to the salvage pass, which is the right answer:
  // keep every field this build understands and quietly forget the rest,
  // rather than refusing to read it and wiping the player's collection.
  let raw: Record<string, unknown> = parsed;
  let at = count(raw.v, 0);
  while (at < SAVE_VERSION && MIGRATIONS[at]) {
    raw = MIGRATIONS[at](raw);
    at++;
  }

  const base = emptyProfile();
  const stats = isObj(raw.stats) ? raw.stats : {};
  const daily = isObj(raw.daily) ? raw.daily : {};
  const overruns = Array.isArray(stats.overruns) ? stats.overruns : [];

  return {
    v: SAVE_VERSION,
    scrap: count(raw.scrap),
    owned: ids(raw.owned),
    paddle: typeof raw.paddle === 'string' && raw.paddle in CONFIG.paddles ? raw.paddle as PaddleKind : 'cordon',
    ball: typeof raw.ball === 'string' && raw.ball in CONFIG.balls ? raw.ball as BallKind : 'standard',
    deepest: Math.min(CONFIG.night.span, count(raw.deepest)),
    nests: count(raw.nests),
    dawns: count(raw.dawns),
    cards: counters(raw.cards) as Profile['cards'],
    contracts: counters(raw.contracts),
    claimed: ids(raw.claimed),
    stats: {
      nights: count(stats.nights),
      boards: count(stats.boards),
      kills: count(stats.kills),
      // keyed tables are rebuilt from TODAY's keys, the band rule applied
      // sideways: a kind added later starts at zero, a kind removed is
      // quietly forgotten, and a poisoned count costs one number
      killsBy: rebuilt(base.stats.killsBy, stats.killsBy),
      breaches: count(stats.breaches),
      best: count(stats.best),
      perfect: count(stats.perfect),
      drops: rebuilt(base.stats.drops, stats.drops),
      hits: count(stats.hits),
      ballsLost: count(stats.ballsLost),
      ticks: count(stats.ticks),
      recent: (Array.isArray(stats.recent) ? stats.recent : []).slice(-20).map((v) => count(v)),
      days: count(stats.days),
      firstDay: count(stats.firstDay),
      // the band table can GROW between builds, so the array is rebuilt at
      // today's length rather than trusted at yesterday's
      overruns: base.stats.overruns.map((_, i) => count(overruns[i])),
    },
    daily: { day: count(daily.day), score: count(daily.score) },
  };
}

// ── what a night does to it ───────────────────────────────────────────────

/** which hour band an hour-past-dusk falls in */
export function bandOf(pastDusk: number): number {
  const bands = CONFIG.night.bands;
  for (let i = 0; i < bands.length; i++) if (pastDusk < bands[i].to) return i;
  return bands.length - 1;
}

/** a node's hour as hours past dusk — one number that only grows across a
 *  night, where the clock itself wraps at midnight */
export const pastDusk = (hour: number): number => (hour - CONFIG.night.from + 24) % 24;

/**
 * Fold a finished night into the profile. Everything the night earned lands
 * here and nowhere else, so there is one place to look when a number is
 * wrong — and one place for P7's screens to read.
 */
export function recordNight(p: Profile, run: Run): Profile {
  // PRACTICE PAYS ZERO — no scrap, no finds, no hour cards. The rule is here
  // rather than in whoever started the run, because it is what keeps the
  // collection fillable only by real nights and the daily a fair contest.
  if (run.practice) return p;

  const out: Profile = {
    ...p, cards: { ...p.cards }, contracts: { ...p.contracts },
    stats: { ...p.stats, killsBy: { ...p.stats.killsBy }, drops: { ...p.stats.drops }, overruns: [...p.stats.overruns] },
  };

  out.scrap += run.scrap;
  out.stats.nights++;
  out.stats.boards += run.totals.boards;
  out.stats.kills += run.totals.kills;
  for (const t of Object.keys(out.stats.killsBy) as ZombieType[]) out.stats.killsBy[t] += run.totals.killsBy[t];
  for (const k of Object.keys(out.stats.drops) as DropKind[]) out.stats.drops[k] += run.totals.drops[k];
  out.stats.perfect += run.totals.perfect;
  out.stats.hits += run.totals.hits;
  out.stats.ballsLost += run.totals.ballsLost;
  out.stats.ticks += run.totals.ticks;
  out.stats.breaches += run.totals.breaches;
  out.stats.best = Math.max(out.stats.best, run.score);
  out.stats.recent = [...p.stats.recent, run.score].slice(-20);

  for (const node of run.path) {
    const deep = pastDusk(node.hour);
    out.deepest = Math.max(out.deepest, deep);
    if (node.type === 'nest') out.nests++;
    // an hour card is earned by PLAYING a place in that band, not by
    // surviving it: the collection records where you have been
    out.cards[node.scene] = (out.cards[node.scene] ?? 0) | (1 << bandOf(deep));
  }
  if (run.outcome === 'dawn') out.dawns++;
  if (run.outcome === 'overrun') out.stats.overruns[bandOf(pastDusk(run.node.hour))]++;

  return contractsAfter(out);
}

/** the counter each contract stat reads — and each paddle's feat, which is
 *  the same shape on purpose. One place, so a row can never name something
 *  the profile does not keep. */
export function statOf(p: Profile, stat: ContractStat): number {
  switch (stat) {
    case 'boards': return p.stats.boards;
    case 'kills': return p.stats.kills;
    case 'dawns': return p.dawns;
    case 'nests': return p.nests;
    case 'deepest': return p.deepest;
    case 'collection': return p.contracts.collection ?? 0;
  }
}

/** Re-read every contract's progress off the counters. Progress is DERIVED
 *  rather than incremented, so a contract added in a later build is already
 *  as far along as the player's history says it should be. */
export function contractsAfter(p: Profile): Profile {
  const contracts = { ...p.contracts };
  for (const [id, def] of Object.entries(CONFIG.contracts)) {
    contracts[id] = Math.min(def.n, statOf(p, def.stat));
  }
  return { ...p, contracts };
}

export const contractDone = (p: Profile, id: string): boolean =>
  (p.contracts[id] ?? 0) >= (CONFIG.contracts[id]?.n ?? Infinity);

/**
 * Record the day's scored attempt. ONE a day: the first night finished on a
 * given date is the one the daily is scored on, and a later attempt at the
 * same night is practice against yourself (docs/night.md — "the scored
 * attempt is spent, the night is not").
 */
export function recordDaily(p: Profile, day: number, score: number): Profile {
  if (day <= 0 || p.daily.day === day) return p;
  // a fresh scored day is a day SHOWED UP — the calendar half of the stats
  return {
    ...p,
    stats: { ...p.stats, days: p.stats.days + 1, firstDay: p.stats.firstDay || day },
    daily: { day, score },
  };
}

/** whether today's scored attempt is still there to be spent */
export const dailyOpen = (p: Profile, day: number): boolean => p.daily.day !== day;

/** Take a finished contract's pay. Once — `claimed` is what makes it once. */
export function claim(p: Profile, id: string): Profile {
  if (!CONFIG.contracts[id] || !contractDone(p, id) || p.claimed.includes(id)) return p;
  return { ...p, scrap: p.scrap + CONFIG.contracts[id].pay, claimed: [...p.claimed, id] };
}

// ── what it opens ─────────────────────────────────────────────────────────

/** The places the route may enter. A place unlocks by a FEAT, never by scrap
 *  — which keeps scrap meaning "a choice" and makes the map the record of
 *  how deep you have got. A place with no `unlocks` row is open from the
 *  start, which today is Halloway Street and nothing else. */
export function unlockedPlaces(p: Profile): SceneKind[] {
  const out: SceneKind[] = [];
  for (const place of Object.keys(CONFIG.scenes) as SceneKind[]) {
    const by = CONFIG.unlocks[place];
    if (!by) { out.push(place); continue; }
    if (by.hour !== undefined && p.deepest < by.hour) continue;
    if (by.nests !== undefined && p.nests < by.nests) continue;
    if (by.dawns !== undefined && p.dawns < by.dawns) continue;
    out.push(place);
  }
  return out;
}

/**
 * The rows of an earned table a player may take in — paddles and balls
 * alike (`Earned`). DERIVED, never incremented, the way a contract's
 * progress is: a row with no way in is open from the start, a feat row is
 * open the moment the counter says so (so a row added in a later build is
 * already earned by the history that earned it), and a bought or found row
 * is in `owned`. A save that names an unearned row falls back to the table's
 * first row where the night is made, not here.
 */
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

/** the row a night opens with: the one the profile remembers, if it is
 *  still (or yet) earned — else the one the game shipped with */
export const paddleFor = (p: Profile): PaddleKind => (unlockedPaddles(p).includes(p.paddle) ? p.paddle : 'cordon');
export const ballFor = (p: Profile): BallKind => (unlockedBalls(p).includes(p.ball) ? p.ball : 'standard');

/** a find kept: the row enters the permanent pool. Idempotent, like `spend` */
export function keepFind(p: Profile, id: string): Profile {
  if (p.owned.includes(id)) return p;
  return { ...p, owned: [...p.owned, id] };
}

/** the hour cards a place has, as one boolean per band — W19's row of three */
export const cardsFor = (p: Profile, place: SceneKind): boolean[] =>
  CONFIG.night.bands.map((_, i) => ((p.cards[place] ?? 0) & (1 << i)) !== 0);

/** Buying a row in the collection. Never power, and never on credit. */
export function spend(p: Profile, cost: number, id: string): Profile {
  if (cost > p.scrap || p.owned.includes(id)) return p;
  return { ...p, scrap: p.scrap - cost, owned: [...p.owned, id] };
}

/** the hour bands a place can open at — all of them unless it says otherwise */
export const bandsOf = (place: SceneKind): number[] =>
  CONFIG.scenes[place].bands ?? CONFIG.night.bands.map((_, i) => i);
