// The run: one walk through one night and the ledger it carries. The ledger
// has one owner at a time — the run between boards, the sim while one is
// played: `board()` and `ledger()` hand a board over, `finish(sim)` takes it
// back. Deterministic from (seed, choices). See docs/systems/run.md.

import { BALL_KINDS, CONFIG, DROP_KINDS, PADDLE_KINDS, PERK_IDS, ZOMBIE_TYPES, type BallDef, type BallKind, type DropKind, type EncounterDef, type PaddleDef, type PaddleKind, type Pay, type RoleKind, type RunMods, type SceneKind, type Tier, type TraitId, type ZombieType } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import type { Ledger } from '../sim/types.ts';
import type { Sim } from '../sim/sim.ts';
import { MAX_BOARD_TICKS, type BoardLog, type Frame } from '../sim/replay.ts';
import { boardFor } from './board.ts';
import { afterMidnight, isSiege, nightFor, paysFor, type Night, type NightNode } from './night.ts';
import { ids, isCount, isObj, isRow } from './salvage.ts';
import { copyRecords, emptyRowRecord, noBalls, recordsFor, type RowRecord } from './record.ts';
import { marksOf } from '../config/marks.ts';
import { clamp } from '../math.ts';

/** How a night ends. A night left for now is still `running`; `left` is
 *  giving it up, which is not being overrun. */
export type Outcome = 'running' | 'dawn' | 'overrun' | 'left';

/** The night's totals: every board's `Sim.stats` added up. */
export interface Totals {
  kills: number;
  killsBy: Record<ZombieType, number>;
  hits: number;
  breaches: number;
  ballsLost: number;
  livesLost: number;
  drops: Record<DropKind, number>;
  /** boards cleared with three stars: no life lost, not one through */
  perfect: number;
  boards: number;
  /** sim ticks spent on boards, not wall-clock */
  ticks: number;
  /** per row, tallied per board off the sim's own row at `finish` */
  byBall: Record<BallKind, RowRecord>;
  byPaddle: Record<PaddleKind, RowRecord>;
}

const emptyTotals = (): Totals => ({
  kills: 0, killsBy: { walker: 0, runner: 0, brute: 0, warden: 0 }, hits: 0, breaches: 0, ballsLost: 0, livesLost: 0,
  drops: { multi: 0, pierce: 0, blast: 0 }, perfect: 0, boards: 0, ticks: 0,
  byBall: recordsFor(BALL_KINDS, emptyRowRecord),
  byPaddle: recordsFor(PADDLE_KINDS, emptyRowRecord),
});

export interface RunOpts {
  /** where and how hard; the seed follows from the pair */
  place: SceneKind;
  tier: Tier;
  /** `?seed=`: the route does not move; the arrangements, draft and find do */
  seed?: number;
  /** dev: the depth to open at (not a node id), on the primary road */
  at?: number;
  /** dev (`?cal=`): this board at every node; ledger and route untouched */
  pin?: EncounterDef | null;
  paddle?: PaddleKind;
  ball?: BallKind;
  /** who goes out; a bare run is a Sentry with no traits */
  bearer?: Bearer;
  /** the lives the night opens with, a person's wounds taken off by the app;
   *  a walk's leg carries its own */
  lives?: number;
  /** what a shelter's stranger is drawn from (`Run.stranger`); absent, no
   *  shelter holds anyone */
  strangers?: number;
  /** beaten before: the base pay lands at `night.pay.repeat` */
  again?: boolean;
  /** reserved from the stash (`packFor`), which is untouched until banked:
   *  the bag's balls and the one opened with (`ball`) */
  pack?: Record<BallKind, number>;
  /** the fallen waiting in this place; the run does not know the profile */
  fallen?: FallenOnRoad | null;
  /** a leg of a walk, and what it carries in */
  walk?: WalkLeg;
  /** `?ball=`: this ball on every board of the night, never spent and with
   *  no bag (the ball test uses it) */
  pinBall?: BallKind;
  /** rungs of Dread, only on Hard; the app decides what is open */
  dread?: number;
  slots?: number;
  marks?: Record<string, number>;
  /** the local day a siege began on, kept across midnight; 0 on a route */
  day?: number;
}

export type Ware =
  | { kind: 'balls'; ball: BallKind; n: number; price: number }
  | { kind: 'pips'; n: number; price: number }
  | { kind: 'drop'; drop: DropKind; price: number };

/** what a road holds, seen ahead (`Run.ahead`); each null where it holds none */
export interface Ahead {
  find: string | null;
  cache: { ball: BallKind; n: number } | null;
  wares: Ware[] | null;
  /** a find with nothing left to find and no cache: scrap instead */
  scrap: number | null;
  /** the seed of whoever shelters there */
  stranger: number | null;
}

/** who goes out, as the run knows them: the role the sim plays and the
 *  traits folded into the bag. Never a name */
export interface Bearer {
  /** their id on the roster; '' for no one on it (a siege's person of the day) */
  id: string;
  role: RoleKind;
  traits: TraitId[];
}

export const plainBearer = (role: RoleKind = 'sentry'): Bearer => ({ id: '', role, traits: [] });

/** the survivor a night left in this place (`Profile.fallen`), as a night
 *  meets them: holding out on their layer's board, cleared by hand to bring
 *  them home, or TURNED, one more walker on it */
export interface FallenOnRoad {
  depth: number;
  balls: Record<BallKind, number>;
  scrap: number;
  paddle: PaddleKind;
  turned: boolean;
}

/** what a walk carries into the next place; its scrap banks only at home */
export interface WalkLeg {
  leg: number;
  score: number;
  lives: number;
  shield: number;
  perks: string[];
  reserved: Record<BallKind, number>;
  carried: Record<BallKind, number>;
  scrap: number;
}

/** one ledger for the endings, the give-up sheet and `npm run economy` */
export type ScrapSource = 'boards' | 'dawn' | 'hardRoad' | 'skips' | 'duplicates' | 'perks' | 'waves';
export const SCRAP_SOURCES: readonly ScrapSource[] = ['boards', 'dawn', 'hardRoad', 'skips', 'duplicates', 'perks', 'waves'];
export const emptyIncome = (): Record<ScrapSource, number> => ({ boards: 0, dawn: 0, hardRoad: 0, skips: 0, duplicates: 0, perks: 0, waves: 0 });

