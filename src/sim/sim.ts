// The game. Headless, fixed-step, allocation-free after construction, and
// deterministic from (seed, input log). Three.js never gets a say in
// anything here; render/ reads these fields and draws them (plan §3).
//
// THE HORDE MOVES AS INDIVIDUALS. There is no formation and no advance beat:
// every body walks in from beyond the ball's ceiling, carries its own speed,
// picks its own places to drift toward, stops and starts on its own clock, and
// commits to the breach line on its own. Bodies are solid to each other and to
// nothing else, so a crowd queues and parts without ever touching the ball's
// rebound. What the plan called "scheduled advance beats" is now a per-body
// commit with its own telegraph — the pressure is the same, the picture is not.
//
// A body's life on the board has four parts, and each one is a different
// silhouette on screen:
//
//   WALK IN     out of the dark past the ceiling, at its own pace
//   HOLD        it reaches its own hold line and mills there — this is what
//               makes a CROWD rather than a queue of arrivals
//   PRESS       it gives up holding (its own roll, or a clock that guarantees
//               the board cannot stall) and comes on faster
//   COMMIT      within reach of the line it gathers, telegraphs, and drives
//
// Brutes draw their hold line near the front and are heavy, so they arrive
// first and the crowd is shoved aside around them. Runners arc in rather than
// marching straight. And any body the ball nearly hits flinches away from it.

import { CONFIG, type BallKind, type DropKind, type EncounterDef, type PaddleKind, type WaveDef, type ZombieType, type SurvivorKind } from '../config.ts';
import { clamp } from '../math.ts';
import { Prng } from './prng.ts';
import { dcos, dhypot, dsin, powi, snapTarget } from './exact.ts';
import { Grid } from './grid.ts';
import {
  circleOverlapsAABB, sweepCircleAABB, sweepCircleWalls, sweepPointCircle, type Hit,
} from './collision.ts';
import type { Ball, Corpse, Drop, EventKind, Ledger, Phase, SimEvent, SimInput, Zombie } from './types.ts';

const DROP_KINDS: DropKind[] = ['multi', 'pierce', 'blast'];
const EVENT_POOL = 64;
const NUDGE = 1e-4;
/** Irrational stride for spreading a group across its entry band: consecutive
 *  bodies of one wave never walk in next to each other. */
const GOLDEN = 0.618033988749895;
/** the body types by index, for the queue's byte per entry */
const TYPES: ZombieType[] = ['walker', 'runner', 'brute'];
const TYPE_INDEX: Record<ZombieType, number> = { walker: 0, runner: 1, brute: 2 };
/** how far past the wall a fallen body lies — beyond the lip, on what is below */
const FALL_OUT = 1.8;

export interface Modifiers {
  /** ticks of pierce still WAITING for something to spend themselves on. A
   *  window is granted ARMED and opens at the first body the ball touches —
   *  see `grantPierce`. */
  pierceArmed: number;
  /** …and the tick it runs out, once it has opened. 0 is "not running". */
  pierceUntil: number;
  blast: number;
}

/** THIS BOARD's tally, cleared every time one opens. The night's totals are
 *  the run's to keep (`meta/run.ts`), which is why nothing here accumulates
 *  across boards any more. */
export interface Stats {
  kills: number;
  /** …and who they were (P6's stats page splits the horde ledger by kind) */
  killsBy: Record<ZombieType, number>;
  hits: number;
  breaches: number;
  ballsLost: number;
  livesLost: number;
  /** drops CAUGHT, by kind — a catch is a save, and the stats page says so */
  drops: Record<DropKind, number>;
  /** the tick the board opened at, so elapsed is a subtraction */
  startedAt: number;
  /** saves off the shield's edge (`SurvivorDef.dive`) — the Keeper's tally */
  dives: number;
  /** bodies that went OVER THE EDGE (an open gap, the Park's drop): counted
   *  in `kills` too, since they are put down, and here on their own */
  falls: number;
  /** balls lost DOWN THE STEPS — through a gap that was open from the
   *  first tick — which cost the rally and not a life, so not `ballsLost` */
  overEdge: number;
  /** THE FALLEN's ending on this board (2026-09-24): 0 not met, 1 put down
   *  (the pack recovered), 2 through the line (the pack gone) */
  fallen: number;
}

export class Sim {
  readonly cfg = CONFIG;
  readonly W = CONFIG.arena.w;
  readonly H = CONFIG.arena.h;
  readonly dt = 1 / CONFIG.sim.hz;
  readonly seed: number;

  tick = 0;
  phase: Phase = 'ready';
  score = 0;
  lives = CONFIG.run.lives;
  shield = CONFIG.breach.shield;
  /** WHAT THE RUN'S PERKS ADD UP TO, applied at `startBoard` and nowhere else.
   *  Five floats with no names attached: the sim cannot tell a wider paddle
   *  from a lucky roll of the dice, which is the point (`RunMods`). */
  maxShield = CONFIG.breach.shield;
  dropChance = CONFIG.drops.chance;
  /** THE FLOOR BETWEEN DROPS (`CONFIG.drops.floor`): the tick a kill's roll
   *  may next put something in the air. Replay state — `hashSim` folds it —
   *  because a drop refused is a board that plays out differently. */
  dropReadyAt = 0;
  private readonly dropFloorTicks = Math.round(CONFIG.drops.floor * CONFIG.sim.hz);
  /** the board being played. The RUN chooses it (`meta/run.ts`); the sim only
   *  plays the one it is handed, and `CONFIG.run.calibration[0]` is the
   *  default so a test or a harness can make a Sim without a night. */
  encounter: EncounterDef = CONFIG.run.calibration[0];
  /** stars earned by clearing it */
  stars = 0;
  /** THE HARD ROAD'S PAY (`EncounterDef.scoreMult`, 2026-09-18): every point
   *  this board scores, times this. Copied at `startBoard` like every other
   *  number a board brings, so the sim spends it without ever learning that
   *  a road was hard — the same way it spends a hazard. */
  scoreMult = 1;
  /** 0..1 — how close the nearest body is to breaching. Drives the line's
   *  glow and the lamp; 1 the moment anything commits. */
  threat = 0;
  /** THE RALLY (2026-09-22): clean catches in a row. A lost ball, a lost
   *  life or a fresh board resets it. Nothing in the sim reads it — the HUD
   *  counts it up and the music climbs on it (`SCORE.rally`) — and it lives
   *  here rather than in two presentation counters so that both say the
   *  same number; replay state, folded by `hashSim`. */
  streak = 0;
  /** …and ONE THROW'S WORK: bodies put down since the last catch or serve,
   *  which is what a multi-kill is (`SCORE.combo`). Fire, an arc and a
   *  blast count — they are the throw's doing. */
  flightKills = 0;

  rng = new Prng(0);

  /** What `serve` hands the player. The loadout sets it (`Ledger.ball`). */
  ballKind: BallKind = 'standard';
  /** THE BALL'S ROW, copied once by `startBoard` the way the paddle's is:
   *  from here on a rebound, a hit and a catch read seven numbers and never
   *  look a row up (`CONFIG.balls`). Every ball on a board is the same row —
   *  `serve` hands out `ballKind` and a split inherits its parent — so the
   *  board has one set of numbers, not one per ball. */
  readonly ball = {
    speed: CONFIG.balls.standard.speed, cap: CONFIG.balls.standard.cap,
    knock: CONFIG.balls.standard.knock, gain: CONFIG.balls.standard.gain,
    chillTicks: 0, chillPace: 1, chillBurst: 0, plough: false,
    // THE HIT BY KIND (`BallDef.vs`) — filled by `startBoard`, so a
    // contact reads a number and never a row
    vs: { walker: 1, runner: 1, brute: 1 } as Record<ZombieType, number>,
    // BURN (`BallDef.burn`), as ticks and rates: 0 `burnTicks` is a row
    // without it, and `burn()` is skipped whole
    burnTicks: 0, burnDps: 0, burnReach: 0, burnEvery: 0, burnChance: 0, burnDecay: 0, burnMin: 0, burnCap: 0, burnPanic: 1,
    // THE FOUR OF 2026-09-21 (`BallDef.arc/pull/charge/rift`): 0 hops, 0
    // reach, 0 per and false are rows without them, and each verb's pass
    // is skipped whole on that
    arcHops: 0, arcReach: 0, arcDamage: 0, arcJolt: 1,
    // a hop's hit BY KIND (`BallDef.arc.vs`): the row's `damage` on every
    // kind it does not name
    arcVs: { walker: 0, runner: 0, brute: 0 } as Record<ZombieType, number>,
    pullReach: 0, pullRate: 0,
    chargePer: 0, chargeMax: 0,
    rift: false,
  };
  /** …and which paddle row the board is played on. The row's numbers are
   *  copied onto `paddle` at the opening; nothing below ever reads the row
   *  by name again (`CONFIG.paddles`). */
  paddleKind: PaddleKind = 'cordon';
  /** …and who holds it. The row's one verb is copied onto `survivor` at
   *  the opening (`CONFIG.survivors`); who DRIVES is input, never here. */
  survivorKind: SurvivorKind = 'sentry';
  /** THE SURVIVOR'S VERB, if the row has one (`SurvivorDef.dive`): how far
   *  past an end of the box a ball may be saved, how fast the shield must be
   *  moving toward it, and the ticks the bearer is down after. `reach` 0 is
   *  a row without one. Written by `startBoard`. */
  readonly survivor = { reach: 0, speed: 0, downTicks: 0 };
  /** DOWN: the tick the bearer is on the ground until after a dive — the
   *  paddle frozen and blocking nothing. −1 standing. */
  diveUntil = -1;

  /** The paddle: where it is, and THIS BOARD's copy of its row — size, the
   *  offset rule's reach and gain, how fast a held body slides off it, what
   *  leaning on it costs, and whether a catch holds the ball. Written once
   *  by `startBoard`, so a rebound never looks a row up. */
  readonly paddle = {
    x: CONFIG.arena.w / 2, px: CONFIG.arena.w / 2, y: CONFIG.paddle.y, vx: 0,
    w: CONFIG.paddles.cordon.w, h: CONFIG.paddles.cordon.h,
    maxAngle: CONFIG.paddles.cordon.maxAngle, gain: CONFIG.paddles.cordon.gain,
    slide: CONFIG.paddles.cordon.slide, contact: CONFIG.paddles.cordon.contact, sticky: CONFIG.paddles.cordon.sticky,
    // the full width a gate opens to, and how it opens (`PaddleDef.unfold`:
    // `unfoldAt` 0 is a bar that never moves); the open middle of a frame
    // (`PaddleDef.hole`, 0 is a whole bar)
    w0: CONFIG.paddles.cordon.w, unfoldFrom: 1, unfoldAt: 0, unfoldRate: 0, hole: 0,
    // the horde's pull toward it (`lure`), a moving catch's bend
    // (`english`), and the fraction of the ball's top speed a catch never
    // sends it over (`ceiling`)
    lure: 0, englishPer: 0, englishMax: 0, ceiling: 1,
    // HOW IT ANSWERS THE THUMB (`PaddleDef.weight`): its top speed, and the
    // seconds it takes to reach it — 0 is the Cordon's rule, no lag at all
    top: CONFIG.paddle.maxSpeed, lag: 0,
  };
  /** THE PADDLE'S ACTIVE, if its row has one (`PaddleDef.active`): the
   *  charges a tap spends while a ball is in flight, and the clock they come
   *  back on. `max` 0 is a row without one. Written by `startBoard`. */
  readonly active = { max: 0, charges: 0, radius: 0, force: 0, staggerTicks: 0, rechargeTicks: 0, nextAt: -1 };
  readonly balls: Ball[] = [];
  readonly zombies: Zombie[] = [];
  /** slots 0..zombieCount−1 belong to this encounter (pending or alive) */
  zombieCount = 0;
  /** THE WHOLE BOARD: how many bodies it schedules in all. Up to the pool
   *  they are slots; past it they are THE QUEUE (2026-09-18, the tide): a
   *  streaming shape may schedule up to `board.maxTotal`, and a slot whose
   *  body has died or breached is re-armed with the next in line — so the
   *  live pool is a cap on how many are on the board at once, never on how
   *  many a board can bring. `order` is every scheduled body by the tick it
   *  walks on; `qHead` is the next one waiting. */
  total = 0;
  private readonly qType = new Uint8Array(CONFIG.board.maxTotal);
  private readonly qN = new Int32Array(CONFIG.board.maxTotal);
  private readonly qEnter = new Int32Array(CONFIG.board.maxTotal);
  private readonly qLo = new Float32Array(CONFIG.board.maxTotal);
  private readonly qHi = new Float32Array(CONFIG.board.maxTotal);
  private readonly qU = new Float32Array(CONFIG.board.maxTotal);
  /** which WAVE each entry belongs to (the siege's; 0 on any other board) */
  private readonly qWave = new Int32Array(CONFIG.board.maxTotal);
  /** the entry that is THE FALLEN (`WaveDef.fallen`), 1, or not, 0 */
  private readonly qFallen = new Uint8Array(CONFIG.board.maxTotal);
  private readonly order = new Int32Array(CONFIG.board.maxTotal);
  /** scratch for sorting one appended wave by the tick it walks on */
  private readonly qSort = new Int32Array(CONFIG.board.maxTotal);
  private qHead = 0;
  private qSeed = 0;
  /** A BOARD THAT NEVER ENDS (2026-09-22, the siege). THE QUEUE IS A RING:
   *  `total` and `qHead` count for ever and every array above is indexed
   *  modulo `board.maxTotal`, so the board is fed a WAVE at a time by
   *  `feed` (`EncounterDef.feed`, pure over the wave's index) whenever
   *  fewer than `siege.feedAt` are waiting, and is never cleared — the only
   *  ending is the last life. `wave` is the last wave fed; `waveOn` the
   *  wave whose bodies are walking on, which is when the wave is SAID
   *  (`wave` event), the shield relit at a rest, and the score's multiplier
   *  climbed. Both are in the hash. */
  private feed: ((wave: number) => WaveDef[]) | null = null;
  wave = 0;
  waveOn = -1;
  /** the tick the last body appended walks on: a fed wave's clock starts
   *  THERE rather than now, so waves chain end to end at the rate they
   *  were solved for and never stack (measured: a feed asked for when
   *  twenty were still to come stacked six small waves into thirty
   *  seconds, and the crowd filled the pool before a tenth was down) */
  private lastEnter = 0;
  /** the board's own multiplier (`EncounterDef.scoreMult`), which a siege's
   *  climb multiplies again wave by wave */
  private baseMult = 1;
  readonly drops: Drop[] = [];
  readonly corpses: Corpse[] = [];
  private corpseHead = 0;
  readonly mods: Modifiers = { pierceArmed: 0, pierceUntil: 0, blast: 0 };
  readonly stats: Stats = {
    kills: 0, killsBy: { walker: 0, runner: 0, brute: 0 }, hits: 0, breaches: 0, ballsLost: 0, livesLost: 0,
    drops: { multi: 0, pierce: 0, blast: 0 }, startedAt: 0, dives: 0, falls: 0, overEdge: 0, fallen: 0,
  };

