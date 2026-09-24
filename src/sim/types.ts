import type { BallKind, DropKind, PaddleKind, RunMods, SurvivorKind, ZombieDef, ZombieType } from '../config.ts';
import type { Prng } from './prng.ts';

/**
 * What a board OPENS WITH and hands back — lives, the score so far, and the
 * shield pips still standing.
 *
 * The run owns this between boards and the sim owns it while one is being
 * played, and never both at once: `meta/run.ts` hands it in at
 * `Sim.startBoard` and reads it back when the board ends. That is the whole
 * of the arrangement — the sim has no idea a night exists, and the run never
 * reaches into a board that is being played.
 */
export interface Ledger {
  lives: number;
  score: number;
  shield: number;
  /** which variant `serve` hands the player. The run's loadout chooses it */
  ball?: BallKind;
  /** …and which paddle row the board is played on. Read once at the opening
   *  like the ball's row; the sim never learns its name (`CONFIG.paddles`). */
  paddle?: PaddleKind;
  /** …and who holds it. Read once at the opening like the rows above: the
   *  survivor's one verb is copied onto `Sim.survivor` and never looked up
   *  again (`CONFIG.survivors`). The Relief is not here — who DRIVES is
   *  input, and the sim never learns. */
  survivor?: SurvivorKind;
  /** what the run's perks add up to, as a bag of numbers. The sim applies them and
   *  could not name a perk if it tried (`RunMods` in config.ts). */
  mods?: RunMods;
  /** a drop chosen at a find and carried into this board. It falls at the
   *  opening rather than being applied on the paddle: a multi-ball applied at
   *  serve would launch the attached ball before the player had touched it. */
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
}

export interface Ball {
  id: number;
  /** which variant this ball is — its damage, and everything about how it
   *  looks (CONFIG.balls). A split inherits its parent's kind. */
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
  /** WHERE ON THE PADDLE it sits while attached, −1..1. A fresh serve is 0;
   *  a sticky paddle holds a ball where it caught it, so `stickToPaddle`
   *  has one number to read rather than a second copy of the offset rule. */
  hold: number;
  /** …and the speed it leaves at when served from a hold. 0 is a fresh
   *  serve at `ball.speed`; a held ball keeps what it arrived with. */
  holdSpeed: number;
  /** CHARGE (`BallDef.charge`, the Comet): units flown since the last body
   *  it touched. A wall and a catch keep it, a body spends it, a serve and
   *  a split start at 0. Replay state — `hashSim` folds it — and read by
   *  every row, at no cost to one without the verb. */
  charge: number;
}

/**
 * One of the horde. Every body walks its OWN walk: it owns its position (there
 * are no formation slots), its speed, where it is drifting to, and when it next
 * changes its mind. Nothing here is shared, which is the whole point — a
 * formation that advances as one unit reads as one animation.
 */
