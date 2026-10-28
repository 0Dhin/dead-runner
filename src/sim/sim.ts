// The game. Headless, fixed-step, allocation-free after construction, and
// deterministic from (seed, input log). Never imports three; render/ reads
// these fields and nothing writes back. No `Math` trig — `exact.ts`. New
// replay state is folded into `hashSim`; a change in how it plays bumps
// `SIM_VERSION`.
//
// The horde moves as individuals, with no formation. A body WALKS IN at its
// own pace, HOLDS at its own line in the crowd, PRESSES on (its own roll, or
// a clock that keeps the board from stalling) and COMMITS within reach of the
// line. See docs/systems/sim.md.

import { BALL_KINDS, CONFIG, ZOMBIE_TYPES, type BallKind, type DropKind, type EncounterDef, type PaddleKind, type RoleKind, type RunMods, type WaveDef, type ZombieType } from '../config.ts';
import { clamp } from '../math.ts';
import { Prng } from './prng.ts';
import { dcos, dhypot, dsin, powi, snapTarget } from './exact.ts';
import { NUDGE, floorVertical, launchVelocity, reflect, seatX, seatY, type Throw } from './throw.ts';
import { Grid } from './grid.ts';
import {
  circleOverlapsAABB, sweepCircleAABB, sweepCircleWalls, sweepPointCircle, type Hit,
} from './collision.ts';
import type { Ball, Corpse, Drop, EventKind, Ledger, Phase, SimEvent, SimInput, Zombie } from './types.ts';

const DROP_KINDS: DropKind[] = ['multi', 'pierce', 'blast'];
const EVENT_POOL = 64;
/** Irrational stride for spreading a group across its entry band: consecutive
 *  bodies of one wave never walk in next to each other. */
const GOLDEN = 0.618033988749895;
/** the body types by index, for the queue's byte per entry */
const TYPES: ZombieType[] = ['walker', 'runner', 'brute', 'warden'];
const TYPE_INDEX: Record<ZombieType, number> = { walker: 0, runner: 1, brute: 2, warden: 3 };
/** how far past the wall a fallen body lies — beyond the lip, on what is below */
const FALL_OUT = 1.8;

export interface Modifiers {
  /** ticks of pierce armed and waiting: a window opens at the first body the
   *  ball touches (`grantPierce`) */
  pierceArmed: number;
  /** the tick an open window runs out; 0 is not running */
  pierceUntil: number;
  blast: number;
}

/** This board's tally, cleared every time one opens; the night's totals are
 *  the run's (`Run.totals`). */
export interface Stats {
  kills: number;
  killsBy: Record<ZombieType, number>;
  hits: number;
  breaches: number;
  ballsLost: number;
  livesLost: number;
  /** drops caught, by kind */
  drops: Record<DropKind, number>;
  /** the tick the board opened at, so elapsed is a subtraction */
  startedAt: number;
  /** saves off the shield's edge (the Keeper's dive) */
  dives: number;
  /** bashes that shoved something off the shield (the Brawler's) */
  bashes: number;
  /** bodies over the edge; counted in `kills` too */
  falls: number;
  /** balls lost through a gap open from the first tick: they cost the rally,
   *  not a life, so they are not in `ballsLost` */
  overEdge: number;
  /** the fallen on this board: 0 not met, 1 put down, 2 through the line */
  fallen: number;
  /** the same tally by the ball it fell to: the ball in play, or for a
   *  fire's kill the ball that lit it; `played` 1 once it has been served */
  byBall: Record<BallKind, BallTally>;
}

export interface BallTally {
  played: number;
  kills: number;
  hits: number;
  breaches: number;
  ballsLost: number;
  points: number;
}

/** The next kind after `k` in the table's order, and round again, that the
 *  bag still holds; `orStandard`: the Standard is one of them (a switch),
 *  else it is only what is left once the bag is empty (a loss). The sim's
 *  rule, and `npm run economy`'s. */