  /** THE BOARD'S HAZARDS (`EncounterDef.blocks/bars/gap`), copied once by
   *  `startBoard` into fixed slots like everything else. Blocks are circles
   *  the ball rebounds off and the horde flows around; bars are boxes with
   *  the paddle's slide rule; the gap is the one stretch of wall the ball
   *  leaves through and is lost. They are ARCADE-OWNED hitboxes — the rule
   *  that corpses and effects never change a rebound is untouched. */
  readonly hzBlocks = Array.from({ length: CONFIG.board.hazard.maxBlocks }, () => ({ x: 0, y: 0, r: 0, alarm: false }));
  hzBlockN = 0;
  /** THE CAR ALARM (`board.hazard.alarm`, 2026-09-22): where it sounds
   *  from (the middle of the circles that carry it), whether the board has
   *  one, the tick it stops at and the tick it may go again. Replay state,
   *  folded by `hashSim`. */
  alarmX = 0;
  alarmY = 0;
  hasAlarm = false;
  alarmUntil = -1;
  alarmReady = 0;
  readonly hzBars = Array.from({ length: CONFIG.board.hazard.maxBars }, () => ({ x0: 0, y0: 0, x1: 0, y1: 0 }));
  hzBarN = 0;
  /** −1 none, 0 left wall, 1 right wall */
  gapWall = -1;
  gapFrom = 0;
  gapTo = 0;
  /** THE CORDON FAILS, IT DOES NOT START FAILED (2026-09-16): a gap opens
   *  BOARDED — `hazard.gapHits` planks' worth of wall — and every ball hit
   *  inside the span knocks one down (`gapCrack`, then `gapBreak`). While
   *  any hp stands the wall is solid; at 0 the stretch is open and the
   *  ball leaves through it. The renderer draws the planks off this. */
  gapHp = 0;
  /** the gap was OPEN from the first tick — a place's drop, not a cordon
   *  that failed: a ball through it costs the rally, not a life */
  gapFree = false;
  /** THE TRIP (`EncounterDef.trip`): the stretch a body goes over while
   *  the ball rebounds — on the gap's side, or on the side(s) the trip
   *  names (`wall`, 2026-09-22: the temple's edges are the void on BOTH
   *  sides, and it has no gap). 0..0 is none. */
  tripFrom = 0;
  tripTo = 0;
  private tripL = false;
  private tripR = false;

  readonly events: SimEvent[] = [];
  eventCount = 0;

  private respawnAt = -1;
  private readonly grid: Grid;
  private readonly cand = new Int32Array(CONFIG.pools.zombies);
  /** which slots a multi-ball is splitting, taken before it spawns anything
   *  (`multiBall`). Preallocated like every other scratch here: the sim does
   *  not allocate after construction. */
  private readonly splitSrc = new Int32Array(CONFIG.ball.maxBalls);
  private readonly hitThisStep = new Int32Array(CONFIG.sim.maxContactsPerStep);
  private hitCount = 0;
  /** the bodies one ARC has landed on, so a chain never doubles back —
   *  sized to the longest chain any row could ask for */
  private readonly arcChain = new Int32Array(16);
  private readonly hit: Hit = { t: 0, nx: 0, ny: 0 };
  /** The paddle as a box, recomputed once per tick after it moves. Three things
   *  need it — the ball's sweep, the horde's blocking, the drop catch — and
   *  they must all see the SAME box in a tick, not three re-derivations. */
  private readonly box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private readonly maxZombieR: number;

  // ticks, converted once
  private readonly respawnTicks = Math.round(CONFIG.ball.respawn * CONFIG.sim.hz);
  private readonly pierceTicks = Math.round(CONFIG.drops.pierceTime * CONFIG.sim.hz);
  /** a piercing ball can't hurt the same body twice within this window */
  private readonly pierceGuardTicks = Math.round(0.15 * CONFIG.sim.hz);
  private readonly commitTicks = Math.round(CONFIG.breach.commitWindup * CONFIG.sim.hz);
  private readonly graceTicks = Math.round(CONFIG.spawn.grace * CONFIG.sim.hz);
  /** a freed slot waits this long before its next body may walk on — so the
   *  corpse the slot just left has been drawn once before the block is a
   *  new body (`render/puppet.ts` carries the live pose across on the
   *  corpse's first frame) */
  private readonly rearmTicks = Math.round(0.1 * CONFIG.sim.hz);
  private readonly nearCooldownTicks = Math.round(CONFIG.horde.nearCooldown * CONFIG.sim.hz);
  private readonly alarmTicks = Math.round(CONFIG.board.hazard.alarm.seconds * CONFIG.sim.hz);
  private readonly alarmCoolTicks = Math.round(CONFIG.board.hazard.alarm.cooldown * CONFIG.sim.hz);

  constructor(seed: number, board: EncounterDef = CONFIG.run.calibration[0], ledger?: Ledger) {
    this.seed = seed >>> 0;
    for (let i = 0; i < CONFIG.ball.maxBalls; i++) {
      this.balls.push({ id: i, kind: 'standard', alive: false, attached: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, r: CONFIG.ball.r, hold: 0, holdSpeed: 0, charge: 0 });
    }
    let maxR = 0;
    for (const def of Object.values(CONFIG.zombies)) maxR = Math.max(maxR, def.r);
    this.maxZombieR = maxR;
    for (let i = 0; i < CONFIG.pools.zombies; i++) {
      this.zombies.push({
        id: i, pending: false, alive: false, breached: false, fallen: false, type: 'walker', def: CONFIG.zombies.walker,
        x: 0, y: 0, px: 0, py: 0, r: 0, hp: 0, vy: 0, vx: 0, tx: 0, lane: 0, pace: 1,
        paused: false, holdY: 0, holdUntil: -1, pressing: false, orbitSign: 1, nearUntil: 0,
        nextDecide: 0, enterTick: 0, commitAt: -1, kx: 0, ky: 0,
        staggerUntil: 0, chillUntil: 0, burnUntil: 0, burnAcc: 0, burnGen: 0, burnNext: 0,
        lastHitBy: -1, lastHitTick: -1, contact: 0, wave: 0, rng: new Prng(i + 1),
      });
    }
    for (let i = 0; i < CONFIG.pools.drops; i++) this.drops.push({ id: i, alive: false, kind: 'multi', x: 0, y: 0, py: 0 });
    for (let i = 0; i < CONFIG.pools.corpses; i++) this.corpses.push({ used: false, type: 'walker', id: -1, x: 0, y: 0, dx: 0, dy: 1, tick: 0, gen: 0, fell: false, burned: false, taken: false });
    for (let i = 0; i < EVENT_POOL; i++) this.events.push({ kind: 'serve', x: 0, y: 0, nx: 0, ny: 0, id: 0, value: 0 });
    // the grid covers the entry corridor too — bodies separate from each other
    // while they are still walking in
    this.grid = new Grid(this.W, this.H + CONFIG.spawn.at + CONFIG.spawn.jitter + 1, 1, CONFIG.pools.zombies);
    this.startBoard(board, ledger);
  }

  get time(): number {
    return this.tick * this.dt;
  }

  // ── the board's lifecycle ──────────────────────────────────────────────

  /**
   * Open a board. `ledger` is what the run carries into it — lives, the score
   * so far and the shield still standing; without one the board opens on a
   * fresh sheet, which is what a test or the screenshot harness wants.
   *
   * There is no `next()` here any more and no index into a table of three:
   * which board follows which is the NIGHT's business (`meta/night.ts`), and
   * the sim plays whichever one it is handed.
   */
  startBoard(enc: EncounterDef, ledger?: Ledger): void {
    const m = ledger?.mods;
    this.encounter = enc;
    this.lives = ledger ? ledger.lives : CONFIG.run.lives;
    this.score = ledger ? ledger.score : 0;
    // …capped by the row's own pips (`PaddleDef.pips`, 2026-09-24): the
    // rim is the shield's, and bare hands carry none — read first, since the
    // row is what the shield is drawn on
    const rowPips = CONFIG.paddles[ledger?.paddle ?? this.paddleKind].pips;
    this.maxShield = Math.min(rowPips ?? Infinity, m ? Math.round(m.shield) : CONFIG.breach.shield);
    this.shield = Math.min(this.maxShield, ledger ? ledger.shield : CONFIG.breach.shield);
    if (ledger?.ball) this.ballKind = ledger.ball;
    if (ledger?.paddle) this.paddleKind = ledger.paddle;
    if (ledger?.survivor) this.survivorKind = ledger.survivor;
    // the survivor's one verb, copied: three numbers, or none
    const sv = CONFIG.survivors[this.survivorKind].dive;
    this.survivor.reach = sv ? sv.reach : 0;
    this.survivor.speed = sv ? sv.speed : 0;
    this.survivor.downTicks = sv ? Math.round(sv.down * CONFIG.sim.hz) : 0;
    this.diveUntil = -1;
    // the ball's row, copied: seven numbers, and the two verbs as a tick
    // count and a flag (`BallDef`)
    const br = CONFIG.balls[this.ballKind];
    const bl = this.ball;
    bl.speed = br.speed;
    bl.cap = br.cap;
    // a perk's knock multiplies the ROW's, the way a width does the paddle's
    bl.knock = br.knock * (m ? m.knock : 1);
    bl.gain = br.gain;
    // …and a perk for this row's own verb multiplies it (`RunMods.burn` and
    // the rest, 2026-09-24): read only by a row that has the verb
    bl.chillTicks = br.chill ? Math.round(br.chill.seconds * (m ? m.chill : 1) * CONFIG.sim.hz) : 0;
    bl.chillPace = br.chill ? br.chill.pace : 1;
    bl.chillBurst = br.chill?.burst ?? 0;
    const vs = br.vs && m ? m.vs : 1;
    bl.vs.walker = (br.vs?.walker ?? br.damage) * vs;
    bl.vs.runner = (br.vs?.runner ?? br.damage) * vs;
    bl.vs.brute = (br.vs?.brute ?? br.damage) * vs;
    bl.plough = br.plough === true;
    const bn = br.burn;
    const burn = m ? m.burn : 1;
    bl.burnTicks = bn ? Math.round(bn.seconds * burn * CONFIG.sim.hz) : 0;
    bl.burnDps = bn ? bn.dps : 0;
    bl.burnReach = bn ? bn.reach * burn : 0;
    bl.burnEvery = bn ? Math.max(1, Math.round(bn.every * CONFIG.sim.hz)) : 0;
    bl.burnChance = bn ? bn.chance : 0;
    bl.burnDecay = bn ? bn.decay : 0;
    bl.burnMin = bn ? Math.round(bn.min * CONFIG.sim.hz) : 0;
    bl.burnCap = bn ? bn.cap : 0;
    bl.burnPanic = bn ? bn.panic : 1;
    // the four of 2026-09-21, each as numbers the pass reads and a zero
    // that skips it
    bl.arcHops = br.arc ? Math.min(br.arc.hops + (m ? m.arc : 0), this.arcChain.length - 1) : 0;
    bl.arcReach = br.arc ? br.arc.reach : 0;
    bl.arcDamage = br.arc ? br.arc.damage : 0;
    bl.arcVs.walker = br.arc?.vs?.walker ?? bl.arcDamage;
    bl.arcVs.runner = br.arc?.vs?.runner ?? bl.arcDamage;
    bl.arcVs.brute = br.arc?.vs?.brute ?? bl.arcDamage;
    bl.arcJolt = br.arc ? br.arc.jolt : 1;
    bl.pullReach = br.pull ? br.pull.reach : 0;
    bl.pullRate = br.pull ? br.pull.rate * (m ? m.pull : 1) : 0;
    bl.chargePer = br.charge ? br.charge.per : 0;
    bl.chargeMax = br.charge ? br.charge.max * (m ? m.charge : 1) : 0;
    bl.rift = br.rift === true;
    // the row, copied: from here on the paddle is six numbers and a flag,
    // and a perk's width multiplies the row's rather than a constant
    const row = CONFIG.paddles[this.paddleKind];
    const p = this.paddle;
    p.w0 = row.w * (m ? m.paddle : 1);
    p.unfoldFrom = row.unfold ? row.unfold.from : 1;
    p.unfoldAt = row.unfold ? row.unfold.at : 0;
    p.unfoldRate = row.unfold ? row.unfold.rate : 0;
    // a gate opens folded; every other row IS its full width
    p.w = p.w0 * p.unfoldFrom;
    p.hole = (row.hole ?? 0) * (m ? m.paddle : 1);
    p.lure = row.lure ?? 0;
    p.englishPer = row.english ? row.english.per : 0;
    p.englishMax = row.english ? row.english.max : 0;
    p.ceiling = row.ceiling ?? 1;
    // THE CAP IS MILD AND THE LAG IS THE CHARACTER (measured, 2026-09-22):
    // on the Door at 1.4 a cap of `maxSpeed` over the weight cost the
    // reference seven lives on its own and the lag five, because a bar that
    // cannot cross the lane in time loses balls whatever its manners — and
    // the lag is the thing a thumb feels on every reversal. So the cap is
    // over the ROOT of the weight (34 a second at 1.4, 48 at 0.7)
    p.top = CONFIG.paddle.maxSpeed / Math.sqrt(row.weight);
    p.lag = CONFIG.paddle.lag * Math.max(0, row.weight - 1);
    p.vx = 0;
    p.h = row.h;
    p.maxAngle = row.maxAngle;
    // …and a mark's dials on the shield (`RunMods.paddleGain`, `.contact`,
    // `.charges`, 2026-09-24), read only by a row that has the verb
    p.gain = row.gain * (m ? m.paddleGain : 1);
    p.slide = row.slide;
    p.contact = row.contact * (m ? m.contact : 1);
    p.sticky = row.sticky;
    const a = this.active;
    a.max = row.active ? row.active.charges + (m ? Math.round(m.charges) : 0) : 0;
    a.charges = a.max;
    a.radius = row.active ? row.active.radius : 0;
    a.force = row.active ? row.active.force : 0;
    a.staggerTicks = row.active ? Math.round(row.active.stagger * CONFIG.sim.hz) : 0;
    a.rechargeTicks = row.active ? Math.round(row.active.recharge * CONFIG.sim.hz) : 0;
    a.nextAt = -1;
    this.dropChance = CONFIG.drops.chance * (m ? m.drops : 1) * br.drops;
    // the floor opens with the board: the first kill is never held back
    this.dropReadyAt = this.tick;
    // per-encounter stream: the run seed picks the family, the encounter seed
    // keeps two encounters of one run from sharing a sequence
    this.rng = new Prng((this.seed + Math.imul(enc.seed, 0x9e3779b1)) >>> 0);

    // the board's hazards, copied into fixed slots. A row past the caps is
    // authoring error and dropped here rather than crashing a night.
    this.hzBlockN = 0;
    let ax = 0;
    let ay = 0;
    let an = 0;
    for (const hb of enc.blocks ?? []) {
      if (this.hzBlockN >= this.hzBlocks.length) break;
      const slot = this.hzBlocks[this.hzBlockN++];
      slot.x = hb.x; slot.y = hb.y; slot.r = hb.r;
      slot.alarm = !!hb.alarm;
      if (hb.alarm) { ax += hb.x; ay += hb.y; an++; }
    }
    this.hasAlarm = an > 0;
    this.alarmX = an ? ax / an : 0;
    this.alarmY = an ? ay / an : 0;
    this.alarmUntil = -1;
    this.alarmReady = this.tick;
    this.hzBarN = 0;
    const barHalf = CONFIG.board.hazard.barHalf;
    for (const bar of enc.bars ?? []) {
      if (this.hzBarN >= this.hzBars.length) break;
      const slot = this.hzBars[this.hzBarN++];
      slot.x0 = bar.x0; slot.x1 = bar.x1; slot.y0 = bar.y - barHalf; slot.y1 = bar.y + barHalf;
    }
    this.baseMult = enc.scoreMult ?? 1;
    this.scoreMult = this.baseMult;
    this.gapWall = enc.gap ? (enc.gap.wall === 'left' ? 0 : 1) : -1;
    this.gapFrom = enc.gap?.from ?? 0;
    this.gapTo = enc.gap?.to ?? 0;
    // a gap that is OPEN (a place's drop) starts with no planks at all
    this.gapHp = enc.gap && !enc.gap.open ? CONFIG.board.hazard.gapHits : 0;
    this.gapFree = !!enc.gap?.open;
    // a trip names its side, or takes the gap's; a trip with neither is no
    // trip at all
    const wall = enc.trip?.wall ?? (enc.gap ? enc.gap.wall : undefined);
    this.tripL = !!enc.trip && (wall === 'left' || wall === 'both');
    this.tripR = !!enc.trip && (wall === 'right' || wall === 'both');
    this.tripFrom = enc.trip && (this.tripL || this.tripR) ? enc.trip.from : 0;
    this.tripTo = enc.trip && (this.tripL || this.tripR) ? enc.trip.to : 0;

    for (const b of this.balls) b.alive = b.attached = false;
    for (const d of this.drops) d.alive = false;
    for (const c of this.corpses) c.used = false;
    this.corpseHead = 0;
    this.mods.pierceArmed = this.mods.pierceUntil = 0;
    if (m && m.pierce > 0) this.grantPierce(Math.round(m.pierce * CONFIG.sim.hz));
    this.mods.blast = m ? Math.min(m.blast, CONFIG.drops.blastMax) : 0;
    this.stats.kills = this.stats.hits = this.stats.breaches = this.stats.ballsLost = this.stats.livesLost = 0;
    this.stats.killsBy.walker = this.stats.killsBy.runner = this.stats.killsBy.brute = 0;
    this.stats.drops.multi = this.stats.drops.pierce = this.stats.drops.blast = 0;
    this.stats.dives = 0;
    this.stats.falls = 0;
    this.stats.overEdge = 0;
    this.stats.fallen = 0;
    this.stats.startedAt = this.tick;
    this.stars = 0;
    this.threat = 0;
    this.streak = 0;
    this.flightKills = 0;
    this.respawnAt = -1;
    this.paddle.x = this.paddle.px = this.W / 2;
    this.paddle.vx = 0;
    this.syncBox();

    this.scheduleHorde(enc);

    this.phase = 'ready';
    this.serve();
    // a drop carried out of a find FALLS rather than being applied: applying a
    // multi-ball at serve would launch the attached ball before the player had
    // touched the screen. It enters over the paddle, so it is caught by
    // standing still — which is what carrying it earned.
    if (ledger?.carry) this.dropAt(ledger.carry, this.paddle.x, CONFIG.band.top + 2);
  }

