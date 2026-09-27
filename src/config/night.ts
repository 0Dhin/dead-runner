/**
 * The night's tables: node types, difficulties, specials, each place's
 * campaign (a route or a siege), what opens a place, and the pay. A
 * difficulty and a special are zombies, never a wider shield, a faster ball
 * or another life. See docs/systems/night-and-board.md.
 */
import type { EncounterDef } from './board.ts';
import type { PerkTier } from './perks.ts';
import type { SceneKind } from './scenes.ts';
import type { SkyVariantKind } from './sky.ts';
import type { ZombieType } from './zombies.ts';

/** A node on the map: always a board, the type changing its pay and threat. */
export type NodeType = 'start' | 'horde' | 'brutes' | 'cordon' | 'cache' | 'shelter' | 'nest' | 'dawn' | 'siege' | 'trader';

export type Pay = 'none' | 'perk' | 'find' | 'shield' | 'trade';

/** a place designed and not yet built: what the collection shows locked */
export interface ComingPlace {
  name: string;
  /** its one rule of the lane, in a line */
  rule: string;
  /** the place before it in the chain, by name */
  after: string;
}

export interface NodeDef {
  label: string;
  /** added to the depth's threat */
  threat: number;
  pays: Pay;
  /** the types it may face at a fork. Read by no code: `test/night.test.ts`
   *  holds every campaign's forks to it. */
  against: NodeType[];
  /** the kind its board leans toward, in shapes and budget (`board.lean`) */
  favours?: ZombieType;
}

export type Tier = 'easy' | 'medium' | 'hard';

export interface DifficultyDef {
  name: string;
  /** the line under the picker, in the player's words */
  line: string;
  /** added to every level's threat: heavier kinds */
  threat: number;
  /** × the threat's budget: more bodies */
  budget: number;
  /** × the night's base pay (`pay.board`, `pay.dawn`) */
  pay: number;
  /** bodies at once on a street board; a place's own cap scales by the ratio to Easy's */
  cap: number;
  /** every shape streams */
  stream: boolean;
  /** × every arrival gap; under 1 is denser */
  pace: number;
}

/** A special round: any picture, one number of the horde, only on a hard road or Dawn. */
export type SpecialKind = 'blood' | 'blackout' | 'fog' | 'frost';

export interface SpecialDef {
  name: string;
  line: string;
  /** the cast over the hour's light (`CONFIG.sky.variants`) */
  sky?: SkyVariantKind;
  /** how far on the lamps are, as a fraction of the hour's own */
  lamps?: number;
  /** the murk: where it begins past the ceiling, and how deep it closes */
  fog?: { from: number; depth: number };
  horde?: { budget?: number; pace?: number; favours?: ZombieType };
}

/** One layer of a place's tree — one level, or two at a fork. */
export interface LayerDef {
  /** the safe road's type, or the only road */
  type: NodeType;
  /** the hard road's, which makes the layer a fork; in the safe type's `against` */
  hard?: NodeType;
  /** the hard road's special at a fork; else this level's, which must be Dawn */
  special?: SpecialKind;
  /** pin an arrangement by name (`CONFIG.board.shapes`) */
  shape?: string;
}

/** A route: its layers and clock. No two places share a length or a
 *  silhouette (`test/night.test.ts`). */
export interface RouteDef {
  kind: 'route';
  /** when its night opens and hours to dawn, inside `NIGHT.from`/`span` */
  from: number;
  span: number;
  layers: LayerDef[];
}

/** A siege: one board that never ends (docs/systems/lodge-and-siege.md). */
export interface SiegeDef {
  kind: 'siege';
}

export type CampaignDef = RouteDef | SiegeDef;

/** How an endless board climbs: fed a wave at a time by `siegeWave`, pure
 *  over (the day's seed, the wave), and bound to beat everyone eventually. */
export interface SiegeLaw {
  /** threat at wave k: `base + step · k`, no ceiling */
  climb: { base: number; step: number };
  /** bodies a wave may bring: `cap` at wave 0, growing `grow` a wave */
  wave: { cap: number; grow: number };
  /** bodies/s a wave arrives at, `start` + `per` a wave to `max`. A wave's
   *  pace is solved to this rate, never a shape's density. */
  rate: { start: number; per: number; max: number };
  /** every `every`th wave is a surge: × `rate` and × `budget` */
  surge: { every: number; rate: number; budget: number };
  /** every `every`th wave relights the shield to full */
  rest: { every: number };
  /** a point scored at wave k is worth × (1 + perWave · k) */
  score: { perWave: number };
  /** the next wave is fed when fewer than this are still waiting to walk on */
  feedAt: number;
}

export const SCORE = {
  hit: 10,
  clearBonus: 500,
  lifeBonus: 200,
  /** the rally (`Sim.streak`): shown from `show`; the counter and the music
   *  climb at `tiers` (`MUSIC.streak` reads them) */
  rally: { show: 3, tiers: [6, 14] as readonly number[] },
  /** a multi-kill (`Sim.flightKills`) is marked at the spot from this many */
  combo: { from: 3 },
  /** the verdict by stars − 1 (the sim's `resolveOutcome`) */
  verdicts: ['Still standing.', 'The shield held.', 'Not one through.'],
};

