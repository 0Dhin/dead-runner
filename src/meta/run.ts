// THE RUN — one walk through one night, and the ledger that walk carries
// (plan §8 P4). Lives, shield pips, the perks held, the drop carried, and the
// scrap banked; which node the player is standing on, which roads lead out of
// it, and which board each one is.
//
// THE LEDGER HAS ONE OWNER AT A TIME. The run owns it between boards; the sim
// owns it while a board is being played. `board()` and `ledger()` hand a board
// over, `finish(sim)` takes it back — and in between, nothing here reaches
// into a sim that is running, and nothing in the sim knows a night exists.
// (`Sim.startBoard`, and `Ledger` in `sim/types.ts`.)
//
// Perks vanish at dawn; scrap does not — that sentence is the whole economy
// (docs/night.md), and it is why `perks` lives on the run and `scrap` is what
// the run hands the profile at the end of it.
//
// Headless and deterministic from (seed, choices), exactly as `src/sim/` is.

import { CONFIG, type BallDef, type BallKind, type DropKind, type EncounterDef, type PaddleDef, type PaddleKind, type Pay, type RunMods, type SceneKind, type ZombieType } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import type { Ledger } from '../sim/types.ts';
import type { Sim } from '../sim/sim.ts';
import { boardFor } from './board.ts';
import { nightFor, type Night, type NightNode } from './night.ts';

/** How a night ends. It is still `running` right up until Dawn is cleared.
 *  `left` is the pause sheet's two buttons: walking away is not being
 *  overrun, and a result screen that calls it that is lying to the player. */
export type Outcome = 'running' | 'dawn' | 'overrun' | 'left';

/** What the night's totals are, for the results screens and P6's stats. The
 *  sim's own `Stats` is one board; these are all of them added up. */
export interface Totals {
  kills: number;
  killsBy: Record<ZombieType, number>;
  hits: number;
  breaches: number;
  ballsLost: number;
  livesLost: number;
  /** drops caught, by kind */
  drops: Record<DropKind, number>;
  /** boards cleared with three stars: no life lost, not one through */
  perfect: number;
  boards: number;
  /** sim ticks spent ON boards — not wall-clock, and not the map time between
   *  them. What W11 means by how long the night took */
  ticks: number;
}

export interface RunOpts {
  /** the run's seed. The daily's is the date's (`meta/daily.ts`) */
  seed: number;
  /** what the profile has unlocked. Until P6 that is the street */
  places?: readonly SceneKind[];
  /** a route made elsewhere — the daily's, or a fixed one in a test */
  night?: Night;
  /** how deep into the route to open, 0..nodes−1 — a DEPTH, not a node id,
   *  because at a fork those stop lining up and "board 4 of 7" is what the
   *  dev keys and the HUD both count in. It opens on that layer's primary
   *  road. Dev only: `?node=` and the `[` `]` keys. */
  at?: number;
  /** PRACTICE: unscored, and it pays nothing at all — no scrap, no finds, no
   *  hour cards (docs/night.md). That rule is load-bearing: it keeps the
   *  collection fillable only by real nights and keeps the daily a fair
   *  contest, so it lives in the model rather than in whoever starts one. */
  practice?: boolean;
  /** DEV AND THE SHOTS HARNESS: play this board at every node instead of the
   *  generated one, so `?cal=1` is the same picture it was before the night
   *  existed. The ledger, the route and the map are untouched by it. */
  pin?: EncounterDef | null;
  /** what the loadout takes in. The profile remembers the paddle between
   *  nights; the app hands it over here rather than reaching in afterwards */
  paddle?: PaddleKind;
  ball?: BallKind;
}

/** what a find's id names, across the tables a find can hand over */
export type Found = { kind: 'paddle'; def: PaddleDef } | { kind: 'ball'; def: BallDef };

export function foundRow(id: string): Found | null {
  if (id in CONFIG.paddles) return { kind: 'paddle', def: CONFIG.paddles[id as PaddleKind] };
  if (id in CONFIG.balls) return { kind: 'ball', def: CONFIG.balls[id as BallKind] };
  return null;
}

export class Run {
  readonly seed: number;
  readonly night: Night;
  readonly pin: EncounterDef | null;
  readonly practice: boolean;

  /** where the player is standing */
  node: NightNode;
  /** the road walked so far, oldest first — the map's amber line */
  readonly path: NightNode[] = [];
  /** stars earned at each node of `path`, same order */
  readonly stars: number[] = [];

