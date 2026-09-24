import type { SpecialKind } from './night.ts';
import type { PropKind, SceneKind } from './scenes.ts';
import type { SkyVariantKind } from './sky.ts';
import { ARENA_H } from './units.ts';
import type { ZombieType } from './zombies.ts';

/** One group walking in together. The authoring surface for an encounter. */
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
  /** THE FALLEN (2026-09-24, `CONFIG.stash.fallen`): this group is the one
   *  body a lost night left on the road — marked, tougher, and carrying the
   *  pack. Only ever a group of one, and only ever the board's last */
  fallen?: boolean;
}

/** A solid the board stands in the lane: a circle the ball rebounds off and
 *  the horde flows around. A block that names a `prop` is drawn as that prop
 *  at its centre; one that does not is physics only — the extra circles a
 *  long prop (a car) needs. */
export interface LaneBlockDef {
  x: number;
  y: number;
  r: number;
  prop?: PropKind;
  /** THE CAR ALARM (2026-09-22): a ball on this circle sets it off
   *  (`hazard.alarm`). Every circle of one wreck carries it, and the
   *  alarm sounds from their middle. */
  alarm?: boolean;
}

/** A barrier ACROSS the lane: an axis-aligned box from `x0` to `x1` at `y`,
 *  `board.hazard.barHalf` thick. Solid to the ball and to the horde, with
 *  the paddle's own slide rule so a body always works its way round the
 *  open end — a bar may touch ONE wall and never both. */
export interface LaneBarDef {
  x0: number;
  x1: number;
  y: number;
}

/** A stretch of wall the cordon has FAILED at: the ball sails out through it
 *  and is lost, exactly as it is below the paddle. Sides only — the far end
 *  is the horde's door and its wall is invisible, and a gap in an invisible
 *  wall cannot be telegraphed. */
export interface WallGapDef {
  wall: 'left' | 'right';
  from: number;
  to: number;
  /** OPEN FROM THE FIRST TICK — no planks, nothing to knock down: a drop
   *  rather than a failing cordon. A place's own rule (`SceneDef.lane`) is
   *  one of these; a layout's gap never is, because a gap that starts open
   *  is an ambush unless the whole place is built to say it. */
  open?: boolean;
}

/** A TRIP (`EncounterDef.trip`, `SceneDef.lane.trip`): a stretch of a side
 *  where a body goes over and the ball rebounds — `wall` names the side, or
 *  BOTH (the temple's edges), and takes the gap's when absent */
export interface TripDef {
  from: number;
  to: number;
  wall?: 'left' | 'right' | 'both';
}

export interface EncounterDef {
  name: string;
  seed: number;
  /** where it is set. The renderer reads this; the sim never does. */
  scene: SceneKind;
  /** …and when: the clock as the board opens, 0..24. It runs on from here
   *  at `sky.rate`, so a board that opens before dawn can see the sun up. */
  hour: number;
  waves: WaveDef[];
  /** WHAT STANDS IN THE WAY — the board's, never the scene's ("a scene
   *  changes the set, never the game"). The sim collides with these; the
   *  dresser draws them (`BoardLayout` is where they come from).
   *
   *  Explicitly `| undefined` under `exactOptionalPropertyTypes`, and the
   *  same on `BoardHazard`, because a hazard is FORWARDED: a layout row's
   *  `gap` is handed straight on and it is optional there too. Absent and
   *  undefined mean the same thing all the way down — every reader asks
   *  `?? []` or truthiness — so saying so is honest rather than making
   *  three call sites spread a conditional to hide it. */
  blocks?: LaneBlockDef[] | undefined;
  bars?: LaneBarDef[] | undefined;
  gap?: WallGapDef | undefined;
  /** THE TRIP (the Park's edging, 2026-09-18): on the gap's side of the
   *  lane, the stretch where a body whose centre crosses the edge FALLS
   *  while the ball still rebounds — a wall to the ball and a knee-high
   *  trip to the dead. The gap is where the ball goes too; this is the
   *  longer stretch where only they do. `wall` names the side — or BOTH
   *  (2026-09-22, the temple's edges) — and takes the gap's when absent. */
  trip?: TripDef | undefined;
  /** the hazard said in the player's words, for W6's preview */
  hazardLine?: string;
  /** THE SKY THIS BOARD IS PLAYED UNDER (`CONFIG.sky.variants`): a named
   *  cast over the hour's light. Since 2026-09-18 it is a SPECIAL's, not the
   *  date's — a clear night is clear. The renderer reads it; the sim never does. */
  sky?: SkyVariantKind;
  /** …and the rest of a special's picture, both overrides on the place's own
   *  (`CONFIG.specials`): how far on the lamps are as a fraction of the
   *  hour's (the blackout), and where the murk begins past the ball's
   *  ceiling and how deep it closes (the fog). Renderer only. */
  lamps?: number;
  fog?: { from: number; depth: number };
  /** which special this is, for the board card's line and W6's preview */
  special?: SpecialKind;
  /** THE HARD ROAD'S PAY (`night.hardRoad.score`): every point this board
   *  scores, times this. A NUMBER on the board, the way a hazard is — the
   *  sim spends it and never learns a road was hard. */
  scoreMult?: number;
  /** A BOARD THAT NEVER ENDS (2026-09-22, the siege): `waves` is the first
   *  wave, and this answers every wave after it by index. PURE over
   *  (seed, wave) — `siegeWave` in `meta/board.ts` — so the sim stays
   *  deterministic from (seed, input log) while it is fed for ever. A
   *  board with a feed is never cleared: the only way off it is the last
   *  life. Absent on every ordinary board. */
  feed?: ((wave: number) => WaveDef[]) | undefined;
}