/** The calibration boards: what the generator is tuned against, and what
 *  the clear-time test and the shots stand on. `?cal=N` plays one. */
const CALIBRATION: EncounterDef[] = [
  {
    name: 'Shamblers',
    seed: 101,
    scene: 'street',
    hour: 23.6,
    waves: [
      { type: 'walker', count: 5, at: 0.5, gap: 1.1, from: 0.14, to: 0.86 },
      { type: 'walker', count: 5, at: 8, gap: 1.2, from: 0.1, to: 0.9 },
    ],
  },
  {
    name: 'Runners',
    seed: 202,
    scene: 'street',
    // opens in the grey before dawn; the sun is up before it is over
    hour: 5.5,
    waves: [
      { type: 'walker', count: 6, at: 0.5, gap: 1.0, from: 0.12, to: 0.88 },
      { type: 'runner', count: 4, at: 7, gap: 0.9, from: 0.2, to: 0.8 },
      { type: 'walker', count: 3, at: 14, gap: 1.1, from: 0.1, to: 0.9 },
      { type: 'runner', count: 3, at: 20, gap: 0.8, from: 0.25, to: 0.75 },
    ],
  },
  {
    name: 'Brutes',
    seed: 303,
    scene: 'street',
    hour: 8.6,
    waves: [
      { type: 'brute', count: 3, at: 0.5, gap: 2.2, from: 0.22, to: 0.78 },
      { type: 'walker', count: 6, at: 3, gap: 0.9, from: 0.1, to: 0.9 },
      { type: 'runner', count: 5, at: 10, gap: 0.8, from: 0.15, to: 0.85 },
      { type: 'walker', count: 5, at: 17, gap: 1.0, from: 0.1, to: 0.9 },
      { type: 'runner', count: 5, at: 24, gap: 0.9, from: 0.2, to: 0.8 },
    ],
  },
];

export const RUN = {
  lives: 3,
  calibration: CALIBRATION,
};

const NODE_ROWS: Record<NodeType, NodeDef> = {
  start: { label: 'Start', threat: -0.6, pays: 'none', against: [] },
  horde: { label: 'Horde', threat: 0, pays: 'perk', against: ['cache', 'shelter'] },
  brutes: { label: 'Brutes', threat: 1.1, pays: 'perk', against: ['cache', 'shelter'], favours: 'brute' },
  // the wardens' board: the shield-wall the Car Park introduces
  cordon: { label: 'Cordon', threat: 1.4, pays: 'perk', against: ['cache', 'shelter'], favours: 'warden' },
  cache: { label: 'Cache', threat: -0.2, pays: 'find', against: ['horde', 'brutes', 'cordon', 'nest'] },
  shelter: { label: 'Shelter', threat: -1.1, pays: 'shield', against: ['horde', 'brutes', 'cordon', 'nest'] },
  nest: { label: 'Nest', threat: 2, pays: 'find', against: ['horde', 'shelter'], favours: 'runner' },
  dawn: { label: 'Dawn', threat: 1.2, pays: 'none', against: [] },
  // an endless place's one node; its threat is the wave's
  siege: { label: 'Siege', threat: 0, pays: 'none', against: [] },
  // a lighter board with a stall at its end (docs/measurements/levels-bands.md)
  trader: { label: 'Trader', threat: -0.8, pays: 'trade', against: ['horde', 'brutes', 'cordon', 'nest'] },
};

/** Places still to come, shown locked in chain order; a built one leaves this list. */
const COMING: ComingPlace[] = [
  { name: 'The Underpass', rule: 'The murk closes earlier, so you see less of the road ahead.', after: 'The Car Park' },
  { name: 'The Rooftop', rule: 'A parapet all round: nothing is lost wide. The horde comes from two edges.', after: 'The Underpass' },
];

export const NIGHT = {
  /** the canonical night every place's clock sits inside, and the frame the
   *  hour bands, `pastDusk` and the stats dial are stated in */
  from: 22,
  span: 10,
  /** threat = base + climb × (depth ÷ last depth) + the node's, the hard
   *  road's and the difficulty's: every night reaches Dawn at one threat */
  threat: { base: 1, climb: 5.4 },
  /** the harder road at a fork: threat on top of the node's, × every point, scrap for clearing it */
  hardRoad: { threat: 2, score: 1.5, scrap: 30 },
  types: NODE_ROWS,
  /** measured against `SIEGE_BAND` (docs/measurements/siege.md) */
  siege: {
    climb: { base: 1, step: 0.6 },
    wave: { cap: 40, grow: 2 },
    rate: { start: 0.5, per: 0.06, max: 4 },
    surge: { every: 5, rate: 1.3, budget: 1.2 },
    rest: { every: 5 },
    score: { perWave: 0.08 },
    feedAt: 20,
  } satisfies SiegeLaw,
  /** cards a draft offers */
  draft: 3,
  /** the draft's odds by tier (`Run.draft`); the shelf's "Almost never offered" rests on it */
  tierWeight: { common: 6, scarce: 3, prized: 1 } satisfies Record<PerkTier, number>,
  /** the hour bands, in hours past dusk so they only grow across a night */
  bands: [
    { name: 'Night', from: 0, to: 4 },
    { name: 'The small hours', from: 4, to: 7 },
    { name: 'Morning', from: 7, to: 10 },
  ],
  coming: COMING,
  /** scrap by source (docs/systems/economy-and-contracts.md) */
  pay: {
    /** a skipped draft */
    skip: 30,
    /** a find with nothing left, to a player with no ball but the Standard;
     *  anyone else gets a cache (`stash.cache`) */
    duplicate: 30,
    /** every board survived, landing as it clears */
    board: 12,
    /** …and reaching dawn, on top */
    dawn: 50,
    /** every siege wave survived; `npm run economy` does not model it */
    wave: 4,
    /** pips a shelter gives back */
    shield: 2,
    /** the share of the base (`board`, `dawn`) a beaten campaign pays, so the
     *  easiest place is no farm; applied by the run (`Run.again`) */
    repeat: 0.5,
  },
};