/** a find's row: the key comes back beside the def, which has no name */
export type Found = { kind: 'paddle'; id: PaddleKind; def: PaddleDef } | { kind: 'ball'; id: BallKind; def: BallDef };

export function foundRow(id: string): Found | null {
  if (isRow(CONFIG.paddles, id)) return { kind: 'paddle', id, def: CONFIG.paddles[id] };
  if (isRow(CONFIG.balls, id)) return { kind: 'ball', id, def: CONFIG.balls[id] };
  return null;
}

export class Run {
  readonly seed: number;
  readonly night: Night;
  readonly pin: EncounterDef | null;
  readonly pinBall: BallKind | null;
  /** set by the app wherever the profile changes, never saved with the run */
  marks: Record<string, number> = {};
  slots = 3;

  node: NightNode;
  /** the road walked so far, oldest first */
  readonly path: NightNode[] = [];
  /** stars earned at each node of `path` */
  readonly stars: number[] = [];

  lives = CONFIG.run.lives;
  shield = CONFIG.breach.shield;
  score = 0;
  scrap = 0;
  /** by source; `scrap` is the sources less `traded` */
  readonly income = emptyIncome();
  again = false;
  readonly perks: string[] = [];
  /** the drop chosen at a find, carried into the next board */
  carry: DropKind | null = null;
  ballKind: BallKind = 'standard';
  paddleKind: PaddleKind = 'cordon';
  bearer: Bearer = plainBearer();
  /** who holds the open board (`reliefHolds`); never saved. A board the
   *  Relief held banks nothing, but lives and pips come back as left */
  watch: 'hand' | 'relief' = 'hand';
  /** levels cleared by hand tonight, a bitmask of node ids */
  held = 0;
  /** a siege's day and the wave it reached; both 0 on a route */
  day = 0;
  wave = 0;

  /** reserved from the stash and still carried; the stash is settled off
   *  the two only when banked, so an unbanked night costs nothing */
  readonly reserved: Record<BallKind, number> = noBalls();
  readonly carried: Record<BallKind, number> = noBalls();
  spent = 0;
  /** lives lost tonight whoever held the board, the Relief's too: each is a
   *  wound the bearer comes home with (`people.wounds`) */
  wounds = 0;
  readonly fallen: FallenOnRoad | null = null;
  fallenMet = false;
  /** what a fallen put down or brought home gave back: it lands whatever
   *  happens next */
  recovered: { balls: Record<BallKind, number>; scrap: number; paddle: PaddleKind | null } | null = null;
  /** the fallen was holding out, and their board was cleared by hand */
  rescued = false;
  /** the seed of the stranger a shelter held tonight, who comes home at dawn */
  stranger: number | null = null;
  private readonly strangers: number | null = null;
  /** a walk's leg (0 alone), the score it opened at, and scrap carried in */
  leg = 0;
  scoreFrom = 0;
  carriedScrap = 0;
  /** scrap spent at traders, and this stall's wares bought, by index */
  traded = 0;
  readonly bought: number[] = [];

  readonly totals: Totals = emptyTotals();
  outcome: Outcome = 'running';
  /** what the node just cleared owes until a screen answers it */
  owed: Pay | null = null;
  private boardOver = false;

  constructor(o: RunOpts) {
    this.night = nightFor(o.place, o.tier, o.dread ?? 0);
    this.seed = (o.seed ?? this.night.seed) >>> 0;
    this.pin = o.pin ?? null;
    this.pinBall = o.pinBall ?? null;
    if (o.slots) this.slots = o.slots;
    if (o.marks) this.marks = { ...o.marks };
    const depth = clamp(o.at ?? 0, 0, this.night.layers.length - 1);
    this.node = this.night.nodes[this.night.layers[depth][0]];
    this.again = o.again === true;
    this.day = o.day ?? 0;
    if (o.paddle) this.paddleKind = o.paddle;
    if (o.ball) this.ballKind = o.ball;
    if (o.pinBall) this.ballKind = o.pinBall;
    if (o.bearer) this.bearer = { ...o.bearer, traits: o.bearer.traits.slice() };
    if (o.lives !== undefined) this.lives = Math.max(1, o.lives);
    if (o.strangers !== undefined) this.strangers = o.strangers >>> 0;
    if (!this.siege) {
      if (o.walk) {
        const w = o.walk;
        this.leg = w.leg;
        this.score = this.scoreFrom = w.score;
        this.lives = w.lives;
        this.shield = w.shield;
        this.perks.push(...w.perks.filter((id) => isRow(CONFIG.perks, id)));
        Object.assign(this.reserved, w.reserved, { standard: 0 });
        Object.assign(this.carried, w.carried, { standard: 0 });
        this.carriedScrap = w.scrap;
      } else if (o.pack) {
        Object.assign(this.reserved, o.pack, { standard: 0 });
        Object.assign(this.carried, o.pack, { standard: 0 });
      }
      if (o.fallen && o.fallen.depth < this.night.layers.length) this.fallen = o.fallen;
    }
    // a ball the pack does not hold is the Standard
    if (!this.canPlay(this.ballKind)) this.ballKind = 'standard';
  }

  /** none bare-handed (`PaddleDef.pips`) */
  pips(): number {
    return Math.min(CONFIG.breach.shield, CONFIG.paddles[this.paddleKind].pips ?? CONFIG.breach.shield);
  }

  /** the Standard always; any other ball while the pack holds one */
  canPlay(kind: BallKind): boolean {
    return this.siege || kind === 'standard' || kind === this.pinBall || (this.carried[kind] ?? 0) > 0;
  }

  /** someone's kit taken up (`kitForRun`): the shield, the balls and the one
   *  opened with. Only before a board has been played, never on a later leg
   *  of a walk */
  takeKit(kit: { paddle: PaddleKind; slots: number; pack: Record<BallKind, number>; ball: BallKind }): void {
    if (this.path.length > 0 || this.leg > 0 || this.siege) return;
    this.paddleKind = kit.paddle;
    this.slots = kit.slots;
    let room = this.slots;
    for (const k of BALL_KINDS) {
      const n = k === 'standard' ? 0 : Math.min(room, kit.pack[k] ?? 0);
      this.reserved[k] = this.carried[k] = n;
      room -= n;
    }
    this.ballKind = this.canPlay(kit.ball) ? kit.ball : 'standard';
  }

