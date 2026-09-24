// THE PROFILE — what outlives a night (plan §8 P6, docs/systems/profile-and-save.md).
//
// Scrap, what you own, which places and difficulties you have beaten, the
// contracts and the stats. It is the only long-lived state the game has, and the one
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

import { BALL_KINDS, CONFIG, CONTRACT_IDS, DROP_KINDS, PADDLE_KINDS, PLACES, SURVIVOR_KINDS, TIERS, ZOMBIE_TYPES, marksOf, type BallKind, type MarkDef, type PackKind, type ContractOf, type ContractStat, type DropKind, type Earned, type PaddleKind, type SceneKind, type SurvivorKind, type Tier, type ZombieType } from '../config.ts';
import type { FallenOnRoad, Run, WalkLeg } from './run.ts';
import { bandOf, isSiege, lengthOf, levelsOf, pastDusk, type NightNode } from './night.ts';
import { NIGHT_BEST, addPlaceRecord, addRecord, copyRecords, emptyNightRecord, emptyPlaceRecord, emptyRowRecord, recordsFor, type NightRecord, type PlaceRecord, type RowRecord } from './record.ts';
import { count, ids, isCount, isObj, isRow } from './salvage.ts';

/** Bumped only when a field is renamed or changes meaning. v0 is the bare
 *  `zb.best` number the game kept before there was a profile at all; v2 is
 *  the day places became CAMPAIGNS (2026-09-18) and the hour cards and the
 *  daily went with the seeded route; v4 the day a ball became a thing SPENT
 *  (2026-09-24): a count in the stash, packed a few at a time, lost with a
 *  night that ends early. */
export const SAVE_VERSION = 5;

/** every bit of the `cleared` ladder set — one per difficulty (`TIERS`) */
const ALL_TIERS = (1 << TIERS.length) - 1;
const tierIndex = (tier: Tier): number => Math.max(0, TIERS.indexOf(tier));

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
  /** overruns per hour band — W17's one chart that teaches, which is why it
   *  is counted per band rather than as a total */
  overruns: number[];
  /** A RECORD PER ROW (2026-09-17, `meta/record.ts`): what each ball and
   *  each shield has done on the boards it was held on, what each survivor
   *  has done on the nights walked as them, and how many nights each perk
   *  was held to the end. The collection's item pages read them; a future
   *  feat on a row can be written against them. Keyed tables, rebuilt from
   *  TODAY's keys like `killsBy`. */
  balls: Record<BallKind, RowRecord>;
  paddles: Record<PaddleKind, RowRecord>;
  survivors: Record<SurvivorKind, NightRecord>;
  perks: Record<string, number>;
  /** THE STASH'S LEDGER (2026-09-24): balls played off the pack, fallen
   *  put down and what they gave back, and balls lost with a fallen that
   *  never came back — what a contract about the loop is written against */
  spent: number;
  recovered: number;
  lost: number;
  /** A RECORD PER PLACE (2026-09-20, `PlaceRecord`): the nights walked in
   *  each, and the level each of those ended on — what a place's page shows
   *  as yours. Keyed by place and rebuilt from TODAY's places; its
   *  `overruns` is by node id and sized to the place's levels. */
  places: Record<SceneKind, PlaceRecord>;
}

/** what one survivor holds when they go out (`Profile.kits`) */
export interface SurvivorKit {
  /** the shield, checked against what is HELD when a night is made (`paddleFor`) */
  paddle: PaddleKind;
  /** the pack worn (`CONFIG.stash.packs`), checked against what is open (`packKindFor`) */
  packKind: PackKind;
  /** what the pack carried last, packed again for the next night as far as
   *  the stash allows (`packFor`). Only what is CARRIED is at risk — a night
   *  reserves it, and the stash is only touched when the night is banked */
  pack: Record<BallKind, number>;
}

export interface Profile {
  v: number;
  /** THE FULL GAME (2026-09-22). The game is free to play with one
   *  purchase; this is the CACHED answer to whether this player has it —
   *  the store is the authority (`app/store.ts`) and sets it at boot, so a
   *  save can only ever claim what the store confirms on the next boot. It
   *  is not progress: Start over keeps it, and a night banks nothing into
   *  it. Read by the four gates below — a place, a difficulty, a contract,
   *  and what a night may be made of — and by nothing else. */
  full: boolean;
  /** the currency. Buys rows in the collection, never power */
  scrap: number;
  /** ids owned for good: balls, paddles, the items a find hands over */
  owned: string[];
  /** WHERE AND HOW HARD the player last chose to play (Tonight's picker).
   *  Remembered between sessions the way the paddle is, and checked against
   *  what is open where a night is made rather than here */
  place: SceneKind;
  tier: Tier;
  /** SHIELDS LOST (2026-09-24): rows unlocked and not in hand — on the
   *  fallen, or gone with one — until they are taken back or REPLACED for
   *  a price (`replaceShield`). A bearer with none plays bare-handed */
  lost: PaddleKind[];
  /** THE MARKS (`CONFIG.marks`): how far up each row's ladder, by row id */
  marks: Record<string, number>;
  /** …and the survivor, on the same terms; the Sentry is the fallback */
  survivor: SurvivorKind;
  /** THE COUNTERS ROWS ARE EARNED OFF. `deepest` is hours past dusk, so it
   *  is one number that only grows rather than a clock that wraps at
   *  midnight. They stopped opening PLACES on 2026-09-18 — a place opens by
   *  beating the one before it — and are still what the Blade, the Lantern
   *  and the contracts are written against. */
  deepest: number;
  nests: number;
  dawns: number;
  /** WHICH DIFFICULTIES YOU HAVE BEATEN, per place: a bitmask over `TIERS`,
   *  set by reaching Dawn. This is the whole of progress now — it opens the
   *  next tier here and the next place along the chain (`CONFIG.unlocks`),
   *  and it is the row of three pips the collection draws. */
  cleared: Partial<Record<SceneKind, number>>;
  /** …and the best score on each, which is what Tonight's card says */
  bests: Partial<Record<SceneKind, Partial<Record<Tier, number>>>>;
  /** THE WATCHES STOOD: a bitmask of the LEVELS cleared by hand, by node id,
   *  per place per tier — what the Relief may hold (`reliefHolds`). Cleared,
   *  not played, and by the thumb, not the unit: a board the Relief held
   *  marks nothing. A level is the unit now rather than an hour band,
   *  because a level is the thing that repeats. */
  held: Partial<Record<SceneKind, Partial<Record<Tier, number>>>>;
  /** how far each contract has got, by id, and which have been paid */
  contracts: Record<string, number>;
  claimed: string[];
  /** THE DAY'S THREE (`meta/dailies.ts`, 2026-09-21): which day they were
   *  drawn for, where each counter stood at the draw, which are taken, and
   *  the streak — the days kept in a row, and the last day that was */
  daily: Daily;
  /** THE STASH (2026-09-24, `CONFIG.stash`): how many of each ball row the
   *  player has — every row but the Standard is a count now, bought with
   *  scrap a ball at a time and SPENT by being played. Rebuilt at today's
   *  rows; the Standard's entry is always 0, since it never runs out. */
  stock: Record<BallKind, number>;
  /** the rows whose starter balls have been handed over (`stash.starter`),
   *  so a row becoming yours hands them over once — DERIVED like a contract
   *  (`grantStarters`), so a row a feat opens gets them the moment it opens */
  granted: BallKind[];
  /** EVERY SURVIVOR HOLDS THEIR OWN KIT (2026-09-24, the roster): the
   *  shield, the pack tier and what is packed, per row — so the Keeper can
   *  stand ready with the Net and two Frosts while the Sentry holds the Ram
   *  and Embers, and picking a survivor is picking a loadout. The stash of
   *  balls is shared (a count is a count) and only what the survivor who
   *  goes out carries leaves it; a shield may be held by several at once,
   *  and losing it to the fallen takes it from all (`lost`). It was three
   *  fields on the profile — `paddle`, `packKind`, `pack` — one kit for
   *  everyone; v5 hands that kit to every survivor. */
  kits: Record<SurvivorKind, SurvivorKit>;
  /** THE FALLEN (2026-09-24): the bearer a night left on the road, and what
   *  they carry — one at a time. Walk that place, reach that board, put
   *  them down, and it is yours again; fall first and it is gone. */
  fallen: Fallen | null;
  /** THE WALKS: the best score a walk has reached, and the most places one
   *  has walked through to dawn */
  walks: { best: number; longest: number };
  /** DREAD (2026-09-24, `CONFIG.dread`): per place, the highest rung a dawn
   *  has been reached on, on Hard — so a place beaten on Hard has rung one
   *  open, and a dawn at rung n opens n + 1 (`dreadOpen`) — and the rung the
   *  player last chose, asked for again wherever it is open */
  dread: Partial<Record<SceneKind, number>>;
  dreadPick: number;
  /** THE WARDROBE (2026-09-24, `CONFIG.wardrobe`): the looks bought — an
   *  outfit for a survivor, a paint for a shield, by id — and which one each
   *  row wears. A look is only ever a look: nothing the sim copies moves */
  looks: string[];
  worn: { survivors: Partial<Record<SurvivorKind, string>>; paddles: Partial<Record<PaddleKind, string>> };
  /** THE SIEGE TODAY (2026-09-22): the best score and the deepest wave on
   *  the endless board, on the day it was set — a siege is a daily contest,
   *  its kit and its waves the day's — and how many runs the day has had.
   *  The all-time best is `bests[place]`, like any campaign's. */
  siege: SiegeRecord;
  stats: ProfileStats;
}

