/**
 * The board: the sim's constants, the arena, the breach line, and the
 * generator's tables — `meta/board.ts` spends a threat in a shape with a
 * hazard layout. A new kind of board is a new row, never a code path. See
 * docs/systems/night-and-board.md.
 */
import type { SpecialKind } from './night.ts';
import type { PropKind, SceneKind } from './scenes.ts';
import type { SkyVariantKind } from './sky.ts';
import { ARENA_H } from './units.ts';
import type { ZombieType } from './zombies.ts';

/** One group walking in together: the authoring surface for an encounter. */
export interface WaveDef {
  type: ZombieType;
  count: number;
  /** seconds after the encounter starts that the first of the group appears */
  at: number;
  /** seconds between each body of the group appearing */
  gap: number;
  /** the band of the arena's width this group walks in through, 0..1 */
  from: number;
  to: number;
  /** the fallen: a group of one, always last, so every other body keeps its stream */
  fallen?: boolean;
}

/** A circle in the lane; one with no `prop` is physics only (a long prop's
 *  extra circles). */
export interface LaneBlockDef {
  x: number;
  y: number;
  r: number;
  prop?: PropKind;
  /** a ball on it sets off the car alarm (`hazard.alarm`); every circle of a wreck carries it */
  alarm?: boolean;
}

/** A bar across the lane, `hazard.barHalf` thick, with the paddle's slide
 *  rule. It may touch one wall, never both. */
export interface LaneBarDef {
  x0: number;
  x1: number;
  y: number;
}

/** A stretch of side wall the ball is lost through. Sides only: the far
 *  wall is invisible, so a gap there could not be seen. */
export interface WallGapDef {
  wall: 'left' | 'right';
  from: number;
  to: number;
  /** open from the first tick: a place's own rule only (`SceneDef.lane`), never a layout's */
  open?: boolean;
}

/** Where a body goes over the side and the ball still rebounds; `wall`
 *  absent is the gap's side. */
export interface TripDef {
  from: number;
  to: number;
  wall?: 'left' | 'right' | 'both';
}

export interface EncounterDef {
  name: string;
  seed: number;
  /** where it is set; the renderer reads it, the sim never does */
  scene: SceneKind;
  /** the clock as the board opens, 0..24, running on at `sky.rate` */
  hour: number;
  waves: WaveDef[];
  /** what stands in the lane — the board's, never the scene's. `| undefined`
   *  because a layout's optional fields are forwarded as they are. */
  blocks?: LaneBlockDef[] | undefined;
  bars?: LaneBarDef[] | undefined;
  gap?: WallGapDef | undefined;
  trip?: TripDef | undefined;
  /** the hazard in the player's words */
  hazardLine?: string;
  /** a special's picture — its sky cast, lamps and murk; renderer only */
  sky?: SkyVariantKind;
  lamps?: number;
  fog?: { from: number; depth: number };
  special?: SpecialKind;
  /** × every point scored — the hard road's pay */
  scoreMult?: number;
  /** a siege's later waves by index. Must be pure over (seed, wave) or the
   *  sim is no longer deterministic. A fed board never clears. */
  feed?: ((wave: number) => WaveDef[]) | undefined;
}

/** An arrangement of hazards, drawn by threat band and weight. */
export interface BoardLayout {
  name: string;
  /** the player's line; a clear layout has none */
  line?: string;
  minThreat: number;
  maxThreat: number;
  weight: number;
  /** how far the whole layout may slide — one offset for every block, or a car tears apart */
  jitter?: number;
  /** threat the hazard itself carries, rebated off the body budget */
  threat?: number;
  blocks?: LaneBlockDef[];
  bars?: LaneBarDef[];
  gap?: WallGapDef;
}

/** One push of a board's budget; its counts come from the threat. */
export interface PushShape {
  share: number;
  /** weights by type by budget, not head count, spent most expensive first */
  mix: Partial<Record<ZombieType, number>>;
  at: number;
  gap: number;
  from: number;
  to: number;
}

/** An arrangement: the threat says how much walks in, the shape when and where. */
export interface BoardShape {
  name: string;
  /** may schedule past the live pool, the rest queued (`Sim.scheduleHorde`) */
  stream?: boolean;
  /** × the threat's budget */
  budget?: number;
  /** only drawn in these places */
  places?: SceneKind[];
  /** its odds beside its band-mates, 1 unless said */
  weight?: number;
  /** its threat band, both ends needed: a trickle at threat 7 is a long board, not a hard one */
  minThreat: number;
  maxThreat: number;
  pushes: PushShape[];
}

