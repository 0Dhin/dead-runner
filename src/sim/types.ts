import type { BallKind, DropKind, PaddleKind, RoleKind, RunMods, ZombieDef, ZombieType } from '../config.ts';
import type { Prng } from './prng.ts';

/**
 * What a board opens with and hands back. The run owns it between boards and
 * the sim while one is played, never both: the sim has no idea a night
 * exists, and the run never reaches into a board being played.
 */
export interface Ledger {
  lives: number;
  score: number;
  shield: number;
  /** the ball row `serve` hands out first; the rows below are likewise read
   *  at the opening and never looked up by name again */
  ball?: BallKind;
  /** the balls the bearer brought and still has, by kind, and the mods each
   *  plays under (a ball's marks and perks are its own, so each kind has its
   *  own, the Standard's among them). Absent, `ball` is the
   *  board's alone and never spent */
  bag?: { carried: Record<BallKind, number>; mods: Partial<Record<BallKind, RunMods>> };
  paddle?: PaddleKind;
  /** the role whose one verb is copied onto `Sim.verb` — never the
   *  person, whose name the sim never learns. The Relief is not here: who
   *  drives is input */
  role?: RoleKind;
  /** the role's price, the perks, marks and traits, as numbers; the sim
   *  cannot name one */
  mods?: RunMods;
  /** a drop carried in from a find. It falls at the opening rather than being
   *  applied: a multi-ball at serve would launch before the player touched it */
  carry?: DropKind | null;
}

/** What the player's controls resolve to, once per tick. */
export interface SimInput {
  /** keyboard: -1, 0, 1 */
  move: number;
  /** pointer: an absolute paddle-centre target in arena x, or NaN for none.
   *  When both are present the target wins. */
  target: number;
  launch: boolean;
  /** the switch (the HUD's ball): the waiting ball put away for the next
   *  the bag holds */
  swap?: boolean;
}

export interface Ball {
  id: number;
  /** its row (`CONFIG.balls`); a split inherits its parent's */
  kind: BallKind;
  alive: boolean;
  /** resting on the paddle, waiting for a launch */
  attached: boolean;
  x: number;
  y: number;
  /** position at the start of the tick — the renderer interpolates px→x */
  px: number;
  py: number;
  vx: number;
  vy: number;
  r: number;
  /** where on the paddle it sits while attached, −1..1: 0 for a fresh serve,
   *  the catch's offset on a sticky paddle */
  hold: number;
  /** the speed it leaves a hold at; 0 is a fresh serve at `ball.speed` */
  holdSpeed: number;
  /** units flown since the last body (`BallDef.charge`): a wall and a catch
   *  keep it, a body spends it, a serve and a split start at 0 */
  charge: number;
}

/**
 * One of the horde. Every body owns its position, pace, drift target and when
 * it next changes its mind — nothing is shared, because a horde that acts
 * together reads as one animation.
 */
export interface Zombie {
  id: number;
  /** scheduled but not yet walked on: not drawn, not hittable, still counted */
  pending: boolean;
  /** on the board and hittable */
  alive: boolean;
  /** left the board over the breach line (as opposed to dying) */
  breached: boolean;
  /** the bearer a lost night left on the road, carrying the pack
   *  (`WaveDef.fallen`) */
  fallen: boolean;
  type: ZombieType;
  def: ZombieDef;
  x: number;
  y: number;
  px: number;
  py: number;
  r: number;
  hp: number;
  /** current forward (down-arena) speed, units/s */
  vy: number;
  /** …and lateral, units/s */
  vx: number;
  /** the x it is currently wandering toward */
  tx: number;
  /** the lane it walked in through — its drift target stays near this */
  lane: number;
  /** this body's own pace multiplier on its type's speed */
  pace: number;
  /** standing rather than advancing */
  paused: boolean;
  /** the y this body walks to and mills at, until it presses on */
  holdY: number;
  /** tick it must press on by, whatever it rolls (−1 = not holding yet) */
  holdUntil: number;
  /** it has given up holding and is going for the line */
  pressing: boolean;
  /** which way it is arcing, ±1 */
  orbitSign: number;
  /** tick before which a near-miss cannot startle it again */
  nearUntil: number;
  /** its siege wave (0 on any other board); a wave is announced when its
   *  first body walks on */
  wave: number;
  /** tick it next decides whether to walk, and where to drift */
  nextDecide: number;
  /** tick it walks on */
  enterTick: number;
  /** tick it committed to crossing the breach line, or −1 */
  commitAt: number;
  /** shove from a hit: a velocity that decays (units/s) */
  kx: number;
  ky: number;
  staggerUntil: number;
  /** chilled (`BallDef.chill`) until this tick; 0 is not */
  chillUntil: number;
  /** alight (`BallDef.burn`) until this tick; 0 is not. `burnAcc` is damage
   *  owed as a fraction, spent a whole point at a time; `burnNext` the next
   *  spread roll; `burnGen` how many bodies the fire crossed to get here
   *  (each generation burns shorter, which ends a chain) */
  burnUntil: number;
  burnAcc: number;
  burnGen: number;
  burnNext: number;
  /** pierce guard: which ball last hurt this body and when */
  lastHitBy: number;
  lastHitTick: number;
  /** the shield's points left (`ZombieDef.guard`); 0 on a body with none, or
   *  one whose shield is broken */
  guard: number;
  /** damage owed from leaning on a paddle that hurts (`PaddleDef.contact`),
   *  spent a whole point at a time */
  contact: number;
  /** this body's own stream, so a roll cannot be shifted by how many other
   *  bodies happen to be alive */
  rng: Prng;
}