/** An arrangement of hazards a board can carry, the `shapes` law applied to
 *  what stands still: a threat band, a weight beside its band-mates, and
 *  what it puts in the lane. `clear` rows keep hazards occasional; a `gap`
 *  row carries its own `threat`, which the generator spends FROM the body
 *  budget — a broken cordon is danger already paid for. */
export interface BoardLayout {
  name: string;
  /** the player's line for W6's preview. A clear layout has none. */
  line?: string;
  minThreat: number;
  maxThreat: number;
  weight: number;
  /** how far the whole layout may slide from its authored spot, one seeded
   *  draw per board — the same offset for every block, or a car would tear
   *  apart */
  jitter?: number;
  /** effective threat the hazard itself carries, rebated off the budget */
  threat?: number;
  blocks?: LaneBlockDef[];
  bars?: LaneBarDef[];
  gap?: WallGapDef;
}

/** One push of a board's budget: a share of it, what it is made of, when it
 *  walks in and through which band of the arena's width. The authoring
 *  surface is the SHAPE; the counts come from the threat (`meta/board.ts`). */
export interface PushShape {
  share: number;
  /** weights by type, spent most expensive first — a mix of 1 brute to 4
   *  walkers is `{ brute: 0.5, walker: 0.5 }` by BUDGET, not by head count */
  mix: Partial<Record<ZombieType, number>>;
  at: number;
  gap: number;
  from: number;
  to: number;
}

/** An arrangement a board can be built in. The threat says how much walks in;
 *  a shape says in what order and from where. */
export interface BoardShape {
  name: string;
  /** THE TIDE (2026-09-18): a STREAMING shape may schedule more bodies than
   *  the live pool holds — the sim queues the rest and re-arms a slot as its
   *  body dies (`Sim.scheduleHorde`), up to `board.maxTotal`. Density is
   *  arrival time, and a long board is a long board. */
  stream?: boolean;
  /** …spending this many times the threat's budget, because a siege is
   *  more bodies over more time, not harder bodies */
  budget?: number;
  /** only drawn in these places — the tide belongs to open ground */
  places?: SceneKind[];
  /** its odds beside its band-mates, 1 unless said */
  weight?: number;
  /** the threat BAND this arrangement is allowed in. A brute opener at threat
   *  1 is not a hard board, it is the only board; and a trickle of walkers at
   *  threat 7 is not a hard board either — it is just a long one, which is
   *  how a difficulty dial turns into a queue. Both ends are needed. */
  minThreat: number;
  maxThreat: number;
  pushes: PushShape[];
}

export const SIM = {
  /** gameplay tick rate. 120 keeps a 16 u/s ball moving ≤ 0.13 u per tick,
   *  well under a runner's 0.32 radius — the swept tests catch tunnelling
   *  regardless, but small steps keep the paddle rule feeling exact. */
  hz: 120,
  /** a ball resolves at most this many surfaces in one tick (corner pile-ups) */
  maxContactsPerStep: 6,
  /** frame-loop safety: after a hitch, step at most this many ticks then drop
   *  the remainder rather than spiral */
  maxStepsPerFrame: 8,
};

export const ARENA = { w: 9, h: ARENA_H };