  /** the fallen is on this node's layer, holding out or turned, and not yet met */
  fallenOn(node: NightNode = this.node): boolean {
    return this.fallen !== null && !this.fallenMet && node.depth === this.fallen.depth;
  }

  /** the role the sim plays */
  get role(): RoleKind {
    return this.bearer.role;
  }

  get depth(): number {
    return this.node.depth;
  }

  get length(): number {
    return this.night.layers.length;
  }

  get place(): SceneKind {
    return this.night.place;
  }

  get tier(): Tier {
    return this.night.tier;
  }

  get dread(): number {
    return this.night.nodes[0]?.dread ?? 0;
  }

  /** one board that never ends, and never written down (`meta/siege.ts`) */
  get siege(): boolean {
    return isSiege(this.place);
  }

  get done(): boolean {
    return this.outcome !== 'running';
  }

  /** false while a board is open, when this run's ledger is stale */
  get settled(): boolean {
    return this.boardOver;
  }

  /** stable for (run, node) */
  board(): EncounterDef {
    const base = this.pin ?? boardFor(this.seed, this.node);
    // the turned fallen is one more body on their layer's board, appended
    // last so every other body keeps its stream (`Sim.append` seeds by
    // schedule order); one holding out is not on it
    if (!this.fallenOn() || !this.fallen!.turned) return base;
    const F = CONFIG.stash.fallen;
    // a board already at `board.maxTotal` gives up one body to make room, or
    // `new Sim` throws
    let over = base.waves.reduce((n, w) => n + w.count, 0) + 1 - CONFIG.board.maxTotal;
    const waves = base.waves.map((w) => ({ ...w }));
    for (let i = waves.length - 1; i >= 0 && over > 0; i--) {
      const take = Math.min(over, waves[i].count - 1);
      waves[i].count -= take;
      over -= take;
    }
    return { ...base, waves: [...waves, { type: 'walker', count: 1, at: F.at, gap: 1, from: F.from, to: F.to, fallen: true }] };
  }

  ledger(relief = false): Ledger {
    // a board the Relief holds banks nothing, so it spends nothing: the
    // Standard
    const ball = relief || !this.canPlay(this.ballKind) ? 'standard' : this.ballKind;
    const ledger: Ledger = { lives: this.lives, score: this.score, shield: this.shield, ball, paddle: this.paddleKind, role: this.role, mods: this.mods(ball), carry: this.carry };
    // the bag, each kind under its own numbers, unless nothing is spent here:
    // a board the Relief holds, a siege (the day's ball is everyone's), a
    // dev switch's ball
    if (!relief && !this.siege && !this.pinBall) {
      const mods: Partial<Record<BallKind, RunMods>> = { standard: this.mods('standard') };
      for (const k of BALL_KINDS) if (k !== 'standard' && this.carried[k] > 0) mods[k] = this.mods(k);
      ledger.bag = { carried: { ...this.carried }, mods };
    }
    return ledger;
  }

  /** The role's, the marks', the perks' and the traits' as one set of mods.
   *  The rule is per field, not per source — widths and rates multiply, pips
   *  and windows take the best, charges add. A siege is played with no traits: the day's
   *  contest is the same for everyone, and so is its role. */
  mods(ball?: BallKind): RunMods {
    const out = noMods();
    const parts: Partial<RunMods>[] = [];
    const role = CONFIG.roles[this.role].mods;
    if (role) parts.push(role);
    if (!this.siege) {
      for (const id of this.bearer.traits) {
        const t = CONFIG.traits[id];
        if (t.mods) parts.push(t.mods);
        if (t.hours) parts.push(afterMidnight(this.node.hour) ? t.hours.after : t.hours.before);
      }
    }
    for (const row of [ball, this.paddleKind]) {
      if (!row) continue;
      const n = Math.min(this.marks[row] ?? 0, marksOf(row).length);
      for (let i = 0; i < n; i++) parts.push(marksOf(row)[i].mods);
    }
    for (const id of this.perks) {
      const def = CONFIG.perks[id];
      if (!def?.mods) continue;
      // a ball's perk only on that ball: two rows share `vs`, so the sim's
      // "only a row with the verb reads it" is not enough
      if (def.ball && def.ball !== ball) continue;
      parts.push(def.mods);
    }
    for (const m of parts) {
      if (m.paddle) out.paddle *= m.paddle;
      if (m.pace) out.pace *= m.pace;
      if (m.shield) out.shield = Math.max(out.shield, m.shield);
      if (m.blast) out.blast += m.blast;
      if (m.pierce) out.pierce = Math.max(out.pierce, m.pierce);
      if (m.drops) out.drops *= m.drops;
      if (m.knock) out.knock *= m.knock;
      if (m.burn) out.burn *= m.burn;
      if (m.chill) out.chill *= m.chill;
      if (m.arc) out.arc += m.arc;
      if (m.pull) out.pull *= m.pull;
      if (m.charge) out.charge *= m.charge;
      if (m.vs) out.vs *= m.vs;
      if (m.contact) out.contact *= m.contact;
      if (m.charges) out.charges += m.charges;
      if (m.paddleGain) out.paddleGain *= m.paddleGain;
    }
    return out;
  }

  /** The draft: never a perk held, weighted by tier without replacement,
   *  stable for (run, node) so tapping away is not a reroll. */
  draft(): string[] {
    const pool = PERK_IDS.filter((id) => !this.perks.includes(id) && this.dealable(id));
    const r = new Prng((this.seed ^ Math.imul(this.node.id + 1, 0x6c078965)) >>> 0);
    const out: string[] = [];
    for (let i = 0; i < CONFIG.night.draft && pool.length; i++) {
      let total = 0;
      for (const id of pool) total += CONFIG.night.tierWeight[CONFIG.perks[id].tier];
      let roll = r.next() * total;
      let pick = pool.length - 1;
      for (let j = 0; j < pool.length; j++) {
        roll -= CONFIG.night.tierWeight[CONFIG.perks[pool[j]].tier];
        if (roll < 0) { pick = j; break; }
      }
      out.push(pool.splice(pick, 1)[0]);
    }
    return out;
  }