  lives = CONFIG.run.lives;
  shield = CONFIG.breach.shield;
  score = 0;
  scrap = 0;
  /** perks held for this night only. P9 fills the pool they are drawn from;
   *  the run only ever holds the ids */
  readonly perks: string[] = [];
  /** the drop chosen at a find, to carry into the next board. Held here
   *  because the run is what survives between boards; W8 sets it and the
   *  board's opening spends it (P5) */
  carry: DropKind | null = null;
  /** which ball the run takes in. The loadout (W3) picks it and the ball sheet
   *  (W4) is what opens when there is more than one row to pick from. */
  ballKind: BallKind = 'standard';
  /** …and which paddle. The loadout's Paddle row opens the sheet; the
   *  profile keeps the choice between nights (`Profile.paddle`). */
  paddleKind: PaddleKind = 'cordon';

  readonly totals: Totals = {
    kills: 0, killsBy: { walker: 0, runner: 0, brute: 0 }, hits: 0, breaches: 0, ballsLost: 0, livesLost: 0,
    drops: { multi: 0, pierce: 0, blast: 0 }, perfect: 0, boards: 0, ticks: 0,
  };
  outcome: Outcome = 'running';
  /** what the node just cleared owes, until a screen answers for it: a draft
   *  to take or skip, an item to keep or bank. `null` between times. */
  owed: Pay | null = null;
  /** the board on this node is over — the next thing is a road, not a tick */
  private settled = false;

  constructor(o: RunOpts) {
    this.seed = o.seed >>> 0;
    this.night = o.night ?? nightFor(this.seed, o.places);
    this.pin = o.pin ?? null;
    this.practice = o.practice ?? false;
    const depth = Math.min(Math.max(0, o.at ?? 0), this.night.layers.length - 1);
    this.node = this.night.nodes[this.night.layers[depth][0]];
    if (o.paddle) this.paddleKind = o.paddle;
    if (o.ball) this.ballKind = o.ball;
  }

  /** how deep into the night, 0-based — the map's column, and `n of seven` */
  get depth(): number {
    return this.node.depth;
  }

  /** how many boards this night is — the "of seven" the HUD and the map count in */
  get length(): number {
    return this.night.layers.length;
  }

  get done(): boolean {
    return this.outcome !== 'running';
  }

  /** The board the player is standing on. Stable for (run, node): re-entering
   *  a node plays the same board, which is what makes a daily a fair contest. */
  board(): EncounterDef {
    return this.pin ?? boardFor(this.seed, this.node);
  }

  /** …and what it opens with. The sim takes this and hands it back. */
  ledger(): Ledger {
    return { lives: this.lives, score: this.score, shield: this.shield, ball: this.ballKind, paddle: this.paddleKind, mods: this.mods(), carry: this.carry };
  }

  /**
   * What the perks held add up to. Each FIELD has its own rule — widths,
   * rates and shoves multiply, pips and windows take the best, charges add —
   * and that is six lines here rather than a rule per perk, which is what
   * keeps `CONFIG.perks` a table P9 can pour rows into without touching code.
   */
  mods(): RunMods {
    const out: RunMods = { paddle: 1, shield: CONFIG.breach.shield, blast: 0, pierce: 0, drops: 1, knock: 1 };
    for (const id of this.perks) {
      const m = CONFIG.perks[id]?.mods;
      if (!m) continue;
      if (m.paddle) out.paddle *= m.paddle;
      if (m.shield) out.shield = Math.max(out.shield, m.shield);
      if (m.blast) out.blast += m.blast;
      if (m.pierce) out.pierce = Math.max(out.pierce, m.pierce);
      if (m.drops) out.drops *= m.drops;
      if (m.knock) out.knock *= m.knock;
    }
    return out;
  }