export const SPAWN = {
  /** how far ABOVE the ball's ceiling a body appears. It walks down from
   *  there into play, so nothing is ever simply placed on the board. Deep
   *  enough to be inside the fog when it appears: the murk's close
   *  (`render.fog.from + depth`) may not pass this less `jitter`. It is a
   *  SIM number — a camera pass moves the fog to it, never it to the fog
   *  (2026-09-16: a unit more of walk moved the crowd's worst overlap
   *  past the horde test's tolerance, and first contact by a second). */
  at: 4.5,
  /** ± jitter on that, so a group does not materialise on one line */
  jitter: 1.1,
  /** ± jitter on the entry lane, in arena units */
  laneJitter: 0.35,
  /** seconds after entering before a body may first decide to stand still —
   *  it walks in, rather than appearing and immediately stopping */
  grace: 2.5,
};

/** THE GROUND YOU ARE DEFENDING: y in [breach.y, top] — the strip the
 *  paddle patrols and the horde is trying to cross. Lit faintly on the floor.
 *
 *  Until 2026-09-13 this was "the thumb's control band", which no ordinary
 *  zombie was ever alive inside (plan §2). That guardrail is gone: the line
 *  moved BELOW the paddle and the paddle became solid to bodies, so blocking
 *  them with it is now the point. See docs/decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md. */
export const BAND = { top: 2.9 };

/** The breach line sits above the band. A live zombie whose centre crosses
 *  it leaves the board and costs one shield pip; a breach at zero pips costs
 *  a life and refills the pips. */