  /** a ball's perk only while that ball is carried or played, a pack perk
   *  only while there is a pack */
  private dealable(id: string): boolean {
    const def = CONFIG.perks[id];
    if (def.ball) return this.carried[def.ball] > 0 || this.ballKind === def.ball;
    if (def.once?.pack) return BALL_KINDS.some((k) => k !== 'standard' && this.carried[k] > 0);
    return true;
  }

  carryDrop(kind: DropKind): void {
    this.carry = kind;
  }

  /** one `find` row not yet owned, or null; stable for (run, node) */
  find(owned: readonly string[], node: NightNode = this.node): string | null {
    // paddles first, so the pool's order is stable when a table grows
    const pool: string[] = [
      ...PADDLE_KINDS.filter((id) => CONFIG.paddles[id].find),
      ...BALL_KINDS.filter((id) => CONFIG.balls[id].find),
    ].filter((id) => !owned.includes(id));
    // a bare bearer is handed the Cordon, owned or not, so a lost shield is
    // a board or two bare-handed and never a spiral
    if (this.paddleKind === 'hands') return 'cordon';
    if (pool.length === 0) return null;
    const r = new Prng((this.seed ^ Math.imul(node.id + 1, 0x2545f491)) >>> 0);
    return r.pick(pool);
  }

  /** a cache of balls when there is no row left to find; stable for (run,
   *  node). Null with no ball but the Standard */
  cache(mine: readonly BallKind[], node: NightNode = this.node): { ball: BallKind; n: number } | null {
    const pool = BALL_KINDS.filter((k) => k !== 'standard' && mine.includes(k));
    if (pool.length === 0 || this.siege) return null;
    const r = new Prng((this.seed ^ Math.imul(node.id + 1, 0x7a3b9d21)) >>> 0);
    return { ball: r.pick(pool), n: CONFIG.stash.cache };
  }

  takeCache(c: { ball: BallKind; n: number }): void {
    if (this.owed !== 'find') return;
    this.carried[c.ball] += c.n;
    this.owed = null;
  }

  /** the trader's wares, bought once each; stable for (run, node) */
  wares(mine: readonly BallKind[], node: NightNode = this.node): Ware[] {
    const T = CONFIG.stash.trade;
    const r = new Prng((this.seed ^ Math.imul(node.id + 1, 0x3c6ef372)) >>> 0);
    // the order is fixed and the ball last: wares are bought by index, and a
    // row unlocked while a night waits must add a ware at the end, never
    // shift the ones bought. The drop is drawn first for the same reason
    const out: Ware[] = [
      { kind: 'pips', n: T.pips.n, price: T.pips.price },
      { kind: 'drop', drop: r.pick(DROP_KINDS), price: T.drop },
    ];
    const pool = BALL_KINDS.filter((k) => k !== 'standard' && mine.includes(k));
    if (pool.length) {
      const ball = r.pick(pool);
      out.push({ kind: 'balls', ball, n: T.balls, price: Math.round(CONFIG.stash.price[ball] * T.balls * T.markup) });
    }
    return out;
  }

  /** not yet bought, affordable, and of use */
  canBuy(w: Ware, i: number): boolean {
    if (this.owed !== 'trade' || this.bought.includes(i) || w.price > this.scrap) return false;
    if (w.kind === 'pips') return this.shield < this.pips();
    if (w.kind === 'drop') return this.carry === null;
    return true;
  }

  buy(w: Ware, i: number): boolean {
    if (!this.canBuy(w, i)) return false;
    this.scrap -= w.price;
    this.traded += w.price;
    this.bought.push(i);
    if (w.kind === 'balls') this.carried[w.ball] += w.n;
    else if (w.kind === 'pips') this.shield = Math.min(this.pips(), this.shield + w.n);
    else this.carry = w.drop;
    return true;
  }

  roads(): NightNode[] {
    return this.node.roads.map((id) => this.night.nodes[id]);
  }

  /** The open board's tally, taken off the sim once — by `finish`, and by
   *  leaving a siege, whose one board is the whole run. */
  private fold(sim: Sim): void {
    const cleared = sim.phase === 'cleared';
    // a board the Relief held banks nothing, but what it lost is real
    const struck = this.watch === 'relief';
    if (!struck) {
      // the shield's is the whole board, points the score at the end less at
      // the opening; a ball's is what fell to it, and the board is every
      // ball's that was served on it (the one it opened on, if none was)
      const sh = this.totals.byPaddle[sim.paddleKind];
      sh.boards++;
      if (cleared) sh.cleared++;
      sh.kills += sim.stats.kills;
      sh.hits += sim.stats.hits;
      sh.breaches += sim.stats.breaches;
      sh.ballsLost += sim.stats.ballsLost;
      sh.points += Math.max(0, sim.score - this.score);
      const served = BALL_KINDS.some((k) => sim.stats.byBall[k].played > 0);
      for (const k of BALL_KINDS) {
        const t = sim.stats.byBall[k];
        const rec = this.totals.byBall[k];
        if (t.played > 0 || (!served && k === sim.ballKind)) {
          rec.boards++;
          if (cleared) rec.cleared++;
        }
        rec.kills += t.kills;
        rec.hits += t.hits;
        rec.breaches += t.breaches;
        rec.ballsLost += t.ballsLost;
        rec.points += t.points;
      }
      this.score = sim.score;
      this.totals.kills += sim.stats.kills;
      for (const t of ZOMBIE_TYPES) this.totals.killsBy[t] += sim.stats.killsBy[t];
      for (const k of DROP_KINDS) this.totals.drops[k] += sim.stats.drops[k];
      if (sim.stars === 3) this.totals.perfect++;
      this.totals.hits += sim.stats.hits;
      this.totals.breaches += sim.stats.breaches;
      this.totals.ballsLost += sim.stats.ballsLost;
      this.totals.livesLost += sim.stats.livesLost;
      this.totals.ticks += sim.tick - sim.stats.startedAt;
    }
    // a ball is spent by being lost, read off the sim's own bag so a
    // rebuilt board spends what it lost
    this.takeBag(sim);
    this.meetFallen(sim, true);
    this.wounds += sim.stats.livesLost;
    this.lives = sim.lives;
    this.shield = sim.shield;
    this.wave = Math.max(0, sim.waveOn);
    this.carry = null;
    this.boardOver = true;

    // the road walked includes the board that ended it
    this.path.push(this.node);
    this.stars.push(sim.stars);
  }