export const SIM = {
  /** tick rate: a 16 u/s ball moves ≤ 0.13 u a tick, under a runner's radius */
  hz: 120,
  /** a ball resolves at most this many surfaces in one tick (corner pile-ups) */
  maxContactsPerStep: 6,
  /** after a hitch, step at most this many ticks and drop the rest rather than spiral */
  maxStepsPerFrame: 8,
};

export const ARENA = { w: 9, h: ARENA_H };

export const SPAWN = {
  /** how far above the ceiling a body appears. The fog's close may not pass
   *  this less `jitter`; move the fog to it, never it to the fog. */
  at: 4.5,
  /** ± jitter on that */
  jitter: 1.1,
  /** ± jitter on the entry lane, in arena units */
  laneJitter: 0.35,
  /** seconds after entering before a body may first decide to stand still */
  grace: 2.5,
};

/** the strip the paddle patrols, y in [breach.y, top] */
export const BAND = { top: 2.9 };

/** A body across the line costs a pip; at zero pips, a life and a refill. */
export const BREACH = {
  /** below the paddle, so a body that gets past is seen past it */
  y: 0.5,
  shield: 3,
  /** the most pips a perk may grant (`perks.plate`); the HUD builds this many once */
  shieldMax: 4,
  /** where a body starts lighting the line's glow; well clear of `commitAt` or it snaps on */
  warn: 5.5,
  /** where a body commits: it coils `commitWindup` s, then drives at
   *  `commitSpeed`. High enough above the paddle that the coil can be answered. */
  commitAt: 3.2,
  commitWindup: 0.55,
  commitSpeed: 1.8,
};