export const BREACH = {
  // Low, and BELOW the paddle. Far enough under it that a body which gets
  // past is visibly past for a moment, rather than blinking out on contact.
  y: 0.5,
  shield: 3,
  /** the most pips a perk may ever grant (`CONFIG.perks.plate`). The HUD
   *  builds this many and hides the ones the run has not earned, because a
   *  pip is a DOM node built once, not a string rewritten every frame. */
  shieldMax: 4,
  /** How far above the line a body starts colouring the line's warning glow.
   *  Must stay comfortably clear of `commitAt` or the glow has no ramp: at
   *  4.5 against a 3.2 commit it sat at 0.29 and then snapped to full the
   *  instant anything committed, which reads as a light switch, not a
   *  warning. */
  warn: 5.5,
  /** …and how far above it a body COMMITS: the per-body telegraph. It gathers
   *  for `commitWindup`, then drives across at `commitSpeed`. This replaced a
   *  whole-formation beat, so the warning is now per body and legible. */
  // 3.2 puts the windup about 1.3 above the paddle's top edge: far enough
  // that the coil is a warning you can still slide the paddle across for,
  // rather than something that happens once the body is already on it.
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
    // both walls at once and nothing up the middle, so the paddle is
    // asked to cross the lane rather than to hold a line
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
    // the Brutes board BEFORE the night can afford an opener: one heavy
    // up front and a thin crowd behind it. Without this row a Brutes node
    // at the first fork bought walkers and runners — the map said Brutes
    // and the preview said "12 walkers · 5 runners" — because nothing
    // with a brute in it was allowed under threat 4. Capped at 4.2 so the
    // calibration at 4.5 (`test/board.test.ts`) sees the same pool it did.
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
    // the Brutes board: the heavy arrives first and the crowd comes in
    // around it, so the lane is already blocked when the speed turns up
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
    // THE FLOOD: the late night as a crowd, not a queue. Walkers and
    // runners only, full width, arrival gaps half everyone else's —
    // the budget saturates the body cap fast and the street FILLS,
    // which is what "more and more of them" has to mean when the pool
    // is fixed: density is arrival time, not head count. CAPPED at 7.2
    // for the shapes' own band law: past that the 28-body cap means
    // the threat is not being spent, and a cheap arrangement has to
    // bow out (the cost test caught it undershooting at 6.5 before
    // the runner share came up).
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
    // THE TIDE (2026-09-18), the Park's own: open ground lets the horde
    // come as a crowd that does not stop, so this STREAMS — twice the
    // threat's budget, queued behind the live pool and walked in as
    // slots free, walkers nearly all of it, full width, in four long
    // swells. A siege is more bodies over more time, never harder
    // bodies: with the park's own multiplier it is a hundred and more
    // at threat 6, over five minutes, and the brutes come last with the
    // runners so the end is the hard part. Deep-night only, park only,
    // and weighted so a park night usually has one.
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
    // THE DELUGE (2026-09-22): nothing slow left. Runners and brutes and
    // no walkers, full width, tight — the arrangement the SIEGE's climb
    // buys past threat 14, which no campaign ever asks for (the Street's
    // Hard Dawn asks 10.2). Past the pool's cap an endless board cannot
    // get denser, so what the deep waves buy is WORK per body: a brute
    // is four hits and a runner is quick, and the reference that held a
    // wave of walkers at two a second is put down by this (measured: two
    // of six seeds still standing at wave forty-eight without it).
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
    // speed first and weight behind it: the runners are through before
    // the brutes are in reach, so clearing fast is the only way out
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
    // the mid-lane props are LOW on purpose — the ball must never
    // vanish behind one (`render/set/props.ts`, the hazards section,
    // and the `hazard-sight` shots case)
    name: 'leavings', line: 'Dropped luggage sits mid-lane.',
    minThreat: 2.2, maxThreat: 99, weight: 3, jitter: 0.5,
    blocks: [{ x: 4.5, y: 12, r: 0.8, prop: 'cases' }],
  },
  {
    // the car is one prop and three circles: the drawn wreck is 4.5
    // long, and a single circle that size would round its ends off by
    // half a body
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
    // the dumpster's return: UPRIGHT AND LOW (2026-09-20). Full height it
    // hid the ball (the sight test read 0.11 behind 1.42 of steel); tipped
    // on its side, its wheels in the air read as UPSIDE DOWN from a camera
    // looking straight down on it. So it stands on its wheels at 0.69, lids
    // thrown back, and the `hazard-dumpster` case measures it.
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
  // the failing cordon: BOARDED at the board's opening, and every ball
  // hit inside the span knocks planks down (`hazard.gapHits`); open, it
  // loses the ball like the bottom does. Rare (weight 1), deep (threat
  // 5+), and it pays for itself — its own threat is rebated off the
  // horde, so a gap board walks in lighter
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

/** THE BOARD GENERATOR — a threat number, and a table of arrangements to
 *  spend it in (`meta/board.ts`). The three boards in `run.calibration` are
 *  what these numbers are tuned against; a new kind of board is a new row
 *  here, never a code path (decided 2026-09-14, docs/systems/night-and-board.md). */
export const BOARD = {
  /** what a body costs out of the budget. The whole of "which bodies" is
   *  this table against the shape's mix — no shape names a head count.
   *
   *  IT IS DANGER PER POINT, NOT HITS PER POINT (2026-09-19). The walker
   *  went to two hits and the brute to four, and the temptation was to
   *  re-price by WORK — a walker is twice the hitting, so it should cost
   *  twice. The measurement says the opposite: what fails a tier is never
   *  a walker board (they are long, and the reference grinds them down),
   *  it is a RUNNER board, because a runner is still one hit and still
   *  the thing that reaches the line. Hits went up everywhere except the
   *  runner, so the runner's danger per point went up with them, and the
   *  Park at Medium was losing its runner-heavy levels while its
   *  hundred-walker levels cleared. So the walker holds the unit — which
   *  is also what keeps a crowd a crowd — and the two that got harder to
   *  put down pay for it.
   *
   *  AND THE CALIBRATION IS THE CEILING ON HOW FAR THAT GOES. Re-pricing
   *  the other two makes the walker relatively cheaper, so the generator
   *  buys more of them at the same threat — at runner 2.5 the middle
   *  calibration board's implied threat bought 24 bodies against its own
   *  16, outside the band `test/board.test.ts` holds the generator to.
   *  2.2 is the most the runner can take with the reference still
   *  tracking; the brute's 4 → 5 is simply its fourth hit. */
  cost: { walker: 1, runner: 2.2, brute: 5 } satisfies Record<ZombieType, number>,
  /** A BOARD IS WHAT IT IS CALLED (2026-09-24): the share of a board's body
   *  budget spent on the kind its node FAVOURS (`NodeDef.favours`) — and,
   *  on top, on the kind its SPECIAL favours — before the shape spends the
   *  rest. The favour only filtered the shapes until then, and a Brutes
   *  board measured 12 % brutes by cost and a Nest 29 % runners (probed
   *  over 40 seeds): the preview said Brutes and the road brought walkers,
   *  and no ball could be the right one for a board that was not what it
   *  said. The threat budget is honest either way — a brute still costs
   *  five — so a leaned board is the same size of fight made of the thing
   *  its name promises. NOTHING LEANS TO WALKERS, and that is measured: a
   *  walker costs one, so a walker-leaned board met the body cap and the
   *  trim then took its runners and brutes — a Horde at threat 7 came out
   *  CHEAPER than one at threat 5. A plain Horde is the horde as it comes. */
  lean: { node: { brute: 0.5, runner: 0.55, walker: 0 }, special: 0.3 } satisfies { node: Record<ZombieType, number>; special: number },
  /** threat → budget, and the inverse is what "calibrated" means: the three
   *  authored boards spend 10, 24.4 and 48 points, which puts them at
   *  threat 1.0, 3.4 and 7.3 — the start of a night, its middle, and just
   *  under its dawn. `test/board.test.ts` holds the generator to them
   *  there. (10, 23 and 43 → 1.0, 3.2 and 6.5 until the cost table above
   *  re-priced the runner and the brute, 2026-09-19: the boards did not
   *  change, the money did.) */
  budget: { base: 4, per: 6 },
  /** no generated board may schedule more than this: the zombie pool is 32
   *  and the corpse pool is 32 with it, so a board that fills one leaves
   *  the floor with nowhere to lay the next kill down. */
  maxBodies: 28,
  /** …unless the shape STREAMS (`BoardShape.stream`) — or the DIFFICULTY
   *  does, which Hard always does: then this many in all, queued behind the
   *  live pool and walked in as slots free. The corpse ring reuses its
   *  oldest, so the floor never runs out. A place may raise the
   *  non-streaming cap for its own boards (`SceneDef.horde`). 600 since
   *  2026-09-18: the live pool is 96 and posing them is CPU, so "a crazy
   *  amount of zombies" can only mean more in TOTAL arriving closer
   *  together, never more on screen at once (docs/systems/difficulty-and-dread.md). */
  maxTotal: 600,
  /** …and none fewer than this, or a node is not a board */
  minBodies: 6,
  shapes: BOARD_SHAPES,

  /** THE LAYOUTS — what stands in the lane, the `shapes` law applied to
   *  hazards (2026-09-16). One row is drawn per generated board, weighted
   *  within the threat band, seeded like everything else; the calibration
   *  boards never carry one, because they are the tuning reference and
   *  the pinned pictures. `clear` at weight 10 is what keeps hazards
   *  OCCASIONAL — most boards are still an empty street, and no board
   *  below threat 2.2 ever has one, so a night starts clean and roughens
   *  as it deepens. Guardrails in `test/hazard.test.ts`: nothing in the
   *  paddle band or the commit band, the lane never sealed, a bar never
   *  touches both walls, a gap only where the barricade is real. */
  layouts: BOARD_LAYOUTS,

  /** the hazards' own tuning */
  hazard: {
    /** the most circles and bars one board may carry — the sim's arrays */
    maxBlocks: 4,
    maxBars: 2,
    /** half-thickness of a bar along the lane (a jersey is 0.6 wide) */
    barHalf: 0.35,
    /** u/s a body held on a bar slides toward the open end — the paddle's
     *  own no-deadlock rule (`PaddleDef.slide`), at a rubble pace */
    barSlide: 0.8,
    /** THE CORDON FAILS, IT DOES NOT START FAILED: ball hits inside the
     *  gap's span before its boards give way and the wall is open. Three,
     *  so the first crack is a warning, the second a threat, and the
     *  third the hole — the player can refuse to feed it, which is what
     *  makes a gap a skill test rather than an ambush. */
    gapHits: 3,
    /** THE DROP (a gap that is `open`, the Park's terrace): a body whose
     *  centre crosses the open edge FALLS — out of the fight, no corpse
     *  on the road, and worth this much of its row's score, because a
     *  shove is a skill and a crowd pushing its own over is not */
    fallScore: 0.5,
    /** …and how far from an open edge a body has to be for a HIT that
     *  shoves it toward the edge to tip it over — the shove alone moves a
     *  walker half a unit, so the edge would take almost nobody
     *  (measured: a fall every ten boards). At the rail a stagger is a
     *  fall; that is what a knee-high edging does to a body. */
    tripReach: 1.3,
    /** THE CAR ALARM (2026-09-22, `LaneBlockDef.alarm`): a ball on the
     *  wreck sets it wailing for `seconds`, and it cannot go again for
     *  `cooldown` after it stops. While it wails every body within `reach`
     *  of the car that has not yet chosen its spot on the line is DRAWN to
     *  it — `rate` units a second at the car, nothing at the edge of the
     *  reach — and turns its mind to it (its drift target). What that buys
     *  is time: the ones nearer the line walk BACK to the noise. What it
     *  costs is written in the same line: the ones up the lane behind the
     *  car walk to it FASTER, and the crowd it gathers is a crowd in one
     *  place when it stops. A committed body never turns. The Beacon's
     *  lure and the Void's pull on a point that does not move. */
    alarm: { seconds: 3.5, cooldown: 12, reach: 4.5, rate: 1.1, stand: 0.9 },
    /** hazards keep this much lane clear of each wall (a ball's width and
     *  change), and stay between these y bounds: above the commit band,
     *  below where the horde walks in */
    wallClear: 1.0,
    yMin: 7,
    yMax: 16.5,
  },
};