  /** the turned fallen, met once `over`, recovered if put down; a board
   *  given up before they walked on leaves them waiting */
  private meetFallen(sim: Sim, over: boolean): void {
    if (!this.fallenOn() || !this.fallen!.turned || !over) return;
    this.fallenMet = true;
    if (sim.stats.fallen === 1) this.takeBack(this.fallen!);
  }

  private bringHome(): void {
    this.fallenMet = true;
    this.rescued = true;
    this.takeBack(this.fallen!);
  }

  /** what the fallen carried, taken back; a bearer with no shield takes up
   *  theirs at once */
  private takeBack(f: FallenOnRoad): void {
    this.recovered = { balls: { ...f.balls }, scrap: f.scrap, paddle: f.paddle !== 'hands' ? f.paddle : null };
    if (this.paddleKind === 'hands' && this.recovered.paddle) this.paddleKind = this.recovered.paddle;
  }

  /** a shelter cleared by hand may hold someone (`people.shelter`): their
   *  seed, or null; stable for (night, node), and only one a night */
  strangerAt(node: NightNode): number | null {
    if (this.strangers === null || this.stranger !== null || node.type !== 'shelter') return null;
    const r = new Prng((this.strangers ^ Math.imul(node.id + 1, 0x1b873593)) >>> 0);
    return r.next() < CONFIG.people.shelter ? (1 + Math.floor(r.next() * 0xfffffffe)) >>> 0 : null;
  }

  private meetStranger(): void {
    this.stranger ??= this.strangerAt(this.node);
  }

  /** What a road holds before it is walked, as the Scout sees it (`VERBS`):
   *  the row it finds or, with nothing left to find, its cache; the trader's
   *  wares; someone sheltering. The same draws the board's end makes, so
   *  what is seen is what is paid. A draft is dealt off what the board
   *  spends, so it is never seen ahead. */
  ahead(node: NightNode, owned: readonly string[], mine: readonly BallKind[]): Ahead {
    const pays = paysFor(node, this.paddleKind === 'hands');
    const finds = pays === 'find';
    const find = finds ? this.find(owned, node) : null;
    const cache = finds && !find ? this.cache(mine, node) : null;
    return {
      find,
      cache,
      wares: pays === 'trade' ? this.wares(mine, node) : null,
      scrap: finds && !find && !cache ? CONFIG.night.pay.duplicate : null,
      stranger: this.strangerAt(node),
    };
  }

  /** What the board left in the bag, and the ball still in play, which the
   *  next board opens with. A board with no bag (`ledger`) spent nothing. */
  private takeBag(sim: Sim): void {
    if (!sim.bagged) return;
    for (const k of BALL_KINDS) {
      if (k === 'standard') continue;
      const left = Math.min(this.carried[k], sim.carried[k]);
      this.spent += this.carried[k] - left;
      this.carried[k] = left;
    }
    this.ballKind = sim.ballKind;
  }

  finish(sim: Sim): void {
    if (this.done || this.boardOver) return;
    this.fold(sim);
    const struck = this.watch === 'relief';
    if (sim.phase !== 'cleared') {
      this.settle('overrun');
      return;
    }

    if (!struck) {
      this.totals.boards++;
      // a board survived pays as it clears, so a trader can spend it
      this.pay('boards', this.boardPay());
      // cleared by the thumb: the Relief may hold this level from now on
      this.held |= 1 << this.node.id;
      // the survivor holding out here is brought home, with what they carry
      if (this.fallenOn() && !this.fallen!.turned) this.bringHome();
      if (this.node.type === 'shelter') this.meetStranger();
    }
    // the hard road's scrap, on clearing; its score half is the sim's
    // multiplier
    if (this.node.hard && !struck) this.pay('hardRoad', CONFIG.night.hardRoad.scrap);
    // a shelter pays whoever held the board, its pips or for a bare bearer
    // its find (`find` hands over the Cordon); a draft or any other find is
    // the thumb's to earn
    const shelter = CONFIG.night.types[this.node.type].pays === 'shield';
    const pays = paysFor(this.node, this.paddleKind === 'hands');
    if (shelter && pays === 'find') this.owed = 'find';
    else if (pays === 'shield') this.shield = Math.min(this.pips(), this.shield + CONFIG.night.pay.shield);
    // a trader's stall opens whoever held the board
    else if (pays === 'trade' || (pays !== 'none' && !struck)) this.owed = pays;

    // no road out is Dawn. The perks are not cleared: the dawn screen lists
    // them
    if (this.node.roads.length === 0) this.settle('dawn');
  }

  /** overrun or given up: both leave a fallen, or giving up would keep the
   *  pack. Never a siege */
  get early(): boolean {
    return !this.siege && (this.outcome === 'overrun' || this.outcome === 'left');
  }

  /** What the night banks and leaves on the road (`recordNight` banks
   *  exactly this); `leaving` previews a give-up. */
  takings(leaving = false): { banked: number; left: number } {
    const early = leaving ? !this.siege : this.early;
    const own = this.scrap;
    if (!early) return { banked: own + this.carriedScrap, left: 0 };
    const banked = Math.ceil(own * CONFIG.stash.fallen.keep);
    return { banked, left: own - banked + this.carriedScrap };
  }

  private pay(source: ScrapSource, n: number): void {
    if (n <= 0) return;
    this.scrap += n;
    this.income[source] += n;
  }

  /** The ending's pay if the night ended now, pure for the give-up sheet.
   *  Boards and choices pay as they happen, not here. */
  basePay(outcome: Exclude<Outcome, 'running'>): { dawn: number; waves: number } {
    const P = CONFIG.night.pay;
    const rate = this.payRate();
    return {
      dawn: outcome === 'dawn' ? Math.round(P.dawn * rate) : 0,
      // a siege pays by the wave reached, on any ending
      waves: this.siege ? Math.round(this.wave * P.wave * rate) : 0,
    };
  }

  /** a walk's leg is never paid at the repeat rate */
  private payRate(): number {
    const P = CONFIG.night.pay;
    const dread = 1 + CONFIG.dread.pay * this.dread;
    return CONFIG.difficulty[this.tier].pay * dread * (this.leg > 0 ? 1 + CONFIG.stash.walk.bonus * this.leg : this.again ? P.repeat : 1);
  }