/** WHO A NIGHT LEFT BEHIND, and where: the place and the LAYER they fell on
 *  (either road of it), what was in their pack and the scrap the night could
 *  not bank, and who they were — the fallen wears the survivor's colours
 *  and the shield's paint, so the one walking at you is recognisably yours */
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
  /** each drawn daily's counter at the draw, by id — progress counts from
   *  here, so a daily asks for TODAY's forty and not a lifetime's */
  base: Record<string, number>;
  claimed: string[];
  streak: number;
  last: number;
}

export function emptyProfile(): Profile {
  return {
    v: SAVE_VERSION,
    // a new player has not bought anything; the store says otherwise at
    // boot where it can (the web, for now, says everyone has)
    full: false,
    scrap: 0,
    owned: [],
    place: homePlace(),
    tier: 'easy',
    // EVERY PLAYER BEGINS BARE-HANDED (2026-09-24): the checkpoint's shield
    // is at the first shelter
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
/** a survivor's kit as a new player has it: bare hands, the satchel, nothing packed */
const noKit = (): SurvivorKit => ({ paddle: 'hands', packKind: 'satchel', pack: noBalls() });
/** the same kit on every survivor */
const allKits = (kit: SurvivorKit): Record<SurvivorKind, SurvivorKit> => recordsFor(SURVIVOR_KINDS, () => ({ ...kit, pack: { ...kit.pack } }));
/** the kits salvaged field by field, a survivor at a time: a row this build
 *  has not got costs that field its default, never the kit or the roster */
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

/** how many balls a count holds, the Standard never among them */
export const ballsIn = (b: Record<BallKind, number>): number => BALL_KINDS.reduce((n, k) => n + (k === 'standard' ? 0 : b[k] ?? 0), 0);

/** a fresh record per place, each sized to that place's own levels */
function placeRecords(): Record<SceneKind, PlaceRecord> {
  const out = {} as Record<SceneKind, PlaceRecord>;
  for (const place of PLACES) out[place] = emptyPlaceRecord(levelsOf(place));
  return out;
}

/** …and the same table read off a save: today's places, today's fields, the
 *  overruns rebuilt at the length the place has NOW — a level added later
 *  starts at zero and a level this build has not got is forgotten */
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

/** a keyed counter table rebuilt at TODAY's keys off whatever the save has */
function rebuilt<K extends string>(base: Record<K, number>, raw: unknown): Record<K, number> {
  const src = isObj(raw) ? raw : {};
  const out = {} as Record<K, number>;
  for (const k of Object.keys(base) as K[]) out[k] = count(src[k]);
  return out;
}

/** …and a keyed table OF RECORDS, the same rule two levels down: today's
 *  keys, today's fields, a poisoned count costs one number */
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
  // v1 → v2: PLACES BECAME CAMPAIGNS (2026-09-18). A v1 profile has hour
  // cards, a daily and watches kept by hour band, and none of those is a
  // thing any more — but it also has DAWNS, and a dawn in v1 could only be
  // reached down Halloway Street, on the only difficulty there was. So a
  // player who ever saw morning has beaten the Street on Easy, which is
  // exactly the claim the chain needs to let them into the Park and into
  // Medium. Everything else about the old route is dropped rather than
  // guessed at: the salvage pass below ignores `cards` and `daily`, and the
  // old `held` is a number where this build wants a table, so it falls away
  // on its own — the Relief re-earns its watches a level at a time.
  1: (raw) => {
    const beat = count(raw.dawns) > 0;
    const stats = isObj(raw.stats) ? raw.stats : {};
    return {
      ...raw,
      cleared: beat ? { street: 1 } : {},
      // …AND THE BEST THEY SET DOING IT. In v1 there was one place and one
      // difficulty, so a player's lifetime best IS their Halloway Street
      // Easy best — the one number the old save holds that the new shape
      // has a home for. Without it Tonight's card read "Easy · Beaten" over
      // "Not yet beaten", which is the screen calling itself a liar (found
      // in review, 2026-09-18).
      bests: beat ? { street: { easy: count(stats.best) } } : {},
      held: {},
    };
  },
  // v2 → v3: THE CAMPAIGNS WERE RESHAPED (2026-09-20). `held` is a bitmask
  // of NODE IDS per (place, tier) — the levels of that place cleared by the
  // thumb, which is the whole of what the Relief may take a watch on — and
  // the Street went from seven layers to six and the Park to eight, so every
  // id in it names a different level now. A stale mask is not a small wrong:
  // the Street's ten bits become eight, every one of them set, and the
  // Relief offers to hold boards nobody has held. So it falls away, exactly
  // as v1's did, and the Relief re-earns its watches a level at a time. It
  // is the ONLY field keyed by node id — `cleared` is per tier and `bests`
  // per (place, tier), and both mean what they always did.
  2: (raw) => ({ ...raw, held: {} }),
  // v3 → v4: A BALL BECAME A THING SPENT (2026-09-24). Nothing moves: the
  // stash, the pack and the fallen are new fields and salvage to nothing,
  // the equipped `ball` is simply no longer read (a night's first board is
  // chosen from its pack), and every row already yours is handed its
  // starter balls by the derive pass (`grantStarters`) — so a player who
  // owned the Wildfire yesterday opens today with three of them.
  // …and a player from before hands (2026-09-24) HAD the Cordon: it was
  // open from the start and is a find now, so it is written into `owned`
  // or their next night would be bare-handed for no fault of theirs
  3: (raw) => ({ ...raw, owned: [...ids(raw.owned), 'cordon'] }),
  // v4 → v5: EVERY SURVIVOR HOLDS THEIR OWN KIT (2026-09-24). The one
  // shield, pack tier and packed set the profile kept are handed to every
  // survivor, so a player wakes up with exactly the kit they had on
  // whoever they had it on, and the roster starts from there
  4: (raw) => ({
    ...raw,
    kits: Object.fromEntries(SURVIVOR_KINDS.map((k) => [k, { paddle: raw.paddle, packKind: raw.packKind, pack: raw.pack }])),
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

  // WALK THE VERSIONS FORWARD — and only from a version we actually KNOW.
  //
  // This read used to be `count(raw.v, 0)`, which SALVAGES anything that is
  // not a finite non-negative number to zero. That was safe while the only
  // migration was additive; it stopped being safe the day v1 → v2 landed,
  // because that one REPLACES `cleared` and empties `held`. A save whose `v`
  // was `"2"`, `null`, `true` or `-1` — a half-written field, a hand edit, a
  // JSON round-trip through something that stringifies numbers — was then
  // run through both migrations and came back with the Park gone, every
  // difficulty past Easy gone, every watch the Relief had earned gone, and
  // the lifetime best zeroed. One corrupt field costing three collections is
  // the exact thing this file exists to prevent (found in review, 2026-09-18).
  //
  // So the version is read three ways, and each answer is the safe one:
  // ABSENT is v0, because that is literally what a v0 save looks like — the
  // bare `zb.best` the game kept before there was a profile; a real count is
  // itself; and ANYTHING ELSE is treated as THIS build's version, so no
  // migration runs and the salvage pass below keeps every field it
  // understands. Refusing to guess the shape is what keeps the damage to the
  // one field that was actually corrupt.
  let raw: Record<string, unknown> = parsed;
  let at = raw.v === undefined ? 0 : isCount(raw.v) ? raw.v : SAVE_VERSION;
  while (at < SAVE_VERSION && MIGRATIONS[at]) {
    raw = MIGRATIONS[at](raw);
    at++;
  }

  const base = emptyProfile();
  const stats = isObj(raw.stats) ? raw.stats : {};
  const overruns = Array.isArray(stats.overruns) ? stats.overruns : [];

  // …AND EVERY CONTRACT RE-READ OFF THE COUNTERS (2026-09-21): a contract
  // added in a build is then as far along as the save says AT BOOT, not
  // after the next night is banked — fifty rows arriving at "0 of 200" over
  // a history of thousands was the tell
  return derive({
    v: SAVE_VERSION,
    // a claim to the full game is only ever the literal `true` — anything
    // else is not a purchase, and the store re-says it at boot anyway
    full: raw.full === true,
    scrap: count(raw.scrap),
    owned: ids(raw.owned),
    place: isRow(CONFIG.scenes, raw.place) ? raw.place : homePlace(),
    tier: isRow(CONFIG.difficulty, raw.tier) ? raw.tier : 'easy',
    lost: ids(raw.lost).filter((id): id is PaddleKind => isRow(CONFIG.paddles, id) && id !== 'hands'),
    // a mark past a row's ladder is its top, a row this build has not got is forgotten
    marks: Object.fromEntries(Object.entries(counters(raw.marks)).filter(([id]) => marksOf(id).length > 0).map(([id, n]) => [id, Math.min(n, marksOf(id).length)])),
    survivor: isRow(CONFIG.survivors, raw.survivor) ? raw.survivor : 'sentry',
    // the stash and the pack at TODAY's rows, a poisoned count costing one
    // number; the Standard is never a count
    stock: noStandard(rebuilt(base.stock, raw.stock)),
    granted: ids(raw.granted).filter((id): id is BallKind => isRow(CONFIG.balls, id)),
    kits: kitsFrom(raw.kits),
    fallen: fallenOf(raw.fallen),
    walks: { best: count(isObj(raw.walks) ? raw.walks.best : 0), longest: count(isObj(raw.walks) ? raw.walks.longest : 0) },
    // a rung past the ladder's top is the top: the ladder may have grown
    // shorter since, never a rung that is not there
    dread: dreadsOf(raw.dread),
    dreadPick: Math.min(count(raw.dreadPick), CONFIG.dread.rungs.length),
    // looks this build has, and each worn only where it is owned and is
    // that row's own
    looks: ids(raw.looks).filter((id) => isRow(CONFIG.wardrobe.outfits, id) || isRow(CONFIG.wardrobe.paints, id)),
    worn: wornOf(raw.worn, ids(raw.looks)),
    deepest: Math.min(CONFIG.night.span, count(raw.deepest)),
    nests: count(raw.nests),
    dawns: count(raw.dawns),
    // the tiers beaten, masked to the ladder this build has — a save naming
    // a fourth difficulty keeps the three that exist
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
      spent: count(stats.spent),
      recovered: count(stats.recovered),
      lost: count(stats.lost),
      // the band table can GROW between builds, so the array is rebuilt at
      // today's length rather than trusted at yesterday's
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

/** the day's three, field by field: a poisoned day is 0 — never drawn —
 *  and the next boot draws afresh, which costs a day's progress and nothing
 *  else; a poisoned streak is a streak of nothing */
function dailyOf(raw: unknown): Daily {
  const d = isObj(raw) ? raw : {};
  return { day: count(d.day), base: counters(d.base), claimed: ids(d.claimed), streak: count(d.streak), last: count(d.last) };
}

/** the siege's day, field by field: a poisoned day is 0, and the next run
 *  starts a fresh day's record */
function siegeOf(raw: unknown): SiegeRecord {
  const d = isObj(raw) ? raw : {};
  return { day: count(d.day), best: count(d.best), wave: count(d.wave), runs: count(d.runs) };
}

/** which look each row wears: a look that is owned, and that row's own */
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

/** A LOOK BOUGHT (2026-09-24): of a row that is yours, once, never on
 *  credit — and worn at once, since a look bought is a look wanted */
export function buyLook(p: Profile, id: string): Profile {
  const outfit = isRow(CONFIG.wardrobe.outfits, id) ? CONFIG.wardrobe.outfits[id] : null;
  const paint = isRow(CONFIG.wardrobe.paints, id) ? CONFIG.wardrobe.paints[id] : null;
  const look = outfit ?? paint;
  if (!look || p.looks.includes(id) || look.price > p.scrap) return p;
  if (outfit && !unlockedSurvivors(p).includes(outfit.survivor)) return p;
  if (paint && !unlockedPaddles(p).includes(paint.paddle)) return p;
  return wearLook({ ...p, scrap: p.scrap - look.price, looks: [...p.looks, id] }, id);
}

/** …WORN: a look that is yours on the row it is for — or, with the row
 *  named and no look, the row as issued */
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

/** the palette a survivor wears, and the body a shield is painted —
 *  the look worn, or the row as issued */
export const paletteOf = (p: Profile, k: SurvivorKind): [number, number, number] => {
  const id = p.worn.survivors[k];
  return id ? CONFIG.wardrobe.outfits[id].palette : CONFIG.survivors[k].palette;
};
export const paintOf = (p: Profile, k: PaddleKind): number => {
  const id = p.worn.paddles[k];
  return id ? CONFIG.wardrobe.paints[id].body : CONFIG.paddles[k].body;
};

/** the rungs reached, per place, at today's places and today's ladder */
function dreadsOf(raw: unknown): Partial<Record<SceneKind, number>> {
  const src = isObj(raw) ? raw : {};
  const out: Partial<Record<SceneKind, number>> = {};
  for (const place of PLACES) {
    const n = Math.min(count(src[place]), CONFIG.dread.rungs.length);
    if (n > 0 && !isSiege(place)) out[place] = n;
  }
  return out;
}

/** HOW FAR UP THE LADDER A PLACE IS OPEN (`CONFIG.dread`): nothing until
 *  it is beaten on Hard, then one rung past the highest a dawn was reached
 *  on — never past the top */
export function dreadOpen(p: Profile, place: SceneKind): number {
  if (isSiege(place) || !beaten(p, place, 'hard')) return 0;
  return Math.min(CONFIG.dread.rungs.length, (p.dread[place] ?? 0) + 1);
}

/** the Standard is never a count: it is free, and it never runs out */
function noStandard(b: Record<BallKind, number>): Record<BallKind, number> {
  return { ...b, standard: 0 };
}

/** the fallen, whole or not at all: a place and a survivor this build has,
 *  a layer that place has, and counts — anything less is no fallen, which
 *  costs what they carried and nothing else */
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

/** a counter table keyed by PLACE, rebuilt at today's places — a place this
 *  build does not have is forgotten with its number, and a mask keeps a
 *  bitmask to the bits that mean something */
function places(src: Record<string, number>, mask: number): Partial<Record<SceneKind, number>> {
  const out: Partial<Record<SceneKind, number>> = {};
  for (const place of PLACES) {
    const n = (src[place] ?? 0) & mask;
    if (n > 0) out[place] = ladder(n);
  }
  return out;
}

/**
 * A LADDER IS A PREFIX. You cannot beat Hard without having beaten Medium,
 * so a `cleared` mask with a HOLE in it — Hard set and Medium clear — is not
 * a state the game can reach, only one a hand edit or a half-written field
 * can leave behind. Read back as-is it makes a picker that offers Hard with
 * Medium greyed out underneath it (found in review, 2026-09-18), which is
 * not wrong so much as incoherent: the screen contradicts itself.
 *
 * So the highest bit wins and everything under it is filled in. That is the
 * generous reading and the right one: a save claiming Hard is claiming the
 * two below it as well, and believing the claim keeps a player's progress
 * where truncating to the first gap would take away a tier they may well
 * have earned.
 */
function ladder(mask: number): number {
  return (1 << (32 - Math.clz32(mask))) - 1;
}

/** …and one keyed by place THEN tier — the same rule two levels down, which
 *  is how every keyed table here is read: today's keys, a poisoned number
 *  costing one number, a stranger forgotten. */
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

// the night's own clock — `meta/night.ts` — re-said here because the profile
// is where a night's hours are folded in, and its tests ask for them here
export { bandOf, pastDusk };

/** WHAT A NIGHT OPENED, for the Dawn screen to list. A place with no tier
 *  is a new PLACE on the map; a place with one is the next difficulty where
 *  you already are. Structured rather than written out, because the naming
 *  is the screen's business and the rule is this file's. */
export interface Opened {
  place: SceneKind;
  tier?: Tier;
  /** …or the next rung of DREAD, once Hard is beaten (2026-09-24) */
  dread?: number;
}

/**
 * Fold a finished night into the profile. Everything the night earned lands
 * here and nowhere else, so there is one place to look when a number is
 * wrong — and one place for the screens to read.
 *
 * It answers WHAT IT OPENED as well, because opening something is the whole
 * shape of progress now (docs/systems/night-and-board.md) and the Dawn screen has to name it:
 * beating a place on Easy opens the next place AND this place's Medium, and
 * beating Medium opens Hard.
 */
export function recordNight(p: Profile, run: Run): { profile: Profile; opened: Opened[] } {
  const place = run.place;
  const tier = run.tier;
  const bit = 1 << tierIndex(tier);
  // HAS THIS (PLACE, TIER) ALREADY BEEN BEATEN? Decided before the fold,
  // because the fold is about to set the bit and only a FIRST dawn opens
  // anything. The scrap rate no longer keys off it here (2026-09-21): the
  // run applies `pay.repeat` to its own base pay at the ending (`Run.again`,
  // set by the app where the night is made), so the ending screen says
  // exactly what lands.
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

  // THE NIGHT'S SCRAP (2026-09-24). A night that reaches dawn banks all of
  // it, and everything the walk carried to it; one that ENDS EARLY —
  // overrun, or given up, which is the same thing now — banks
  // `stash.fallen.keep` of its own and leaves the rest ON THE FALLEN, with
  // whatever the walk had carried. A siege is a sitting and banks whole:
  // it can only ever end by being lost, and it is the day's contest.
  const early = run.early;
  const take = run.takings();
  out.scrap += take.banked;
  out.stock = { ...p.stock };
  out.stats.spent += run.spent;
  // THE FALLEN MET TONIGHT: put down, and what they carried comes home —
  // safe from here, whatever happens to the night that found it; through
  // the line, and it is gone for good
  out.lost = p.lost.slice();
  if (run.recovered) {
    out.scrap += run.recovered.scrap;
    for (const k of BALL_KINDS) if (k !== 'standard') out.stock[k] += run.recovered.balls[k] ?? 0;
    // …and the shield they carried is in hand again
    if (run.recovered.paddle) out.lost = out.lost.filter((k) => k !== run.recovered!.paddle);
    out.stats.recovered++;
    out.fallen = null;
  } else if (run.fallenMet && p.fallen) {
    out.stats.lost += ballsIn(p.fallen.balls);
    out.fallen = null;
  }
  // THE PACK, SETTLED — the one moment the stash is touched by a night, so
  // a night that is never banked (a reload, a refused save, a dev run)
  // costs nothing. What was played is spent whatever the ending; what is
  // left comes home at dawn and stays on the road otherwise.
  for (const k of BALL_KINDS) {
    if (k === 'standard') continue;
    const was = out.stock[k];
    out.stock[k] = Math.max(0, early ? was - run.reserved[k] : was + run.carried[k] - run.reserved[k]);
  }
  // …AND A NIGHT THAT ENDS EARLY LEAVES ITS BEARER ON THE ROAD, carrying
  // the pack and the scrap it could not bank — and the one who was already
  // out there, if they were never met, is gone for good
  if (early) {
    const balls = { ...run.carried, standard: 0 };
    const scrap = take.left;
    // …AND THE SHIELD (2026-09-24): a bearer who falls with one loses it to
    // the fallen — bare hands until it is taken back or replaced
    const shield = run.paddleKind !== 'hands' ? run.paddleKind : null;
    if (shield && !out.lost.includes(shield)) out.lost = [...out.lost, shield];
    if (ballsIn(balls) > 0 || scrap > 0 || shield) {
      if (out.fallen) out.stats.lost += ballsIn(out.fallen.balls);
      out.fallen = { place, depth: run.node.depth, balls, scrap, survivor: run.survivorKind, paddle: run.paddleKind };
    }
  }
  // THE NIGHT'S OWN SCORE is what a night's records keep: a walk's score
  // runs on across its places, and the Park's best is not the Street's too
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
  // THE RECORD PER ROW: the boards each ball and shield was held on, tallied
  // by the run per board (`Run.finish`); the night as its survivor; the
  // perks held at the end, one night each
  for (const k of BALL_KINDS) addRecord(out.stats.balls[k], run.totals.byBall[k]);
  for (const k of PADDLE_KINDS) addRecord(out.stats.paddles[k], run.totals.byPaddle[k]);
  const who = out.stats.survivors[run.survivorKind];
  // built as a whole NightRecord rather than mutated field by field, so a
  // field added to the type is a compile error here instead of a number
  // that silently stops being counted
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
  // THE PLACE'S OWN RECORD: the night as a whole, and the level it ended on
  // — a dawn ends on none. The same guard as the survivor's: a whole
  // `PlaceNight`, so a field added to the type is a compile error here
  addPlaceRecord(out.stats.places[place], {
    nights: 1,
    dawns: run.outcome === 'dawn' ? 1 : 0,
    boards: run.totals.boards,
    kills: run.totals.kills,
    breaches: run.totals.breaches,
    ticks: run.totals.ticks,
    best: score,
    // a siege's one level is where every one of its nights ends
    endedAt: run.outcome === 'overrun' || (run.siege && run.outcome !== 'running') ? run.node.id : -1,
  });

  // A SIEGE KEEPS NO HOUR (2026-09-22): its clock is pinned, so it never
  // deepens the night or lands in an hour band; what it keeps is the day's
  // record — reset the first run of a new day, then the best of the day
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
  // the best on THIS level set, at THIS difficulty — what the place's card
  // on Tonight says about the night you are about to walk; a siege's all-time
  // best lives here too, on its one difficulty
  const row = out.bests[place]!;
  row[tier] = Math.max(row[tier] ?? 0, score);
  // the watches stood by hand this night (`Run.held`, a bitmask of node
  // ids): OR'd in — what the Relief may hold from the next night on
  const watch = out.held[place]!;
  // `>>> 0` because a bitwise OR yields a SIGNED 32-bit int: a `held` big
  // enough to set bit 31 comes out negative, and the next `read()` salvages
  // a negative count to zero — silently wiping every watch this place had.
  // `Run.restore` bounds `held` to the night's nodes, so this is the second
  // lock on the same door (found in review, 2026-09-18).
  watch[tier] = ((watch[tier] ?? 0) | run.held) >>> 0;

  // …AND WHAT IT OPENED. Only a dawn opens anything, and only the first
  // dawn on a given (place, tier): walking it again opens nothing, which is
  // why `again` is read before the bit is set.
  const opened: Opened[] = [];
  if (run.outcome === 'dawn') {
    out.dawns++;
    out.cleared[place] = (p.cleared[place] ?? 0) | bit;
    // A DAWN ON HARD OPENS THE NEXT RUNG OF DREAD (2026-09-24): the first
    // opens rung one, a dawn at rung n opens n + 1, up to the top
    if (tier === 'hard' && !run.siege) {
      const was = dreadOpen(p, place);
      out.dread = { ...p.dread, ...(run.dread > 0 ? { [place]: Math.max(p.dread[place] ?? 0, run.dread) } : {}) };
      const now = dreadOpen(out, place);
      if (now > was) opened.push({ place, dread: now });
    }
    if (!again) {
      const next = TIERS[tierIndex(tier) + 1];
      if (next) opened.push({ place, tier: next });
      // the chain: the place this one stands before, and only ever off Easy
      if (tier === 'easy') {
        for (const k of PLACES) {
          if (CONFIG.unlocks[k]?.after === place) opened.push({ place: k });
        }
      }
    }
  }

  return { profile: derive(out), opened };
}

/** does this night end early — overrun or given up (`Run.early`) */
export const endsEarly = (run: Run): boolean => run.early;

// ── who holds a board ─────────────────────────────────────────────────────

/**
 * HAS THIS LEVEL, AT THIS DIFFICULTY, BEEN HELD BY HAND — by the profile's
 * record or by this night's own (`Run.held`, so a board cleared earlier
 * tonight counts tonight).
 *
 * The unit is the LEVEL (2026-09-18), one bit per node id, where it used to
 * be the hour band. A band was the right unit while the route was seeded and
 * a place's boards were never the same twice; with a campaign the level IS
 * the thing that repeats, so "you have held this one before" can mean
 * exactly that. And it is per tier, because the same level on Hard is not a
 * board you have held.
 */
export function heldByHand(p: Profile, run: Run, node: NightNode): boolean {
  const bit = 1 << node.id;
  return ((((p.held[run.place] ?? {})[run.tier] ?? 0) | run.held) & bit) !== 0;
}

/** THE RELIEF HOLDS A BOARD the player has already held by hand, and no
 *  other. Read where a board opens (`main.ts`), never mid-board. */
export const reliefHolds = (p: Profile, run: Run, node: NightNode = run.node): boolean =>
  CONFIG.survivors[run.survivorKind].relief === true && heldByHand(p, run, node)
  // …AND NEVER THE FALLEN'S (2026-09-24): a board the unit holds is struck
  // from the tally, and putting your own fallen down is the thumb's to do
  && !run.fallenOn(node)
  // …AND NEVER A BOARD WITH DREAD ON IT: it held that level on Hard, not this
  && run.dread === 0;

/** the watches stood in a place, per difficulty — the Relief's page: how
 *  many of its levels you have cleared by hand, of how many there are */
export const heldFor = (p: Profile, place: SceneKind): { tier: Tier; at: number; of: number }[] => {
  const of = levelsOf(place);
  return TIERS.map((tier) => ({ tier, at: bitsIn((p.held[place] ?? {})[tier] ?? 0, of), of }));
};

/** How many bits are set BELOW `of` — a bitmask counted against the levels
 *  there actually are. The bound is the point: a mask is salvaged off a disk
 *  and may name a level this build has not got, and the Relief's page would
 *  then read "16 of 10" (found in review, 2026-09-18 — `?unlock` set a full
 *  sixteen bits for a campaign of ten). A count is only honest against the
 *  thing it counts. */
function bitsIn(mask: number, of: number): number {
  let n = 0;
  for (let i = 0; i < of; i++) if (mask & (1 << i)) n++;
  return n;
}

/**
 * THE COUNTER EACH CONTRACT STAT READS — and each row's feat, which is the
 * same shape on purpose. One place, so a row can never name something the
 * profile does not keep.
 *
 * A stat may be QUALIFIED (`ContractOf`, 2026-09-21): kills of one kind
 * read the kill split, boards or kills on one ball or shield read that
 * row's record, nights or dawns as one survivor or in one place read
 * theirs. Each is a table the profile already keeps a record per row of,
 * so a qualified contract is still a read. A qualifier a stat has no use
 * for is ignored rather than refused — a row's feat never carries one, and
 * a contract's is held to a real row by the table's own types.
 */
export function statOf(p: Profile, stat: ContractStat, of: ContractOf = {}): number {
  const rec = of.ball ? p.stats.balls[of.ball] : of.paddle ? p.stats.paddles[of.paddle] : null;
  const who = of.survivor ? p.stats.survivors[of.survivor] : null;
  const here = of.place ? p.stats.places[of.place] : null;
  switch (stat) {
    // a row's boards are the ones CLEARED on it — held on and lost is not
    // the thing a contract asks for
    case 'boards': return rec ? rec.cleared : who ? who.boards : here ? here.boards : p.stats.boards;
    case 'kills': return of.type ? p.stats.killsBy[of.type] : rec ? rec.kills : who ? who.kills : here ? here.kills : p.stats.kills;
    case 'dawns': return who ? who.dawns : here ? here.dawns : p.dawns;
    case 'nights': return who ? who.nights : here ? here.nights : p.stats.nights;
    case 'nests': return p.nests;
    case 'deepest': return p.deepest;
    case 'collection': return p.contracts.collection ?? 0;
    // the nights that ENDED, summed off the per-band chart the stats page
    // keeps — the one feat written against losing (the Void, 2026-09-21),
    // which is a consolation on a losing streak rather than a reward for it
    case 'overruns': return p.stats.overruns.reduce((s, n) => s + n, 0);
    case 'hits': return rec ? rec.hits : p.stats.hits;
    case 'perfect': return p.stats.perfect;
    case 'drops': return of.drop ? p.stats.drops[of.drop] : DROP_KINDS.reduce((s, k) => s + p.stats.drops[k], 0);
    // the two bitmasks progress is kept in, read as counts: difficulties
    // beaten (at one place, at one tier, or everywhere) and a place's
    // levels cleared by hand, on the tier named or on any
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
    // how much of a table is yours. A row's own feat may never name these
    // (test/profile.test.ts), or the read would ask itself
    case 'balls': return unlockedBalls(p).length;
    case 'shields': return unlockedPaddles(p).length;
    // THE LOOP (2026-09-24): the stash's own ledger, and the walks
    case 'spent': return p.stats.spent;
    case 'recovered': return p.stats.recovered;
    case 'walked': return p.walks.longest;
  }
}

/** Re-read every contract's progress off the counters. Progress is DERIVED
 *  rather than incremented, so a contract added in a later build is already
 *  as far along as the player's history says it should be. */
export function contractsAfter(p: Profile): Profile {
  const contracts = { ...p.contracts };
  for (const [id, def] of Object.entries(CONFIG.contracts)) {
    contracts[id] = Math.min(def.n, statOf(p, def.stat, def.of));
  }
  return { ...p, contracts };
}

/** EVERYTHING DERIVED OFF THE COUNTERS, in one pass: the contracts'
 *  progress, and the starter balls of every row that has become yours.
 *  Run wherever the counters can have moved — a read, a night banked, a
 *  row bought or found — so neither is ever behind what the save says. */
export function derive(p: Profile): Profile {
  return grantStarters(contractsAfter(p));
}

/** A ROW BECOMING YOURS COMES WITH BALLS (`stash.starter`): a feat, a price
 *  or a find, the day it lands — and the rows a player already had the day
 *  balls became a thing spent, on their first boot of this build. Once per
 *  row (`granted`), and derived rather than paid at each door, so a row a
 *  feat opens mid-night has its balls by the time the night is banked. */
export function grantStarters(p: Profile): Profile {
  const due = unlockedBalls(p).filter((k) => k !== 'standard' && !p.granted.includes(k));
  if (due.length === 0) return p;
  const stock = { ...p.stock };
  const pack = { ...kitOf(p).pack };
  // …AND INTO THE PACK where there is room: a ball new to the player is a
  // ball they want to try, and one left in the stash until they find the
  // pack sheet is a ball nobody plays
  let room = packSlots(p) - ballsIn(pack);
  for (const k of due) {
    stock[k] += CONFIG.stash.starter;
    const n = Math.max(0, Math.min(room, CONFIG.stash.starter));
    pack[k] = (pack[k] ?? 0) + n;
    room -= n;
  }
  return withKit({ ...p, stock, granted: [...p.granted, ...due] }, { pack });
}

/** THE FALLEN THIS PLACE HOLDS, as a night meets them — or nobody. The one
 *  a night leaves is in the profile until it is met; a night in their place
 *  carries them */
export function fallenIn(p: Profile, place: SceneKind): FallenOnRoad | null {
  const f = p.fallen;
  if (!f || f.place !== place || isSiege(place)) return null;
  return { depth: f.depth, balls: { ...f.balls }, scrap: f.scrap, survivor: f.survivor, paddle: f.paddle };
}

/** WHERE A DAWN CAN WALK ON TO (2026-09-24): the next place along the chain
 *  (`CONFIG.unlocks`), at the same difficulty, if that is open — read after
 *  the dawn is banked, so a first dawn that opens the next place can walk
 *  straight into it. Nowhere for a siege, or a night that did not reach
 *  dawn, or the last place there is. */
export function walkTo(p: Profile, run: Run): SceneKind | null {
  if (run.siege || run.outcome !== 'dawn') return null;
  const next = PLACES.find((k) => CONFIG.unlocks[k]?.after === run.place && !isSiege(k));
  return next && tierOpen(p, next, run.tier) ? next : null;
}

/** WALKING ON (2026-09-24): what a banked dawn hands the next place — the
 *  lives, the pips, the perks and the score as they stand, what is left of
 *  the pack (reserved from the stash again, as far as it holds it), and
 *  every scrap the walk has earned, taken back OUT of the balance the dawn
 *  just banked it into: carried on, it is at risk again. The profile comes
 *  back with it taken out. */
export function walkOn(p: Profile, run: Run): { profile: Profile; leg: WalkLeg } {
  const scrap = Math.min(p.scrap, run.scrap + run.carriedScrap);
  const carried = noBalls();
  for (const k of BALL_KINDS) if (k !== 'standard') carried[k] = Math.min(run.carried[k], p.stock[k]);
  return {
    profile: { ...p, scrap: p.scrap - scrap },
    leg: { leg: run.leg + 1, score: run.score, lives: run.lives, shield: run.shield, perks: run.perks.slice(), reserved: { ...carried }, carried, scrap },
  };
}

/** BALLS BOUGHT for the stash — only of a row that is yours, and never on
 *  credit */
export function buyBalls(p: Profile, kind: BallKind, n: number): Profile {
  const cost = CONFIG.stash.price[kind] * n;
  if (kind === 'standard' || n <= 0 || cost > p.scrap || !unlockedBalls(p).includes(kind)) return p;
  return { ...p, scrap: p.scrap - cost, stock: { ...p.stock, [kind]: p.stock[kind] + n } };
}

/** THE PACK A NIGHT CAN TAKE: what the player packed, as far as the stash
 *  holds it and the pack has room, in the table's order — so a stash that
 *  ran low since the last night packs what there is rather than refusing */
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

/**
 * IS THIS CONTRACT ON THE TAB. A chained one waits for the one before it to
 * be PAID; a place's wait for the place (and the difficulty) to open; a
 * row's for the row to be yours. Nothing here is progress — a hidden
 * contract is as far along as the counters say, and shows up already done
 * if it is — it is what keeps fifty rows from reading as fifty.
 */
export function contractShown(p: Profile, id: string): boolean {
  const def = CONFIG.contracts[id];
  if (!def) return false;
  // THE CONTRACTS ARE THE FULL GAME'S (2026-09-22): on the free side none
  // is shown, none is ready, and the tab is a locked page. Progress goes on
  // being derived underneath, so the day the game is unlocked every
  // contract is as far along as the history says.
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

/** the standing contracts there are to TAKE: shown, done, not yet paid —
 *  what the tab bar's dot counts (the dailies add theirs, `meta/dailies.ts`) */
export const contractsReady = (p: Profile): string[] =>
  CONTRACT_IDS.filter((id) => contractShown(p, id) && contractDone(p, id) && !p.claimed.includes(id));

export const contractDone = (p: Profile, id: string): boolean =>
  (p.contracts[id] ?? 0) >= (CONFIG.contracts[id]?.n ?? Infinity);

/** Take a finished contract's pay. Once — `claimed` is what makes it once. */
export function claim(p: Profile, id: string): Profile {
  const def = CONFIG.contracts[id];
  if (!def || !contractDone(p, id) || p.claimed.includes(id)) return p;
  // a contract on a ball row pays some of that row too (`ContractDef.balls`)
  const ball = def.of?.ball;
  const stock = def.balls && ball && ball !== 'standard' ? { ...p.stock, [ball]: p.stock[ball] + def.balls } : p.stock;
  return { ...p, scrap: p.scrap + def.pay, stock, claimed: [...p.claimed, id] };
}

// ── what it opens ─────────────────────────────────────────────────────────

/** HAS THIS PLACE BEEN BEATEN at this difficulty — the one fact the whole
 *  of progress is built out of. */
export const beaten = (p: Profile, place: SceneKind, tier: Tier): boolean =>
  ((p.cleared[place] ?? 0) & (1 << tierIndex(tier))) !== 0;

/** the tiers beaten in a place, one boolean each — the row of three pips */
export const clearedFor = (p: Profile, place: SceneKind): boolean[] =>
  TIERS.map((tier) => beaten(p, place, tier));

/** the best score on a place at a difficulty, or 0 for one never finished */
export const bestOf = (p: Profile, place: SceneKind, tier: Tier): number =>
  (p.bests[place] ?? {})[tier] ?? 0;

// ── the free game and the full one ────────────────────────────────────────

/** IS THIS PLACE THE PLAYER'S TO PLAY AT ALL — the full game bought, or a
 *  place the free game holds (`CONFIG.economy.free`). The entitlement, as
 *  distinct from the chain: a place can be yours and still shut behind
 *  the one before it. Read where a night is MADE as well as by the gates
 *  below, so the picker is not the only thing standing between a free
 *  profile and the Park. */
export const entitled = (p: Profile, place: SceneKind): boolean => p.full || freePlace(place);

/** a place in the free game — what the gates let through without the
 *  purchase, and what the locked screens say is NOT what they are selling */
export const freePlace = (place: SceneKind): boolean => CONFIG.economy.free.includes(place);

/** WHERE EVERY NEW PLAYER LANDS: the first place of the free game, and the
 *  first place there is until one is built. The one string the profile's
 *  fallbacks used to spell out five times as `'street'`. */
export const homePlace = (): SceneKind => CONFIG.economy.free[0] ?? PLACES[0];

/** THE PLACES AS A SCREEN LISTS THEM: the free game first, then the rest
 *  in the table's order. `PLACES` itself keeps the table's order, because
 *  a campaign's seed hashes its index there and the tuned levels would
 *  move with it (`config/scenes.ts`). */
/** THE PLACE A NIGHT MAY BE MADE ON (2026-09-22): what was asked for, if
 *  the profile is entitled to it — or on the dev server, whatever was asked,
 *  for the harnesses — else the remembered choice, which `chosenPlace`
 *  already keeps to what is open. The CHAIN is still the picker's alone:
 *  `?place=park` before the Street is beaten is a shaped run and banks
 *  nothing, as it always was. */
export const placeAllowed = (p: Profile, asked: SceneKind | null | undefined, dev: boolean): SceneKind => {
  const place = asked ?? chosenPlace(p);
  return dev || entitled(p, place) ? place : chosenPlace(p);
};
/** how many (place, difficulty) pairs there are to BEAT: a siege is never
 *  beaten, so it is not among them — the collection's count and the
 *  Account page's read this, never `PLACES × TIERS` */
export const beatable = (): number => PLACES.filter((k) => !isSiege(k)).length * TIERS.length;
export const placeOrder = (): SceneKind[] => [...PLACES.filter(freePlace), ...PLACES.filter((k) => !freePlace(k))];

/** THE PLACES THAT ARE OPEN. A CHAIN (2026-09-18): each is opened by beating
 *  the one before it on Easy, never by scrap — which keeps scrap meaning "a
 *  choice" and makes the map a ladder whose next rung you can see. A place
 *  with no `unlocks` row is open from the start. AND SINCE 2026-09-22 THE
 *  CHAIN IS THE FULL GAME'S: a place is open only to a player it belongs to
 *  (`entitled`) — every place to the full game, the free places to
 *  anyone. */
export function unlockedPlaces(p: Profile): SceneKind[] {
  return PLACES.filter((place) => placeOpen(p, place));
}

export const placeOpen = (p: Profile, place: SceneKind): boolean => {
  if (!entitled(p, place)) return false;
  const by = CONFIG.unlocks[place];
  return !by || beaten(p, by.after, 'easy');
};

/** …AND WHICH DIFFICULTIES ARE OPEN THERE: the first always, and each one
 *  after by beating the one below it. A ladder inside a ladder. */
export function tierOpen(p: Profile, place: SceneKind, tier: Tier): boolean {
  if (!placeOpen(p, place)) return false;
  // A SIEGE HAS ONE DIFFICULTY (2026-09-22): the climb is its difficulty,
  // it is never beaten, and so never opens a rung
  if (isSiege(place)) return tier === 'easy';
  const i = tierIndex(tier);
  return i === 0 || beaten(p, place, TIERS[i - 1]);
}

/** what opens a tier, in the player's words — said once, read by the picker
 *  and by the place's page */
export const tierWayIn = (tier: Tier): string | null => {
  const i = tierIndex(tier);
  return i === 0 ? null : `Beat ${CONFIG.difficulty[TIERS[i - 1]].name} to open ${CONFIG.difficulty[tier].name}`;
};

/** WHERE AND HOW HARD the player last chose, if it is still open to them —
 *  else the place and difficulty the game opens on. The same rule the
 *  paddle's row follows, and for the same reason: a remembered choice is
 *  checked where a night is made, never trusted off the disk. */
export const chosenPlace = (p: Profile): SceneKind => (placeOpen(p, p.place) ? p.place : homePlace());
export const chosenTier = (p: Profile, place: SceneKind = chosenPlace(p)): Tier =>
  (tierOpen(p, place, p.tier) ? p.tier : 'easy');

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
export const unlockedSurvivors = (p: Profile): SurvivorKind[] => unlockedIn(CONFIG.survivors, p);

/** the row a night opens with: the one the profile remembers, if it is
 *  still (or yet) earned — else the one the game shipped with */
/** THE SHIELDS IN HAND (2026-09-24): unlocked and not lost — and bare
 *  hands, always, which are no shield and can never be lost */
export const heldPaddles = (p: Profile): PaddleKind[] => unlockedPaddles(p).filter((k) => !p.lost.includes(k));
/** A SURVIVOR'S KIT (`Profile.kits`), the equipped survivor's by default */
export const kitOf = (p: Profile, who: SurvivorKind = p.survivor): SurvivorKit => p.kits[who];
/** …changed: the one writer of a kit, so nothing else spells the shape */
export const withKit = (p: Profile, patch: Partial<SurvivorKit>, who: SurvivorKind = p.survivor): Profile =>
  ({ ...p, kits: { ...p.kits, [who]: { ...p.kits[who], ...patch } } });
/** the shield a night opens with: the survivor's, if it is in hand — else
 *  bare hands, never another shield the player did not choose */
export const paddleFor = (p: Profile, who: SurvivorKind = p.survivor): PaddleKind => (heldPaddles(p).includes(kitOf(p, who).paddle) ? kitOf(p, who).paddle : 'hands');
/** WHO HOLDS A SHIELD: every survivor whose kit names it (a shelf's note) */
export const heldBy = (p: Profile, k: PaddleKind): SurvivorKind[] => SURVIVOR_KINDS.filter((who) => kitOf(p, who).paddle === k);

/** WHAT A LOST SHIELD COSTS TO REPLACE (`stash.replace` of its band, or
 *  of the lowest band for a row that was found or earned): a survivor on
 *  Halloway Street finds another; it is scrap, not a feat, the second time */
export const replacePrice = (k: PaddleKind): number =>
  Math.round((CONFIG.paddles[k].cost ?? CONFIG.economy.bands[0]) * CONFIG.stash.replace);

/** …bought: the row back in hand, never on credit, only if it was lost */
export function replaceShield(p: Profile, k: PaddleKind): Profile {
  if (!p.lost.includes(k) || replacePrice(k) > p.scrap) return p;
  return { ...p, scrap: p.scrap - replacePrice(k), lost: p.lost.filter((x) => x !== k) };
}

/** THE PACKS THAT ARE OPEN (`CONFIG.stash.packs`, an earned table like any
 *  row), and how many balls the one worn holds */
export const unlockedPacks = (p: Profile): PackKind[] => unlockedIn(CONFIG.stash.packs, p);
/** the pack a survivor wears, if it is open — else the satchel */
export const packKindFor = (p: Profile, who: SurvivorKind = p.survivor): PackKind => (unlockedPacks(p).includes(kitOf(p, who).packKind) ? kitOf(p, who).packKind : 'satchel');
export const packSlots = (p: Profile, who: SurvivorKind = p.survivor): number => CONFIG.stash.packs[packKindFor(p, who)].slots;
/** a pack bought (`Earned.cost`), and worn at once by the survivor equipped */
export function buyPack(p: Profile, k: PackKind): Profile {
  const def = CONFIG.stash.packs[k];
  if (def.cost === undefined || p.owned.includes(k) || def.cost > p.scrap) return p;
  return withKit({ ...p, scrap: p.scrap - def.cost, owned: [...p.owned, k] }, { packKind: k });
}
export const wearPack = (p: Profile, k: PackKind, who: SurvivorKind = p.survivor): Profile => (unlockedPacks(p).includes(k) ? withKit(p, { packKind: k }, who) : p);
/** WHAT A RUN TAKES FROM A SURVIVOR'S KIT: the shield in hand, the pack's
 *  slots, and the pack as far as the stash holds it (`Run.takeKit`) */
export const kitForRun = (p: Profile, who: SurvivorKind = p.survivor): { paddle: PaddleKind; slots: number; pack: Record<BallKind, number> } =>
  ({ paddle: paddleFor(p, who), slots: packSlots(p, who), pack: packFor(p, undefined, who) });

/** A MARK BOUGHT (`CONFIG.marks`, 2026-09-24): the row's next one, once the
 *  row has cleared the boards it asks and the scrap is there — never on
 *  credit, never out of order */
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

/** a find kept: the row enters the permanent pool. Idempotent, like `spend` */
export function keepFind(p: Profile, id: string): Profile {
  if (p.owned.includes(id)) return p;
  return derive({ ...p, owned: [...p.owned, id] });
}

/** Buying a row in the collection. Never power, and never on credit. */
export function spend(p: Profile, cost: number, id: string): Profile {
  if (cost > p.scrap || p.owned.includes(id)) return p;
  return derive({ ...p, scrap: p.scrap - cost, owned: [...p.owned, id] });
}