  /**
   * Turn the encounter's waves into one body per slot, each with the tick it
   * walks on and the lane it walks in through. Nothing is placed on the board
   * here: every body starts `pending`, above the ceiling, off screen.
   */
  private scheduleHorde(enc: EncounterDef): void {
    this.total = 0;
    this.qHead = 0;
    this.feed = enc.feed ?? null;
    this.wave = 0;
    this.waveOn = -1;
    this.lastEnter = this.tick;
    this.qSeed = (this.seed ^ Math.imul(enc.seed, 0x85ebca6b)) >>> 0;
    if (!this.append(enc.waves, 0)) throw new Error(`encounter ${enc.name} exceeds board.maxTotal`);
    // the first pool's worth take slots now; the rest wait their turn. A
    // board with a FEED owns every slot from the start — its bodies arrive
    // for as long as it is played, and a freed slot is the next one's
    this.zombieCount = this.feed ? CONFIG.pools.zombies : Math.min(this.total, CONFIG.pools.zombies);
    const CAP = CONFIG.board.maxTotal;
    let armed = 0;
    for (; armed < this.zombieCount && this.qHead < this.total; armed++) {
      const e = this.order[this.qHead % CAP];
      this.qHead++;
      this.arm(this.zombies[armed], e, this.qEnter[e]);
    }
    for (let i = armed; i < CONFIG.pools.zombies; i++) {
      this.zombies[i].alive = false;
      this.zombies[i].pending = false;
    }
  }

  /**
   * Every body of these waves, as entries on the queue: what it is, when it
   * walks on (from NOW — a wave's `at` is its own clock), and where across
   * its band. An entry's index in the order it was scheduled (`qN`) is what
   * its own stream is seeded by, so a board that fits the pool is exactly
   * the board it was before the queue existed, and a fed wave's bodies are
   * new bodies with streams of their own. The wave is sorted by the tick it
   * walks on, stably — two waves of one push interleave, and the slots go
   * to whoever is due first — and appended behind what is waiting. False,
   * and nothing written, when the ring has no room for the whole wave.
   */
  private append(waves: readonly WaveDef[], wave: number): boolean {
    const CAP = CONFIG.board.maxTotal;
    let m = 0;
    for (const w of waves) m += w.count;
    if (this.total - this.qHead + m > CAP) return false;
    const start = this.total;
    // a wave's clock starts where the last one's ends, or now if that has
    // passed — the first wave's is the board's opening
    const base = Math.max(this.tick, this.lastEnter);
    let n = 0;
    for (const w of waves) {
      const lo = w.from * this.W;
      const hi = w.to * this.W;
      for (let i = 0; i < w.count; i++) {
        const e = this.total % CAP;
        this.qType[e] = TYPE_INDEX[w.type];
        this.qN[e] = this.total;
        this.qEnter[e] = base + Math.round((w.at + i * w.gap) * CONFIG.sim.hz);
        if (this.qEnter[e] > this.lastEnter) this.lastEnter = this.qEnter[e];
        this.qLo[e] = lo;
        this.qHi[e] = hi;
        // spread the group across its band in golden-ratio order, so bodies
        // that walk in one after another are never neighbours
        this.qU[e] = w.count === 1 ? 0.5 : (0.5 + i * GOLDEN) % 1;
        this.qWave[e] = wave;
        this.qFallen[e] = w.fallen ? 1 : 0;
        this.qSort[n++] = e;
        this.total++;
      }
    }
    const sub = this.qSort.subarray(0, n);
    sub.sort((a, b) => this.qEnter[a] - this.qEnter[b] || this.qN[a] - this.qN[b]);
    for (let i = 0; i < n; i++) this.order[(start + i) % CAP] = sub[i];
    return true;
  }

  /** IS THIS A BOARD THAT NEVER ENDS — fed wave after wave, and never
   *  cleared. What the HUD hides its hairline on and the run reads its
   *  ending by. */
  get endless(): boolean {
    return this.feed !== null;
  }

  /** the tick the last scheduled body walks on — replay state, for the hash */
  get scheduledTo(): number {
    return this.lastEnter;
  }

  /** THE NEXT WAVE, when what is still to WALK ON runs low — the bodies
   *  pending in their slots as well as the ones queued behind them, since a
   *  board with a slot for every pooled body arms a whole queue at once and
   *  the queue alone said nothing (measured: five waves armed at the first
   *  tick, ninety-five on the board by forty seconds). Asked of the feed by
   *  index, appended behind what is waiting, and skipped for now if the
   *  ring has no room — it is asked again next tick. Deterministic,
   *  because the count is the sim's own state and the feed is pure. */
  private feedNext(): void {
    if (!this.feed) return;
    let coming = this.queued();
    for (let i = 0; i < this.zombieCount; i++) if (this.zombies[i].pending) coming++;
    if (coming >= CONFIG.night.siege.feedAt) return;
    if (this.append(this.feed(this.wave + 1), this.wave + 1)) this.wave++;
  }

  /** A WAVE'S FIRST BODY WALKS ON: the wave is said, the score's
   *  multiplier climbs, and every `rest.every`th wave relights the shield
   *  — the Shelter's job, done by the wave index. */
  private onWave(k: number): void {
    const L = CONFIG.night.siege;
    this.waveOn = k;
    this.scoreMult = this.baseMult * (1 + L.score.perWave * k);
    if (k > 0 && L.rest.every > 0 && k % L.rest.every === 0) {
      this.shield = this.maxShield;
      this.emit('rest', 0, 0, 0, 0, 0, k);
    }
    this.emit('wave', 0, 0, 0, 0, 0, k);
  }

  /** Put entry `e` into slot `z`, pending, to walk on at `enterTick`. Its
   *  stream is seeded by its wave index, so the same body of the same wave
   *  of the same board always makes the same decisions — whichever slot it
   *  ends up in. */
  private arm(z: Zombie, e: number, enterTick: number): void {
    const S = CONFIG.spawn;
    z.wave = this.qWave[e];
    const type = TYPES[this.qType[e]];
    const def = CONFIG.zombies[type];
    z.rng.reseed((this.qSeed ^ Math.imul(this.qN[e] + 1, 0xc2b2ae35)) >>> 0);
    const r = z.rng;
    z.pending = true;
    z.alive = false;
    z.breached = false;
    z.type = type;
    z.def = def;
    z.r = def.r;
    // THE FALLEN IS TOUGHER (`stash.fallen.hp`): a bearer, not a stranger
    z.fallen = this.qFallen[e] === 1;
    z.hp = z.fallen ? Math.round(def.hp * CONFIG.stash.fallen.hp) : def.hp;
    const lane = this.qLo[e] + (this.qHi[e] - this.qLo[e]) * this.qU[e] + r.range(-S.laneJitter, S.laneJitter);
    z.lane = clamp(lane, def.r, this.W - def.r);
    z.x = z.px = z.lane;
    z.y = z.py = this.H + S.at + r.range(-S.jitter, S.jitter);
    z.tx = z.lane;
    z.pace = 1 + r.range(-def.paceVary, def.paceVary);
    z.vy = def.speed * z.pace;
    z.vx = 0;
    z.paused = false;
    // its own place in the crowd, drawn now so the mass has depth to it
    z.holdY = r.range(def.holdNear, def.holdFar);
    z.holdUntil = -1;
    z.pressing = false;
    z.orbitSign = r.next() < 0.5 ? -1 : 1;
    z.nearUntil = 0;
    z.commitAt = -1;
    z.kx = z.ky = 0;
    z.staggerUntil = 0;
    z.chillUntil = 0;
    z.burnUntil = 0;
    z.burnAcc = 0;
    z.burnGen = 0;
    z.burnNext = 0;
    z.lastHitBy = -1;
    z.lastHitTick = -1;
    z.contact = 0;
    z.enterTick = enterTick;
    z.nextDecide = z.enterTick + this.graceTicks;
  }

  /** how many are still waiting in the queue behind the slots */
  queued(): number {
    return this.total - this.qHead;
  }

  /**
   * Sit a ball on the paddle — the ONE place that decides where an attached
   * ball is, because three of them disagreeing by a float is what made the
   * launch teleport.
   *
   * THE CLEARANCE IS LOAD-BEARING. Without `NUDGE` the ball rests exactly
   * tangent to the paddle's top, and `circleOverlapsAABB` tests
   * `ex² + ey² < r²` — at exact tangency that is `r² < r²`, which is false
   * in arithmetic and a coin toss in doubles. When it came up true, the
   * push-out in `moveBall` fired on the first tick after the ball detached,
   * found the ball's vertical overlap to be zero but the ball travelling
   * UPWARD, and so fell through to its horizontal branch — which flung the
   * ball to the paddle's edge, a full half-width sideways, on the launch
   * tick. Measured from a standing start at the centre of the arena: 1.27
   * units, or three and a half ball diameters, in one tick.
   */
  private stickToPaddle(b: Ball): void {
    b.x = this.paddle.x + b.hold * (this.paddle.w / 2);
    b.y = this.paddleTop() + b.r + NUDGE;
  }

  private serve(): void {
    const b = this.freeBall();
    if (!b) return;
    b.kind = this.ballKind;
    b.alive = true;
    b.attached = true;
    b.vx = b.vy = 0;
    b.hold = 0;
    b.holdSpeed = 0;
    b.charge = 0;
    this.flightKills = 0;
    this.stickToPaddle(b);
    b.px = b.x;
    b.py = b.y;
    this.emit('serve', b.x, b.y, 0, 0, b.id);
  }

  private freeBall(): Ball | null {
    for (const b of this.balls) if (!b.alive) return b;
    return null;
  }

  private paddleTop(): number {
    return this.paddle.y + this.paddle.h / 2;
  }

  /** On the board and hittable right now. */
  aliveZombies(): number {
    let n = 0;
    for (let i = 0; i < this.zombieCount; i++) if (this.zombies[i].alive) n++;
    return n;
  }