  boardPay(): number {
    return Math.round(CONFIG.night.pay.board * this.payRate());
  }

  private settle(outcome: Exclude<Outcome, 'running'>): void {
    const base = this.basePay(outcome);
    this.pay('dawn', base.dawn);
    this.pay('waves', base.waves);
    this.outcome = outcome;
  }

  keep(id: string): void {
    // a bare bearer takes a found shield up at once
    if (this.owed === 'find' && this.paddleKind === 'hands' && isRow(CONFIG.paddles, id)) this.paddleKind = id;
    const def = this.owed === 'perk' ? CONFIG.perks[id] : undefined;
    if (def) {
      this.perks.push(id);
      // the once-paid half: not per-board numbers, so not in the bag
      if (def.once?.lives) this.lives += def.once.lives;
      if (def.once?.scrap) this.pay('perks', def.once.scrap);
      if (def.once?.pack) for (const k of BALL_KINDS) if (k !== 'standard' && this.carried[k] > 0) this.carried[k] += def.once.pack;
    }
    this.owed = null;
  }

  bank(): void {
    if (this.owed === 'perk') this.pay('skips', CONFIG.night.pay.skip);
    else if (this.owed === 'find') this.pay('duplicates', CONFIG.night.pay.duplicate);
    this.owed = null;
  }

  /** Give the night up (leaving for now is `save()`). A route's open board
   *  banks nothing, but its ball is spent and a fallen it put down is
   *  recovered. */
  leave(sim?: Sim): void {
    if (this.done) return;
    if (sim && !this.boardOver) {
      if (this.siege) this.fold(sim);
      else {
        this.takeBag(sim);
        this.meetFallen(sim, sim.stats.fallen !== 0);
      }
    }
    this.owed = null;
    this.settle('left');
  }

  /** take a road; walking on without answering the draft banks it */
  go(to: NightNode | number = this.node.roads[0]): NightNode {
    if (this.done) throw new Error('the night is over');
    if (!this.boardOver) throw new Error('the board on this node has not finished');
    const id = typeof to === 'number' ? to : to.id;
    if (!this.node.roads.includes(id)) throw new Error(`no road from ${this.node.id} to ${id}`);
    if (this.owed) this.bank();
    this.node = this.night.nodes[id];
    this.boardOver = false;
    this.bought.length = 0;
    return this.node;
  }

  // ── leaving for now ─────────────────────────────────────────────────────

  /** the night as a record, with the open board's log; never a finished one */
  save(board: BoardLog | null = null): SavedRun {
    return {
      v: RUN_SAVE_VERSION,
      seed: this.seed,
      place: this.place,
      tier: this.tier,
      dread: this.dread,
      node: this.node.id,
      path: this.path.map((n) => n.id),
      stars: this.stars.slice(),
      lives: this.lives,
      shield: this.shield,
      score: this.score,
      scrap: this.scrap,
      income: { ...this.income },
      again: this.again,
      perks: this.perks.slice(),
      carry: this.carry,
      ball: this.ballKind,
      paddle: this.paddleKind,
      bearer: { ...this.bearer, traits: this.bearer.traits.slice() },
      totals: {
        ...this.totals,
        killsBy: { ...this.totals.killsBy },
        drops: { ...this.totals.drops },
        byBall: copyRecords(this.totals.byBall),
        byPaddle: copyRecords(this.totals.byPaddle),
      },
      owed: this.owed,
      held: this.held,
      reserved: { ...this.reserved },
      carried: { ...this.carried },
      spent: this.spent,
      wounds: this.wounds,
      fallen: this.fallen ? { ...this.fallen, balls: { ...this.fallen.balls } } : null,
      fallenMet: this.fallenMet,
      recovered: this.recovered ? { balls: { ...this.recovered.balls }, scrap: this.recovered.scrap, paddle: this.recovered.paddle } : null,
      rescued: this.rescued,
      stranger: this.stranger,
      strangers: this.strangers,
      leg: this.leg,
      scoreFrom: this.scoreFrom,
      carriedScrap: this.carriedScrap,
      traded: this.traded,
      bought: this.bought.slice(),
      slots: this.slots,
      settled: this.boardOver,
      board: this.boardOver ? null : board,
    };
  }