export function nextInBag(carried: Record<BallKind, number>, k: BallKind, orStandard: boolean): BallKind {
  const n = BALL_KINDS.length;
  const at = BALL_KINDS.indexOf(k);
  for (let d = 1; d <= n; d++) {
    const c = BALL_KINDS[(at + d) % n];
    if (c === 'standard' ? orStandard : carried[c] > 0) return c;
  }
  return 'standard';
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
  /** the perks' numbers (`RunMods`), applied at `startBoard` and nowhere else */
  maxShield = CONFIG.breach.shield;
  dropChance = CONFIG.drops.chance;
  /** the tick a kill's roll may next drop something (`CONFIG.drops.floor`);
   *  replay state */
  dropReadyAt = 0;
  private readonly dropFloorTicks = Math.round(CONFIG.drops.floor * CONFIG.sim.hz);
  /** the board being played; the run chooses it. The calibration default lets
   *  a test make a Sim without a night */
  encounter: EncounterDef = CONFIG.run.calibration[0];
  /** stars earned by clearing it */
  stars = 0;
  /** every point this board scores is times this (`EncounterDef.scoreMult`) */
  scoreMult = 1;
  /** 0..1 — how close the nearest body is to breaching. Drives the line's
   *  glow and the lamp; 1 the moment anything commits. */
  threat = 0;
  /** the rally: clean catches in a row, reset by a lost ball, a lost life or
   *  a fresh board. Here so the HUD and the music read one number (and the
   *  Gate's width reads it); replay state */
  streak = 0;
  /** bodies put down since the last catch or serve — a multi-kill
   *  (`SCORE.combo`); fire, an arc and a blast count */
  flightKills = 0;

  rng = new Prng(0);
  /** a copy of `rng` for `throws`, so reading a serve's spread spends nothing */
  private readonly peek = new Prng(0);

  /** the ball in play: what `serve` hands out (`Ledger.ball`, then a loss's
   *  or a switch's, `useBall`) */
  ballKind: BallKind = 'standard';
  /** The ball in play's numbers, copied by `useBall`; nothing below looks a
   *  row up. Every ball in play is the same row, so there is one set. A zero
   *  or false field is a row without that verb, and its pass is skipped. */
  readonly ball = {
    speed: CONFIG.balls.standard.speed, cap: CONFIG.balls.standard.cap,
    knock: CONFIG.balls.standard.knock, gain: CONFIG.balls.standard.gain,
    chillTicks: 0, chillBurst: 0, plough: false,
    // the hit by kind (`BallDef.vs`)
    vs: { walker: 1, runner: 1, brute: 1 } as Record<ZombieType, number>,
    // it sets what it hits alight, by `fire`'s numbers
    ignites: false,
    arcHops: 0, arcReach: 0, arcDamage: 0, arcJolt: 1,
    // a hop's hit by kind (`BallDef.arc.vs`), the arc's `damage` where unnamed
    arcVs: { walker: 0, runner: 0, brute: 0 } as Record<ZombieType, number>,
    pullReach: 0, pullRate: 0,
    chargePer: 0, chargeMax: 0,
    rift: false,
  };
  /** The fire's numbers and a chilled body's pace: those of the last ball in
   *  play that burns or chills, kept when a switch puts in one that does not,
   *  so what is alight burns on and what is slowed stays slow. */
  readonly fire = { ticks: 0, dps: 0, reach: 0, every: 0, chance: 0, decay: 0, min: 0, cap: 0, panic: 1 };
  chillPace = 1;
  /** the ball whose fire it is: a fire's kill is its (`Stats.byBall`) */
  private fireKind: BallKind = 'standard';
  /** The balls the bearer brought and still has, by kind (`Ledger.bag`),
   *  and the mods each plays under: a rally lost spends the ball
   *  in play, and a waiting ball may be switched. No bag (a siege, a board
   *  the Relief holds, a bare sim): the one ball is the board's, never spent. */
  readonly carried = {} as Record<BallKind, number>;
  private bagMods: Partial<Record<BallKind, RunMods>> | null = null;
  /** the switch is taken on the tap, not while it is held; replay state */
  swapHeld = false;
  /** the shield row, copied onto `paddle` at the opening */
  paddleKind: PaddleKind = 'cordon';
  /** the bearer's role; its verb is copied onto `verb`. Who they are,
   *  and who drives, are never here */
  role: RoleKind = 'sentry';
  /** the role's verb (`RoleVerb`), copied. The dive: how far past an end of
   *  the box a ball may be saved, how fast the shield must move toward it,
   *  and the ticks down after (`reach` 0 is a role without one). The bash:
   *  the ticks it waits, its shove and its stagger (`bashTicks` 0 is none) */
  readonly verb = { reach: 0, speed: 0, downTicks: 0, bashTicks: 0, bashForce: 0, bashStagger: 0 };
  /** the tick the bearer is down until after a dive — the paddle frozen and
   *  blocking nothing; −1 standing */
  diveUntil = -1;
  /** the tick the next bash is ready at; −1 ready from the board's opening,
   *  so the first body to lean is the first shoved */
  bashAt = -1;

  /** The paddle: where it is, and this board's copy of its row, written once
   *  by `startBoard`. */
  readonly paddle = {
    x: CONFIG.arena.w / 2, px: CONFIG.arena.w / 2, y: CONFIG.paddle.y, vx: 0,
    w: CONFIG.paddles.cordon.w, h: CONFIG.paddles.cordon.h,
    maxAngle: CONFIG.paddles.cordon.maxAngle, gain: CONFIG.paddles.cordon.gain,
    slide: CONFIG.paddles.cordon.slide, contact: CONFIG.paddles.cordon.contact, sticky: CONFIG.paddles.cordon.sticky,
    // the full width a gate opens to and how (`unfoldAt` 0 never moves);
    // the open middle of a frame (`hole` 0 is a whole bar)
    w0: CONFIG.paddles.cordon.w, unfoldFrom: 1, unfoldAt: 0, unfoldRate: 0, hole: 0,
    // the horde's pull toward it (`lure`), a moving catch's bend
    // (`english`), and the fraction of the ball's top speed a catch never
    // sends it over (`ceiling`)
    lure: 0, englishPer: CONFIG.paddle.english.per, englishMax: CONFIG.paddle.english.max, ceiling: 1,
    // `PaddleDef.weight`: top speed, and seconds to reach it (0: no lag)
    top: CONFIG.paddle.maxSpeed, lag: 0,
    /** u/s: the bar's travel over the last `PADDLE.swing.ticks`, what a
     *  catch and a dive read of the thumb (`vx` is one tick's, and flickers
     *  with the screen's rate) */
    swing: 0,
    /** where the bar stood each of the last `swing.ticks` ticks, oldest first */
    trail: new Float64Array(CONFIG.paddle.swing.ticks).fill(CONFIG.arena.w / 2),
  };
  /** the row's active (`PaddleDef.active`): charges a tap spends while a
   *  ball is in flight, and their recharge. `max` 0 is a row without one */
  readonly active = { max: 0, charges: 0, radius: 0, force: 0, staggerTicks: 0, rechargeTicks: 0, nextAt: -1 };
  readonly balls: Ball[] = [];
  readonly zombies: Zombie[] = [];
  /** slots 0..zombieCount−1 belong to this encounter (pending or alive) */
  zombieCount = 0;
  /** How many bodies the board schedules in all. Past the live pool they
   *  queue, and a freed slot is re-armed with the next in line: the pool caps
   *  the crowd, never the board. `order` is every entry by the tick it walks
   *  on; `qHead` the next one waiting. */
  total = 0;
  private readonly qType = new Uint8Array(CONFIG.board.maxTotal);
  private readonly qN = new Int32Array(CONFIG.board.maxTotal);
  private readonly qEnter = new Int32Array(CONFIG.board.maxTotal);
  private readonly qLo = new Float32Array(CONFIG.board.maxTotal);
  private readonly qHi = new Float32Array(CONFIG.board.maxTotal);
  private readonly qU = new Float32Array(CONFIG.board.maxTotal);
  /** each entry's siege wave (0 on any other board) */
  private readonly qWave = new Int32Array(CONFIG.board.maxTotal);
  /** 1 for the entry that is the fallen (`WaveDef.fallen`) */
  private readonly qFallen = new Uint8Array(CONFIG.board.maxTotal);
  private readonly order = new Int32Array(CONFIG.board.maxTotal);
  /** scratch for sorting one appended wave by the tick it walks on */
  private readonly qSort = new Int32Array(CONFIG.board.maxTotal);
  private qHead = 0;
  private qSeed = 0;
  /** A siege: the queue is a ring (`total` and `qHead` count for ever, the
   *  arrays above are indexed modulo `board.maxTotal`), fed a wave at a time
   *  by `feed` whenever fewer than `siege.feedAt` wait, and never cleared.
   *  `wave` is the last wave fed; `waveOn` the one walking on, which is when
   *  it is announced, the shield relit at a rest and the multiplier climbed. */
  private feed: ((wave: number) => WaveDef[]) | null = null;
  wave = 0;
  waveOn = -1;
  /** the tick the last body appended walks on: a fed wave's clock starts
   *  there, not now, so waves chain end to end and never stack */
  private lastEnter = 0;
  /** the board's own multiplier (`EncounterDef.scoreMult`), which a siege's
   *  climb multiplies again wave by wave */
  private baseMult = 1;
  readonly drops: Drop[] = [];
  readonly corpses: Corpse[] = [];
  private corpseHead = 0;
  readonly mods: Modifiers = { pierceArmed: 0, pierceUntil: 0, blast: 0 };
  readonly stats: Stats = {
    kills: 0, killsBy: { walker: 0, runner: 0, brute: 0, warden: 0 }, hits: 0, breaches: 0, ballsLost: 0, livesLost: 0,
    drops: { multi: 0, pierce: 0, blast: 0 }, startedAt: 0, dives: 0, bashes: 0, falls: 0, overEdge: 0, fallen: 0,
    byBall: {} as Record<BallKind, BallTally>,
  };

  /** The board's hazards, copied into fixed slots by `startBoard`: blocks
   *  are circles the ball rebounds off and the horde flows around, bars are
   *  boxes with the paddle's slide rule, the gap a stretch of wall the ball
   *  leaves through. */
  readonly hzBlocks = Array.from({ length: CONFIG.board.hazard.maxBlocks }, () => ({ x: 0, y: 0, r: 0, alarm: false }));
  hzBlockN = 0;
  /** the wreck's alarm (`board.hazard.alarm`): where it sounds from, whether
   *  the board has one, when it stops and when it may go again */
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
  /** planks left on the gap: it opens boarded (`hazard.gapHits`), each ball
   *  hit inside the span knocks one down, and at 0 the ball leaves through it.
   *  The renderer draws the planks off this */
  gapHp = 0;
  /** the gap was open from the first tick (a place's drop): a ball through
   *  it costs the rally, not a life */
  gapFree = false;
  /** the trip (`EncounterDef.trip`): the stretch a body goes over while the
   *  ball rebounds, on the gap's side or the side(s) it names. 0..0 is none */
  tripFrom = 0;
  tripTo = 0;
  private tripL = false;
  private tripR = false;

  readonly events: SimEvent[] = [];
  eventCount = 0;

  private respawnAt = -1;
  private readonly grid: Grid;
  private readonly cand = new Int32Array(CONFIG.pools.zombies);
  /** which slots a multi-ball is splitting, taken before it spawns anything */
  private readonly splitSrc = new Int32Array(CONFIG.ball.maxBalls);
  private readonly hitThisStep = new Int32Array(CONFIG.sim.maxContactsPerStep);
  private hitCount = 0;
  /** the bodies one arc has landed on, so a chain never doubles back —
   *  sized to the longest chain any row could ask for */
  private readonly arcChain = new Int32Array(16);
  private readonly hit: Hit = { t: 0, nx: 0, ny: 0 };
  /** a single sweep's, inside the shared sweeps, kept apart from the best so far */
  private readonly probe: Hit = { t: 0, nx: 0, ny: 0 };
  /** The paddle as a box, recomputed once a tick after it moves, so the
   *  ball's sweep, the horde's blocking and the drop catch see the same box. */
  private readonly box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private readonly maxZombieR: number;

  // ticks, converted once
  private readonly respawnTicks = Math.round(CONFIG.ball.respawn * CONFIG.sim.hz);
  private readonly pierceTicks = Math.round(CONFIG.drops.pierceTime * CONFIG.sim.hz);
  /** a piercing ball can't hurt the same body twice within this window */
  private readonly pierceGuardTicks = Math.round(0.15 * CONFIG.sim.hz);
  private readonly commitTicks = Math.round(CONFIG.breach.commitWindup * CONFIG.sim.hz);
  private readonly graceTicks = Math.round(CONFIG.spawn.grace * CONFIG.sim.hz);
  /** a freed slot waits this long before its next body may walk on, so the
   *  corpse it left is drawn once first (the puppets carry the pose across) */
  private readonly rearmTicks = Math.round(0.1 * CONFIG.sim.hz);
  private readonly nearCooldownTicks = Math.round(CONFIG.horde.nearCooldown * CONFIG.sim.hz);
  private readonly alarmTicks = Math.round(CONFIG.board.hazard.alarm.seconds * CONFIG.sim.hz);
  private readonly alarmCoolTicks = Math.round(CONFIG.board.hazard.alarm.cooldown * CONFIG.sim.hz);

  constructor(seed: number, board: EncounterDef = CONFIG.run.calibration[0], ledger?: Ledger) {
    this.seed = seed >>> 0;
    for (const k of BALL_KINDS) this.stats.byBall[k] = { played: 0, kills: 0, hits: 0, breaches: 0, ballsLost: 0, points: 0 };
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
        lastHitBy: -1, lastHitTick: -1, guard: 0, contact: 0, wave: 0, rng: new Prng(i + 1),
      });
    }
    for (let i = 0; i < CONFIG.pools.drops; i++) this.drops.push({ id: i, alive: false, kind: 'multi', x: 0, y: 0, py: 0 });
    for (let i = 0; i < CONFIG.pools.corpses; i++) this.corpses.push({ used: false, type: 'walker', id: -1, x: 0, y: 0, dx: 0, dy: 1, tick: 0, gen: 0, fell: false, burned: false, taken: false });
    for (const k of BALL_KINDS) this.carried[k] = 0;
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
   * Open a board on what the run carries in; without a ledger it opens on a
   * fresh sheet. Which board follows which is the night's business.
   */
  startBoard(enc: EncounterDef, ledger?: Ledger): void {
    const m = ledger?.mods;
    this.encounter = enc;
    this.lives = ledger ? ledger.lives : CONFIG.run.lives;
    this.score = ledger ? ledger.score : 0;
    // capped by the row's own pips (`PaddleDef.pips`: bare hands carry none)
    const rowPips = CONFIG.paddles[ledger?.paddle ?? this.paddleKind].pips;
    this.maxShield = Math.min(rowPips ?? Infinity, m ? Math.round(m.shield) : CONFIG.breach.shield);
    this.shield = Math.min(this.maxShield, ledger ? ledger.shield : CONFIG.breach.shield);
    if (ledger?.ball) this.ballKind = ledger.ball;
    if (ledger?.paddle) this.paddleKind = ledger.paddle;
    if (ledger?.role) this.role = ledger.role;
    // the role's one verb, copied: its numbers, or none. The Relief's and
    // the Scout's are played off the sim (`VERBS`)
    const verb = CONFIG.roles[this.role].verb;
    const dive = verb?.kind === 'dive' ? verb : null;
    const bash = verb?.kind === 'bash' ? verb : null;
    const sv = this.verb;
    sv.reach = dive ? dive.reach : 0;
    sv.speed = dive ? dive.speed : 0;
    sv.downTicks = dive ? Math.round(dive.down * CONFIG.sim.hz) : 0;
    sv.bashTicks = bash ? Math.max(1, Math.round(bash.every * CONFIG.sim.hz)) : 0;
    sv.bashForce = bash ? bash.force : 0;
    sv.bashStagger = bash ? Math.round(bash.stagger * CONFIG.sim.hz) : 0;
    this.diveUntil = -1;
    this.bashAt = -1;
    // the bag, and the ball in play: the opening's, a loss's, a switch's
    const bag = ledger?.bag;
    this.bagMods = bag ? bag.mods : null;
    for (const k of BALL_KINDS) this.carried[k] = bag ? bag.carried[k] ?? 0 : 0;
    this.swapHeld = false;
    if (bag && this.ballKind !== 'standard' && this.carried[this.ballKind] <= 0) this.ballKind = 'standard';
    this.fire.ticks = 0;
    this.chillPace = 1;
    this.useBall(this.ballKind, bag ? bag.mods[this.ballKind] ?? m : m);
    // the shield row, copied; a perk's width multiplies the row's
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
    const english = row.english ?? CONFIG.paddle.english;
    p.englishPer = english.per;
    p.englishMax = english.max;
    p.ceiling = row.ceiling ?? 1;
    // the cap is over the root of the weight, because a bar that cannot cross
    // the lane in time loses balls; the lag is what the thumb feels. Measured
    // — see docs/measurements/shields.md
    p.top = CONFIG.paddle.maxSpeed / Math.sqrt(row.weight) * (m ? m.pace : 1);
    p.lag = CONFIG.paddle.lag * Math.max(0, row.weight - 1);
    p.vx = 0;
    p.h = row.h;
    p.maxAngle = row.maxAngle;
    // a mark's dials on the shield, read only by a row that has the verb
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
    // the floor opens with the board: the first kill is never held back
    this.dropReadyAt = this.tick;
    // per-encounter stream: the run seed picks the family, the encounter seed
    // keeps two encounters of one run from sharing a sequence
    this.rng = new Prng((this.seed + Math.imul(enc.seed, 0x9e3779b1)) >>> 0);

    // the hazards; a row past the caps is dropped rather than crashing a night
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
    // an open gap (a place's drop) has no planks
    this.gapHp = enc.gap && !enc.gap.open ? CONFIG.board.hazard.gapHits : 0;
    this.gapFree = !!enc.gap?.open;
    // a trip names its side or takes the gap's; with neither it is no trip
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
    for (const t of ZOMBIE_TYPES) this.stats.killsBy[t] = 0;
    this.stats.drops.multi = this.stats.drops.pierce = this.stats.drops.blast = 0;
    this.stats.dives = 0;
    this.stats.bashes = 0;
    this.stats.falls = 0;
    this.stats.overEdge = 0;
    this.stats.fallen = 0;
    for (const k of BALL_KINDS) {
      const t = this.stats.byBall[k];
      t.played = t.kills = t.hits = t.breaches = t.ballsLost = t.points = 0;
    }
    this.stats.startedAt = this.tick;
    this.stars = 0;
    this.threat = 0;
    this.streak = 0;
    this.flightKills = 0;
    this.respawnAt = -1;
    this.paddle.x = this.paddle.px = this.W / 2;
    this.paddle.vx = 0;
    this.paddle.swing = 0;
    this.paddle.trail.fill(this.paddle.x);
    this.syncBox();

    this.scheduleHorde(enc);

    this.phase = 'ready';
    this.serve();
    // a carried drop falls over the paddle rather than being applied (a
    // multi-ball at serve would launch before the player touched the screen)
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
   * Every body of these waves as entries on the queue: its type, when it walks
   * on, and where across its band. An entry's stream is seeded by its schedule
   * index (`qN`), so a board that fits the pool plays the same whatever the
   * queue does. Sorted stably by entry tick and appended behind what waits.
   * False, with nothing written, when the ring has no room for the whole wave.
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

  /** a board fed wave after wave and never cleared (a siege) */
  get endless(): boolean {
    return this.feed !== null;
  }

  /** the tick the last scheduled body walks on — replay state, for the hash */
  get scheduledTo(): number {
    return this.lastEnter;
  }

  /** The next wave, when what is still to walk on runs low. Pending slots
   *  count as well as the queue: a fed board arms a whole queue into its
   *  slots at once, so the queue alone reads empty. Skipped if the ring is
   *  full, and asked again next tick. */
  private feedNext(): void {
    if (!this.feed) return;
    let coming = this.queued();
    for (let i = 0; i < this.zombieCount; i++) if (this.zombies[i].pending) coming++;
    if (coming >= CONFIG.night.siege.feedAt) return;
    if (this.append(this.feed(this.wave + 1), this.wave + 1)) this.wave++;
  }

  /** A wave's first body walks on: the wave is announced, the multiplier
   *  climbs, and every `rest.every`th wave relights the shield. */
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

  /** Put entry `e` into slot `z`, pending. Its stream is seeded by its
   *  schedule index, so a body decides the same whichever slot it lands in. */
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
    // the fallen is tougher (`stash.fallen.hp`)
    z.fallen = this.qFallen[e] === 1;
    z.hp = z.fallen ? Math.round(def.hp * CONFIG.stash.fallen.hp) : def.hp;
    z.guard = def.guard ? def.guard.points : 0;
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

  /** Sit a ball on the paddle — the one place that decides where an attached
   *  ball is, by the seat rule a guide shares (`throw.ts`, `NUDGE` clear). */
  private stickToPaddle(b: Ball): void {
    b.x = seatX(this.paddle.x, b.hold, this.paddle.w);
    b.y = seatY(this.paddle.y, this.paddle.h, b.r);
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

  /** plus the ones still walking in and the ones queued: "N left" */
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

  /** alive and off the paddle (a sticky paddle's held ball is not in
   *  flight); the HUD's margin dims on it */
  inFlight(): boolean {
    for (const b of this.balls) if (b.alive && !b.attached) return true;
    return false;
  }

  piercing(): boolean {
    return this.tick < this.mods.pierceUntil;
  }

  /**
   * Grant a pierce window, armed rather than started: it opens at the first
   * body the ball touches (`openPierce`). First contact comes many seconds
   * after a board opens, so a window counting from the opening would expire
   * unused. A window granted while one runs extends it.
   */
  private grantPierce(ticks: number): void {
    if (ticks <= 0) return;
    if (this.piercing()) this.mods.pierceUntil += ticks;
    else this.mods.pierceArmed += ticks;
  }

  /** Open an armed window. Runs on contact before the rebound is decided, so
   *  the body that opens it is the first one it pays for. */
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
    // the Gate (`PaddleDef.unfold`): width follows the rally, moving at
    // `unfoldRate` so a lost ball folds it over ticks, never in one; a body
    // inside the box as it grows is shoved clear by `blockAtPaddle`
    const pd = this.paddle;
    if (pd.unfoldAt > 0) {
      const k = Math.min(1, this.streak / pd.unfoldAt);
      const target = pd.w0 * (pd.unfoldFrom + (1 - pd.unfoldFrom) * k);
      const step = pd.unfoldRate * this.dt;
      pd.w += clamp(target - pd.w, -step, step);
    }
    this.updatePaddle(input);
    // the switch (the HUD's ball) puts in the next ball while one waits, on the
    // press and not while held
    const swap = input.swap === true;
    if (swap && !this.swapHeld) this.swapBall();
    this.swapHeld = swap;
    // a tap serves a waiting ball; with none waiting it spends the active.
    // Never both at once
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

  /** Put a row in play: its numbers onto `ball`, and a fire's or a chill's
   *  onto `fire` and `chillPace` only when it has one. `m` is the mods it
   *  plays under, its own marks and perks in them. */
  private useBall(kind: BallKind, m: RunMods | undefined): void {
    this.ballKind = kind;
    const br = CONFIG.balls[kind];
    const bl = this.ball;
    bl.speed = br.speed;
    bl.cap = br.cap;
    // a perk's knock multiplies the row's
    bl.knock = br.knock * (m ? m.knock : 1);
    bl.gain = br.gain;
    // a perk for a row's own verb multiplies it, only on a row that has it
    bl.chillTicks = br.chill ? Math.round(br.chill.seconds * (m ? m.chill : 1) * CONFIG.sim.hz) : 0;
    bl.chillBurst = br.chill?.burst ?? 0;
    const vs = br.vs && m ? m.vs : 1;
    for (const t of ZOMBIE_TYPES) bl.vs[t] = (br.vs?.[t] ?? br.damage) * vs;
    bl.plough = br.plough === true;
    const bn = br.burn;
    bl.ignites = !!bn;
    if (bn) {
      const burn = m ? m.burn : 1;
      const f = this.fire;
      this.fireKind = kind;
      f.ticks = Math.round(bn.seconds * burn * CONFIG.sim.hz);
      f.dps = bn.dps;
      f.reach = bn.reach * burn;
      f.every = Math.max(1, Math.round(bn.every * CONFIG.sim.hz));
      f.chance = bn.chance;
      f.decay = bn.decay;
      f.min = Math.round(bn.min * CONFIG.sim.hz);
      f.cap = bn.cap;
      f.panic = bn.panic;
    }
    if (br.chill) this.chillPace = br.chill.pace;
    // arc, pull, charge, rift: a zero skips the verb's pass
    bl.arcHops = br.arc ? Math.min(br.arc.hops + (m ? m.arc : 0), this.arcChain.length - 1) : 0;
    bl.arcReach = br.arc ? br.arc.reach : 0;
    bl.arcDamage = br.arc ? br.arc.damage : 0;
    for (const t of ZOMBIE_TYPES) bl.arcVs[t] = br.arc?.vs?.[t] ?? bl.arcDamage;
    bl.arcJolt = br.arc ? br.arc.jolt : 1;
    bl.pullReach = br.pull ? br.pull.reach : 0;
    bl.pullRate = br.pull ? br.pull.rate * (m ? m.pull : 1) : 0;
    bl.chargePer = br.charge ? br.charge.per : 0;
    bl.chargeMax = br.charge ? br.charge.max * (m ? m.charge : 1) : 0;
    bl.rift = br.rift === true;
    this.dropChance = CONFIG.drops.chance * (m ? m.drops : 1) * br.drops;
  }

  /** A rally lost spends the ball in play, if it is one of the bag's; the
   *  next serve is another of its kind, else the next the bag still holds,
   *  else the Standard. */
  private spendBall(): void {
    const k = this.ballKind;
    if (!this.bagMods || k === 'standard' || this.carried[k] <= 0) return;
    this.carried[k]--;
    this.emit('spent', this.paddle.x, this.paddleTop(), 0, 0, 0, BALL_KINDS.indexOf(k));
    if (this.carried[k] === 0) {
      const next = nextInBag(this.carried, k, false);
      this.useBall(next, this.bagMods[next]);
    }
  }

  /** the board spends from a bag (`Ledger.bag`) */
  get bagged(): boolean {
    return this.bagMods !== null;
  }

  /** the bag holds a ball of its own, in play or still carried: with only the
   *  Standard there is nothing to show or switch to */
  get holdsOwn(): boolean {
    if (!this.bagMods) return false;
    if (this.ballKind !== 'standard') return true;
    for (let i = 0; i < BALL_KINDS.length; i++) if (BALL_KINDS[i] !== 'standard' && this.carried[BALL_KINDS[i]] > 0) return true;
    return false;
  }

  /** a tap now would switch the ball: a bag, the ball waiting, and another
   *  ball to switch to */
  get switchable(): boolean {
    return this.bagMods !== null && this.waits() && nextInBag(this.carried, this.ballKind, true) !== this.ballKind;
  }

  /** nothing in flight: the ball waits on the shield to be served, or is
   *  still to come. A sticky catch (`holdSpeed`) is the rally, not a serve */
  private waits(): boolean {
    let alive = 0;
    for (const b of this.balls) if (b.alive && ++alive > 1) return false;
    if (alive === 0) return true;
    const b = this.attachedBall();
    return b !== null && b.holdSpeed === 0;
  }

  /** The switch while the ball waits: the next ball the bag holds, the
   *  Standard among them, is the one served. */
  private swapBall(): void {
    if (!this.bagMods || !this.waits()) return;
    const next = nextInBag(this.carried, this.ballKind, true);
    if (next === this.ballKind) return;
    this.useBall(next, this.bagMods[next]);
    const b = this.attachedBall();
    if (b) { b.kind = next; b.charge = 0; }
    this.emit('swap', b ? b.x : this.paddle.x, b ? b.y : this.paddleTop(), 0, 0, b ? b.id : -1, BALL_KINDS.indexOf(next));
  }

  private begin(): void {
    this.paddle.px = this.paddle.x;
    for (const b of this.balls) { b.px = b.x; b.py = b.y; }
    for (let i = 0; i < this.zombieCount; i++) { const z = this.zombies[i]; z.px = z.x; z.py = z.y; }
    for (const d of this.drops) d.py = d.y;
  }

  private updatePaddle(input: SimInput): void {
    const p = this.paddle;
    // down after a dive: the shield goes nowhere, the price of the save
    if (this.tick < this.diveUntil) { p.vx = 0; this.swingOn(); this.syncBox(); return; }
    let target = p.x;
    // the drag on its grid, so what the recorder logs is what the sim took
    if (!Number.isNaN(input.target)) target = snapTarget(input.target);
    else if (input.move !== 0) target = p.x + input.move * CONFIG.paddle.keySpeed * this.dt;
    const half = p.w / 2;
    if (target < half) target = half;
    else if (target > this.W - half) target = this.W - half;
    const d = target - p.x;
    // the pace it wants: onto the target this tick, under the row's top
    let want = clamp(d / this.dt, -p.top, p.top);
    if (p.lag > 0) {
      // a heavy row accelerates and brakes at one rate, braking early enough
      // never to overshoot the thumb
      const a = p.top / p.lag;
      const dv = a * this.dt;
      // the discrete stopping distance, v²/2a plus half a tick of v; the
      // continuous rule (2ad alone) overshoots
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
    this.swingOn();
    this.syncBox();
  }

  /** The swing: this tick's place against the oldest in the trail, then the
   *  trail moves on a tick. */
  private swingOn(): void {
    const p = this.paddle;
    const t = p.trail;
    p.swing = (p.x - t[0]) / (t.length * this.dt);
    t.copyWithin(0, 1);
    t[t.length - 1] = p.x;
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
      // a held ball by the offset rule at its own pace, a fresh one within the
      // spread off the stream: the rule `throws` reads without throwing
      launchVelocity(b.hold, b.holdSpeed, this.paddle.maxAngle, this.ball.speed, CONFIG.ball.launchSpread, this.rng, b);
      // onto the paddle first: `launch` runs before `updateBalls`, so a ball
      // detaching here would leave from where the paddle was last tick
      this.stickToPaddle(b);
      b.attached = false;
      b.hold = 0;
      b.holdSpeed = 0;
      this.stats.byBall[b.kind].played = 1;
      launched = true;
      this.emit('launch', b.x, b.y, b.vx, b.vy, b.id);
    }
    if (launched && this.phase === 'ready') this.phase = 'playing';
    return launched;
  }

  /**
   * What a tap would throw now, without throwing it: each waiting ball in
   * `launch`'s order and by its rule, a fresh serve's spread drawn from a copy
   * of the stream at the very place `launch` would draw it. Into `out`, one
   * record a ball slot; returns how many wait. Reads the sim, never writes it.
   */
  throws(out: readonly Throw[]): number {
    this.peek.reseed(this.rng.state());
    let n = 0;
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      if (!b.alive || !b.attached) continue;
      const t = out[n++];
      t.id = b.id;
      t.hold = b.hold;
      launchVelocity(b.hold, b.holdSpeed, this.paddle.maxAngle, this.ball.speed, CONFIG.ball.launchSpread, this.peek, t);
    }
    return n;
  }

  /**
   * The active: every live body within reach of the bar's top edge is shoved
   * up the lane and staggered through a hit's knockback channel, so it is
   * bounded by `knockMax`. No damage and no score.
   */
  private pulse(): void {
    const a = this.active;
    if (a.max === 0 || a.charges === 0) return;
    a.charges--;
    if (a.nextAt < 0) a.nextAt = this.tick + a.rechargeTicks;
    const p = this.paddle;
    const cy = this.paddleTop();
    this.emit('pulse', p.x, cy, 0, 1, 0, a.charges);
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
      this.shove(z, dx, dy, a.force, a.staggerTicks);
    }
  }

  /** A body shoved along (dx, dy) through a hit's knockback channel, bounded
   *  by `knockMax` so never a throw, staggered and stopped walking on; a
   *  hit's own event says it, for the flinch. Nothing is hurt. */
  private shove(z: Zombie, dx: number, dy: number, force: number, staggerTicks: number): void {
    const max = CONFIG.horde.knockMax;
    z.kx = clamp(z.kx + dx * force, -max, max);
    z.ky = clamp(z.ky + dy * force, -max, max);
    z.staggerUntil = this.tick + staggerTicks;
    if (z.vy > 0) z.vy = 0;
    this.emit('hit', z.x, z.y, dx, dy, z.id, z.hp);
  }

  // ── the horde ───────────────────────────────────────────────────────────

  private spawnDue(): void {
    this.feedNext();
    const CAP = CONFIG.board.maxTotal;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      // a freed slot takes the next in the queue, at its scheduled tick or a
      // breath from now if that has passed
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
   * What a body does next: stand or walk, and where to drift. Its own
   * generator and clock, so two bodies side by side never decide together.
   */
  private decide(z: Zombie): void {
    const def = z.def;
    const r = z.rng;
    z.paused = r.next() < def.idleFrac;
    z.nextDecide = this.tick + Math.round(r.range(def.decideMin, def.decideMax) * CONFIG.sim.hz);
    // near its own lane, pulled a little toward the paddle: intent, not
    // pathfinding. The Beacon's `lure` adds to the type's `track`
    const wander = z.lane + r.range(-def.spread, def.spread);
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
      // chilled: the row's pace on everything forward, a committed run too
      const chill = this.tick < z.chillUntil ? this.chillPace : 1;
      // alight: it panics — the panic pace forward, and it never stands or
      // holds. Chilled and alight multiply
      const alight = this.tick < z.burnUntil;
      const pace = alight ? this.fire.panic * chill : chill;

      if (!stunned && this.tick >= z.nextDecide) this.decide(z);
      if (alight) { z.paused = false; z.pressing = true; }

      // hold: it has reached its place in the crowd. The clock that starts
      // here guarantees the board cannot stall
      if (!z.pressing && z.holdUntil < 0 && z.y <= z.holdY) {
        z.holdUntil = this.tick + Math.round(def.holdSeconds * CONFIG.sim.hz);
      }
      if (!z.pressing && z.holdUntil >= 0 && this.tick >= z.holdUntil) z.pressing = true;
      const holding = !z.pressing && z.holdUntil >= 0;

      // commit: close enough to the line to gather, then drive across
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
   * Bodies are solid to each other: an overlap is resolved a fraction a tick
   * (so a crowd settles rather than pops) and split by mass, which is what
   * makes a brute a moving wall. Pairs in id order keep it deterministic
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
   * A body out of a box — the one rule the paddle and a hazard bar share:
   * the broad reject, the nearest-face escape for a centre inside, and the
   * push out from the nearest point for a centre outside. False when the body
   * was not touching.
   *
   * `keepClear` is the paddle's: it moves, so a body it shoves must never be
   * parked where it does not fit, or the board can deadlock
   * (`offPaddleAlongLane`). A bar does not move, and clamping is enough.
   */
  private outOfBox(z: Zombie, box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }, keepClear: boolean): boolean {
    // the box whole, not four doubles: this is too big to inline, and four
    // loose doubles would be four boxed numbers a call
    const { x0, y0, x1, y1 } = box;
    // broad reject before the arithmetic: most of the horde is nowhere near
    if (z.y - z.r > y1 || z.y + z.r < y0 || z.x - z.r > x1 || z.x + z.r < x0) return false;

    if (z.x > x0 && z.x < x1 && z.y > y0 && z.y < y1) {
      // centre inside: no direction to push along, so leave by the nearest face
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

  /**
   * The hazards are solid to the horde and never yield. A block pushes
   * radially and crowd pressure streams a rank around it. A bar carries the
   * paddle's slide rule toward the end with room (a bar touches at most one
   * wall, so that end exists) — or bodies balance on it for ever.
   */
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
        // slide toward the end with room, and move both `tx` and `lane` past
        // it: the slide alone stalemates against a body's own drift, and `tx`
        // alone is undone by the next decide, which samples around `lane`.
        // The 0.1 margin is on purpose: the push parks a held body at exactly
        // bar.y1 + z.r, which a strict bound would leave outside this branch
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
   * The paddle is solid to the horde, and the push is one-way: the paddle
   * never yields. Runs after `separate` (which can shove a body through it)
   * and before `breachCheck` (so a held body cannot also breach).
   *
   * A paddle that hurts (`PaddleDef.contact`) spends its damage here, a whole
   * point at a time through `damage()`, never per tick.
   */
  private blockAtPaddle(): void {
    // a bearer down after a dive blocks nobody: the price of the save
    if (this.tick < this.diveUntil) return;
    const p = this.paddle;
    const { x0, x1 } = this.box;
    const owed = p.contact * this.dt;
    // the Brawler's bash, when it is ready: every body leaning this tick
    const bashing = this.verb.bashTicks > 0 && this.tick >= this.bashAt;
    let bashed = 0;
    for (let i = 0; i < this.zombieCount; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      if (!this.outOfBox(z, this.box, true)) continue;
      if (bashing) { this.bash(z); bashed++; }
      // slide along it (`PaddleDef.slide`, never zero) toward the end with
      // room, not the nearer one: with the paddle in a corner the nearer end
      // is the wall, and a body pinned there deadlocks the board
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
    if (bashed > 0) {
      this.bashAt = this.tick + this.verb.bashTicks;
      this.stats.bashes++;
      this.emit('bash', p.x, this.paddleTop(), 0, 1, 0, bashed);
    }
  }

  /** One body shoved off the shield by the bash, straight up the lane. No
   *  damage and no score. */
  private bash(z: Zombie): void {
    this.shove(z, 0, 1, this.verb.bashForce, this.verb.bashStagger);
  }

  /** is the wall open at this y — a gap with no planks left, or a drop */
  private wallOpen(y: number): boolean {
    return this.gapWall >= 0 && this.gapHp === 0 && y > this.gapFrom && y < this.gapTo;
  }

  /** is a side (0 left, 1 right) open to a body at this y: the gap on that
   *  side, or the trip along it */
  private bodyOpen(side: number, y: number): boolean {
    if (this.gapWall === side && this.wallOpen(y)) return true;
    return (side === 0 ? this.tripL : this.tripR) && y > this.tripFrom && y < this.tripTo;
  }

  private clampX(z: Zombie): void {
    if (z.x < z.r) {
      // where the edge is open a body may hang over the lip, and its centre
      // crossing it is a fall. Only a shove or the crowd takes it there
      if (this.bodyOpen(0, z.y)) { if (z.x < 0) this.fall(z, -1); return; }
      z.x = z.r; if (z.vx < 0) z.vx = 0;
    } else if (z.x > this.W - z.r) {
      if (this.bodyOpen(1, z.y)) { if (z.x > this.W) this.fall(z, 1); return; }
      z.x = this.W - z.r; if (z.vx > 0) z.vx = 0;
    }
  }

  /** Over the edge: put down, its corpse past the wall (`Corpse.fell`),
   *  paying `hazard.fallScore` of its score. */
  private fall(z: Zombie, side: number): void {
    z.alive = false;
    // over the edge is down: the fallen's pack comes back all the same
    if (z.fallen) this.fallenDown(z);
    this.stats.kills++;
    this.stats.killsBy[z.type]++;
    this.stats.byBall[this.ballKind].kills++;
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

  /** Would this x survive `clampX`? A sideways push-out past a wall would be
   *  clamped straight back inside the paddle, pinning the body there.
   *
   *  It is the exact inverse of `clampX`'s branches, not a plain `[r, W - r]`
   *  test: where a wall is open the body may go over the lip, and shoving it
   *  off is that place's rule. */
  private fitsX(x: number, z: Zombie): boolean {
    if (x < z.r - 1e-6) return this.bodyOpen(0, z.y);
    if (x > this.W - z.r + 1e-6) return this.bodyOpen(1, z.y);
    return true;
  }

  /** When it does not fit, the body leaves by a face that exists: up the lane
   *  if in front of the bar, down if past it (then it breaches on its own
   *  terms, which is why that case keeps `vy`). Chosen by side, not nearest
   *  face, on purpose. */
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
    // the fallen got through, and the pack with them
    if (z.fallen) {
      this.stats.fallen = 2;
      this.emit('fallen', z.x, z.y, 0, -1, z.id, 2);
    }
    this.stats.breaches++;
    this.stats.byBall[this.ballKind].breaches++;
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
      // lost below the paddle, or out through a gap
      if (b.y < CONFIG.ball.loseY || b.x < -b.r || b.x > this.W + b.r) this.loseBall(b);
    }
  }

  /** a ball overlapping the paddle's box (or one panel of it): out along
   *  the shallowest axis. True if a sticky catch now holds it */
  private ejectFromPaddle(b: Ball, px0: number, py0: number, px1: number, py1: number): boolean {
    if (!circleOverlapsAABB(b.x, b.y, b.r, px0, py0, px1, py1)) return false;
    const dl = b.x - (px0 - b.r);
    const dr = px1 + b.r - b.x;
    const dt = py1 + b.r - b.y;
    // which axis (geometry) and whether to bounce (direction) are separate
    // questions: a `vy` test here would eject a ball resting on top sideways
    if (dt <= dl && dt <= dr) {
      b.y = py1 + b.r + NUDGE;
      // only a ball coming down has been struck; one going up is resting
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

  // ── what a ball meets: the sweeps `moveBall` runs a leg through, read too
  //    by a held ball's guide (`aim.ts`), so it is drawn by the same walls ──

  /** The walls along (mx, my) from (x, y), a ball `r` across: the boarded
   *  stretch is still a wall until its planks are gone, an open one reports
   *  nothing. True with `out` filled. */
  wallHit(x: number, y: number, mx: number, my: number, r: number, out: Hit): boolean {
    const openWall = this.gapHp > 0 ? -1 : this.gapWall;
    return sweepCircleWalls(x, y, mx, my, r, this.W, this.H, out, openWall, this.gapFrom, this.gapTo);
  }

  /** The bar, sooner than `best`: only a ball coming down (`vy` < 0) above
   *  its middle, and the Frame (`PaddleDef.hole`) as two panels, so the
   *  middle is open to the ball while bodies still lean on the whole bar.
   *  True with `out` filled. */
  paddleHit(x: number, y: number, vy: number, mx: number, my: number, r: number, best: number, out: Hit): boolean {
    const p = this.paddle;
    if (!(vy < 0 && y > p.y)) return false;
    const box = this.box;
    const pr = this.probe;
    let found = false;
    if (p.hole > 0) {
      const hl = p.x - p.hole / 2;
      const hr = p.x + p.hole / 2;
      if (sweepCircleAABB(x, y, mx, my, r, box.x0, box.y0, hl, box.y1, pr) && pr.t < best) { best = pr.t; out.t = pr.t; out.nx = pr.nx; out.ny = pr.ny; found = true; }
      if (sweepCircleAABB(x, y, mx, my, r, hr, box.y0, box.x1, box.y1, pr) && pr.t < best) { best = pr.t; out.t = pr.t; out.nx = pr.nx; out.ny = pr.ny; found = true; }
    } else if (sweepCircleAABB(x, y, mx, my, r, box.x0, box.y0, box.x1, box.y1, pr) && pr.t < best) {
      out.t = pr.t; out.nx = pr.nx; out.ny = pr.ny; found = true;
    }
    return found;
  }

  /** The board's solids, sooner than `best`: they rebound like a wall, a
   *  handful at most, so no grid. Which it struck — a block's index, or the
   *  block count plus a bar's — with `out` filled, or −1. */
  solidHit(x: number, y: number, mx: number, my: number, r: number, best: number, out: Hit): number {
    const pr = this.probe;
    let hk = -1;
    for (let k = 0; k < this.hzBlockN; k++) {
      const h = this.hzBlocks[k];
      if (sweepPointCircle(x, y, mx, my, h.x, h.y, r + h.r, pr) && pr.t < best) {
        best = pr.t; out.t = pr.t; out.nx = pr.nx; out.ny = pr.ny; hk = k;
      }
    }
    for (let k = 0; k < this.hzBarN; k++) {
      const bar = this.hzBars[k];
      if (sweepCircleAABB(x, y, mx, my, r, bar.x0, bar.y0, bar.x1, bar.y1, pr) && pr.t < best) {
        best = pr.t; out.t = pr.t; out.nx = pr.nx; out.ny = pr.ny; hk = this.hzBlockN + k;
      }
    }
    return hk;
  }

  /** a wall struck at `y`, its normal's x `nx` (> 0 the left wall), is the
   *  boarded stretch while planks are left */
  boardedAt(nx: number, y: number): boolean {
    return this.gapHp > 0 && Math.abs(nx) > 0.5 && (nx > 0 ? 0 : 1) === this.gapWall
      && y > this.gapFrom && y < this.gapTo;
  }

  /** the ball in play goes through a side wall rather than off it (`BallDef.rift`) */
  riftAt(nx: number, boarded: boolean): boolean {
    return this.ball.rift && Math.abs(nx) > 0.5 && !boarded;
  }

  /** …and comes back in at this x, off the other wall */
  riftX(nx: number, r: number): number {
    return nx > 0 ? this.W - r - NUDGE : r + NUDGE;
  }

  private moveBall(b: Ball): void {
    const p = this.paddle;
    const { x0: px0, x1: px1, y0: py0, y1: py1 } = this.box;

    // the paddle slid into a ball at its height, which a sweep cannot see.
    // With a hole (`PaddleDef.hole`) each panel is its own box, so a ball in
    // the gap is ejected from the panel it clipped
    if (p.hole > 0) {
      if (this.ejectFromPaddle(b, px0, py0, p.x - p.hole / 2, py1) || this.ejectFromPaddle(b, p.x + p.hole / 2, py0, px1, py1)) return;
    } else if (this.ejectFromPaddle(b, px0, py0, px1, py1)) return;

    // a split can bear a child inside a hazard, which a sweep cannot see:
    // push it out first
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

      // the walls, the bar, then the board's solids, each sooner than the
      // last: the sweeps a held ball's guide shares (`aim.ts`)
      if (this.wallHit(b.x, b.y, mx, my, b.r, hit)) {
        bestT = hit.t; kind = 1; nx = hit.nx; ny = hit.ny;
      }
      if (this.paddleHit(b.x, b.y, b.vy, mx, my, b.r, bestT, hit)) {
        bestT = hit.t; kind = 2; nx = hit.nx; ny = hit.ny;
      }
      const solid = this.solidHit(b.x, b.y, mx, my, b.r, bestT, hit);
      if (solid >= 0) {
        bestT = hit.t; kind = 4; nx = hit.nx; ny = hit.ny; hk = solid;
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
      // the charge is distance flown, whatever ends the leg
      b.charge += dhypot(mx, my) * bestT;
      remaining *= 1 - bestT;

      if (kind === 4) {
        // a hazard rebounds and says which one it was, for the set to answer;
        // a wreck with an alarm sets it off
        reflect(b, nx, ny);
        this.emit('hazard', b.x, b.y, nx, ny, b.id, hk);
        if (hk < this.hzBlockN && this.hzBlocks[hk].alarm) this.soundAlarm();
      } else if (kind === 1) {
        // a hit on the boarded stretch knocks a plank down
        const boarded = this.boardedAt(nx, b.y);
        // the Rift (`BallDef.rift`): a side wall is a door. Out through one,
        // in through the other at the same height and heading (`vx` kept, so
        // the next leg cannot re-enter). Planks and the ceiling still return
        // it. `px` moves too, or the renderer sweeps it across the lane
        if (this.riftAt(nx, boarded)) {
          this.emit('rift', b.x, b.y, nx, 0, b.id, 0);
          b.x = this.riftX(nx, b.r);
          b.px = b.x;
          this.emit('rift', b.x, b.y, -nx, 0, b.id, 1);
          continue;
        }
        reflect(b, nx, ny);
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
          reflect(b, nx, ny);
        }
      } else {
        const z = this.zombies[zid];
        this.hitThisStep[this.hitCount++] = z.id;
        const hx = b.x - nx * b.r;
        const hy = b.y - ny * b.r;
        this.zombieContact(b, z, hx, hy, nx, ny);
        // a body spends the charge, whatever the contact did
        b.charge = 0;
        // ask `piercing()` again: an armed window opens on this very contact
        // and must pay for it. A plough row carries on through a body it
        // put down; one it only hurt still returns it
        if (!this.piercing() && !(this.ball.plough && !z.alive)) reflect(b, nx, ny);
        // piercing: keep going; the body is now "start inside" for this ball
      }
    }

    // The dive (the role's verb, `RoleVerb`): a ball crossing the shield's top plane
    // past an end by at most `reach`, the shield swinging toward it at `speed`
    // or more (`paddle.swing`), is caught at the edge at the full angle, bent
    // by that swing, and the bearer goes down for `downTicks`. The crossing reads `py` (the tick's opening
    // position), so a ball put back on the plane cannot dive twice.
    const sv = this.verb;
    if (sv.reach > 0 && this.tick >= this.diveUntil && b.vy < 0 && !b.attached) {
      const plane = py1 + b.r;
      if (b.py > plane && b.y <= plane) {
        const t = (b.py - plane) / (b.py - b.y);
        const xc = b.px + (b.x - b.px) * t;
        const miss = xc < px0 ? px0 - xc : xc > px1 ? xc - px1 : 0;
        const side = xc < p.x ? -1 : 1;
        if (miss > 0 && miss <= sv.reach && p.swing * side >= sv.speed) {
          b.x = xc;
          b.y = plane + NUDGE;
          this.paddleBounce(b);
          this.diveUntil = this.tick + sv.downTicks;
          this.stats.dives++;
          this.emit('dive', xc, plane, side, 0, b.id, miss);
        }
      }
    }

    // against drift: the ball never leaves the walls except through an
    // open stretch
    const inGap = this.wallOpen(b.y);
    if (b.x < b.r) { if (!(inGap && this.gapWall === 0)) b.x = b.r; }
    else if (b.x > this.W - b.r) { if (!(inGap && this.gapWall === 1)) b.x = this.W - b.r; }
    if (b.y > this.H - b.r) b.y = this.H - b.r;
  }

  /**
   * A ball passing close makes a body shrink from it: a small kick through
   * the hit's knockback channel (bounded by `knockMax`, so never a dodge),
   * with a per-body cooldown so a multi-ball storm cannot flood the events.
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

  /** Where on the paddle you catch the ball is where it goes: offset −1..1
   *  to an angle from vertical, and a little more speed each catch, capped. */
  private paddleBounce(b: Ball): void {
    const p = this.paddle;
    // a clean catch: the rally grows, and the next throw starts its count
    this.streak++;
    this.flightKills = 0;
    let u = (b.x - p.x) / (p.w / 2);
    if (u < -1) u = -1;
    else if (u > 1) u = 1;
    let a = u * p.maxAngle;
    // the english (`PADDLE.english`, a row's own over it): a catch on the
    // move bends the return the way the bar was going, by the swing over
    // `still`, never past `maxReturn`. A held catch serves by the offset alone
    const over = Math.abs(p.swing) - CONFIG.paddle.swing.still;
    let share = 0;
    if (over > 0 && !p.sticky) {
      const bend = Math.min(p.englishMax, over * p.englishPer);
      share = bend / p.englishMax;
      a = clamp(a + (p.swing < 0 ? -bend : bend), -CONFIG.paddle.maxReturn, CONFIG.paddle.maxReturn);
    }
    // the paddle's gain, under the ball row's cap times the row's `ceiling`
    let speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy) + p.gain * this.ball.gain;
    const cap = this.ball.cap * p.ceiling;
    if (speed > cap) speed = cap;
    if (p.sticky) {
      // held where it was caught (clear of the very end) until a tap; the
      // speed is kept, so `launch` serves it by the same rule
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
    floorVertical(b);
    this.emit('paddle', b.x, b.y, b.vx, b.vy, b.id, u);
    if (share > 0) this.emit('cut', b.x, b.y, p.swing < 0 ? -1 : 1, 0, b.id, share);
  }

  private loseBall(b: Ball): void {
    b.alive = false;
    // any ball lost breaks the rally, a split's included
    this.streak = 0;
    // out through a gap open from the first tick (a place's drop): the rally
    // is lost but no life. `value` 1 says so, for the ring at the hole
    const down = this.gapFree && this.wallOpen(b.y) && (this.gapWall === 0 ? b.x < b.r : b.x > this.W - b.r);
    this.emit('ballLost', b.x, b.y, 0, 0, b.id, down ? 1 : 0);
    if (this.aliveBalls() > 0) return;
    const lost = this.ballKind;
    this.spendBall();
    if (down) this.stats.overEdge++;
    else {
      this.stats.ballsLost++;
      this.stats.byBall[lost].ballsLost++;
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
    this.stats.byBall[this.ballKind].hits++;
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
    // the row's damage and shove, into the body, and its chill or fire. The
    // ball's own ignition always lands: the burn cap is on the spread
    if (this.ball.chillTicks > 0) z.chillUntil = this.tick + this.ball.chillTicks;
    if (this.ball.ignites) this.ignite(z, 0);
    // the charge: whole points over the hit for the distance flown, capped.
    // The caller zeroes it after this returns
    let amount = this.ball.vs[z.type];
    if (this.ball.chargePer > 0) {
      const bonus = Math.min(this.ball.chargeMax, Math.floor(b.charge / this.ball.chargePer));
      if (bonus > 0) {
        amount += bonus;
        this.emit('surge', hx, hy, -nx, -ny, b.id, bonus);
      }
    }
    // the guard (`ZombieDef.guard`): the normal points from the body to the
    // ball, so a ball that came up the lane onto the shield's face has it
    // pointing down the lane. The blow rings off and spends the guard; the
    // cold and the fire above have already touched. Only the ball's blow
    // asks: a blast, an arc, a fire and a bar that hurts go through `damage`
    if (z.guard > 0 && -ny >= z.def.guard!.cone) {
      z.guard = Math.max(0, z.guard - amount);
      this.chip(z, -nx, -ny, this.ball.knock);
      return;
    }
    this.damage(z, amount, -nx, -ny, this.ball.knock);
    // the arc: only a body the ball put down releases the chain (a chain on
    // every touch measured as strength)
    if (this.ball.arcHops > 0 && !z.alive) this.arc(z);
    // the shatter (`BallDef.chill.burst`): a body put down chills every body
    // within reach — the hit that kills a runner can never chill it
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
   * A kill that jumps: from the body the ball put down to the nearest live
   * body within `arcReach` of the last one's hull not yet in the chain,
   * `arcHops` times, each landing its kind's damage (`arcVs`) through
   * `damage()` — so it scores, can kill, and can tip a body over an edge —
   * and jolting it across the lane at `arcJolt`.
   *
   * Nearest, not random: it reads as lightning and spends no stream. Slot
   * order breaks a tie. `cand` is free by the time a contact is resolved.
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
      // the jolt is across the lane, never along it: a shove up the lane
      // buys distance from the line, which measured as strength
      const side = best.x > src.x + 1e-6 ? 1 : best.x < src.x - 1e-6 ? -1 : (best.id & 1) === 0 ? 1 : -1;
      // from the last body by the whole delta, for the bolt; value is the hop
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
   * The horde is drawn to a ball in flight: every live body within
   * `pullReach` (hull to centre) moves toward it, `pullRate` a second at the
   * hull falling to nothing at the edge, and its drift target goes to the
   * ball's line. Runs between the walk and the separation, and before the
   * blocking, so nothing is drawn into the shield or a bar. Spends no stream.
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
        // to the ball's surface and no further: `sweepPointCircle` refuses a
        // hit it starts inside, so a body pulled around the ball would never
        // be hit. Stopping at contact leaves the hit to the ball's own sweep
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

  /** a ball on a circle that carries an alarm sets it going, unless it went
   *  within its cooldown */
  private soundAlarm(): void {
    if (this.tick < this.alarmReady) return;
    this.alarmUntil = this.tick + this.alarmTicks;
    this.alarmReady = this.alarmUntil + this.alarmCoolTicks;
    this.emit('alarm', this.alarmX, this.alarmY, 0, 0, 0, this.alarmTicks);
  }

  /**
   * While the alarm wails, every uncommitted body within `reach` is drawn
   * toward the car — the pull's well, stopping `stand` from its middle — and
   * its drift target goes to the car's line. Spends no stream.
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

  /** Set a body alight at generation `gen` (0 from the ball). Each
   *  generation burns `fire.decay` × as long, and one under `fire.min` never
   *  catches — which is what ends a chain. A body already alight takes the
   *  longer fire and the lower generation. Returns whether a fire was lit. */
  private ignite(z: Zombie, gen: number): boolean {
    const f = this.fire;
    const ticks = Math.round(f.ticks * powi(f.decay, gen));
    if (ticks < f.min) return false;
    const was = this.tick < z.burnUntil;
    const until = this.tick + ticks;
    if (until > z.burnUntil) z.burnUntil = until;
    if (was) {
      if (gen < z.burnGen) z.burnGen = gen;
      return true;
    }
    z.burnAcc = 0;
    z.burnGen = gen;
    z.burnNext = this.tick + f.every;
    // panic: it stops holding the moment it catches
    z.pressing = true;
    z.paused = false;
    this.emit('ignite', z.x, z.y, 0, 1, z.id, gen);
    return true;
  }

  /**
   * The fire's tick. A burning body takes `fire.dps` a second, spent a whole
   * point at a time (hp is an integer), and on its own clock tries to pass
   * the fire to every neighbour within `fire.reach`, rolling on the burning
   * body's own stream, never past `fire.cap` alight. Runs after the balls.
   */
  private burn(): void {
    const f = this.fire;
    if (f.ticks === 0) return;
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
      z.burnAcc += f.dps * this.dt;
      if (z.burnAcc >= 1) {
        z.burnAcc -= 1;
        this.scorch(z);
        if (!z.alive) { alight--; continue; }
      }
      if (this.tick < z.burnNext) continue;
      z.burnNext = this.tick + f.every;
      if (alight >= f.cap) continue;
      const reach = z.r + f.reach + this.maxZombieR;
      const n = this.grid.query(z.x - reach, z.y - reach, z.x + reach, z.y + reach, this.cand);
      for (let k = 0; k < n; k++) {
        const o = this.zombies[this.cand[k]];
        if (o === z || !o.alive || this.tick < o.burnUntil) continue;
        const gap = dhypot(o.x - z.x, o.y - z.y) - z.r - o.r;
        if (gap > f.reach) continue;
        if (z.rng.next() >= f.chance) continue;
        if (this.ignite(o, z.burnGen + 1) && ++alight >= f.cap) break;
      }
    }
  }

  /** A point of fire damage: no shove, no stagger, and its own event (the
   *  renderer chars the body; an arm comes off only with a blow). A body the
   *  fire puts down falls the way it was walking. */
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

  /** `knock` scales the shove. `by` is what did it, for the kill's event: 0
   *  the ball (a blast and a shield that hurts count as the ball's), 2 an arc */
  private damage(z: Zombie, amount: number, dx: number, dy: number, knock = 1, by = 0): void {
    z.hp -= amount;
    if (z.hp <= 0) {
      this.kill(z, dx, dy, by);
      return;
    }
    const chilled = this.tick < z.chillUntil;
    // an arc's jolt is a shove, not a stop: staggering every hop measured
    // as strength
    if (by !== 2) z.staggerUntil = this.tick + Math.round(z.def.stagger * CONFIG.sim.hz * (chilled ? 1.5 : 1));
    const max = CONFIG.horde.knockMax;
    z.kx = clamp(z.kx + dx * z.def.knock * knock, -max, max);
    z.ky = clamp(z.ky + dy * z.def.knock * knock, -max, max);
    this.award(CONFIG.score.hit);
    this.emit('hit', z.x, z.y, dx, dy, z.id, z.hp);
    // at an open edge a shove toward it within `tripReach` is a fall
    {
      const reach = CONFIG.board.hazard.tripReach;
      if (z.x < reach && dx < -0.3 && this.bodyOpen(0, z.y)) this.fall(z, -1);
      else if (z.x > this.W - reach && dx > 0.3 && this.bodyOpen(1, z.y)) this.fall(z, 1);
    }
  }

  /** A blow the guard took: the body rocks and staggers as a hit would and
   *  nothing is hurt; a hit's points, since it was one. `value` is what is
   *  left of the guard — 0 is the shield gone. */
  private chip(z: Zombie, dx: number, dy: number, knock: number): void {
    const chilled = this.tick < z.chillUntil;
    z.staggerUntil = this.tick + Math.round(z.def.stagger * CONFIG.sim.hz * (chilled ? 1.5 : 1));
    const max = CONFIG.horde.knockMax;
    z.kx = clamp(z.kx + dx * z.def.knock * knock, -max, max);
    z.ky = clamp(z.ky + dy * z.def.knock * knock, -max, max);
    this.award(CONFIG.score.hit);
    this.emit('guard', z.x, z.y, dx, dy, z.id, z.guard);
  }

  /** `by`: 0 the ball, 1 the fire, 2 an arc. On a pull row every kill but
   *  the fire's is the Void's, said as 3 */
  private kill(z: Zombie, dx: number, dy: number, by = 0): void {
    z.alive = false;
    const byFire = by === 1;
    const k = byFire ? this.fireKind : this.ballKind;
    if (z.fallen) this.fallenDown(z);
    this.stats.kills++;
    this.stats.killsBy[z.type]++;
    this.stats.byBall[k].kills++;
    this.flightKills++;
    this.award(z.def.score, k);
    const c = this.corpses[this.corpseHead];
    this.corpseHead = (this.corpseHead + 1) % this.corpses.length;
    c.used = true;
    c.fell = false;
    c.burned = byFire || this.tick < z.burnUntil;
    // the Void takes what it puts down; a fire burning on after a switch to
    // it is still the fire's
    c.taken = !byFire && this.ball.pullReach > 0;
    c.type = z.type;
    c.id = z.id;
    c.x = z.x;
    c.y = z.y;
    c.dx = dx;
    c.dy = dy;
    c.tick = this.tick;
    c.gen++;
    this.emit('kill', z.x, z.y, dx, dy, z.id, c.taken ? 3 : by);
    // a fire kill drops nothing: the economy's lever on a verb that kills
    // without the ball touching
    if (!byFire) this.rollDrop(z.x, z.y);
  }

  /** the fallen put down: the pack recovered, and its points on top */
  private fallenDown(z: Zombie): void {
    this.stats.fallen = 1;
    this.award(CONFIG.stash.fallen.score);
    this.emit('fallen', z.x, z.y, 0, 0, z.id, 1);
  }

  // ── drops & modifiers ───────────────────────────────────────────────────

  private rollDrop(x: number, y: number): void {
    // the floor is checked before the roll, so a refused drop spends no
    // number. It gates the roll alone; a carried find still falls (`dropAt`)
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

  /** Put a drop in the air: a kill's roll and a carried find both. */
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
    // every slot falling at once: drop it; a bounded pool, not a queue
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

  /** The sources are taken before the first ball is spawned, so a ball made
   *  by this split is never split by it. The pool is slots, not a list: live
   *  balls are not packed at the front, so walk every slot. */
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
        // the pool caps a split; those already spawned still set the phase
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
        floorVertical(nb);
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

  /** Every score in the sim comes through here, so the multiplier is never
   *  forgotten and the score stays a whole number. */
  private award(points: number, kind: BallKind = this.ballKind): void {
    const n = Math.round(points * this.scoreMult);
    this.score += n;
    this.stats.byBall[kind].points += n;
  }

  // ── outcome ─────────────────────────────────────────────────────────────

  private resolveOutcome(): void {
    if (this.phase !== 'ready' && this.phase !== 'playing') return;
    // a fed board is never cleared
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