  /** …plus the ones still walking in, and the ones queued behind them.
   *  This is what "N left" means. */
  remaining(): number {
    let n = this.queued();
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (z.alive || z.pending) n++;
    }
    return n;
  }

  aliveBalls(): number {
    let n = 0;
    for (const b of this.balls) if (b.alive) n++;
    return n;
  }

  attachedBall(): Ball | null {
    for (const b of this.balls) if (b.alive && b.attached) return b;
    return null;
  }

  /** A ball is IN FLIGHT: alive and off the paddle. What the HUD's margin
   *  dims on — between rallies it comes back up, and a sticky paddle's held
   *  ball counts as between rallies too, because it is. */
  inFlight(): boolean {
    for (const b of this.balls) if (b.alive && !b.attached) return true;
    return false;
  }

  piercing(): boolean {
    return this.tick < this.mods.pierceUntil;
  }

  /**
   * Grant a pierce window — ARMED, not started. It opens at the first body
   * the ball touches (`openPierce`).
   *
   * A window granted at a board's OPENING used to start counting there, and
   * the horde walks in from beyond the ceiling: measured over the three
   * calibration boards at four seeds, first contact is 8.4 to 14.8 seconds
   * after the board opens, with the ball served at 0.01 (and the lane's
   * length does not move it: a body spawns `spawn.at` above the ceiling
   * whatever `arena.h` is, and crosses it at the same 5.3–11.4 s on the 20
   * and the 24 lane, measured 2026-09-16). So Lance's six
   * seconds had always run out before a hit was possible — on every board,
   * which made the perk worth nothing at all rather than merely short. The
   * same was true of a pierce drop CARRIED between boards, since a carry
   * falls over the paddle at the opening too.
   *
   * Blast never had the bug because a charge waits by nature; this is the one
   * timed modifier learning the same manners (2026-09-15).
   *
   * Mid-fight nothing changes: the next contact is the very next thing that
   * happens. And a window granted while one is RUNNING extends it, which is
   * what stacking two pierce drops has always done.
   */
  private grantPierce(ticks: number): void {
    if (ticks <= 0) return;
    if (this.piercing()) this.mods.pierceUntil += ticks;
    else this.mods.pierceArmed += ticks;
  }

  /** Open an armed window. Runs on contact and BEFORE the rebound is decided,
   *  because the body that opens the window has to be the first one it pays
   *  for — otherwise the perk reads as arriving a bounce late. */
  private openPierce(): void {
    if (this.mods.pierceArmed === 0) return;
    this.mods.pierceUntil = this.tick + this.mods.pierceArmed;
    this.mods.pierceArmed = 0;
  }

  // ── the tick ────────────────────────────────────────────────────────────

  step(input: SimInput): void {
    this.eventCount = 0;
    this.begin();
    if (this.phase === 'over' || this.phase === 'cleared') {
      this.tick++;
      return;
    }
    // THE GATE (`PaddleDef.unfold`, 2026-09-22): the bar's width follows
    // the rally — `unfoldFrom` of its full width with no clean catches,
    // full at `unfoldAt` of them — and moves at `unfoldRate`, so a lost
    // ball folds it over a few ticks and never in one. `syncBox` reads the
    // width every tick; a body inside the box as it grows is shoved clear
    // by the paddle's own keep-clear rule (`blockAtPaddle`); replay state,
    // folded by `hashSim`
    const pd = this.paddle;
    if (pd.unfoldAt > 0) {
      const k = Math.min(1, this.streak / pd.unfoldAt);
      const target = pd.w0 * (pd.unfoldFrom + (1 - pd.unfoldFrom) * k);
      const step = pd.unfoldRate * this.dt;
      pd.w += clamp(target - pd.w, -step, step);
    }
    this.updatePaddle(input);
    // a tap serves a waiting ball; with none waiting it spends the paddle's
    // active, if the row has one. The same gesture, and never both at once
    if (input.launch && !this.launch()) this.pulse();
    if (this.respawnAt >= 0 && this.tick >= this.respawnAt) {
      this.respawnAt = -1;
      this.serve();
    }
    this.spawnDue();
    this.moveZombies();
    this.rebuildGrid();
    this.pull();
    this.alarmPull();
    this.separate();
    this.blockAtHazards();
    this.blockAtPaddle();
    this.breachCheck();
    this.rebuildGrid();
    this.updateBalls();
    this.startle();
    this.burn();
    this.updateDrops();
    this.updateModifiers();
    this.updateThreat();
    this.resolveOutcome();
    this.tick++;
  }

  private begin(): void {
    this.paddle.px = this.paddle.x;
    for (const b of this.balls) { b.px = b.x; b.py = b.y; }
    for (let i = 0; i < this.zombieCount; i++) { const z = this.zombies[i]; z.px = z.x; z.py = z.y; }
    for (const d of this.drops) d.py = d.y;
  }

  private updatePaddle(input: SimInput): void {
    const p = this.paddle;
    // DOWN AFTER A DIVE: the bearer is on the ground and the shield goes
    // nowhere, whatever the thumb does — the price of the save
    if (this.tick < this.diveUntil) { p.vx = 0; this.syncBox(); return; }
    let target = p.x;
    // the drag on its grid (`exact.ts`): what the recorder logs is what the
    // sim was given, so a log of small whole numbers replays exactly
    if (!Number.isNaN(input.target)) target = snapTarget(input.target);
    else if (input.move !== 0) target = p.x + input.move * CONFIG.paddle.keySpeed * this.dt;
    const half = p.w / 2;
    if (target < half) target = half;
    else if (target > this.W - half) target = this.W - half;
    const d = target - p.x;
    // the pace it wants: onto the target this tick, under the row's top
    let want = clamp(d / this.dt, -p.top, p.top);
    if (p.lag > 0) {
      // A HEAVY ROW (`PaddleDef.weight`): it gets up to pace at a rate,
      // not at once — and it BRAKES at the same rate, early, wanting no
      // more pace than it can shed before the target (v² = 2 a s), so it
      // eases onto the thumb and never past it. A bar that overshoots is
      // imprecise, and a bar a beat behind is a character
      const a = p.top / p.lag;
      const dv = a * this.dt;
      // …in TICKS: a bar shedding `dv` a tick from v covers v²/2a plus half
      // a tick of v before it stops, so the pace it may still carry at a
      // distance is the root of that, not of 2ad alone — the continuous
      // rule overshot the thumb by a tenth of a unit
      const stop = Math.sqrt(dv * dv / 4 + 2 * a * Math.abs(d)) - dv / 2;
      if (Math.abs(want) > stop) want = Math.sign(want) * stop;
      p.vx = clamp(want, p.vx - dv, p.vx + dv);
    } else {
      p.vx = want;
    }
    p.x += p.vx * this.dt;
    // the lane's edge stops it dead, whatever pace it carried
    if (p.x < half) { p.x = half; p.vx = 0; }
    else if (p.x > this.W - half) { p.x = this.W - half; p.vx = 0; }
    this.syncBox();
  }

  private syncBox(): void {
    const p = this.paddle;
    this.box.x0 = p.x - p.w / 2;
    this.box.x1 = p.x + p.w / 2;
    this.box.y0 = p.y - p.h / 2;
    this.box.y1 = p.y + p.h / 2;
  }

  private launch(): boolean {
    let launched = false;
    for (const b of this.balls) {
      if (!b.alive || !b.attached) continue;
      if (b.holdSpeed > 0) {
        // A HELD ball leaves by the offset rule from where it sits, at the
        // speed it arrived with — the sticky paddle's whole trade is time,
        // so the catch neither slows the ball nor re-rolls its direction
        const a = b.hold * this.paddle.maxAngle;
        b.vx = b.holdSpeed * dsin(a);
        b.vy = b.holdSpeed * dcos(a);
      } else {
        const a = this.rng.range(-CONFIG.ball.launchSpread, CONFIG.ball.launchSpread);
        b.vx = this.ball.speed * dsin(a);
        b.vy = this.ball.speed * dcos(a);
      }
      // Onto the paddle FIRST. `launch` runs from `step` before
      // `updateBalls`, so a ball that detaches here never gets this tick's
      // glue — it would leave from where the paddle was last tick, up to
      // `paddle.maxSpeed / hz` behind it (a third of a unit at full drag).
      // Small, but it is the difference between the ball leaving the paddle
      // and the ball leaving a point beside it.
      this.stickToPaddle(b);
      b.attached = false;
      b.hold = 0;
      b.holdSpeed = 0;
      launched = true;
      this.emit('launch', b.x, b.y, b.vx, b.vy, b.id);
    }
    if (launched && this.phase === 'ready') this.phase = 'playing';
    return launched;
  }

  /**
   * THE PADDLE'S ONE VERB. Every live body within reach of the bar is shoved
   * back up the lane and staggered, through the same decaying channel a hit's
   * knockback uses, so it is bounded by `knockMax` like everything else and
   * cannot become a launcher. No damage and no score: it buys time, which is
   * what a paddle is for. Reach is measured from the nearest point of the
   * bar's top edge, not its centre, so a wide bar reaches its own width.
   */
  private pulse(): void {
    const a = this.active;
    if (a.max === 0 || a.charges === 0) return;
    a.charges--;
    if (a.nextAt < 0) a.nextAt = this.tick + a.rechargeTicks;
    const p = this.paddle;
    const cy = this.paddleTop();
    this.emit('pulse', p.x, cy, 0, 1, 0, a.charges);
    const max = CONFIG.horde.knockMax;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      const cx = clamp(z.x, p.x - p.w / 2, p.x + p.w / 2);
      let dx = z.x - cx;
      let dy = z.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > a.radius * a.radius) continue;
      const d = Math.sqrt(d2);
      if (d > 1e-5) { dx /= d; dy /= d; } else { dx = 0; dy = 1; }
      // the bar faces up the lane, so that is mostly where the shove goes
      if (dy < 0.6) { dy = 0.6; const n = dhypot(dx, dy); dx /= n; dy /= n; }
      z.kx = clamp(z.kx + dx * a.force, -max, max);
      z.ky = clamp(z.ky + dy * a.force, -max, max);
      z.staggerUntil = this.tick + a.staggerTicks;
      if (z.vy > 0) z.vy = 0;
      // a hit's own event, for the flinch and the debris; nothing was hurt
      this.emit('hit', z.x, z.y, dx, dy, z.id, z.hp);
    }
  }

  // ── the horde ───────────────────────────────────────────────────────────

  private spawnDue(): void {
    this.feedNext();
    const CAP = CONFIG.board.maxTotal;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      // a slot whose body is gone takes the next in the queue: due at its
      // own scheduled tick, or a breath from now if that has passed — the
      // pool is a cap on the crowd, never on the board
      if (!z.alive && !z.pending && this.qHead < this.total) {
        const e = this.order[this.qHead % CAP];
        this.qHead++;
        this.arm(z, e, Math.max(this.qEnter[e], this.tick + this.rearmTicks));
      }
      if (!z.pending || this.tick < z.enterTick) continue;
      z.pending = false;
      z.alive = true;
      z.px = z.x;
      z.py = z.y;
      // the first body of a later wave to walk on is the wave arriving
      if (z.wave > this.waveOn) this.onWave(z.wave);
      this.emit('enter', z.x, z.y, 0, -1, z.id);
    }
  }

  /**
   * What a body does next: stand or walk, and where to drift while it does.
   * Its own generator, its own clock — two bodies of the same type standing
   * side by side re-decide at different moments and go different places.
   */
  private decide(z: Zombie): void {
    const def = z.def;
    const r = z.rng;
    z.paused = r.next() < def.idleFrac;
    z.nextDecide = this.tick + Math.round(r.range(def.decideMin, def.decideMax) * CONFIG.sim.hz);
    // somewhere near its own lane, pulled a little toward the paddle. `track`
    // is small by design: intent, not pathfinding (plan §2).
    const wander = z.lane + r.range(-def.spread, def.spread);
    // …and THE BEACON's lure (`PaddleDef.lure`) on top of the type's own
    // track: a light the whole crowd walks toward
    const tx = wander + (this.paddle.x - wander) * Math.min(1, def.track + this.paddle.lure) * r.next();
    z.tx = clamp(tx, z.r, this.W - z.r);
    if (def.orbitFlip > 0 && r.next() < def.orbitFlip) z.orbitSign = -z.orbitSign;
    // holding in the crowd: this is the moment it might decide to go
    if (!z.pressing && z.holdUntil >= 0 && r.next() < def.pressChance) z.pressing = true;
  }

  private moveZombies(): void {
    const dt = this.dt;
    const B = CONFIG.breach;
    const H = CONFIG.horde;
    const easeV = Math.min(1, H.speedEase * dt);
    const easeL = Math.min(1, H.latEase * dt);
    const keep = Math.max(0, 1 - H.knockDecay * dt);
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      const def = z.def;
      const stunned = this.tick < z.staggerUntil;
      // CHILLED: the row's pace on everything it wants to do forward — the
      // walk, the press and the run at the line alike, so a chilled body
      // that has committed still crosses slowly rather than lunging
      const chill = this.tick < z.chillUntil ? this.ball.chillPace : 1;
      // ALIGHT: it PANICS — the row's pace on everything forward, the way
      // the chill is, and it never stands still or holds while it burns.
      // A body chilled AND alight takes both, which is the two rows'
      // numbers multiplied and nothing more.
      const alight = this.tick < z.burnUntil;
      const pace = alight ? this.ball.burnPanic * chill : chill;

      if (!stunned && this.tick >= z.nextDecide) this.decide(z);
      if (alight) { z.paused = false; z.pressing = true; }

      // HOLD: it has reached its own place in the crowd. The clock starts
      // here, and it is the guarantee the board cannot stall — a body that
      // never rolls its way out of the mass is pushed out of it by time.
      if (!z.pressing && z.holdUntil < 0 && z.y <= z.holdY) {
        z.holdUntil = this.tick + Math.round(def.holdSeconds * CONFIG.sim.hz);
      }
      if (!z.pressing && z.holdUntil >= 0 && this.tick >= z.holdUntil) z.pressing = true;
      const holding = !z.pressing && z.holdUntil >= 0;

      // COMMIT: close enough to the line to go for it. The per-body telegraph
      // that replaced the formation beat — it gathers, then drives across.
      if (z.commitAt < 0 && z.y - B.y < B.commitAt) {
        z.commitAt = this.tick;
        z.paused = false;
        z.pressing = true;
        this.emit('commit', z.x, z.y, 0, -1, z.id);
      }

      // forward
      let goal = 0;
      if (!stunned) {
        if (z.commitAt >= 0) {
          goal = this.tick >= z.commitAt + this.commitTicks ? B.commitSpeed * pace : 0;
        } else if (holding || z.paused) {
          goal = 0;
        } else {
          goal = def.speed * z.pace * (z.pressing ? H.pressBoost : 1) * pace;
        }
      }
      z.vy += (goal - z.vy) * easeV;
      z.y -= z.vy * dt;

      // lateral: steer at the drift target plus this body's own arc, capped
      // together so the cap is still the whole of the bound. A committed body
      // stops wandering — it has chosen its spot on the line.
      let lat = 0;
      if (!stunned) {
        const scale = z.commitAt >= 0 ? 0.25 : z.paused || holding ? H.idleDrift : 1;
        const steer = (z.tx - z.x) * H.steer + (holding ? 0 : z.orbitSign * def.orbit);
        lat = clamp(steer, -def.drift, def.drift) * scale;
      }
      z.vx += (lat - z.vx) * easeL;
      z.x += z.vx * dt;

      // the shove from a hit, bleeding off
      z.x += z.kx * dt;
      z.y += z.ky * dt;
      z.kx *= keep;
      z.ky *= keep;

      this.clampX(z);
    }
  }

  /**
   * Bodies are solid to each other. The overlap is resolved along the line
   * between them, a fraction of it per tick so a crowd settles rather than
   * pops, and SPLIT BY MASS — each body takes the share the other's weight
   * gives it. That one ratio is what makes a brute a moving wall: it takes
   * 23 % of a collision with a walker and the walker takes 77 %, so the crowd
   * visibly parts around it instead of everyone budging politely.
   *
   * Pairs are visited in id order, which is what keeps it deterministic even
   * though it reads positions it has already moved.
   */
  private separate(): void {
    const rate = Math.min(1, CONFIG.horde.separate * this.dt);
    for (let i = 0; i < this.zombieCount; i++) {
      const a = this.zombies[i];
      if (!a.alive) continue;
      const reach = a.r + this.maxZombieR;
      const n = this.grid.query(a.x - reach, a.y - reach, a.x + reach, a.y + reach, this.cand);
      for (let k = 0; k < n; k++) {
        const j = this.cand[k];
        if (j <= i) continue; // each pair once
        const b = this.zombies[j];
        if (!b.alive) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-5) { dx = (i & 1) === 0 ? 1 : -1; dy = 0; d = 1; } // exactly coincident
        const total = (min - d) * rate;
        const ma = a.def.mass;
        const mb = b.def.mass;
        const sa = total * (mb / (ma + mb));
        const sb = total - sa;
        dx /= d;
        dy /= d;
        a.x -= dx * sa;
        a.y -= dy * sa;
        b.x += dx * sb;
        b.y += dy * sb;
      }
    }
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (z.alive) this.clampX(z);
    }
  }

  /**
   * THE BOARD'S HAZARDS ARE SOLID TO THE HORDE, the way the paddle is — and
   * one-way, the way the paddle is: a hazard never yields.
   *
   * A BLOCK is a circle: the push is radial, a fraction of the overlap per
   * tick like `separate`, and the body takes all of it. Crowd pressure plus
   * each body's own wandering drift is what streams a rank around a wreck —
   * there is no pathfinding and no formation, exactly as the invariant
   * demands.
   *
   * A BAR is a box, and a box across a body's line of walk is the deadlock
   * shape, so it carries the paddle's own slide rule: a body held on it
   * slides toward the end WITH ROOM (`hazard.barSlide`) — a bar may touch
   * one wall, so the open end always exists, and the layouts test holds
   * that. Bodies above a bar walking down would otherwise balance on it
   * for as long as the board runs.
   */
  /**
   * A BODY OUT OF A BOX — the one rule the paddle and a hazard bar share.
   *
   * CLAUDE.md has said they are the same rule since the bars were built ("a
   * BAR is a box with the paddle's slide rule"), and for two builds it was
   * said twice in two copies that had already drifted apart. This is it
   * once: the broad reject, the nearest-face escape for a centre swept
   * INSIDE, and the push out along the line from the nearest point on the
   * box for a centre outside it — which rounds the corners the way the
   * ball's own sweep does. What the caller keeps is what actually differs:
   * where the body slides to afterwards, and what the box charges for the
   * contact.
   *
   * Returns FALSE when the body was never touching, so a caller can skip
   * the rest of its work for this body — which is what the two `continue`s
   * in the copies were doing.
   *
   * `keepClear` is the PADDLE's, and it is the one behavioural difference
   * between them: the paddle is player-controlled, so a body it shoves must
   * never be parked where it does not fit — against a wall, or inside
   * something else — or the board can deadlock. It goes along the lane
   * instead (`offPaddleAlongLane`). A bar does not move, so nothing it
   * pushes is being pushed anywhere new; it clamps and resolves again next
   * tick, which is measured to empty a board (`test/hazard.test.ts`).
   */
  private outOfBox(z: Zombie, box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }, keepClear: boolean): boolean {
    // the box whole, not its four sides: this runs per body per tick and is
    // too big to inline, so four loose doubles were four boxed numbers a
    // call (2026-09-22, the allocation audit — every hash unchanged)
    const { x0, y0, x1, y1 } = box;
    // broad reject before the arithmetic: most of the horde is nowhere near
    if (z.y - z.r > y1 || z.y + z.r < y0 || z.x - z.r > x1 || z.x + z.r < x0) return false;

    if (z.x > x0 && z.x < x1 && z.y > y0 && z.y < y1) {
      // centre INSIDE the box — no direction to push along, so leave by the
      // nearest face. Happens when the paddle is swept over a standing body,
      // or when the crowd sweeps one onto a bar.
      const left = z.x - x0 + z.r;
      const right = x1 - z.x + z.r;
      const down = z.y - y0 + z.r;
      const up = y1 - z.y + z.r;
      const m = Math.min(left, right, down, up);
      if (m === up) { z.y = y1 + z.r; if (z.vy > 0) z.vy = 0; }
      else if (m === down) { z.y = y0 - z.r; }
      else if (m === left) {
        if (!keepClear || this.fitsX(x0 - z.r, z)) z.x = x0 - z.r;
        else this.offPaddleAlongLane(z);
      } else if (!keepClear || this.fitsX(x1 + z.r, z)) z.x = x1 + z.r;
      else this.offPaddleAlongLane(z);
      return true;
    }

    // centre outside: push out along the line from the nearest point on
    // the box, which rounds the corners the way the ball's sweep does
    const cx = z.x < x0 ? x0 : z.x > x1 ? x1 : z.x;
    const cy = z.y < y0 ? y0 : z.y > y1 ? y1 : z.y;
    let dx = z.x - cx;
    let dy = z.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= z.r * z.r) return false;
    const d = Math.sqrt(d2);
    if (d > 1e-6) { dx /= d; dy /= d; } else { dx = 0; dy = 1; }
    if (!keepClear || this.fitsX(cx + dx * z.r, z)) {
      z.x = cx + dx * z.r;
      z.y = cy + dy * z.r;
      // held up by the box walking down: stop advancing into it, keep the
      // lateral shove
      if (dy > 0.3 && z.vy > 0) z.vy = 0;
    } else {
      this.offPaddleAlongLane(z);
    }
    return true;
  }

  private blockAtHazards(): void {
    if (this.hzBlockN === 0 && this.hzBarN === 0) return;
    const rate = Math.min(1, CONFIG.horde.separate * this.dt);
    const slide = CONFIG.board.hazard.barSlide * this.dt;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;

      for (let k = 0; k < this.hzBlockN; k++) {
        const h = this.hzBlocks[k];
        let dx = z.x - h.x;
        let dy = z.y - h.y;
        const min = z.r + h.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-5) { dx = 1; dy = 0; d = 1; }
        const push = (min - d) * rate;
        z.x += (dx / d) * push;
        z.y += (dy / d) * push;
      }

      for (let k = 0; k < this.hzBarN; k++) {
        const bar = this.hzBars[k];
        if (!this.outOfBox(z, bar, false)) continue;
        // …and slide toward the end with room, never into a wall — AND
        // move the body's own walk past that end: target AND home lane.
        // The slide alone stalemated — a body whose drift lay on the far
        // side walked into the corner at exactly the rate the slide pushed
        // it out, and stood there for as long as the board ran (measured:
        // two walkers at the corner after 120 s). Retargeting `tx` alone
        // was not enough either, because the next decide samples around
        // `lane` and sent it straight back (measured again: one walker,
        // shuttling). Moving the lane is a permanent mind-change, which is
        // what rubble in the road IS to a walker — and it keeps the fix in
        // character: its own walk carries it round, never a force.
        // a hand past the resolved-contact boundary on purpose: the push
        // above parks a held body at EXACTLY bar.y1 + z.r, and a strict
        // bound left that body outside the very branch that frees it
        if (z.y > bar.y0 - z.r - 0.1 && z.y < bar.y1 + z.r + 0.1) {
          let dir = z.x < (bar.x0 + bar.x1) / 2 ? -1 : 1;
          if (dir < 0 && bar.x0 < 2 * z.r) dir = 1;
          else if (dir > 0 && bar.x1 > this.W - 2 * z.r) dir = -1;
          z.x += dir * slide;
          z.tx = z.lane = dir > 0 ? Math.min(this.W - z.r, bar.x1 + 2 * z.r) : Math.max(z.r, bar.x0 - 2 * z.r);
        }
        this.clampX(z);
      }
    }
  }

  /**
   * THE PADDLE IS SOLID TO THE HORDE. Blocking bodies with it is the point of
   * the thing (decided 2026-09-13, replacing plan §2's rule that no ordinary
   * zombie ever reaches the paddle at all).
   *
   * It runs after `separate`, because separation is perfectly capable of
   * shoving one body through the paddle while resolving it against another;
   * this is the last word on where a body may be. And it runs before
   * `breachCheck`, so a body held on the paddle this tick cannot also breach.
   *
   * The push is ONE-WAY. The paddle is player-controlled and never yields —
   * a body that gets in its way is shoved aside, which is what makes sweeping
   * the paddle sideways feel like a shield rather than a negotiation. A body
   * in contact also loses its forward speed, so it leans on the paddle instead
   * of grinding through it.
   *
   * And it is where a paddle that HURTS hooks in (`PaddleDef.contact`): this
   * is the one place that knows a body is touching the paddle. The damage is
   * owed per second and SPENT a whole point at a time through the same path a
   * ball hit takes — stagger, shove, score, event — never per tick, which
   * would flinch and score a body a hundred and twenty times a second. The
   * shove sends it back up the lane, so a brute reads as being repelled once
   * per point rather than ground down.
   */
  private blockAtPaddle(): void {
    // …and a bearer on the ground behind it blocks nobody: the line is OPEN
    // for the dive's `down`, which is what makes the save a decision
    if (this.tick < this.diveUntil) return;
    const p = this.paddle;
    const { x0, x1 } = this.box;
    const owed = p.contact * this.dt;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      // the paddle KEEPS CLEAR: it is the one box that moves, so a body it
      // shoves is never parked where it does not fit (`outOfBox`)
      if (!this.outOfBox(z, this.box, true)) continue;
      // …and slide along it, so a body always works its way round rather than
      // balancing there for ever (see `PaddleDef.slide`).
      //
      // TOWARD THE END THAT HAS ROOM, not simply the nearer one. With the
      // paddle jammed into a corner its edge meets the wall, and a body at
      // that wall slid into the corner and stayed pinned there — alive and
      // stuck after a minute, which is the deadlock this whole mechanism
      // exists to prevent. It needs a body's width of floor to get by.
      if (z.y > p.y) {
        let dir = z.x < p.x ? -1 : 1;
        if (dir < 0 && x0 < 2 * z.r) dir = 1;
        else if (dir > 0 && x1 > this.W - 2 * z.r) dir = -1;
        z.x += dir * p.slide * this.dt;
      }
      this.clampX(z);
      if (owed > 0) {
        z.contact += owed;
        if (z.contact >= 1) {
          z.contact -= 1;
          this.damage(z, 1, 0, 1);
        }
      }
    }
  }

  /** is the wall OPEN at this y — a gap with no planks left, or a drop */
  private wallOpen(y: number): boolean {
    return this.gapWall >= 0 && this.gapHp === 0 && y > this.gapFrom && y < this.gapTo;
  }

  /** …and is a SIDE open to a BODY at this y — the gap on that side, or
   *  the trip along it. 0 the left wall, 1 the right. */
  private bodyOpen(side: number, y: number): boolean {
    if (this.gapWall === side && this.wallOpen(y)) return true;
    return (side === 0 ? this.tripL : this.tripR) && y > this.tripFrom && y < this.tripTo;
  }

  private clampX(z: Zombie): void {
    if (z.x < z.r) {
      // THE DROP (2026-09-18): where the edge is open to it a body is not
      // held at the wall — it can hang over the lip, and its CENTRE
      // crossing the edge is a fall. Its own walk never takes it there
      // (`decide` targets stay inside the lane); a shove or the crowd
      // behind it does.
      if (this.bodyOpen(0, z.y)) { if (z.x < 0) this.fall(z, -1); return; }
      z.x = z.r; if (z.vx < 0) z.vx = 0;
    } else if (z.x > this.W - z.r) {
      if (this.bodyOpen(1, z.y)) { if (z.x > this.W) this.fall(z, 1); return; }
      z.x = this.W - z.r; if (z.vx > 0) z.vx = 0;
    }
  }

  /** Over the edge: out of the fight, no corpse on the road — it lies past
   *  the wall on whatever is below (`Corpse.fell`), and pays half its score
   *  (`hazard.fallScore`), because a shove is a skill and the crowd pushing
   *  its own over is not. Counted with the kills: it was put down. */
  private fall(z: Zombie, side: number): void {
    z.alive = false;
    // over the edge is down: the fallen's pack comes back all the same
    if (z.fallen) this.fallenDown(z);
    this.stats.kills++;
    this.stats.killsBy[z.type]++;
    this.stats.falls++;
    this.award(z.def.score * CONFIG.board.hazard.fallScore);
    const c = this.corpses[this.corpseHead];
    this.corpseHead = (this.corpseHead + 1) % this.corpses.length;
    c.used = true;
    c.fell = true;
    c.burned = false;
    c.taken = false;
    c.type = z.type;
    c.id = z.id;
    c.x = side < 0 ? -FALL_OUT : this.W + FALL_OUT;
    c.y = z.y;
    c.dx = side;
    c.dy = 0;
    c.tick = this.tick;
    c.gen++;
    this.emit('fall', side < 0 ? 0 : this.W, z.y, side, 0, z.id);
  }

  /** Would this x SURVIVE `clampX`, or would the wall put the body back where
   *  it was? A SIDEWAYS PUSH-OUT MAY NOT FIT, and then it is not a push-out at
   *  all (2026-09-19): the paddle slides until its end meets a wall, so a body
   *  pinned in that corner was pushed to `x0 - r`, OUTSIDE the arena, and
   *  clamped straight back inside the bar — drawn through it, and stuck there
   *  until it died. Latent since the paddle became solid and surfaced by the
   *  horde's hp going up, a body that used to die on contact now living long
   *  enough to be pinned.
   *
   *  It is the exact inverse of `clampX`'s two branches, deliberately, rather
   *  than a plain `[r, W - r]` test: where a wall is OPEN the clamp does not
   *  clamp — the body goes over the lip and falls (the Park's terrace) — and
   *  there the push-out is honest and the shield shoving a body off the edge
   *  is that place's own rule. Today the Park's open span starts at 3.6 and
   *  the block cannot reach past 2.97, so the two never meet; stating it this
   *  way means they cannot disagree if one of them ever moves. */
  private fitsX(x: number, z: Zombie): boolean {
    if (x < z.r - 1e-6) return this.bodyOpen(0, z.y);
    if (x > this.W - z.r + 1e-6) return this.bodyOpen(1, z.y);
    return true;
  }

  /** …and when it does not fit, the body leaves by a face that EXISTS: up the
   *  lane for one in front of the bar, down for one already past it — which
   *  then breaches on its own terms rather than being teleported back in
   *  front of the shield, and is why the down case does not kill `vy`.
   *
   *  It picks by WHICH SIDE of the bar the body is on, where the
   *  inside-the-box branch picks the NEAREST face; they mostly agree and are
   *  deliberately not merged, because for a body the paddle has swept over
   *  the nearest face is the honest answer and here there is no near face
   *  left to take. */
  private offPaddleAlongLane(z: Zombie): void {
    if (z.y > this.paddle.y) { z.y = this.box.y1 + z.r; if (z.vy > 0) z.vy = 0; }
    else z.y = this.box.y0 - z.r;
  }

  private breachCheck(): void {
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (z.alive && z.y < CONFIG.breach.y) this.breach(z);
    }
  }

  private breach(z: Zombie): void {
    z.alive = false;
    z.breached = true;
    // THE FALLEN GOT THROUGH, and what they carried went with them
    if (z.fallen) {
      this.stats.fallen = 2;
      this.emit('fallen', z.x, z.y, 0, -1, z.id, 2);
    }
    this.stats.breaches++;
    this.emit('breach', z.x, z.y, 0, -1, z.id, this.shield);
    if (this.shield > 0) {
      this.shield--;
    } else {
      this.shield = this.maxShield;
      this.loseLife(z.x, z.y);
    }
  }

  private updateThreat(): void {
    let t = 0;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      if (z.commitAt >= 0) { t = 1; break; }
      const u = 1 - (z.y - CONFIG.breach.y) / CONFIG.breach.warn;
      if (u > t) t = u;
    }
    this.threat = t < 0 ? 0 : t > 1 ? 1 : t;
  }

  private loseLife(x: number, y: number): void {
    this.lives--;
    this.streak = 0;
    this.stats.livesLost++;
    this.emit('lifeLost', x, y, 0, 0, 0, this.lives);
    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = 'over';
      this.emit('over', 0, 0);
    }
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (z.alive) this.grid.insert(z.id, z.x, z.y, z.r);
    }
  }

  // ── balls ───────────────────────────────────────────────────────────────

  private updateBalls(): void {
    for (const b of this.balls) {
      if (!b.alive) continue;
      if (b.attached) {
        this.stickToPaddle(b);
        continue;
      }
      this.moveBall(b);
      // lost below the paddle — or out through the broken cordon, which is
      // the same loss by another door
      if (b.y < CONFIG.ball.loseY || b.x < -b.r || b.x > this.W + b.r) this.loseBall(b);
    }
  }

  /** a ball overlapping the paddle's box (or one panel of it): out along
   *  the shallowest axis. True if the catch HELD it — a sticky row's — and
   *  the ball is on the paddle now, so the pass is over for it. */
  private ejectFromPaddle(b: Ball, px0: number, py0: number, px1: number, py1: number): boolean {
    if (!circleOverlapsAABB(b.x, b.y, b.r, px0, py0, px1, py1)) return false;
    const dl = b.x - (px0 - b.r);
    const dr = px1 + b.r - b.x;
    const dt = py1 + b.r - b.y;
    // WHICH AXIS and WHETHER TO BOUNCE are two questions, and conflating
    // them is what turned a zero-depth overlap at the paddle's top into a
    // sideways ejection: `b.vy < 0` used to sit in this condition, so a
    // ball resting on the surface and travelling UP failed it and fell
    // through to the horizontal branch — which is the correct exit only
    // when a side really is the nearest one out. The top being nearest is
    // a fact about geometry; being hit by the paddle is a fact about
    // direction.
    if (dt <= dl && dt <= dr) {
      b.y = py1 + b.r + NUDGE;
      // only a ball coming DOWN onto the paddle has been struck by it; one
      // already going up is resting on it and wants clearing, not serving
      if (b.vy < 0) this.paddleBounce(b);
      return b.attached; // a sticky catch: it is on the paddle now
    } else if (dl < dr) {
      b.x = px0 - b.r - NUDGE;
      if (b.vx > 0) b.vx = -b.vx;
    } else {
      b.x = px1 + b.r + NUDGE;
      if (b.vx < 0) b.vx = -b.vx;
    }
    return false;
  }

  private moveBall(b: Ball): void {
    const p = this.paddle;
    const { x0: px0, x1: px1, y0: py0, y1: py1 } = this.box;

    // the paddle slid INTO a ball at its height — the one thing a sweep from
    // the ball's side can't see. Push out along the shallowest axis — and
    // with a HOLE in the bar (`PaddleDef.hole`), each panel is a box of its
    // own, so a ball in the gap is ejected from the panel it clipped and
    // never lifted over a top it was never under
    if (p.hole > 0) {
      if (this.ejectFromPaddle(b, px0, py0, p.x - p.hole / 2, py1) || this.ejectFromPaddle(b, p.x + p.hole / 2, py0, px1, py1)) return;
    } else if (this.ejectFromPaddle(b, px0, py0, px1, py1)) return;

    // a split can bear a child beside a hazard, and a sweep cannot see a
    // ball that STARTS inside one: push it out first, the paddle's own rule
    for (let k = 0; k < this.hzBlockN; k++) {
      const h = this.hzBlocks[k];
      const dx = b.x - h.x;
      const dy = b.y - h.y;
      const min = b.r + h.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      if (d > 1e-5) { b.x = h.x + (dx / d) * (min + NUDGE); b.y = h.y + (dy / d) * (min + NUDGE); }
      else b.y = h.y + min + NUDGE;
    }
    for (let k = 0; k < this.hzBarN; k++) {
      const bar = this.hzBars[k];
      if (!circleOverlapsAABB(b.x, b.y, b.r, bar.x0, bar.y0, bar.x1, bar.y1)) continue;
      const dl = b.x - (bar.x0 - b.r);
      const dr = bar.x1 + b.r - b.x;
      const dd = b.y - (bar.y0 - b.r);
      const du = bar.y1 + b.r - b.y;
      const m = Math.min(dl, dr, dd, du);
      if (m === du) b.y = bar.y1 + b.r + NUDGE;
      else if (m === dd) b.y = bar.y0 - b.r - NUDGE;
      else if (m === dl) b.x = bar.x0 - b.r - NUDGE;
      else b.x = bar.x1 + b.r + NUDGE;
    }

    this.hitCount = 0;
    let remaining = 1;
    const hit = this.hit;
    for (let iter = 0; iter < CONFIG.sim.maxContactsPerStep && remaining > 0; iter++) {
      const mx = b.vx * this.dt * remaining;
      const my = b.vy * this.dt * remaining;
      let bestT = 2;
      let kind = 0; // 0 none, 1 wall, 2 paddle, 3 zombie, 4 hazard
      let nx = 0;
      let ny = 0;
      let zid = -1;
      /** which hazard: a block's index, or the block count plus a bar's */
      let hk = -1;

      // the boarded stretch is still a WALL until its planks are gone
      const openWall = this.gapHp > 0 ? -1 : this.gapWall;
      if (sweepCircleWalls(b.x, b.y, mx, my, b.r, this.W, this.H, hit, openWall, this.gapFrom, this.gapTo)) {
        bestT = hit.t; kind = 1; nx = hit.nx; ny = hit.ny;
      }
      // THE FRAME (`PaddleDef.hole`, 2026-09-22): the middle of the bar is
      // OPEN to the ball — swept as the two panels either side of it, so a
      // ball into the gap meets nothing and one clipping a panel's inner
      // edge is turned by it. Bodies still lean on the whole bar: none fits
      if (b.vy < 0 && b.y > p.y) {
        if (p.hole > 0) {
          const hl = p.x - p.hole / 2;
          const hr = p.x + p.hole / 2;
          if (sweepCircleAABB(b.x, b.y, mx, my, b.r, px0, py0, hl, py1, hit) && hit.t < bestT) { bestT = hit.t; kind = 2; nx = hit.nx; ny = hit.ny; }
          if (sweepCircleAABB(b.x, b.y, mx, my, b.r, hr, py0, px1, py1, hit) && hit.t < bestT) { bestT = hit.t; kind = 2; nx = hit.nx; ny = hit.ny; }
        } else if (sweepCircleAABB(b.x, b.y, mx, my, b.r, px0, py0, px1, py1, hit) && hit.t < bestT) {
          bestT = hit.t; kind = 2; nx = hit.nx; ny = hit.ny;
        }
      }
      // the board's hazards: solid, arcade-owned, and they rebound like the
      // wall they are — a handful per board at most, so no grid
      for (let k = 0; k < this.hzBlockN; k++) {
        const h = this.hzBlocks[k];
        if (sweepPointCircle(b.x, b.y, mx, my, h.x, h.y, b.r + h.r, hit) && hit.t < bestT) {
          bestT = hit.t; kind = 4; nx = hit.nx; ny = hit.ny; hk = k;
        }
      }
      for (let k = 0; k < this.hzBarN; k++) {
        const bar = this.hzBars[k];
        if (sweepCircleAABB(b.x, b.y, mx, my, b.r, bar.x0, bar.y0, bar.x1, bar.y1, hit) && hit.t < bestT) {
          bestT = hit.t; kind = 4; nx = hit.nx; ny = hit.ny; hk = this.hzBlockN + k;
        }
      }
      const reach = b.r + this.maxZombieR;
      const n = this.grid.query(
        Math.min(b.x, b.x + mx) - reach, Math.min(b.y, b.y + my) - reach,
        Math.max(b.x, b.x + mx) + reach, Math.max(b.y, b.y + my) + reach, this.cand,
      );
      const piercing = this.piercing();
      for (let k = 0; k < n; k++) {
        const z = this.zombies[this.cand[k]];
        if (!z.alive || this.hitThisStepHas(z.id)) continue;
        if (piercing && z.lastHitBy === b.id && this.tick - z.lastHitTick < this.pierceGuardTicks) continue;
        if (sweepPointCircle(b.x, b.y, mx, my, z.x, z.y, b.r + z.r, hit) && hit.t < bestT) {
          bestT = hit.t; kind = 3; nx = hit.nx; ny = hit.ny; zid = z.id;
        }
      }

      if (kind === 0) {
        b.x += mx;
        b.y += my;
        b.charge += dhypot(mx, my);
        break;
      }

      b.x += mx * bestT;
      b.y += my * bestT;
      // the charge is distance FLOWN (`BallDef.charge`): every unit of the
      // path counts, whatever ends the leg
      b.charge += dhypot(mx, my) * bestT;
      remaining *= 1 - bestT;

      if (kind === 4) {
        // A HAZARD: it rebounds like the wall it is, and says which one it
        // was, so the set can answer for it — a car rocks, a dumpster bongs
        // — and a wreck with an alarm sets it off
        this.reflect(b, nx, ny);
        this.emit('hazard', b.x, b.y, nx, ny, b.id, hk);
        if (hk < this.hzBlockN && this.hzBlocks[hk].alarm) this.soundAlarm();
      } else if (kind === 1) {
        // a hit on the boarded stretch knocks a plank down. The wall that
        // was struck is the normal's to say: nx > 0 is the left one.
        const boarded = this.gapHp > 0 && Math.abs(nx) > 0.5 && (nx > 0 ? 0 : 1) === this.gapWall
          && b.y > this.gapFrom && b.y < this.gapTo;
        // THE RIFT (`BallDef.rift`, 2026-09-21): a SIDE wall is a door. The
        // ball leaves through it and comes back in through the other at the
        // same height and heading — `vx` untouched, so it is moving AWAY
        // from the wall it appears at and the next leg cannot re-enter. The
        // boarded stretch is still a wall (planks are a thing in the wall,
        // not the wall), the ceiling still returns it, and an OPEN stretch
        // never reached this branch: the sweep reports no wall there and the
        // ball is lost through it as on any row. `px` is moved with it so
        // the renderer's interpolation does not sweep the ball across the
        // lane for a frame.
        if (this.ball.rift && Math.abs(nx) > 0.5 && !boarded) {
          this.emit('rift', b.x, b.y, nx, 0, b.id, 0);
          b.x = nx > 0 ? this.W - b.r - NUDGE : b.r + NUDGE;
          b.px = b.x;
          this.emit('rift', b.x, b.y, -nx, 0, b.id, 1);
          continue;
        }
        this.reflect(b, nx, ny);
        this.emit('wall', b.x, b.y, nx, ny, b.id);
        if (boarded) {
          this.gapHp--;
          this.emit(this.gapHp === 0 ? 'gapBreak' : 'gapCrack', b.x, b.y, nx, ny, this.gapHp);
        }
      } else if (kind === 2) {
        if (ny > 0.5) {
          b.x += nx * NUDGE; b.y += ny * NUDGE;
          this.paddleBounce(b);
          if (b.attached) return; // a sticky catch: it is on the paddle now
        } else {
          this.reflect(b, nx, ny);
        }
      } else {
        const z = this.zombies[zid];
        this.hitThisStep[this.hitCount++] = z.id;
        const hx = b.x - nx * b.r;
        const hy = b.y - ny * b.r;
        this.zombieContact(b, z, hx, hy, nx, ny);
        // a body SPENDS the charge, whatever the contact did
        b.charge = 0;
        // ASK AGAIN rather than reuse `piercing` from the top of this pass:
        // an armed window opens on this very contact (`openPierce`), and it
        // has to pay for the body that opened it.
        //
        // PLOUGH (`BallDef.plough`): a row that carries on through a body it
        // put down. A kill is the one case — a body it merely hurt still
        // returns it, which is what keeps a heavy ball a ball and not a
        // pierce that never ends.
        if (!this.piercing() && !(this.ball.plough && !z.alive)) this.reflect(b, nx, ny);
        // piercing: keep going; the body is now "start inside" for this ball
      }
    }

    // THE DIVE (`SurvivorDef.dive`, the Keeper). The ball's centre crossed
    // the shield's top plane this tick past an end of the box by no more
    // than `reach`, with the shield moving TOWARD it at `speed` or more, and
    // the bearer is standing: it is saved — caught at the edge by the
    // offset rule (`paddleBounce` clamps `u` to ±1, so a save leaves at the
    // full angle; a sticky row holds it like any catch) — and the bearer
    // goes down for `downTicks`, the paddle frozen (`updatePaddle`) and
    // blocking no body (`blockAtPaddle`). The sweep above never saw the box,
    // or it would have rebounded already: this is a ball that was lost.
    // Reaching the edge's plane is read off `py`, the tick's opening
    // position, so a ball put back on the plane here cannot dive twice.
    const sv = this.survivor;
    if (sv.reach > 0 && this.tick >= this.diveUntil && b.vy < 0 && !b.attached) {
      const plane = py1 + b.r;
      if (b.py > plane && b.y <= plane) {
        const t = (b.py - plane) / (b.py - b.y);
        const xc = b.px + (b.x - b.px) * t;
        const miss = xc < px0 ? px0 - xc : xc > px1 ? xc - px1 : 0;
        const side = xc < p.x ? -1 : 1;
        if (miss > 0 && miss <= sv.reach && p.vx * side >= sv.speed) {
          b.x = xc;
          b.y = plane + NUDGE;
          this.paddleBounce(b);
          this.diveUntil = this.tick + sv.downTicks;
          this.stats.dives++;
          this.emit('dive', xc, plane, side, 0, b.id, miss);
        }
      }
    }

    // belt and braces against drift: the ball never leaves the walls —
    // except through the one stretch the board says is open, where leaving
    // is the point
    const inGap = this.wallOpen(b.y);
    if (b.x < b.r) { if (!(inGap && this.gapWall === 0)) b.x = b.r; }
    else if (b.x > this.W - b.r) { if (!(inGap && this.gapWall === 1)) b.x = this.W - b.r; }
    if (b.y > this.H - b.r) b.y = this.H - b.r;
  }

  /**
   * A ball that goes past close enough makes a body shrink from it.
   *
   * Presentation first — it is the difference between a horde that is being
   * shot at and a horde of props — but it carries a real cower too: a small
   * sideways kick away from the ball, through the same decaying channel a hit
   * uses, so it is bounded by `knockMax` like everything else and cannot
   * become a dodge. The ball never learns about any of it.
   *
   * One grid query per live ball per tick, and a per-body cooldown, so a
   * multi-ball storm cannot flood the event pool.
   */
  private startle(): void {
    const R = CONFIG.horde.nearRadius;
    for (const b of this.balls) {
      if (!b.alive || b.attached) continue;
      const reach = R + this.maxZombieR;
      const n = this.grid.query(b.x - reach, b.y - reach, b.x + reach, b.y + reach, this.cand);
      for (let k = 0; k < n; k++) {
        const z = this.zombies[this.cand[k]];
        if (!z.alive || this.tick < z.nearUntil) continue;
        if (z.lastHitTick === this.tick) continue; // it was actually struck
        let dx = z.x - b.x;
        let dy = z.y - b.y;
        const lim = R + z.r;
        const d2 = dx * dx + dy * dy;
        if (d2 > lim * lim) continue;
        const d = Math.sqrt(d2);
        if (d > 1e-5) { dx /= d; dy /= d; } else { dx = 1; dy = 0; }
        z.nearUntil = this.tick + this.nearCooldownTicks;
        const max = CONFIG.horde.knockMax;
        z.kx = clamp(z.kx + dx * CONFIG.horde.nearCower, -max, max);
        z.ky = clamp(z.ky + dy * CONFIG.horde.nearCower, -max, max);
        // the direction it should recoil along, for the pose
        this.emit('near', z.x, z.y, dx, dy, z.id);
      }
    }
  }

  private hitThisStepHas(id: number): boolean {
    for (let i = 0; i < this.hitCount; i++) if (this.hitThisStep[i] === id) return true;
    return false;
  }

  /**
   * The anti-stall floor: |vy| is at least `minVertical` of the speed, and the
   * speed itself is untouched. Without it a ball can end up crossing the arena
   * almost horizontally, which is unhittable and unloseable at once.
   *
   * Every path that can SET a velocity has to go through here, not just the
   * rebound — the multi-ball split rotates its children off the parent by up
   * to `multiSplit` each, and a parent already leaving the paddle at the full
   * 62° put its outermost child at 84° from vertical, i.e. 0.10 of its speed
   * upward. That ball crawled along under the horde until the encounter ended.
   */
  private minVertical(b: Ball): void {
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    const minVy = CONFIG.ball.minVertical * speed;
    if (Math.abs(b.vy) >= minVy) return;
    const sy = b.vy < 0 ? -1 : 1;
    const sx = b.vx < 0 ? -1 : 1;
    b.vy = sy * minVy;
    b.vx = sx * Math.sqrt(Math.max(0, speed * speed - minVy * minVy));
  }

  /** Mirror the velocity about n, nudge off the surface, then hold the floor. */
  private reflect(b: Ball, nx: number, ny: number): void {
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      b.vx -= 2 * vn * nx;
      b.vy -= 2 * vn * ny;
    }
    b.x += nx * NUDGE;
    b.y += ny * NUDGE;
    this.minVertical(b);
  }

  /** The rule that makes it breakout: where on the paddle you catch the ball
   *  is where it goes. Offset −1..1 → angle from vertical, and a little more
   *  speed each catch, capped. */
  private paddleBounce(b: Ball): void {
    const p = this.paddle;
    // a clean catch: the rally grows, and the next throw starts its count
    this.streak++;
    this.flightKills = 0;
    let u = (b.x - p.x) / (p.w / 2);
    if (u < -1) u = -1;
    else if (u > 1) u = 1;
    let a = u * p.maxAngle;
    // THE DOOR (`PaddleDef.english`, 2026-09-22): a catch on the move bends
    // the return the way the bar was moving, by the bar's own speed, to the
    // row's most — and never over the horizontal, whatever the two add to
    if (p.englishMax > 0) {
      a = clamp(a + clamp(p.vx * p.englishPer, -p.englishMax, p.englishMax), -CONFIG.paddle.maxReturn, CONFIG.paddle.maxReturn);
    }
    // the paddle's gain, at the ball row's pace, under the ball row's cap —
    // or under THE MATTRESS's share of it (`PaddleDef.ceiling`)
    let speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy) + p.gain * this.ball.gain;
    const cap = this.ball.cap * p.ceiling;
    if (speed > cap) speed = cap;
    if (p.sticky) {
      // HELD, not returned: the ball sits where it was caught (kept clear of
      // the very end, where half of it would hang off) and waits for a tap.
      // The rebound it would have had is remembered, so `launch` serves it
      // by the same rule at the same speed — the catch costs time, not pace
      b.hold = clamp(u, -0.85, 0.85);
      b.holdSpeed = speed;
      b.vx = b.vy = 0;
      b.attached = true;
      this.stickToPaddle(b);
      this.emit('paddle', b.x, b.y, 0, 0, b.id, u);
      return;
    }
    b.vx = speed * dsin(a);
    b.vy = speed * dcos(a);
    this.emit('paddle', b.x, b.y, b.vx, b.vy, b.id, u);
  }

  private loseBall(b: Ball): void {
    b.alive = false;
    // any ball lost breaks the rally — a split's third ball included, which
    // is the music's rule (`MUSIC.streak`) and now the counter's
    this.streak = 0;
    // DOWN THE STEPS (2026-09-18): out through a gap that was open from the
    // first tick — a place's drop — the ball is gone and the rally with it,
    // and a fresh one is served after the respawn as ever, but NO LIFE is
    // spent. Measured: every ball the reference lost there was a ricochet
    // coming down that nobody could have played, one a board, and a life a
    // board is a night-ender. The event says which (`value` 1), so the
    // ring at the hole is not the breach's red.
    const down = this.gapFree && this.wallOpen(b.y) && (this.gapWall === 0 ? b.x < b.r : b.x > this.W - b.r);
    this.emit('ballLost', b.x, b.y, 0, 0, b.id, down ? 1 : 0);
    if (this.aliveBalls() > 0) return;
    if (down) this.stats.overEdge++;
    else {
      this.stats.ballsLost++;
      this.loseLife(b.x, 0);
    }
    if (this.phase !== 'over') {
      this.phase = 'ready';
      this.respawnAt = this.tick + this.respawnTicks;
    }
  }

  // ── zombies taking damage ───────────────────────────────────────────────

  private zombieContact(b: Ball, z: Zombie, hx: number, hy: number, nx: number, ny: number): void {
    this.openPierce();
    this.stats.hits++;
    z.lastHitBy = b.id;
    z.lastHitTick = this.tick;
    if (this.mods.blast > 0) {
      this.mods.blast--;
      this.emit('blast', hx, hy, -nx, -ny, z.id);
      const R = CONFIG.drops.blastRadius;
      for (let i = 0; i < this.zombieCount; i++) {
        const o = this.zombies[i];
        if (!o.alive) continue;
        let dx = o.x - hx;
        let dy = o.y - hy;
        const d2 = dx * dx + dy * dy;
        if (d2 > R * R) continue;
        const d = Math.sqrt(d2);
        if (d > 1e-6) { dx /= d; dy /= d; } else { dx = -nx; dy = -ny; }
        this.damage(o, CONFIG.drops.blastDamage, dx, dy);
      }
      return;
    }
    // the hit travels the way the ball was going: into the body — with the
    // row's damage and shove, and its chill or its fire if it has one. The
    // ball's own ignition always lands, cap or no cap: the cap is on the
    // SPREAD, and this contact was earned
    if (this.ball.chillTicks > 0) z.chillUntil = this.tick + this.ball.chillTicks;
    if (this.ball.burnTicks > 0) this.ignite(z, 0);
    // THE CHARGE (`BallDef.charge`): whole points over the row's hit for
    // the distance flown since the last body, capped. The caller zeroes
    // the ball's charge after this returns — the contact that spends it
    // has to read it first
    let amount = this.ball.vs[z.type];
    if (this.ball.chargePer > 0) {
      const bonus = Math.min(this.ball.chargeMax, Math.floor(b.charge / this.ball.chargePer));
      if (bonus > 0) {
        amount += bonus;
        this.emit('surge', hx, hy, -nx, -ny, b.id, bonus);
      }
    }
    this.damage(z, amount, -nx, -ny, this.ball.knock);
    // THE ARC (`BallDef.arc`): a body the ball PUT DOWN releases the charge,
    // and it jumps on from where it stood. A body only hurt holds it —
    // measured on every touch first, and a chain per contact in a crowd is
    // a multi-kill per contact: four times the Standard however short the
    // reach, strength and not skill
    if (this.ball.arcHops > 0 && !z.alive) this.arc(z);
    // THE SHATTER (`BallDef.chill.burst`, 2026-09-24): a body the ball PUT
    // DOWN breaks into ice, and every body within reach of it is chilled
    // as if the ball had touched it. A runner is never chilled by the hit
    // that kills it — it has one point to lose — so a chill that only
    // lands on what survives could never slow the pack it ran with; this
    // is what lets a cold ball meet a Nest
    if (this.ball.chillBurst > 0 && !z.alive) this.shatter(z);
  }

  /** the ice a chilling kill leaves: every live body within `chillBurst` of
   *  the one put down, hull to hull, chilled for the row's seconds */
  private shatter(z: Zombie): void {
    const reach = this.ball.chillBurst;
    const until = this.tick + this.ball.chillTicks;
    for (let i = 0; i < this.zombieCount; i++) {
      const o = this.zombies[i];
      if (!o.alive || o === z) continue;
      const dx = o.x - z.x;
      const dy = o.y - z.y;
      const gap = Math.sqrt(dx * dx + dy * dy) - o.r - z.r;
      if (gap <= reach && o.chillUntil < until) o.chillUntil = until;
    }
  }

  // ── the arc (`BallDef.arc`) ─────────────────────────────────────────────

  /**
   * A KILL THAT JUMPS. From the body the ball put down, the charge leaps to
   * the NEAREST live body within `arcReach` of the last one's hull that the
   * chain has not landed on yet, `arcHops` times, each landing its KIND's
   * damage (`arcVs`, `arc.vs` over `arc.damage` — the Arc's is a runner's
   * one point and nothing to the rest, 2026-09-24) through the same
   * `damage()` door a hit uses — so it staggers, scores,
   * can put a body down (a kill that rolls a drop like any of the ball's)
   * and can tip one over an edge. The shove it gives is AWAY FROM THE BODY
   * IT CAME FROM, at `arcJolt` × the body's own knock: the clump that fed
   * the chain is thrown apart by it, so the next arc into the same crowd
   * finds fewer neighbours. That is the verb's cost, in the verb.
   *
   * Nearest and not random, deliberately: a chain that visibly picks the
   * next body over reads as lightning, a chain that skips one does not, and
   * nothing here spends a stream, so a Standard board and an Arc board
   * share every other roll. Slot order breaks a tie. A body the chain put
   * down keeps its position, so the chain carries on from where it stood.
   * The grid is the one built for the balls' sweep; `cand` is free by the
   * time a contact is resolved.
   */
  private arc(from: Zombie): void {
    const bl = this.ball;
    let n = 0;
    this.arcChain[n++] = from.id;
    let src = from;
    for (let hop = 0; hop < bl.arcHops; hop++) {
      const reach = src.r + bl.arcReach + this.maxZombieR;
      const cnt = this.grid.query(src.x - reach, src.y - reach, src.x + reach, src.y + reach, this.cand);
      let best: Zombie | null = null;
      let bestGap = Infinity;
      for (let k = 0; k < cnt; k++) {
        const o = this.zombies[this.cand[k]];
        if (!o.alive || this.inChain(o.id, n)) continue;
        const gap = dhypot(o.x - src.x, o.y - src.y) - src.r - o.r;
        if (gap > bl.arcReach) continue;
        if (gap < bestGap || (gap === bestGap && best !== null && o.id < best.id)) { bestGap = gap; best = o; }
      }
      if (best === null) break;
      this.arcChain[n++] = best.id;
      // THE JOLT IS ACROSS THE LANE, never along it: the side of the last
      // body this one is on, and a tie goes by slot. A shove along the line
      // between them buys distance whenever the chain runs up the lane —
      // measured: three bodies shoved back per kill was the Juggernaut perk
      // for free, and the reference lost two lives against the Standard's
      // thirty-five with the hops doing nothing else. Across, it SCATTERS:
      // the rank is thrown apart and nobody is further from the line.
      const side = best.x > src.x + 1e-6 ? 1 : best.x < src.x - 1e-6 ? -1 : (best.id & 1) === 0 ? 1 : -1;
      // FROM the last body BY the whole delta: the renderer draws the bolt
      // between the two, and the hop count is the value
      this.emit('arc', src.x, src.y, best.x - src.x, best.y - src.y, best.id, hop);
      this.damage(best, bl.arcVs[best.type], side, 0, bl.arcJolt, 2);
      src = best;
    }
  }

  private inChain(id: number, n: number): boolean {
    for (let i = 0; i < n; i++) if (this.arcChain[i] === id) return true;
    return false;
  }

  // ── the pull (`BallDef.pull`) ───────────────────────────────────────────

  /**
   * THE HORDE IS DRAWN TO THE BALL. Every tick, for every ball in flight,
   * every live body within `pullReach` of the ball (hull to centre) moves
   * toward it — at `pullRate` units a second at the hull and nothing at the
   * edge of reach, so it reads as a well and not a leash — and its drift
   * target goes to the ball's line, the bar's rule: a mind changed, not
   * just a position. It runs between the horde's own walk and its
   * separation, so a crowd drawn together still settles rather than
   * overlapping, and before the blocking, so nothing is drawn INTO the
   * shield or a bar. No stream is spent and nothing is emitted; the
   * renderer sees a body being drawn because it can see the ball.
   *
   * What this costs is written in the row: the ball comes home. A crowd
   * gathered under a rally follows the rally down the lane, and a rally
   * dropped is that crowd arriving together.
   */
  private pull(): void {
    const bl = this.ball;
    if (bl.pullReach === 0) return;
    for (const b of this.balls) {
      if (!b.alive || b.attached) continue;
      const reach = bl.pullReach + this.maxZombieR;
      const n = this.grid.query(b.x - reach, b.y - reach, b.x + reach, b.y + reach, this.cand);
      for (let k = 0; k < n; k++) {
        const z = this.zombies[this.cand[k]];
        if (!z.alive) continue;
        let dx = b.x - z.x;
        let dy = b.y - z.y;
        const d = dhypot(dx, dy);
        if (d < 1e-5) continue;
        const gap = Math.max(0, d - z.r);
        if (gap > bl.pullReach) continue;
        // IT DRAWS A BODY TO THE BALL'S SURFACE AND NO FURTHER (2026-09-21).
        // `sweepPointCircle` refuses a hit it STARTS inside, which is right
        // for every other caller — and the pull is the only thing in the sim
        // that moves a body ONTO a ball rather than the ball onto a body. So
        // a rate strong enough to close the gap between two ticks parks the
        // body AROUND the ball, every sweep from then on begins inside it,
        // and the ball flies out the far side having hit nothing. Measured
        // when the rate went to 3: a gathered walker that the ball passed
        // clean through, overlapping by 0.41 and no `kill` event. Stopping
        // at contact leaves `c` at zero rather than under it, so the ball's
        // own sweep takes the hit on the next tick, which is the whole point
        // of gathering a crowd onto it.
        const room = Math.max(0, d - (b.r + z.r) - 1e-4);
        const step = Math.min(bl.pullRate * (1 - gap / bl.pullReach) * this.dt, room);
        dx /= d;
        dy /= d;
        z.x += dx * step;
        z.y += dy * step;
        z.tx = clamp(b.x, z.r, this.W - z.r);
        this.clampX(z);
      }
    }
  }

  // ── the car alarm (`board.hazard.alarm`) ────────────────────────────────

  /** THE WRECK WAILS: a ball on a circle that carries an alarm sets it
   *  going, unless it has gone within its cooldown — so a rally rattling
   *  along the car is one alarm and not a stutter of them */
  private soundAlarm(): void {
    if (this.tick < this.alarmReady) return;
    this.alarmUntil = this.tick + this.alarmTicks;
    this.alarmReady = this.alarmUntil + this.alarmCoolTicks;
    this.emit('alarm', this.alarmX, this.alarmY, 0, 0, 0, this.alarmTicks);
  }

  /**
   * THE CROWD TURNS TO THE NOISE. While the alarm wails, every live body
   * within `reach` of it (hull to the car's middle) that has not committed
   * to the line is drawn toward it — `rate` at the car, nothing at the edge
   * of the reach, the pull's own well — until it stands `stand` from the
   * car's middle, where the car's own circles take over (`blockAtHazards`
   * runs after this and keeps it out of them), and its drift target goes
   * to the car's line: a mind changed, not a shove. It runs where the
   * ball's pull runs, between the walk and the separation, so a gathered
   * crowd settles rather than overlapping. No stream is spent.
   */
  private alarmPull(): void {
    if (this.tick >= this.alarmUntil) return;
    const A = CONFIG.board.hazard.alarm;
    const reach = A.reach + this.maxZombieR;
    const n = this.grid.query(this.alarmX - reach, this.alarmY - reach, this.alarmX + reach, this.alarmY + reach, this.cand);
    for (let k = 0; k < n; k++) {
      const z = this.zombies[this.cand[k]];
      if (!z.alive || z.commitAt >= 0) continue;
      let dx = this.alarmX - z.x;
      let dy = this.alarmY - z.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1e-5) continue;
      const gap = Math.max(0, d - z.r);
      if (gap > A.reach) continue;
      const room = Math.max(0, d - z.r - A.stand);
      const step = Math.min(A.rate * (1 - gap / A.reach) * this.dt, room);
      dx /= d;
      dy /= d;
      z.x += dx * step;
      z.y += dy * step;
      z.tx = clamp(this.alarmX, z.r, this.W - z.r);
      this.clampX(z);
    }
  }

  // ── fire (`BallDef.burn`) ───────────────────────────────────────────────

  /** Set a body alight at generation `gen` — 0 from the ball, one more for
   *  every body the fire crossed. Each generation burns `burnDecay` × as
   *  long, and one that would burn under `burnMin` never catches: that is
   *  the whole of what ends a chain. A body already alight is topped up to
   *  the longer of the two fires and keeps the lower generation. Returns
   *  whether a fire was lit. */
  private ignite(z: Zombie, gen: number): boolean {
    const bl = this.ball;
    const ticks = Math.round(bl.burnTicks * powi(bl.burnDecay, gen));
    if (ticks < bl.burnMin) return false;
    const was = this.tick < z.burnUntil;
    const until = this.tick + ticks;
    if (until > z.burnUntil) z.burnUntil = until;
    if (was) {
      if (gen < z.burnGen) z.burnGen = gen;
      return true;
    }
    z.burnAcc = 0;
    z.burnGen = gen;
    z.burnNext = this.tick + bl.burnEvery;
    // panic: it stops holding the moment it catches
    z.pressing = true;
    z.paused = false;
    this.emit('ignite', z.x, z.y, 0, 1, z.id, gen);
    return true;
  }

  /**
   * THE FIRE'S TICK. Every burning body takes `burnDps` a second, carried
   * as a fraction and spent a whole point at a time (`scorch`) — hp is an
   * integer everywhere else and a fraction would be a second kind of
   * damage. Then, on its own clock, it tries to pass the fire to every
   * neighbour within `burnReach` of its hull, each with `burnChance` off
   * the BURNING body's own stream — so a spread roll shifts nobody else's
   * decisions — and never past `burnCap` alight at once. Slot order, so it
   * is deterministic though it reads bodies it has already lit.
   *
   * Runs after the balls: a body lit by a contact this tick starts burning
   * next tick, and a body the fire puts down is gone before the next sweep.
   */
  private burn(): void {
    const bl = this.ball;
    if (bl.burnTicks === 0) return;
    let alight = 0;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (z.alive && this.tick < z.burnUntil) alight++;
    }
    if (alight === 0) return;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (!z.alive || z.burnUntil === 0) continue;
      if (this.tick >= z.burnUntil) {
        z.burnUntil = 0;
        this.emit('burnOut', z.x, z.y, 0, 1, z.id);
        continue;
      }
      z.burnAcc += bl.burnDps * this.dt;
      if (z.burnAcc >= 1) {
        z.burnAcc -= 1;
        this.scorch(z);
        if (!z.alive) { alight--; continue; }
      }
      if (this.tick < z.burnNext) continue;
      z.burnNext = this.tick + bl.burnEvery;
      if (alight >= bl.burnCap) continue;
      const reach = z.r + bl.burnReach + this.maxZombieR;
      const n = this.grid.query(z.x - reach, z.y - reach, z.x + reach, z.y + reach, this.cand);
      for (let k = 0; k < n; k++) {
        const o = this.zombies[this.cand[k]];
        if (o === z || !o.alive || this.tick < o.burnUntil) continue;
        const gap = dhypot(o.x - z.x, o.y - z.y) - z.r - o.r;
        if (gap > bl.burnReach) continue;
        if (z.rng.next() >= bl.burnChance) continue;
        if (this.ignite(o, z.burnGen + 1) && ++alight >= bl.burnCap) break;
      }
    }
  }

  /** A point of fire damage. No shove and no stagger — the fire does not
   *  stop a body, it drives it — and a distinct event, so the renderer chars
   *  the body rather than taking an arm off it: an arm comes off with a
   *  BLOW, and there was none. A body the fire puts down falls the way it
   *  was walking, and drops nothing. */
  private scorch(z: Zombie): void {
    z.hp -= 1;
    if (z.hp > 0) {
      this.award(CONFIG.score.hit);
      this.emit('burn', z.x, z.y, 0, 1, z.id, z.hp);
      return;
    }
    const v = dhypot(z.vx, z.vy);
    const dx = v > 1e-4 ? z.vx / v : 0;
    const dy = v > 1e-4 ? -z.vy / v : -1;
    this.kill(z, dx, dy, 1);
  }

  /** `knock` scales the shove and the stagger both — a chilling row's longer
   *  stagger and a heavy row's harder shove come through the one dial.
   *  `by` is what did it, for the kill's event: 0 the ball (a blast and a
   *  shield that hurts count as the ball's), 2 an arc. */
  private damage(z: Zombie, amount: number, dx: number, dy: number, knock = 1, by = 0): void {
    z.hp -= amount;
    if (z.hp <= 0) {
      this.kill(z, dx, dy, by);
      return;
    }
    const chilled = this.tick < z.chillUntil;
    // A JOLT IS A SHOVE, NOT A STOP (the arc, `by` 2): a hop lands its
    // point and throws the body, and the body keeps walking. Measured with
    // the stagger on every hop: three bodies frozen per contact locked the
    // front rank in place and the reference lost ONE life over both places
    // at every difficulty against the Standard's thirty-five — strength,
    // not skill. The stagger is the ball's own contact's.
    if (by !== 2) z.staggerUntil = this.tick + Math.round(z.def.stagger * CONFIG.sim.hz * (chilled ? 1.5 : 1));
    const max = CONFIG.horde.knockMax;
    z.kx = clamp(z.kx + dx * z.def.knock * knock, -max, max);
    z.ky = clamp(z.ky + dy * z.def.knock * knock, -max, max);
    this.award(CONFIG.score.hit);
    this.emit('hit', z.x, z.y, dx, dy, z.id, z.hp);
    // AT THE EDGE, A STAGGER IS A FALL (`hazard.tripReach`): a body within
    // reach of an open edge, shoved toward it, goes over — the shove alone
    // would move it half a unit and take almost nobody
    {
      const reach = CONFIG.board.hazard.tripReach;
      if (z.x < reach && dx < -0.3 && this.bodyOpen(0, z.y)) this.fall(z, -1);
      else if (z.x > this.W - reach && dx > 0.3 && this.bodyOpen(1, z.y)) this.fall(z, 1);
    }
  }

  /** `by`: 0 the ball, 1 the fire, 2 an arc (`SimEvent`). On a row that
   *  PULLS every kill is the Void's and the corpse is `taken`, said as 3. */
  private kill(z: Zombie, dx: number, dy: number, by = 0): void {
    z.alive = false;
    if (z.fallen) this.fallenDown(z);
    this.stats.kills++;
    this.stats.killsBy[z.type]++;
    this.flightKills++;
    this.award(z.def.score);
    const byFire = by === 1;
    const c = this.corpses[this.corpseHead];
    this.corpseHead = (this.corpseHead + 1) % this.corpses.length;
    c.used = true;
    c.fell = false;
    // alight when it went down — the fire's kill, or the ball's on a body
    // that was burning: the corpse chars and keeps burning as picture
    c.burned = byFire || this.tick < z.burnUntil;
    // UNMADE (`BallDef.pull`): the road takes it at once, and there is no
    // fan and no stain to lay — a body the Void puts down was never a body
    c.taken = this.ball.pullReach > 0;
    c.type = z.type;
    c.id = z.id;
    c.x = z.x;
    c.y = z.y;
    c.dx = dx;
    c.dy = dy;
    c.tick = this.tick;
    c.gen++;
    this.emit('kill', z.x, z.y, dx, dy, z.id, c.taken ? 3 : by);
    // THE FIRE CONSUMED IT: a body the fire puts down drops nothing, which
    // is the economy's lever on a verb that kills without the ball
    // touching — and the ball's own kill still rolls, burning or not
    if (!byFire) this.rollDrop(z.x, z.y);
  }

  /** THE FALLEN PUT DOWN (2026-09-24): the pack is recovered — said once,
   *  and paid its points on top of the walker's own */
  private fallenDown(z: Zombie): void {
    this.stats.fallen = 1;
    this.award(CONFIG.stash.fallen.score);
    this.emit('fallen', z.x, z.y, 0, 0, z.id, 1);
  }

  // ── drops & modifiers ───────────────────────────────────────────────────

  private rollDrop(x: number, y: number): void {
    // THE FLOOR, and it is checked BEFORE the roll: a kill inside the window
    // must not spend a number, or the sequence a board plays would depend on
    // how many drops were refused and the same seed would diverge from the
    // same input log. It gates the roll alone — a find carried out of the
    // last board still falls at the opening (`dropAt`).
    if (this.tick < this.dropReadyAt) return;
    if (this.rng.next() >= this.dropChance) return;
    this.dropReadyAt = this.tick + this.dropFloorTicks;
    const w = CONFIG.drops.weights;
    const total = w.multi + w.pierce + w.blast;
    let pick = this.rng.next() * total;
    let kind: DropKind = 'blast';
    if ((pick -= w.multi) < 0) kind = 'multi';
    else if ((pick -= w.pierce) < 0) kind = 'pierce';
    this.dropAt(kind, x, y);
  }

  /** Put a drop in the air. The one way anything falls — a kill's roll and a
   *  drop carried out of a find both come through here. */
  private dropAt(kind: DropKind, x: number, y: number): void {
    for (const d of this.drops) {
      if (d.alive) continue;
      d.alive = true;
      d.kind = kind;
      d.x = x;
      // a drop from a body still up the corridor would fall for ten seconds;
      // it enters play at the ceiling like everything else
      d.y = d.py = Math.min(y, this.H - CONFIG.drops.r);
      this.emit('drop', d.x, d.y, 0, 0, d.id, DROP_KINDS.indexOf(kind));
      return;
    }
    // all 8 slots falling at once — drop it; bounded pool, not a queue
  }

  private updateDrops(): void {
    const r = CONFIG.drops.r;
    for (const d of this.drops) {
      if (!d.alive) continue;
      d.y -= CONFIG.drops.fallSpeed * this.dt;
      if (circleOverlapsAABB(d.x, d.y, r, this.box.x0, this.box.y0, this.box.x1, this.box.y1)) {
        d.alive = false;
        this.applyDrop(d.kind, d.x, d.y);
      } else if (d.y < -0.5) {
        d.alive = false;
      }
    }
  }

  private applyDrop(kind: DropKind, x: number, y: number): void {
    this.stats.drops[kind]++;
    this.emit('catch', x, y, 0, 0, 0, DROP_KINDS.indexOf(kind));
    if (kind === 'pierce') {
      this.grantPierce(this.pierceTicks);
    } else if (kind === 'blast') {
      this.mods.blast = Math.min(this.mods.blast + 1, CONFIG.drops.blastMax);
    } else {
      this.multiBall();
    }
  }

  /** THE POOL IS SLOTS, NOT A LIST, and the sources have to be taken before
   *  the first one is spawned — a ball made by this split must never be split
   *  by it, or one drop would fill the pool on its own.
   *
   *  It read `for (let i = 0; i < aliveBalls(); i++) balls[i]` until
   *  2026-09-20, which is a COUNT used as an INDEX BOUND. Live balls are not
   *  packed at the front: `serve` and `freeBall` take the first FREE slot and
   *  a ball is lost from wherever it happened to be, so after a split whose
   *  low balls go down first the survivor sits above that bound — and the
   *  split then walked dead slots and spawned NOTHING. Reported from play as
   *  "multi works for a while and then stops": it comes back the moment a
   *  fresh serve puts a ball in slot 0 again, which is what made it look
   *  intermittent rather than broken. Its milder half is worse to spot — with
   *  slot 0 dead and 1 and 2 alive the bound covered one of the two, so the
   *  drop paid half. */
  private multiBall(): void {
    // a ball still on the paddle goes up first, so the split has a direction
    if (this.attachedBall()) this.launch();
    const split = CONFIG.drops.multiSplit;
    let n = 0;
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      if (b.alive && !b.attached) this.splitSrc[n++] = i;
    }
    let spawned = 0;
    let full = false;
    for (let j = 0; j < n && !full; j++) {
      const src = this.balls[this.splitSrc[j]];
      for (let k = 1; k <= CONFIG.drops.multiCount; k++) {
        const nb = this.freeBall();
        // the pool is the cap on a split, and stopping at it is not a reason
        // to skip the phase below — those already spawned are in flight
        if (!nb) { full = true; break; }
        const a = (k % 2 === 0 ? -1 : 1) * split * Math.ceil(k / 2);
        const c = dcos(a);
        const s = dsin(a);
        nb.alive = true;
        nb.attached = false;
        nb.kind = src.kind; // a split is the same ball, twice
        nb.x = nb.px = src.x;
        nb.y = nb.py = src.y;
        nb.vx = src.vx * c - src.vy * s;
        nb.vy = src.vx * s + src.vy * c;
        // a child's flight is its own: it starts uncharged
        nb.charge = 0;
        this.minVertical(nb);
        spawned++;
      }
    }
    if (spawned && this.phase === 'ready') this.phase = 'playing';
  }

  private updateModifiers(): void {
    if (this.mods.pierceUntil > 0 && this.tick === this.mods.pierceUntil) this.emit('pierceEnd', 0, 0);
    // an active's charges come back one at a time on the row's clock
    const a = this.active;
    if (a.max > 0 && a.charges < a.max && a.nextAt >= 0 && this.tick >= a.nextAt) {
      a.charges++;
      a.nextAt = a.charges < a.max ? this.tick + a.rechargeTicks : -1;
    }
  }

  /** POINTS, THROUGH ONE DOOR. Every score in the sim comes through here so
   *  the hard road's multiplier cannot be forgotten at a fifth site, and so
   *  the score stays a whole number wherever it is read. */
  private award(points: number): void {
    this.score += Math.round(points * this.scoreMult);
  }

  // ── outcome ─────────────────────────────────────────────────────────────

  private resolveOutcome(): void {
    if (this.phase !== 'ready' && this.phase !== 'playing') return;
    // a fed board is never cleared: the queue is only ever empty for a
    // tick, and the next wave is already asked for
    if (this.feed) return;
    if (this.remaining() > 0) return;
    this.stars = this.stats.livesLost === 0 ? (this.stats.breaches === 0 ? 3 : 2) : 1;
    this.award(CONFIG.score.clearBonus + this.lives * CONFIG.score.lifeBonus);
    this.phase = 'cleared';
    this.emit('cleared', 0, 0, 0, 0, 0, this.stars);
  }

  // ── events ──────────────────────────────────────────────────────────────

  private emit(kind: EventKind, x: number, y: number, nx = 0, ny = 0, id = 0, value = 0): void {
    if (this.eventCount >= this.events.length) return; // bounded; a flood drops the tail
    const e = this.events[this.eventCount++];
    e.kind = kind;
    e.x = x;
    e.y = y;
    e.nx = nx;
    e.ny = ny;
    e.id = id;
    e.value = value;
  }
}