  /** A saved night, or null. Where a profile salvages, a run is refused whole
   *  on a field it cannot do without (the loss is one unfinished night). An
   *  unknown perk is dropped, an unknown row falls back, a bad log restarts
   *  the board. */
  static restore(raw: unknown): { run: Run; board: BoardLog | null } | null {
    if (!isObj(raw) || raw.v !== RUN_SAVE_VERSION) return null;
    if (!isCount(raw.seed) || raw.seed > 0xffffffff) return null;
    if (!isRow(CONFIG.scenes, raw.place) || !isRow(CONFIG.difficulty, raw.tier)) return null;
    const place: SceneKind = raw.place;
    const tier: Tier = raw.tier;
    if (isSiege(place)) return null;
    const ball: BallKind = isRow(CONFIG.balls, raw.ball) ? raw.ball : 'standard';
    const paddle: PaddleKind = isRow(CONFIG.paddles, raw.paddle) ? raw.paddle : 'hands';
    const bearer = readBearer(raw.bearer);
    if (!bearer) return null;
    // the stash is settled off these, so they are counts or refused
    const reserved = readPack(raw.reserved);
    const carried = readPack(raw.carried);
    if (!reserved || !carried || !isCount(raw.spent) || !isCount(raw.leg) || !isCount(raw.scoreFrom) || !isCount(raw.carriedScrap)) return null;
    const fallen = raw.fallen === null ? null : readFallen(raw.fallen);
    if (fallen === undefined) return null;
    const recovered = raw.recovered === null ? null : readRecovered(raw.recovered);
    if (recovered === undefined || typeof raw.fallenMet !== 'boolean' || typeof raw.rescued !== 'boolean') return null;
    if (raw.stranger !== null && !isCount(raw.stranger)) return null;
    if (raw.strangers !== null && !isCount(raw.strangers)) return null;
    if (raw.dread !== undefined && (!isCount(raw.dread) || raw.dread > CONFIG.dread.rungs.length)) return null;
    const run = new Run({
      place, tier, seed: raw.seed, ball, paddle, bearer, fallen, dread: (raw.dread as number | undefined) ?? 0,
      ...(raw.strangers !== null ? { strangers: raw.strangers as number } : {}),
    });
    const night = run.night;

    // the road walked must be walkable: from Start, road by road, to where
    // the run stands (a settled node is on it; an open one a road out of it)
    if (!Array.isArray(raw.path) || !Array.isArray(raw.stars) || raw.stars.length !== raw.path.length) return null;
    if (!isCount(raw.node) || raw.node >= night.nodes.length) return null;
    if (typeof raw.settled !== 'boolean') return null;
    const path: NightNode[] = [];
    for (const id of raw.path) {
      if (!isCount(id) || id >= night.nodes.length) return null;
      const from = path[path.length - 1];
      if (from ? !from.roads.includes(id) : id !== night.start) return null;
      path.push(night.nodes[id]);
    }
    const last = path[path.length - 1];
    if (raw.settled ? last?.id !== raw.node : (last ? !last.roads.includes(raw.node) : raw.node !== night.start)) return null;
    for (const n of raw.stars) if (!isCount(n) || n > 3) return null;
    if (!isCount(raw.lives) || !isCount(raw.shield) || !isCount(raw.score) || !isCount(raw.scrap)) return null;
    if (raw.owed !== null && raw.owed !== 'perk' && raw.owed !== 'find' && raw.owed !== 'trade') return null;
    if (raw.owed !== null && !raw.settled) return null;
    if (raw.carry !== null && !DROP_KINDS.includes(raw.carry as DropKind)) return null;
    const totals = readTotals(raw.totals);
    if (!totals) return null;
    // `held` is masked to the night's own nodes: a bitwise OR is signed, so
    // bit 31 would fold into the profile as a negative and be salvaged to
    // zero, wiping every watch the place had earned
    if (raw.held !== undefined && !isCount(raw.held)) return null;
    const held = ((raw.held as number | undefined) ?? 0) & ((1 << night.nodes.length) - 1);
    const income = emptyIncome();
    const inc = isObj(raw.income) ? raw.income : {};
    for (const s of SCRAP_SOURCES) {
      const n = countOrZero(inc[s]);
      if (n === undefined) return null;
      income[s] = n;
    }

    run.node = night.nodes[raw.node];
    run.path.push(...path);
    run.stars.push(...(raw.stars as number[]));
    run.lives = raw.lives;
    run.shield = raw.shield;
    run.score = raw.score;
    run.scrap = raw.scrap;
    Object.assign(run.income, income);
    run.again = raw.again === true;
    run.perks.push(...ids(raw.perks).filter((id) => isRow(CONFIG.perks, id)));
    run.carry = raw.carry as DropKind | null;
    Object.assign(run.totals, totals);
    run.held = held;
    run.owed = raw.owed as Pay | null;
    Object.assign(run.reserved, reserved);
    Object.assign(run.carried, carried);
    run.spent = raw.spent;
    run.wounds = countOrZero(raw.wounds) ?? 0;
    run.fallenMet = raw.fallenMet;
    run.recovered = recovered;
    run.rescued = raw.rescued;
    run.stranger = raw.stranger as number | null;
    run.leg = raw.leg;
    run.scoreFrom = Math.min(raw.scoreFrom, raw.score);
    run.carriedScrap = raw.carriedScrap;
    run.traded = countOrZero(raw.traded) ?? 0;
    if (isCount(raw.slots) && raw.slots >= 1) run.slots = raw.slots;
    if (Array.isArray(raw.bought)) for (const i of raw.bought) if (isCount(i) && i < 8 && !run.bought.includes(i)) run.bought.push(i);
    run.ballKind = run.canPlay(ball) ? ball : 'standard';
    run.boardOver = raw.settled;

    return { run, board: raw.settled ? null : readLog(raw.board) };
  }
}

/** Bumped when a field is renamed or changes meaning — including a reshaped
 *  campaign, since `node` and `path` are node ids and an old path can still
 *  walk a legal route onto different levels, which no check can catch. A
 *  night from another version is dropped, not migrated: the loss is one
 *  unfinished night, and the stash is untouched until a night is banked. */
export const RUN_SAVE_VERSION = 5;

/** the night as written down (`Run.save`, `Run.restore`; `app/save.ts`) */
export interface SavedRun {
  v: number;
  seed: number;
  place: SceneKind;
  tier: Tier;
  dread: number;
  node: number;
  path: number[];
  stars: number[];
  lives: number;
  shield: number;
  score: number;
  scrap: number;
  income: Record<ScrapSource, number>;
  again: boolean;
  perks: string[];
  carry: DropKind | null;
  ball: BallKind;
  paddle: PaddleKind;
  bearer: Bearer;
  totals: Totals;
  owed: Pay | null;
  held: number;
  reserved: Record<BallKind, number>;
  carried: Record<BallKind, number>;
  spent: number;
  wounds: number;
  fallen: FallenOnRoad | null;
  fallenMet: boolean;
  recovered: { balls: Record<BallKind, number>; scrap: number; paddle: PaddleKind | null } | null;
  rescued: boolean;
  stranger: number | null;
  strangers: number | null;
  leg: number;
  scoreFrom: number;
  carriedScrap: number;
  traded: number;
  bought: number[];
  slots: number;
  settled: boolean;
  board: BoardLog | null;
}

/** a field added since the save (no version bump) is zero; one present
 *  must be a count. `undefined` for a refusal */
function countOrZero(v: unknown): number | undefined {
  if (v === undefined) return 0;
  return isCount(v) ? v : undefined;
}

/** the bag with nothing in it: every row as written */
export const noMods = (): RunMods => ({
  paddle: 1, pace: 1, shield: CONFIG.breach.shield, blast: 0, pierce: 0, drops: 1, knock: 1,
  burn: 1, chill: 1, arc: 0, pull: 1, charge: 1, vs: 1,
  contact: 1, charges: 0, paddleGain: 1,
});


function readPack(raw: unknown): Record<BallKind, number> | null {
  if (!isObj(raw)) return null;
  const out = noBalls();
  for (const k of BALL_KINDS) {
    const n = countOrZero(raw[k]);
    if (n === undefined) return null;
    out[k] = k === 'standard' ? 0 : n;
  }
  return out;
}