  /**
   * The cards a Take One offers: three of them, never one already held, and
   * stable for (run, node) — leaving the screen and coming back is the same
   * draft, or a player could reroll by tapping away.
   *
   * Weighted by TIER, without replacement (`night.tierWeight`): commons
   * carry the draft and a prized row is a rare sight — the same rare sight
   * for everyone, because the walk is seeded per (run, node) like the rest.
   */
  draft(): string[] {
    const pool = Object.keys(CONFIG.perks).filter((id) => !this.perks.includes(id));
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

  /** the drop chosen at a find, to fall at the next board's opening */
  carryDrop(kind: DropKind): void {
    this.carry = kind;
  }

  /**
   * WHAT A FIND HANDS OVER: one row marked `find` that the player does not
   * own yet, or nothing — and nothing is the duplicate case W8 already
   * specifies, which pays scrap instead. Stable for (run, node), like the
   * draft, so leaving the screen is not a reroll. The run does not know what
   * is owned; the app tells it, because the profile is the profile's.
   */
  find(owned: readonly string[]): string | null {
    // every `find` row across the tables a find can hand over — paddles and
    // balls — that the player does not yet own, paddles first so the pool's
    // order is stable when a table grows
    const pool: string[] = [
      ...(Object.keys(CONFIG.paddles) as PaddleKind[]).filter((id) => CONFIG.paddles[id].find),
      ...(Object.keys(CONFIG.balls) as BallKind[]).filter((id) => CONFIG.balls[id].find),
    ].filter((id) => !owned.includes(id));
    if (pool.length === 0) return null;
    const r = new Prng((this.seed ^ Math.imul(this.node.id + 1, 0x2545f491)) >>> 0);
    return pool[Math.floor(r.next() * pool.length)];
  }

  /** The roads out of here. Two at a fork, one otherwise, none at Dawn. */
  roads(): NightNode[] {
    return this.node.roads.map((id) => this.night.nodes[id]);
  }

  /**
   * The board ended. Take the ledger back, add its tally to the night's, and
   * settle what the node pays — a shelter's pips land straight away because
   * there is no choice in them; a draft or a find is `owed` until a screen
   * answers for it.
   */
  finish(sim: Sim): void {
    if (this.done || this.settled) return;
    this.lives = sim.lives;
    this.score = sim.score;
    this.shield = sim.shield;
    this.totals.kills += sim.stats.kills;
    for (const t of Object.keys(this.totals.killsBy) as ZombieType[]) this.totals.killsBy[t] += sim.stats.killsBy[t];
    for (const k of Object.keys(this.totals.drops) as DropKind[]) this.totals.drops[k] += sim.stats.drops[k];
    if (sim.stars === 3) this.totals.perfect++;
    this.totals.hits += sim.stats.hits;
    this.totals.breaches += sim.stats.breaches;
    this.totals.ballsLost += sim.stats.ballsLost;
    this.totals.livesLost += sim.stats.livesLost;
    this.totals.ticks += sim.tick - sim.stats.startedAt;
    // the drop was carried INTO this board, and this board is over
    this.carry = null;
    this.settled = true;

    // the road walked includes the board that ended it: W10 puts the loss on
    // a capture of WHERE it happened, so the last node is not lost with it
    this.path.push(this.node);
    this.stars.push(sim.stars);

    if (sim.phase !== 'cleared') {
      // banked on a loss — what you KEEP is listed before what you lost (W10),
      // and this is the "kept" half
      this.scrap += CONFIG.night.pay.overrun * this.totals.boards;
      this.outcome = 'overrun';
      return;
    }

    this.totals.boards++;
    const pays = CONFIG.night.types[this.node.type].pays;
    if (pays === 'shield') this.shield = Math.min(CONFIG.breach.shield, this.shield + CONFIG.night.pay.shield);
    else if (pays !== 'none') this.owed = pays;

    // no road out of it is Dawn. The perks are NOT cleared here: they vanish
    // by the run being over, and W11's two lists are what you were holding
    if (this.node.roads.length === 0) this.outcome = 'dawn';
  }

  /** Take what the node offered — a perk into the night, an item into the
   *  permanent pool (P6's profile is what will remember the second). */
  keep(id: string): void {
    const def = this.owed === 'perk' ? CONFIG.perks[id] : undefined;
    if (def) {
      this.perks.push(id);
      // the once-paid half: a life and a handful of scrap are not per-board
      // numbers, so they land here rather than in the bag
      if (def.once?.lives) this.lives += def.once.lives;
      if (def.once?.scrap) this.scrap += def.once.scrap;
    }
    this.owed = null;
  }

  /** …or bank it instead. A skipped draft and a find you already own are the
   *  two places scrap comes from mid-night (docs/night.md). */
  bank(): void {
    if (this.owed === 'perk') this.scrap += CONFIG.night.pay.skip;
    else if (this.owed === 'find') this.scrap += CONFIG.night.pay.duplicate;
    this.owed = null;
  }

  /**
   * End the night from the pause sheet. Leaving keeps what was banked —
   * Gray is the neutral role and banking scrap is what it is for — and
   * abandoning does not, which is the whole difference between the two
   * buttons and why one of them is Destructive (docs/ui.md).
   */
  leave(keepScrap = true): void {
    if (this.done) return;
    if (keepScrap) this.scrap += CONFIG.night.pay.overrun * this.totals.boards;
    else this.scrap = 0;
    this.owed = null;
    this.outcome = 'left';
  }

  /**
   * Take a road. Without an argument it takes the first, which is what the
   * autopilot and the dev keys do; the map passes the node the player tapped.
   *
   * Walking on without answering the draft banks it — which is exactly what
   * leaving the screen does, so it is the same rule stated once.
   */
  go(to: NightNode | number = this.node.roads[0]): NightNode {
    if (this.done) throw new Error('the night is over');
    if (!this.settled) throw new Error('the board on this node has not finished');
    const id = typeof to === 'number' ? to : to.id;
    if (!this.node.roads.includes(id)) throw new Error(`no road from ${this.node.id} to ${id}`);
    if (this.owed) this.bank();
    this.node = this.night.nodes[id];
    this.settled = false;
    return this.node;
  }
}