export interface Drop {
  id: number;
  alive: boolean;
  kind: DropKind;
  x: number;
  y: number;
  py: number;
}

/** A body on the floor: the sim's truth about where it fell. Picture only —
 *  a corpse never changes a rebound. */
export interface Corpse {
  used: boolean;
  type: ZombieType;
  /** the zombie slot that died here — the renderer carries its live pose over */
  id: number;
  x: number;
  y: number;
  /** fall direction (unit) — the direction the killing hit was travelling */
  dx: number;
  dy: number;
  /** tick it fell; the renderer plays the fall from this */
  tick: number;
  /** bumps each time the slot is reused so the renderer sees a NEW body */
  gen: number;
  /** it went over the edge rather than down on the road */
  fell: boolean;
  /** it was alight when it went down; the renderer chars it. Never spreads */
  burned: boolean;
  /** unmade by the Void (`BallDef.pull`): no fan, no stain; only the picture
   *  differs */
  taken: boolean;
}

export type EventKind =
  | 'serve' | 'launch' | 'wall' | 'paddle'
  | 'hit' | 'kill' | 'blast'
  | 'enter' | 'commit' | 'near' | 'breach' | 'ballLost' | 'lifeLost'
  | 'drop' | 'catch' | 'pierceEnd'
  | 'pulse' | 'dive' | 'bash'
  // a catch bent by the swing, after its `paddle`: `nx` the side it went
  // (±1), `value` the swing's share of the row's english, 0..1
  | 'cut'
  // the ball in play spent by a lost rally, and a waiting ball switched
  // (`value` the kind's index in `BALL_KINDS`)
  | 'spent' | 'swap'
  | 'gapCrack' | 'gapBreak' | 'fall'
  // the ball rang off a body's shield (`ZombieDef.guard`): `value` the guard
  // left, 0 the shield gone
  | 'guard'
  // the ball on one of the board's solids (`value` the index into its blocks,
  // then its bars), and the wreck's alarm going off (`value` its ticks)
  | 'hazard' | 'alarm'
  | 'ignite' | 'burn' | 'burnOut'
  | 'arc' | 'surge' | 'rift'
  | 'cleared' | 'over'
  // a siege wave's first body walking on (`value` the wave), and the shield
  // relit at a rest
  | 'wave' | 'rest'
  // `value` 1 put down (or over the edge), 2 through the line
  | 'fallen';

/** Pooled, mutable event record. `x, y` is where it happened, `nx, ny` a
 *  direction if it has one, `id` the entity, `value` a per-kind number.
 *  Exceptions: an `arc` is from (x, y) by (nx, ny) — the whole delta to body
 *  `id` — at hop `value`; a `surge` spends `value` points of charge; a `rift`
 *  is a mouth on a wall, `value` 0 out and 1 back in. A `kill`'s `value` is
 *  what put it down: 0 the ball, 1 the fire, 2 an arc, 3 the Void. */
export interface SimEvent {
  kind: EventKind;
  x: number;
  y: number;
  nx: number;
  ny: number;
  id: number;
  value: number;
}

/** A board's state, and only a board's: a night ending is the run's
 *  outcome (`meta/run.ts`). */
export type Phase = 'ready' | 'playing' | 'cleared' | 'over';