export interface Zombie {
  id: number;
  /** scheduled but not yet walked on: not drawn, not hittable, still counted */
  pending: boolean;
  /** on the board and hittable */
  alive: boolean;
  /** left the board over the breach line (as opposed to dying) */
  breached: boolean;
  /** THE FALLEN (2026-09-24): the bearer a lost night left on the road,
   *  walking with the horde and carrying the pack (`WaveDef.fallen`) */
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
  /** the y this body walks to and then MILLS at, until it presses on */
  holdY: number;
  /** tick it must press on by, whatever it rolls (−1 = not holding yet) */
  holdUntil: number;
  /** it has given up holding and is going for the line */
  pressing: boolean;
  /** which way it is arcing, ±1 */
  orbitSign: number;
  /** tick before which a near-miss cannot startle it again */
  nearUntil: number;
  /** THE WAVE IT BELONGS TO (the siege's; 0 on any other board): a wave is
   *  said when its first body walks on, and this is how the sim knows */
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
  /** CHILLED by a ball whose row chills (`BallDef.chill`): it walks at the
   *  row's pace until this tick. 0 is not chilled. */
  chillUntil: number;
  /** ALIGHT (`BallDef.burn`): burning until this tick, 0 is not. The fire
   *  takes hp through `burnAcc` (a fraction carried between ticks, spent a
   *  whole point at a time), spreads on `burnNext`, and `burnGen` is how
   *  many bodies the fire crossed to get here — each generation burns
   *  shorter, which is what ends a chain. */
  burnUntil: number;
  burnAcc: number;
  burnGen: number;
  burnNext: number;
  /** pierce guard: which ball last hurt this body and when */
  lastHitBy: number;
  lastHitTick: number;
  /** damage owed from leaning on a paddle that hurts (`PaddleDef.contact`),
   *  spent a whole point at a time so a hit is a hit and not a per-tick tick */
  contact: number;
  /** this body's own stream of decisions — independent of the encounter's, so
   *  a drop roll cannot be shifted by how many bodies happened to be alive */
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

/** A frozen body on the floor. The sim's truth about where a body fell; the
 *  renderer carries the live pose into the fall. The M1.5 ragdoll spike
 *  replaces the *look*, not this record. */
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
  /** it went OVER THE EDGE (the Park's drop, `board.hazard.fallScore`)
   *  rather than down on the road: it lies past the wall, on whatever is
   *  below, and the renderer drops it there */
  fell: boolean;
  /** it was ALIGHT when it went down — the fire's kill, or the ball's on a
   *  burning body: the renderer chars it, keeps it burning a moment, and
   *  marks the road under it. Never spreads anything: a corpse is picture. */
  burned: boolean;
  /** it was UNMADE (`BallDef.pull`, the Void): no fan, no stain, and the
   *  road takes it at once through a sigil rather than over the floor's
   *  budget. The sim's ring keeps the slot as it keeps any; only the
   *  picture differs. */
  taken: boolean;
}

export type EventKind =
  | 'serve' | 'launch' | 'wall' | 'paddle'
  | 'hit' | 'kill' | 'blast'
  | 'enter' | 'commit' | 'near' | 'breach' | 'ballLost' | 'lifeLost'
  | 'drop' | 'catch' | 'pierceEnd'
  | 'pulse' | 'dive'
  | 'gapCrack' | 'gapBreak' | 'fall'
  // A HAZARD STRUCK (2026-09-22): the ball on one of the board's own
  // solids, `value` the index into its blocks then its bars — it was a
  // `wall` until the set learned to answer, and a wreck is not concrete;
  // and THE CAR ALARM going off (`value` its length in ticks)
  | 'hazard' | 'alarm'
  | 'ignite' | 'burn' | 'burnOut'
  | 'arc' | 'surge' | 'rift'
  | 'cleared' | 'over'
  // THE SIEGE (2026-09-22): a wave's first body walking on (`value` is the
  // wave's index), and the shield relit at a rest
  | 'wave' | 'rest'
  // THE FALLEN (2026-09-24): `value` 1 put down (or over the edge), 2 through
  // the line — the one body whose ending the run has to hear about
  | 'fallen';

/** Pooled, mutable event record. `x, y` is where it happened, `nx, ny` a
 *  direction if the event has one, `id` the entity, `value` a per-kind
 *  number (hp left, drop kind index, …). Three carry more than a
 *  direction (2026-09-21): an `arc` is FROM (x, y) BY (nx, ny) — the whole
 *  delta to the body it landed on, `id` — at hop `value`; a `surge` is a
 *  charged contact spending `value` points; a `rift` is a mouth on a wall,
 *  `value` 0 where the ball left and 1 where it came back in. A `kill`'s
 *  `value` says what put it down: 0 the ball, 1 the fire, 2 an arc, 3 the
 *  Void (the corpse is `taken`). */
export interface SimEvent {
  kind: EventKind;
  x: number;
  y: number;
  nx: number;
  ny: number;
  id: number;
  value: number;
}

/** A BOARD's state, and only a board's. Reaching dawn is not one of these:
 *  a night ending is the RUN's outcome (`meta/run.ts`), which is why 'won'
 *  left this list when the night arrived. */
export type Phase = 'ready' | 'playing' | 'cleared' | 'over';