const BOARD_SHAPES: BoardShape[] = [
  {
    // the Shamblers board: two loose ranks, the whole width, nothing fast
    name: 'trickle',
    minThreat: 0,
    maxThreat: 3.2,
    pushes: [
      { share: 0.5, mix: { walker: 1 }, at: 0.5, gap: 1.1, from: 0.14, to: 0.86 },
      { share: 0.5, mix: { walker: 1 }, at: 8, gap: 1.2, from: 0.1, to: 0.9 },
    ],
  },
  {
    // the Runners board: a rank to settle into, then speed through it
    name: 'quickening',
    minThreat: 2,
    maxThreat: 5.5,
    pushes: [
      { share: 0.35, mix: { walker: 1 }, at: 0.5, gap: 1.0, from: 0.12, to: 0.88 },
      { share: 0.3, mix: { runner: 1 }, at: 7, gap: 0.9, from: 0.2, to: 0.8 },
      { share: 0.15, mix: { walker: 1 }, at: 14, gap: 1.1, from: 0.1, to: 0.9 },
      { share: 0.2, mix: { runner: 1 }, at: 20, gap: 0.8, from: 0.25, to: 0.75 },
    ],
  },
  {
    // both walls at once and nothing up the middle: cross the lane, not hold a line
    name: 'flanks',
    minThreat: 3,
    maxThreat: 5,
    pushes: [
      { share: 0.25, mix: { walker: 1 }, at: 0.5, gap: 0.9, from: 0.02, to: 0.3 },
      { share: 0.25, mix: { walker: 1 }, at: 0.5, gap: 0.9, from: 0.7, to: 0.98 },
      { share: 0.3, mix: { runner: 0.7, walker: 0.3 }, at: 9, gap: 0.8, from: 0.05, to: 0.95 },
      { share: 0.2, mix: { walker: 1 }, at: 18, gap: 1.0, from: 0.3, to: 0.7 },
    ],
  },
  {
    // a Brutes board before the opener is affordable; capped under the 4.5
    // calibration (`test/board.test.ts`)
    name: 'heavy',
    minThreat: 2.4,
    maxThreat: 4.2,
    pushes: [
      { share: 0.3, mix: { brute: 1 }, at: 0.5, gap: 2.0, from: 0.3, to: 0.7 },
      { share: 0.45, mix: { walker: 1 }, at: 4, gap: 1.0, from: 0.1, to: 0.9 },
      { share: 0.25, mix: { walker: 1 }, at: 13, gap: 1.1, from: 0.15, to: 0.85 },
    ],
  },
  {
    // the Brutes board: the heavy first, the lane blocked before the speed comes
    name: 'opener',
    minThreat: 4,
    maxThreat: 99,
    pushes: [
      { share: 0.28, mix: { brute: 1 }, at: 0.5, gap: 2.2, from: 0.22, to: 0.78 },
      { share: 0.16, mix: { walker: 1 }, at: 3, gap: 0.9, from: 0.1, to: 0.9 },
      { share: 0.23, mix: { runner: 1 }, at: 10, gap: 0.8, from: 0.15, to: 0.85 },
      { share: 0.13, mix: { walker: 1 }, at: 17, gap: 1.0, from: 0.1, to: 0.9 },
      { share: 0.2, mix: { runner: 1 }, at: 24, gap: 0.9, from: 0.2, to: 0.8 },
    ],
  },
  {
    // the late night as a crowd; capped where the body cap leaves threat unspent
    name: 'flood',
    minThreat: 5.5,
    maxThreat: 7.2,
    pushes: [
      { share: 0.25, mix: { walker: 1 }, at: 0.5, gap: 0.55, from: 0.05, to: 0.95 },
      { share: 0.3, mix: { runner: 1 }, at: 5, gap: 0.65, from: 0.15, to: 0.85 },
      { share: 0.2, mix: { walker: 1 }, at: 8.5, gap: 0.5, from: 0.05, to: 0.95 },
      { share: 0.25, mix: { walker: 0.5, runner: 0.5 }, at: 13, gap: 0.6, from: 0.1, to: 0.9 },
    ],
  },
  {
    // the Park's own, streamed, brutes last. Its budget must keep it past
    // the live pool, or it is not a siege (`test/park.test.ts`)
    name: 'tide',
    stream: true,
    budget: 2.2,
    places: ['park'],
    weight: 2,
    minThreat: 4.5,
    maxThreat: 99,
    pushes: [
      { share: 0.2, mix: { walker: 1 }, at: 0.5, gap: 0.7, from: 0.05, to: 0.95 },
      { share: 0.25, mix: { walker: 0.85, runner: 0.15 }, at: 16, gap: 0.75, from: 0.05, to: 0.95 },
      { share: 0.25, mix: { walker: 1 }, at: 40, gap: 0.55, from: 0.05, to: 0.95 },
      { share: 0.3, mix: { walker: 0.55, runner: 0.25, brute: 0.2 }, at: 66, gap: 0.85, from: 0.1, to: 0.9 },
    ],
  },
  {
    // the siege's deep waves (past threat 14): no denser, so work per body
    name: 'deluge',
    weight: 2,
    minThreat: 14,
    maxThreat: 99,
    pushes: [
      { share: 0.3, mix: { runner: 1 }, at: 0.5, gap: 0.6, from: 0.05, to: 0.95 },
      { share: 0.4, mix: { brute: 0.55, runner: 0.45 }, at: 6, gap: 1.2, from: 0.1, to: 0.9 },
      { share: 0.3, mix: { brute: 0.4, runner: 0.6 }, at: 15, gap: 0.8, from: 0.05, to: 0.95 },
    ],
  },
  {
    // speed first and weight behind: clearing fast is the only way out
    name: 'vanguard',
    minThreat: 5,
    maxThreat: 99,
    pushes: [
      { share: 0.3, mix: { runner: 1 }, at: 0.5, gap: 0.7, from: 0.15, to: 0.85 },
      { share: 0.34, mix: { brute: 0.6, walker: 0.4 }, at: 6, gap: 1.6, from: 0.1, to: 0.9 },
      { share: 0.2, mix: { runner: 1 }, at: 15, gap: 0.8, from: 0.2, to: 0.8 },
      { share: 0.16, mix: { walker: 1 }, at: 23, gap: 0.9, from: 0.1, to: 0.9 },
    ],
  },
];