/** `undefined` for a refusal */
function readFallen(raw: unknown): FallenOnRoad | undefined {
  if (!isObj(raw) || !isCount(raw.depth) || !isCount(raw.scrap)) return undefined;
  const balls = readPack(raw.balls);
  if (!balls) return undefined;
  return {
    depth: raw.depth,
    balls,
    scrap: raw.scrap,
    paddle: isRow(CONFIG.paddles, raw.paddle) ? raw.paddle : 'hands',
    turned: raw.turned === true,
  };
}

/** who went out, or null: a role the table lacks refuses the night, and an
 *  unknown trait is dropped */
function readBearer(raw: unknown): Bearer | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !isRow(CONFIG.roles, raw.role)) return null;
  return { id: raw.id, role: raw.role, traits: ids(raw.traits).filter((t): t is TraitId => isRow(CONFIG.traits, t)) };
}

function readRecovered(raw: unknown): { balls: Record<BallKind, number>; scrap: number; paddle: PaddleKind | null } | undefined {
  if (!isObj(raw) || !isCount(raw.scrap)) return undefined;
  const balls = readPack(raw.balls);
  const paddle = isRow(CONFIG.paddles, raw.paddle) && raw.paddle !== 'hands' ? raw.paddle : null;
  return balls ? { balls, scrap: raw.scrap, paddle } : undefined;
}

function readRows<K extends string>(base: Record<K, RowRecord>, raw: unknown): Record<K, RowRecord> | null {
  const src = isObj(raw) ? raw : {};
  const out = {} as Record<K, RowRecord>;
  for (const k of Object.keys(base) as K[]) {
    const rec = emptyRowRecord();
    const from = src[k];
    if (from !== undefined) {
      if (!isObj(from)) return null;
      for (const f of Object.keys(rec) as (keyof RowRecord)[]) {
        const n = countOrZero(from[f]);
        if (n === undefined) return null;
        rec[f] = n;
      }
    }
    out[k] = rec;
  }
  return out;
}

function readTotals(raw: unknown): Totals | null {
  if (!isObj(raw)) return null;
  const out = emptyTotals();
  for (const k of ['kills', 'hits', 'breaches', 'ballsLost', 'livesLost', 'perfect', 'boards', 'ticks'] as const) {
    const n = countOrZero(raw[k]);
    if (n === undefined) return null;
    out[k] = n;
  }
  const by = isObj(raw.killsBy) ? raw.killsBy : {};
  for (const t of ZOMBIE_TYPES) {
    const n = countOrZero(by[t]);
    if (n === undefined) return null;
    out.killsBy[t] = n;
  }
  const dr = isObj(raw.drops) ? raw.drops : {};
  for (const k of DROP_KINDS) {
    const n = countOrZero(dr[k]);
    if (n === undefined) return null;
    out.drops[k] = n;
  }
  const byBall = readRows(out.byBall, raw.byBall);
  const byPaddle = readRows(out.byPaddle, raw.byPaddle);
  if (!byBall || !byPaddle) return null;
  out.byBall = byBall;
  out.byPaddle = byPaddle;
  return out;
}

/** a number as JSON left it: NaN (a target of "none") comes back as null */
const finiteOr = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** mods off a disk: a field the log predates is the row as
 *  written, one present must be a number; null for anything else */
function readMods(raw: unknown): RunMods | null {
  if (!isObj(raw)) return null;
  const mods = noMods();
  for (const k of Object.keys(mods) as (keyof RunMods)[]) {
    const v = raw[k];
    if (v === undefined) continue;
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    mods[k] = v;
  }
  return mods;
}

/** the board log, or null — not fatal to the run: the board restarts */
function readLog(raw: unknown): BoardLog | null {
  if (!isObj(raw) || !isObj(raw.ledger) || !Array.isArray(raw.frames)) return null;
  if (!isCount(raw.startedAt) || !isCount(raw.ticks) || !isCount(raw.hash)) return null;
  if (raw.ticks < raw.startedAt || raw.ticks - raw.startedAt > MAX_BOARD_TICKS || raw.frames.length > MAX_BOARD_TICKS) return null;
  const L = raw.ledger;
  if (!isCount(L.lives) || !isCount(L.score) || !isCount(L.shield)) return null;
  if (!isRow(CONFIG.balls, L.ball) || !isRow(CONFIG.paddles, L.paddle)) return null;
  if (L.role !== undefined && !isRow(CONFIG.roles, L.role)) return null;
  const role: RoleKind = L.role ?? 'sentry';
  const carry = L.carry === null || L.carry === undefined ? null : DROP_KINDS.includes(L.carry as DropKind) ? L.carry as DropKind : undefined;
  if (carry === undefined) return null;
  const mods = readMods(L.mods);
  if (!mods) return null;
  // the bag, when the board had one: every kind's numbers read as the
  // opening's are, and a kind it plays with no numbers is not a bag
  let bag: Ledger['bag'];
  if (L.bag !== undefined) {
    if (!isObj(L.bag) || !isObj(L.bag.mods)) return null;
    const carried = readPack(L.bag.carried);
    if (!carried) return null;
    const by: Partial<Record<BallKind, RunMods>> = {};
    for (const k of BALL_KINDS) {
      if (L.bag.mods[k] === undefined) continue;
      const m = readMods(L.bag.mods[k]);
      if (!m) return null;
      by[k] = m;
    }
    if (!by.standard || BALL_KINDS.some((k) => carried[k] > 0 && !by[k])) return null;
    bag = { carried, mods: by };
  }
  const frames: Frame[] = [];
  let lastTick = -1;
  for (const f of raw.frames) {
    if (!isObj(f) || !isCount(f.tick) || f.tick <= lastTick || typeof f.launch !== 'boolean') return null;
    lastTick = f.tick;
    frames.push({ tick: f.tick, move: finiteOr(f.move, 0), target: finiteOr(f.target, NaN), launch: f.launch, swap: f.swap === true });
  }
  return {
    startedAt: raw.startedAt,
    ledger: { lives: L.lives, score: L.score, shield: L.shield, ball: L.ball, paddle: L.paddle, role, mods, carry, ...(bag ? { bag } : {}) },
    frames,
    ticks: raw.ticks,
    hash: raw.hash,
  };
}