/** Held to a measured clear rate per tier (docs/measurements/levels-bands.md).
 *  Budgets are work, not head count. */
export const DIFFICULTY: Record<Tier, DifficultyDef> = {
  easy: { name: 'Easy', line: 'The horde as it comes.', threat: 0, budget: 1, pay: 1, cap: 28, stream: false, pace: 1 },
  // 1.3 keeps the Park's Medium tides clearable, or the ladder inverts
  medium: { name: 'Medium', line: 'Nearly twice the horde, and heavier with it.', threat: 1, budget: 1.3, pay: 1.5, cap: 44, stream: false, pace: 0.85 },
  hard: { name: 'Hard', line: 'A crowd that does not stop. Very few hold it.', threat: 2.6, budget: 2.0, pay: 2, cap: 96, stream: true, pace: 0.5 },
};

export const SPECIALS: Record<SpecialKind, SpecialDef> = {
  blood: { name: 'Blood moon', line: 'The moon is wrong tonight. They come heavier.', sky: 'blood', horde: { budget: 1.3, favours: 'brute' } },
  // the lamps all but out; the ball test measures it like any hour
  blackout: { name: 'Blackout', line: 'The lamps are out. The ball is the only light you have.', lamps: 0.12, horde: { favours: 'runner' } },
  // `fog.from` clear of the sill, and `from + depth` ≤ `spawn.at − jitter`
  // or a body appears before the curtain closes (`test/sky.test.ts`)
  fog: { name: 'The murk', line: 'The fog is down the lane. You see less of the road ahead.', fog: { from: 0.9, depth: 1.0 }, horde: { pace: 0.85 } },
  frost: { name: 'Hard frost', line: 'A cold snap. They are quick tonight.', sky: 'frost', horde: { pace: 0.8, favours: 'runner' } },
};

/** A route is layers of one or two, never two forks adjacent
 *  (`test/night.test.ts`). The annotation makes a place with no campaign a
 *  compile error — `nightFor` would otherwise throw at boot on its save. */
export const CAMPAIGNS: Record<SceneKind, CampaignDef> = {
  // the short night: six boards, both specials in the dark, a trader before Dawn
  street: {
    kind: 'route',
    from: 22,
    span: 10,
    layers: [
      { type: 'start' },
      { type: 'shelter', hard: 'brutes', special: 'blackout' },
      { type: 'horde' },
      { type: 'cache', hard: 'nest', special: 'blood' },
      { type: 'trader' },
      { type: 'dawn' },
    ] satisfies LayerDef[],
  },
  // the long night: eight boards, forking out of Start. The Nest sits at
  // depth 3, where its threat stays in band on Easy
  park: {
    kind: 'route',
    from: 23,
    span: 6,
    layers: [
      { type: 'start' },
      { type: 'cache', hard: 'horde' },
      { type: 'brutes' },
      { type: 'shelter', hard: 'nest', special: 'blood' },
      { type: 'horde' },
      { type: 'trader' },
      { type: 'cache', hard: 'horde', special: 'fog' },
      { type: 'dawn', shape: 'tide' },
    ] satisfies LayerDef[],
  },
  // the Lodge: one board that never ends, the day's for everyone
  illuminati: { kind: 'siege' },
  // the deck: seven boards from midnight. The wardens' cordon is the first
  // hard road and holds the fifth board on its own; the frost and the
  // blackout are the other roads' specials
  carpark: {
    kind: 'route',
    from: 0,
    span: 7,
    layers: [
      { type: 'start' },
      { type: 'cache', hard: 'cordon' },
      { type: 'horde' },
      { type: 'shelter', hard: 'nest', special: 'frost' },
      { type: 'cordon' },
      { type: 'trader', hard: 'brutes', special: 'blackout' },
      { type: 'dawn' },
    ] satisfies LayerDef[],
  },
};

/** A place opens by beating the one before on Easy; with no row, open from the start. */
export const UNLOCKS: Partial<Record<SceneKind, { after: SceneKind }>> = {
  park: { after: 'street' },
  carpark: { after: 'park' },
};