const BOARD_LAYOUTS: BoardLayout[] = [
  { name: 'clear', minThreat: 0, maxThreat: 99, weight: 10 },
  {
    // mid-lane props are low so the ball never hides behind one (`hazard-sight`)
    name: 'leavings', line: 'Dropped luggage sits mid-lane.',
    minThreat: 2.2, maxThreat: 99, weight: 3, jitter: 0.5,
    blocks: [{ x: 4.5, y: 12, r: 0.8, prop: 'cases' }],
  },
  {
    // three circles: one the car's length would round its ends off
    name: 'wreck', line: 'A wreck blocks the middle of the street. Its alarm still works.',
    minThreat: 3.2, maxThreat: 99, weight: 3, jitter: 0.45,
    blocks: [
      { x: 4.2, y: 12.9, r: 0.8, alarm: true },
      { x: 4.2, y: 11.4, r: 0.8, prop: 'car', alarm: true },
      { x: 4.2, y: 9.9, r: 0.8, alarm: true },
    ],
  },
  {
    name: 'strays', line: 'What they dropped narrows the lane.',
    minThreat: 3.8, maxThreat: 99, weight: 3, jitter: 0.4,
    blocks: [
      { x: 2.1, y: 13.6, r: 0.8, prop: 'cases' },
      { x: 6.9, y: 9.8, r: 0.75, prop: 'binspill' },
    ],
  },
  {
    // upright and low: full height hid the ball, tipped it read as upside down
    name: 'spill', line: 'A dumpster sits in the lane, its lids thrown back and its load spilled.',
    minThreat: 3, maxThreat: 99, weight: 3, jitter: 0.45,
    blocks: [{ x: 4.3, y: 11.8, r: 0.95, prop: 'dumpsterlow' }],
  },
  {
    name: 'checkline', line: 'A barrier crosses half the street.',
    minThreat: 4.4, maxThreat: 99, weight: 2, jitter: 0.35,
    bars: [{ x0: 0, x1: 3.6, y: 12.4 }],
  },
  {
    name: 'pinch', line: 'Barriers pinch the lane from both sides.',
    minThreat: 5.2, maxThreat: 99, weight: 2, jitter: 0.3,
    bars: [{ x0: 0, x1: 2.9, y: 13.4 }, { x0: 6.1, x1: 9, y: 10.2 }],
  },
  // the failing cordon: boarded, knocked open by ball hits (`hazard.gapHits`)
  {
    name: 'brokenWest', line: 'The barricade on the left is failing.',
    minThreat: 5, maxThreat: 99, weight: 1, threat: 1.2,
    gap: { wall: 'left', from: 9.5, to: 12.5 },
  },
  {
    name: 'brokenEast', line: 'The barricade on the right is failing.',
    minThreat: 5, maxThreat: 99, weight: 1, threat: 1.2,
    gap: { wall: 'right', from: 8.5, to: 11.5 },
  },
];

/** The generator's numbers, tuned against `run.calibration`. */
export const BOARD = {
  /** a body's cost: danger per point, not hits — the runner is what reaches
   *  the line. The calibration boards bound its price (`test/board.test.ts`). */
  cost: { walker: 1, runner: 2.2, brute: 5, warden: 5.5 } satisfies Record<ZombieType, number>,
  /** the budget share spent on the kind a node (and a special) favours
   *  before the shape spends the rest. Never walkers: a walker lean meets
   *  the body cap and the trim takes the rest. */
  lean: { node: { brute: 0.5, runner: 0.55, walker: 0, warden: 0.5 }, special: 0.3 } satisfies { node: Record<ZombieType, number>; special: number },
  /** budget = base + per × threat */
  budget: { base: 4, per: 6 },
  /** the most a non-streaming street board schedules (`SceneDef.horde` may raise it) */
  maxBodies: 28,
  /** the most a streaming board schedules in all — more in total, never more on screen */
  maxTotal: 600,
  /** …and none fewer */
  minBodies: 6,
  shapes: BOARD_SHAPES,
  /** one drawn per generated board, never on a calibration board (`test/hazard.test.ts`) */
  layouts: BOARD_LAYOUTS,
  hazard: {
    /** the most circles and bars one board may carry — the sim's arrays. A
     *  place's own blocks (`SceneDef.lane.blocks`) count: the wreck's three
     *  beside the Car Park's two masts */
    maxBlocks: 5,
    maxBars: 2,
    /** half-thickness of a bar along the lane */
    barHalf: 0.35,
    /** u/s a body held on a bar slides to its open end — the no-deadlock rule */
    barSlide: 0.8,
    /** ball hits before a gap's planks give way, so the player can refuse to feed it */
    gapHits: 3,
    /** the share of its score a body falling over an open edge is worth */
    fallScore: 0.5,
    /** how near an open edge a hit toward it tips a body over */
    tripReach: 1.3,
    /** the wreck's alarm: wails `seconds`, rests `cooldown`; meanwhile every
     *  uncommitted body within `reach` is drawn to the car at up to `rate`
     *  u/s, stopping `stand` off it */
    alarm: { seconds: 3.5, cooldown: 12, reach: 4.5, rate: 1.1, stand: 0.9 },
    /** lane kept clear of each wall, and the y bounds hazards stay within */
    wallClear: 1.0,
    yMin: 7,
    yMax: 16.5,
  },
};
