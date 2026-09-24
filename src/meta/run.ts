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
// (docs/systems/run.md), and it is why `perks` lives on the run and `scrap` is what
// the run hands the profile at the end of it.
//
// A NIGHT CAN BE LEFT AND COME BACK TO (2026-09-17). `save()` is the ledger
// as a plain record, and `restore()` reads one back — off a disk, so it is
// read the way the profile is: `unknown` in, and a run out only if every
// field is the thing it claims to be. A board in progress rides along as its
// input log (`BoardLog`, `sim/replay.ts`); the run only carries it.
//
// Headless and deterministic from (seed, choices), exactly as `src/sim/` is.

import { BALL_KINDS, CONFIG, DROP_KINDS, PADDLE_KINDS, PERK_IDS, ZOMBIE_TYPES, type BallDef, type BallKind, type DropKind, type EncounterDef, type PaddleDef, type PaddleKind, type Pay, type RunMods, type SceneKind, type SurvivorKind, type Tier, type ZombieType } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import type { Ledger } from '../sim/types.ts';
import type { Sim } from '../sim/sim.ts';
import { MAX_BOARD_TICKS, type BoardLog, type Frame } from '../sim/replay.ts';
import { boardFor } from './board.ts';
import { isSiege, nightFor, type Night, type NightNode } from './night.ts';
import { ids, isCount, isObj, isRow } from './salvage.ts';
import { copyRecords, emptyRowRecord, recordsFor, type RowRecord } from './record.ts';
import { marksOf } from '../config/marks.ts';
import { clamp } from '../math.ts';

/** How a night ends. It is still `running` right up until Dawn is cleared —
 *  and a night LEFT FOR NOW is still running: it is written down and waits.
 *  `left` is giving it up: walking away is not being overrun, and a result
 *  screen that calls it that is lying to the player. */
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
  /** THE RECORD PER ROW, per board (`meta/record.ts`): what each ball and
   *  each shield did on the boards it was held on this night. A night can
   *  change its row between boards, so the board is the unit, and the sim's
   *  own row at `finish` says whose the board was. */
  byBall: Record<BallKind, RowRecord>;
  byPaddle: Record<PaddleKind, RowRecord>;
}

const emptyTotals = (): Totals => ({
  kills: 0, killsBy: { walker: 0, runner: 0, brute: 0 }, hits: 0, breaches: 0, ballsLost: 0, livesLost: 0,
  drops: { multi: 0, pierce: 0, blast: 0 }, perfect: 0, boards: 0, ticks: 0,
  byBall: recordsFor(BALL_KINDS, emptyRowRecord),
  byPaddle: recordsFor(PADDLE_KINDS, emptyRowRecord),
});

export interface RunOpts {
  /** WHERE, and HOW HARD — the whole of what a night is chosen to be
   *  (docs/systems/night-and-board.md). Tonight's picker hands these over, the campaign table
   *  does the rest, and the seed follows from the pair. */
  place: SceneKind;
  tier: Tier;
  /** `?seed=` — a dev override of the campaign's own seed. The ROUTE is a
   *  table and does not move; what moves is which arrangement each level
   *  draws, and the draft and the find. A run so shaped is never kept. */
  seed?: number;
  /** how deep into the route to open, 0..nodes−1 — a DEPTH, not a node id,
   *  because at a fork those stop lining up and "board 4 of 7" is what the
   *  dev keys and the HUD both count in. It opens on that layer's primary
   *  road. Dev only: `?node=` and the `[` `]` keys. */
  at?: number;
  /** DEV AND THE SHOTS HARNESS: play this board at every node instead of the
   *  generated one, so `?cal=1` is the same picture it was before the night
   *  existed. The ledger, the route and the map are untouched by it. */
  pin?: EncounterDef | null;
  /** what the loadout takes in. The profile remembers the paddle between
   *  nights; the app hands it over here rather than reaching in afterwards */
  paddle?: PaddleKind;
  ball?: BallKind;
  /** …and who walks it. The renderer wears the row; the sim never learns */
  survivor?: SurvivorKind;
  /** THIS CAMPAIGN HAS BEEN BEATEN BEFORE (`beaten`, decided by the app
   *  where a night is made): its base pay lands at `night.pay.repeat` */
  again?: boolean;
  /** THE PACK (2026-09-24): the balls this night reserves from the stash —
   *  what the loadout packed, as far as the stash holds it (`packFor`). The
   *  stash is not touched until the night is banked */
  pack?: Record<BallKind, number>;
  /** THE FALLEN waiting in this place, if any (`Profile.fallen`): met on
   *  their layer, whichever road — the app hands it over, because the run
   *  does not know the profile */
  fallen?: FallenOnRoad | null;
  /** A LEG OF A WALK (2026-09-24): the night before's dawn walked on from,
   *  and everything it carries into this place */
  walk?: WalkLeg;
  /** `?ball=` (dev and the harnesses): this ball on every board, whatever
   *  the pack holds and never spent — a shaped run banks nothing anyway.
   *  It pinned the row before balls were spent, and the per-row ball test
   *  photographs through it (found in review: it had quietly become the
   *  Standard) */
  pinBall?: BallKind;
  /** DREAD (2026-09-24, `CONFIG.dread`): the rungs past Hard this night is
   *  asked for — only ever on Hard, and never past what is open (the app
   *  decides, off the profile) */
  dread?: number;
  /** the pack's slots (`packSlots`), and the marks held (`Profile.marks`) */
  slots?: number;
  marks?: Record<string, number>;
  /** THE LOCAL DAY THIS RUN BEGAN ON (`dayIndex`, 2026-09-22): a siege's
   *  kit is the day's and its best is kept per day, so a run that crosses
   *  midnight stays the day's it started on. 0 on a route, which has no
   *  use for it. */
  day?: number;
}

/** ONE THING A TRADER SELLS (`Run.wares`) */
export type Ware =
  | { kind: 'balls'; ball: BallKind; n: number; price: number }
  | { kind: 'pips'; n: number; price: number }
  | { kind: 'drop'; drop: DropKind; price: number };

/** THE FALLEN, as a night meets them: the layer they stand on and what they
 *  carry — the profile's record, minus the place, which the night already is */
export interface FallenOnRoad {
  depth: number;
  balls: Record<BallKind, number>;
  scrap: number;
  survivor: SurvivorKind;
  paddle: PaddleKind;
}

/** WHAT A WALK CARRIES FROM ONE DAWN INTO THE NEXT PLACE (2026-09-24): which
 *  leg this is, the score so far, the lives and pips left, the perks held,
 *  the balls reserved from the stash and those still in the pack, and every
 *  scrap the walk has earned — banked only when the player goes home */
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

/** WHERE A NIGHT'S SCRAP CAME FROM (2026-09-21). The endings say it in
 *  words, the give-up sheet previews it, and `npm run economy` counts it —
 *  one ledger, so a number on a screen and a number in the instrument are
 *  the same number. */
export type ScrapSource = 'boards' | 'dawn' | 'hardRoad' | 'skips' | 'duplicates' | 'perks' | 'waves';
export const SCRAP_SOURCES: readonly ScrapSource[] = ['boards', 'dawn', 'hardRoad', 'skips', 'duplicates', 'perks', 'waves'];
export const emptyIncome = (): Record<ScrapSource, number> => ({ boards: 0, dawn: 0, hardRoad: 0, skips: 0, duplicates: 0, perks: 0, waves: 0 });

/** what a find's id names, across the tables a find can hand over. The ROW
 *  KEY comes back beside the row, because a picture is looked up by the same
 *  string the row is (`ui/art.ts`) and a def carries no name of its own */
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
  /** the dev switch's ball (`RunOpts.pinBall`), or none */
  readonly pinBall: BallKind | null;
  /** THE MARKS THE PLAYER HAS (`Profile.marks`, 2026-09-24), by row — set
   *  by the app wherever the profile changes, never saved with the run: a
   *  mark bought while a night waits is the next board's, like a shield */
  marks: Record<string, number> = {};
  /** …and the pack's slots (`CONFIG.stash.packs`), fixed when it was packed */
  slots = 3;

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
  /** …and where each of it came from; the sources sum to `scrap` */
  readonly income = emptyIncome();
  /** a campaign beaten before pays its base at the repeat rate */
  again = false;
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
  /** …and WHO. A night is walked as one survivor (`CONFIG.survivors`); the
   *  renderer wears the row's cloth and the profile keeps a record per
   *  survivor. The sim never learns — there is nothing yet for it to learn. */
  survivorKind: SurvivorKind = 'sentry';
  /** WHO HOLDS THE OPEN BOARD: the thumb, or the Relief
   *  (`CONFIG.survivors[].relief`). Decided where a board opens
   *  (`reliefHolds`, `main.ts`) and read back at `finish`: a board the unit
   *  held is STRUCK from the tally — no score, no record, no find, no
   *  draft, not a board survived — and marks no watch as stood. Lives and
   *  pips come back as the sim left them: a unit that loses a life has lost
   *  yours. Never saved: it is derived again wherever a board opens. */
  watch: 'hand' | 'relief' = 'hand';
  /** THE WATCHES STOOD THIS NIGHT: a bitmask of the LEVELS cleared by hand,
   *  by node id — the profile's `held` in miniature, so a level cleared
   *  earlier tonight is one the Relief may hold tonight, and `recordNight`
   *  folds it into this (place, tier)'s record. One number, because a night
   *  is one place at one difficulty. */
  held = 0;
  /** THE SIEGE'S TWO NUMBERS (2026-09-22): the day it began on (`RunOpts.day`)
   *  and the wave it reached — the wave whose bodies were walking on when
   *  the last life went (`Sim.waveOn`), read back at `finish`. Both 0 on a
   *  route. */
  day = 0;
  wave = 0;

  /** THE PACK (2026-09-24): the balls RESERVED from the stash for this
   *  night — or this walk, which reserves once — and the balls still IN the
   *  pack, which a board played on one spends and a find adds to. The stash
   *  is settled off the two when the night is banked (`recordNight`), never
   *  before, so a night that is not banked costs nothing. */
  readonly reserved: Record<BallKind, number> = noPack();
  readonly carried: Record<BallKind, number> = noPack();
  /** balls played off the pack this night */
  spent = 0;
  /** THE FALLEN in this place, if there is one to meet, and whether they
   *  have been: met on the board of their layer, and RECOVERED if they were
   *  put down there — what they carried then lands in the stash whatever
   *  happens to the rest of the night */
  readonly fallen: FallenOnRoad | null = null;
  fallenMet = false;
  recovered: { balls: Record<BallKind, number>; scrap: number; paddle: PaddleKind | null } | null = null;
  /** THE WALK (2026-09-24): which leg of one this night is (0 is a night on
   *  its own), the score it opened at — the night's records keep only its
   *  own — and the scrap earlier legs carried in */
  leg = 0;
  scoreFrom = 0;
  carriedScrap = 0;
  /** THE TRADER (2026-09-24): scrap spent at traders this night — the
   *  ledger's one way OUT, so the sources less this are the night's scrap —
   *  and the wares bought at the stall this node, by index */
  traded = 0;
  readonly bought: number[] = [];

  readonly totals: Totals = emptyTotals();
  outcome: Outcome = 'running';
  /** what the node just cleared owes, until a screen answers for it: a draft
   *  to take or skip, an item to keep or bank. `null` between times. */
  owed: Pay | null = null;
  /** the board on this node is over — the next thing is a road, not a tick */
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
    if (o.survivor) this.survivorKind = o.survivor;
    // a siege carries nothing: its rows are the day's, and it is a sitting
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

  /** the pips the shield in hand can carry (`PaddleDef.pips`): none bare-handed */
  pips(): number {
    return Math.min(CONFIG.breach.shield, CONFIG.paddles[this.paddleKind].pips ?? CONFIG.breach.shield);
  }

  /** CAN THE NEXT BOARD BE PLAYED ON THIS BALL: the Standard always, any
   *  other while the pack still holds one */
  canPlay(kind: BallKind): boolean {
    // a siege plays the day's kit, which is nobody's pack — and a dev
    // switch's ball is the harness's, whatever the pack holds
    return this.siege || kind === 'standard' || kind === this.pinBall || (this.carried[kind] ?? 0) > 0;
  }

  /** THE PACK CHANGED on the loadout, before the night began — never after
   *  a board has been played, and never on a later leg of a walk, whose pack
   *  is what the walk carried in */
  /** A SURVIVOR'S KIT TAKEN UP (2026-09-24, `kitForRun`): the shield, the
   *  pack's slots and the pack, when the survivor is chosen before a night
   *  begins — under `repack`'s own guard, since a night under way keeps
   *  what it went out with */
  takeKit(kit: { paddle: PaddleKind; slots: number; pack: Record<BallKind, number> }): void {
    if (this.path.length > 0 || this.leg > 0 || this.siege) return;
    this.paddleKind = kit.paddle;
    this.slots = kit.slots;
    this.repack(kit.pack);
  }

  repack(pack: Record<BallKind, number>): void {
    if (this.path.length > 0 || this.leg > 0 || this.siege) return;
    // never over the pack's own slots, whatever a sheet asked for
    let room = this.slots;
    for (const k of BALL_KINDS) {
      const n = k === 'standard' ? 0 : Math.min(room, pack[k] ?? 0);
      this.reserved[k] = this.carried[k] = n;
      room -= n;
    }
    if (!this.canPlay(this.ballKind)) this.ballKind = 'standard';
  }

  /** IS THE FALLEN ON THIS NODE'S BOARD: their layer, either road, and not
   *  yet met tonight */
  fallenOn(node: NightNode = this.node): boolean {
    return this.fallen !== null && !this.fallenMet && node.depth === this.fallen.depth;
  }

  /** how deep into the night, 0-based — the map's column, and `n of seven` */
  get depth(): number {
    return this.node.depth;
  }

  /** how many boards this night is — the "of seven" the HUD and the map count in */
  get length(): number {
    return this.night.layers.length;
  }

  /** WHERE this night is walked, and HOW HARD it was asked to be. A night is
   *  one place at one difficulty now, so both are the night's rather than
   *  the node's — the node agrees, and `test/night.test.ts` holds it. */
  get place(): SceneKind {
    return this.night.place;
  }

  get tier(): Tier {
    return this.night.tier;
  }

  /** the rungs of Dread this night was asked for — the night's, as every
   *  node agrees */
  get dread(): number {
    return this.night.nodes[0]?.dread ?? 0;
  }

  /** A SIEGE (2026-09-22): one board that never ends. No Dawn to settle, no
   *  map, no draft, no find, no watch to hold — and never written down, a
   *  run being a sitting (`meta/siege.ts` is what survives a killed app). */
  get siege(): boolean {
    return isSiege(this.place);
  }

  get done(): boolean {
    return this.outcome !== 'running';
  }

  /** BETWEEN BOARDS: the board on this node has finished and been taken back,
   *  and what is next is a screen and a road. False while a board is open,
   *  which is when the sim owns the ledger and this run's copy is stale. */
  get settled(): boolean {
    return this.boardOver;
  }

  /** The board the player is standing on. Stable for (run, node): re-entering
   *  a node plays the same board, which is what makes a daily a fair contest. */
  board(): EncounterDef {
    const base = this.pin ?? boardFor(this.seed, this.node);
    // THE FALLEN WALKS WITH THEM (2026-09-24): one more body on their
    // layer's board, marked, tougher, walking on a few seconds in across the
    // middle of the lane. Appended LAST, so every other body keeps the
    // stream it had (`Sim.append` seeds by schedule order) and the board is
    // the board it always was, plus one.
    if (!this.fallenOn()) return base;
    const F = CONFIG.stash.fallen;
    // …AND ON A BOARD ALREADY AT THE QUEUE'S CAP, one body makes room: the
    // Park's Nest at Hard and five rungs of Dread spends exactly
    // `board.maxTotal`, and one more threw out of `new Sim` (found in review)
    let over = base.waves.reduce((n, w) => n + w.count, 0) + 1 - CONFIG.board.maxTotal;
    const waves = base.waves.map((w) => ({ ...w }));
    for (let i = waves.length - 1; i >= 0 && over > 0; i--) {
      const take = Math.min(over, waves[i].count - 1);
      waves[i].count -= take;
      over -= take;
    }
    return { ...base, waves: [...waves, { type: 'walker', count: 1, at: F.at, gap: 1, from: F.from, to: F.to, fallen: true }] };
  }

  /** …and what it opens with. The sim takes this and hands it back. */
  ledger(relief = false): Ledger {
    // A BOARD THE RELIEF HOLDS IS PLAYED ON THE STANDARD (2026-09-24): it
    // banks nothing, so it may spend nothing — the pick waits for the next
    // board the thumb plays
    const ball = relief || !this.canPlay(this.ballKind) ? 'standard' : this.ballKind;
    return { lives: this.lives, score: this.score, shield: this.shield, ball, paddle: this.paddleKind, survivor: this.survivorKind, mods: this.mods(ball), carry: this.carry };
  }

  /**
   * What the perks held add up to. Each FIELD has its own rule — widths,
   * rates and shoves multiply, pips and windows take the best, charges add —
   * and that is six lines here rather than a rule per perk, which is what
   * keeps `CONFIG.perks` a table P9 can pour rows into without touching code.
   */
  mods(ball?: BallKind): RunMods {
    const out = noMods();
    // THE MARKS FIRST (`CONFIG.marks`, 2026-09-24): the ball's and the
    // shield's own upgrades, permanent, for the boards played on them — the
    // same dials a night's perks turn, folded by the same rules below
    const bags: Partial<RunMods>[] = [];
    for (const row of [ball, this.paddleKind]) {
      if (!row) continue;
      const n = Math.min(this.marks[row] ?? 0, marksOf(row).length);
      for (let i = 0; i < n; i++) bags.push(marksOf(row)[i].mods);
    }
    for (const id of this.perks) {
      const def = CONFIG.perks[id];
      if (!def?.mods) continue;
      // A PERK FOR ONE BALL works only on a board played on that ball
      // (`PerkDef.ball`, 2026-09-24) — two rows share a verb now (the Ember
      // and the Bowling ball both name a kind they hit), so the sim's "only
      // a row with the verb reads it" is not enough on its own
      if (def.ball && def.ball !== ball) continue;
      bags.push(def.mods);
    }
    for (const m of bags) {
      if (m.paddle) out.paddle *= m.paddle;
      if (m.shield) out.shield = Math.max(out.shield, m.shield);
      if (m.blast) out.blast += m.blast;
      if (m.pierce) out.pierce = Math.max(out.pierce, m.pierce);
      if (m.drops) out.drops *= m.drops;
      if (m.knock) out.knock *= m.knock;
      // a ball's own verb: its multipliers multiply, its hops add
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
    // A PERK FOR ONE BALL is dealt only while the pack holds that ball
    // (`PerkDef.ball`, 2026-09-24) — a Wildfire perk on a night without
    // one is a dead card — and a pack perk only while there is a pack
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

  /** can this perk be dealt tonight: a ball's own perk while the pack holds
   *  that ball (or it is being played now), a pack perk while there is a
   *  pack, and any other always */
  private dealable(id: string): boolean {
    const def = CONFIG.perks[id];
    if (def.ball) return this.carried[def.ball] > 0 || this.ballKind === def.ball;
    if (def.once?.pack) return BALL_KINDS.some((k) => k !== 'standard' && this.carried[k] > 0);
    return true;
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
      ...PADDLE_KINDS.filter((id) => CONFIG.paddles[id].find),
      ...BALL_KINDS.filter((id) => CONFIG.balls[id].find),
    ].filter((id) => !owned.includes(id));
    // A BARE BEARER IS HANDED THE CHECKPOINT'S SHIELD (2026-09-24), owned
    // or not: the Cordon is the find a first shelter exists to be, and the
    // checkpoint always has another — so a fall is two boards bare-handed
    // and never a spiral (measured: bought back at a price, the nightly
    // player paid a shelf's worth in nine weeks and never finished it)
    if (this.paddleKind === 'hands') return 'cordon';
    if (pool.length === 0) return null;
    const r = new Prng((this.seed ^ Math.imul(this.node.id + 1, 0x2545f491)) >>> 0);
    return pool[Math.floor(r.next() * pool.length)];
  }

  /**
   * A CACHE OF BALLS (2026-09-24): what a find hands over when there is no
   * row left to find — `stash.cache` balls of one of the rows the player
   * has (the app says which), into the pack. Stable for (run, node), like
   * the find, so leaving the screen is not a reroll. Null for a player with
   * no ball but the Standard, whose find still banks scrap.
   */
  cache(mine: readonly BallKind[]): { ball: BallKind; n: number } | null {
    const pool = BALL_KINDS.filter((k) => k !== 'standard' && mine.includes(k));
    if (pool.length === 0 || this.siege) return null;
    const r = new Prng((this.seed ^ Math.imul(this.node.id + 1, 0x7a3b9d21)) >>> 0);
    return { ball: pool[Math.floor(r.next() * pool.length)], n: CONFIG.stash.cache };
  }

  /** …taken: into the pack, and the find answered */
  takeCache(c: { ball: BallKind; n: number }): void {
    if (this.owed !== 'find') return;
    this.carried[c.ball] += c.n;
    this.owed = null;
  }

  /**
   * THE TRADER'S WARES (2026-09-24): what the one at the end of a trader
   * board sells, for the night's own scrap — balls of one of the player's
   * rows into the pack, pips back on the shield, and a drop for the next
   * board. Stable for (run, node), like a draft, so leaving and coming back
   * is the same stall; each ware is bought once (`bought`).
   */
  wares(mine: readonly BallKind[]): Ware[] {
    const T = CONFIG.stash.trade;
    const r = new Prng((this.seed ^ Math.imul(this.node.id + 1, 0x3c6ef372)) >>> 0);
    // THE ORDER IS FIXED, the ball last: a stall's wares are bought by index
    // and a row unlocked while one waits (leave for now, buy a row, come
    // back) must add a ware at the END, never shift the ones already bought
    // (found in review) — and the drop is drawn first for the same reason
    const out: Ware[] = [
      { kind: 'pips', n: T.pips.n, price: T.pips.price },
      { kind: 'drop', drop: DROP_KINDS[Math.floor(r.next() * DROP_KINDS.length)], price: T.drop },
    ];
    const pool = BALL_KINDS.filter((k) => k !== 'standard' && mine.includes(k));
    if (pool.length) {
      const ball = pool[Math.floor(r.next() * pool.length)];
      out.push({ kind: 'balls', ball, n: T.balls, price: Math.round(CONFIG.stash.price[ball] * T.balls * T.markup) });
    }
    return out;
  }

  /** can this ware be bought now: not yet bought here, affordable out of
   *  the night's own scrap, and of use — pips with room for them, a drop
   *  with nothing already carried */
  canBuy(w: Ware, i: number): boolean {
    if (this.owed !== 'trade' || this.bought.includes(i) || w.price > this.scrap) return false;
    if (w.kind === 'pips') return this.shield < this.pips();
    if (w.kind === 'drop') return this.carry === null;
    return true;
  }

  /** …bought: paid out of the night's scrap, and into the pack, the shield
   *  or the next board's opening */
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
  /**
   * THE OPEN BOARD'S TALLY, taken off the sim once (2026-09-22): the rows it
   * was held on, the totals, the ledger back, the wave reached, the road
   * walked. `finish` takes it before deciding the outcome — and so does
   * LEAVING a siege, whose one board is the whole run: ending one by hand
   * without it banked a score of zero (found in review; the note the phone
   * writes went through `noteOf` and was right all along).
   */
  private fold(sim: Sim): void {
    const cleared = sim.phase === 'cleared';
    // A BOARD THE RELIEF HELD BANKS NOTHING — not its points, not its
    // kills, not a board survived: it is the road on, and only that. What
    // it can LOSE is real, so lives and pips come back as the sim left them.
    const struck = this.watch === 'relief';
    if (!struck) {
      // the board's own points are the ledger's score at its end less at its
      // opening, and they land on the rows that were held for it
      for (const rec of [this.totals.byBall[sim.ballKind], this.totals.byPaddle[sim.paddleKind]]) {
        if (!rec) continue;
        rec.boards++;
        if (cleared) rec.cleared++;
        rec.kills += sim.stats.kills;
        rec.hits += sim.stats.hits;
        rec.breaches += sim.stats.breaches;
        rec.ballsLost += sim.stats.ballsLost;
        rec.points += Math.max(0, sim.score - this.score);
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
    // THE BALL WAS SPENT BY BEING PLAYED (2026-09-24), won or lost — the
    // sim's own row says which, so a board rebuilt from its log spends what
    // it was opened on. The next board is the Standard's until one is
    // picked: a ball from the pack is spent on purpose, never by default.
    this.spendBoard(sim, struck);
    // …AND THE FALLEN WERE MET, if this was their board: put down (or over
    // the edge, which is down) and what they carried is recovered
    this.meetFallen(sim, true);
    this.lives = sim.lives;
    this.shield = sim.shield;
    // a siege's reach: the wave that was walking on when it ended
    this.wave = Math.max(0, sim.waveOn);
    // the drop was carried INTO this board, and this board is over
    this.carry = null;
    this.boardOver = true;

    // the road walked includes the board that ended it: W10 puts the loss on
    // a capture of WHERE it happened, so the last node is not lost with it
    this.path.push(this.node);
    this.stars.push(sim.stars);
  }

  /** THE FALLEN ON THIS BOARD, met: recovered if the sim put them down.
   *  `over` — the board is done with them — marks them met whatever their
   *  ending; a board given up before they walked on leaves them waiting */
  private meetFallen(sim: Sim, over: boolean): void {
    if (!this.fallenOn() || !over) return;
    this.fallenMet = true;
    if (sim.stats.fallen === 1 && this.fallen) {
      this.recovered = { balls: { ...this.fallen.balls }, scrap: this.fallen.scrap, paddle: this.fallen.paddle !== 'hands' ? this.fallen.paddle : null };
      // …and a bearer with no shield takes the recovered one up at once
      if (this.paddleKind === 'hands' && this.recovered.paddle) this.paddleKind = this.recovered.paddle;
    }
  }

  /** a board's ball, off the pack: once, by the thumb, and only a stocked one */
  private spendBoard(sim: Sim, struck: boolean): void {
    if (this.siege) return;
    // a board the Relief held spent nothing, and the pick waits for the
    // next board the thumb plays (found in review: it was cleared)
    if (struck) return;
    // a dev switch's ball (`?ball=`) is every board's and never spent
    if (this.pinBall) { this.ballKind = this.pinBall; return; }
    const k = sim.ballKind;
    if (k !== 'standard' && this.carried[k] > 0) {
      this.carried[k]--;
      this.spent++;
    }
    this.ballKind = 'standard';
  }

  finish(sim: Sim): void {
    if (this.done || this.boardOver) return;
    this.fold(sim);
    const struck = this.watch === 'relief';
    if (sim.phase !== 'cleared') {
      // banked on a loss — what you KEEP is listed before what you lost (W10),
      // and this is the "kept" half
      this.settle('overrun');
      return;
    }

    if (!struck) {
      this.totals.boards++;
      // A BOARD SURVIVED PAYS AS IT CLEARS (2026-09-24), where it paid at
      // the night's end: the night's scrap is the night's to spend on the
      // road now (a trader), and the pack's risk is that scrap's too
      this.pay('boards', this.boardPay());
      // THE WATCH STOOD: this LEVEL, at this difficulty, cleared by the
      // thumb — what the Relief may hold from here on (`heldByHand`)
      this.held |= 1 << this.node.id;
    }
    // …AND THE HARD ROAD PAYS ITS SCRAP (`night.hardRoad.scrap`). The score
    // half is the board's own multiplier, which the sim has already spent;
    // this is the half that outlives the night, and it lands on clearing —
    // a hard road walked and lost pays nothing extra, like everything else.
    if (this.node.hard && !struck) this.pay('hardRoad', CONFIG.night.hardRoad.scrap);
    const pays = CONFIG.night.types[this.node.type].pays;
    // a shelter's pips land whoever held the board — the shield still has
    // to hold — but a draft or a find is the thumb's to earn
    // A SHELTER HANDS A BARE BEARER A SHIELD (2026-09-24): with nothing in
    // hand its pips would land on nothing, so it is a FIND instead, and
    // `find` puts the checkpoint's Cordon first
    if (pays === 'shield' && this.paddleKind === 'hands') this.owed = 'find';
    else if (pays === 'shield') this.shield = Math.min(this.pips(), this.shield + CONFIG.night.pay.shield);
    // …and so does a TRADER's stall: it sells for scrap already earned,
    // and is the road's, not a reward the thumb has to earn
    else if (pays === 'trade' || (pays !== 'none' && !struck)) this.owed = pays;

    // no road out of it is Dawn. The perks are NOT cleared here: they vanish
    // by the run being over, and W11's two lists are what you were holding
    if (this.node.roads.length === 0) this.settle('dawn');
  }

  /** DOES THIS NIGHT END EARLY — overrun, or given up. Walking away is not
   *  being overrun, and the ending still says which; but both leave the
   *  bearer on the road with the pack (2026-09-24), or giving up would be
   *  the way to keep it. A siege never does: it is a sitting, lost or not. */
  get early(): boolean {
    return !this.siege && (this.outcome === 'overrun' || this.outcome === 'left');
  }

  /**
   * WHAT THE NIGHT BANKS, AND WHAT IT LEAVES ON THE ROAD (2026-09-24). At
   * dawn, all of it and everything the walk carried in; ending early,
   * `stash.fallen.keep` of the night's own, and the rest — with what the
   * walk carried — on the fallen. `leaving` previews a give-up that has not
   * happened yet, for its sheet — the same numbers, since a board's pay has
   * already landed as it cleared.
   * `recordNight` banks exactly this, so the ending says what lands.
   */
  takings(leaving = false): { banked: number; left: number } {
    const early = leaving ? !this.siege : this.early;
    const own = this.scrap;
    if (!early) return { banked: own + this.carriedScrap, left: 0 };
    const banked = Math.ceil(own * CONFIG.stash.fallen.keep);
    return { banked, left: own - banked + this.carriedScrap };
  }

  /** scrap in, and where from */
  private pay(source: ScrapSource, n: number): void {
    if (n <= 0) return;
    this.scrap += n;
    this.income[source] += n;
  }

  /**
   * THE NIGHT'S OWN PAY, as it would land on an ending now: every board
   * survived, and dawn on top — times the difficulty's rate, and at the
   * repeat rate on a campaign beaten before (`night.pay`). Pure, so the
   * give-up sheet can say what leaving would bank before it is banked. The
   * choices (a skip, a duplicate, the hard road) are paid in full as they
   * happen and are not here.
   */
  basePay(outcome: Exclude<Outcome, 'running'>): { dawn: number; waves: number } {
    const P = CONFIG.night.pay;
    const rate = this.payRate();
    return {
      dawn: outcome === 'dawn' ? Math.round(P.dawn * rate) : 0,
      // A SIEGE PAYS BY THE WAVE (`night.pay.wave`): the waves it reached,
      // on any ending — losing is its only one, and leaving is that too
      waves: this.siege ? Math.round(this.wave * P.wave * rate) : 0,
    };
  }

  /** THE RATE the night's own pay lands at: the difficulty's, and on a
   *  campaign beaten before the repeat rate — except on a LEG OF A WALK,
   *  which pays more (`stash.walk.bonus`) and is never at the repeat rate:
   *  it is the same place, carried a night longer */
  private payRate(): number {
    const P = CONFIG.night.pay;
    // …and DREAD pays on top, a share a rung (`CONFIG.dread.pay`)
    const dread = 1 + CONFIG.dread.pay * this.dread;
    return CONFIG.difficulty[this.tier].pay * dread * (this.leg > 0 ? 1 + CONFIG.stash.walk.bonus * this.leg : this.again ? P.repeat : 1);
  }

  /** what one board survived pays, at the night's rate */
  boardPay(): number {
    return Math.round(CONFIG.night.pay.board * this.payRate());
  }

  /** the night ends: its base pay lands, and the outcome is written */
  private settle(outcome: Exclude<Outcome, 'running'>): void {
    const base = this.basePay(outcome);
    this.pay('dawn', base.dawn);
    this.pay('waves', base.waves);
    this.outcome = outcome;
  }

  /** Take what the node offered — a perk into the night, an item into the
   *  permanent pool (P6's profile is what will remember the second). */
  keep(id: string): void {
    // a shield found by a bare bearer is taken up at once, for the rest of
    // the night — and the profile's remembered choice follows (the app)
    if (this.owed === 'find' && this.paddleKind === 'hands' && isRow(CONFIG.paddles, id)) this.paddleKind = id;
    const def = this.owed === 'perk' ? CONFIG.perks[id] : undefined;
    if (def) {
      this.perks.push(id);
      // the once-paid half: a life and a handful of scrap are not per-board
      // numbers, so they land here rather than in the bag
      if (def.once?.lives) this.lives += def.once.lives;
      if (def.once?.scrap) this.pay('perks', def.once.scrap);
      // …and the pack's: one more of every ball it still holds
      if (def.once?.pack) for (const k of BALL_KINDS) if (k !== 'standard' && this.carried[k] > 0) this.carried[k] += def.once.pack;
    }
    this.owed = null;
  }

  /** …or bank it instead. A skipped draft and a find you already own are the
   *  two places scrap comes from mid-night (docs/systems/run.md). */
  bank(): void {
    if (this.owed === 'perk') this.pay('skips', CONFIG.night.pay.skip);
    else if (this.owed === 'find') this.pay('duplicates', CONFIG.night.pay.duplicate);
    this.owed = null;
  }

  /**
   * GIVE THE NIGHT UP, from the pause sheet or from Tonight. It ends here:
   * what was banked is kept (scrap outlives a night however it ends), the
   * score and the perks are not, and the attempt is spent. Leaving FOR NOW is
   * not this — that is `save()`, and the night is still running.
   */
  /** the night ends by the player's hand. A SIEGE hands its open board
   *  over too (2026-09-22): one board is the whole run, so what stands on
   *  it is folded before the pay. A route's open board is left as it was —
   *  a route's score is its finished boards', and the give-up sheet says
   *  so. */
  leave(sim?: Sim): void {
    if (this.done) return;
    if (sim && !this.boardOver) {
      // a siege's board is the run and is folded whole; a route's open
      // board banks nothing, but the ball it was being played on was in
      // play — and that ball is spent (2026-09-24)
      if (this.siege) this.fold(sim);
      else {
        this.spendBoard(sim, this.watch === 'relief');
        // …and a fallen met on it is met: put down already, and what they
        // carried is recovered and safe, whatever the night does next (found
        // in review — a give-up after the kill lost the pack the HUD had
        // just said was back)
        this.meetFallen(sim, sim.stats.fallen !== 0);
      }
    }
    this.owed = null;
    this.settle('left');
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

  /**
   * The night as a record, to come back to. Everything a night has decided
   * — where it stands, what it holds, what it has been paid — and, while a
   * board is open, that board's log. Never a finished night: an ending is
   * folded into the profile and there is nothing left to come back to.
   */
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
      survivor: this.survivorKind,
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
      fallen: this.fallen ? { ...this.fallen, balls: { ...this.fallen.balls } } : null,
      fallenMet: this.fallenMet,
      recovered: this.recovered ? { balls: { ...this.recovered.balls }, scrap: this.recovered.scrap } : null,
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

  /**
   * A saved night read back, or null. Read the way the profile is read —
   * `unknown` in, nothing trusted — but where a profile SALVAGES field by
   * field, a run is REFUSED whole when a field it cannot do without is wrong:
   * a night with an unknown number of lives is not a night, and the loss is
   * bounded (one unfinished night, its attempt unspent) where a profile's
   * would not be. What is forgiven: a perk or a place this build no longer
   * has is dropped, a row it no longer has falls back to the one the game
   * shipped with, and a board log that will not replay is handed back as
   * null beside a run that is otherwise whole, so the board restarts.
   */
  static restore(raw: unknown): { run: Run; board: BoardLog | null } | null {
    if (!isObj(raw) || raw.v !== RUN_SAVE_VERSION) return null;
    if (!isCount(raw.seed) || raw.seed > 0xffffffff) return null;
    // WHERE AND HOW HARD are the two fields a night cannot do without: with
    // a campaign there is no route to fall back on, so a save naming a place
    // or a difficulty this build has not got is refused whole rather than
    // salvaged into somebody else's night
    if (!isRow(CONFIG.scenes, raw.place) || !isRow(CONFIG.difficulty, raw.tier)) return null;
    const place: SceneKind = raw.place;
    const tier: Tier = raw.tier;
    // A SIEGE IS A SITTING (2026-09-22): it is never written here, and one
    // that somehow was is not a night to come back to — its log would be
    // an hour long and its ending is the only thing worth keeping, which
    // `meta/siege.ts` keeps by another road
    if (isSiege(place)) return null;
    const ball: BallKind = isRow(CONFIG.balls, raw.ball) ? raw.ball : 'standard';
    const paddle: PaddleKind = isRow(CONFIG.paddles, raw.paddle) ? raw.paddle : 'hands';
    const survivor: SurvivorKind = isRow(CONFIG.survivors, raw.survivor) ? raw.survivor : 'sentry';
    // THE PACK AND THE FALLEN (2026-09-24): counts through and through, or
    // the night is refused — a pack with a number in it that was never a
    // number would settle the stash off it
    const reserved = readPack(raw.reserved);
    const carried = readPack(raw.carried);
    if (!reserved || !carried || !isCount(raw.spent) || !isCount(raw.leg) || !isCount(raw.scoreFrom) || !isCount(raw.carriedScrap)) return null;
    const fallen = raw.fallen === null ? null : readFallen(raw.fallen);
    if (fallen === undefined) return null;
    const recovered = raw.recovered === null ? null : readRecovered(raw.recovered);
    if (recovered === undefined || typeof raw.fallenMet !== 'boolean') return null;
    // the seed is the campaign's unless a dev switch overrode it, and the
    // saved one is taken at its word only if it is a plausible seed at all
    // DREAD is part of what the night IS: a count up the ladder, or none
    if (raw.dread !== undefined && (!isCount(raw.dread) || raw.dread > CONFIG.dread.rungs.length)) return null;
    const run = new Run({ place, tier, seed: raw.seed, ball, paddle, survivor, fallen, dread: (raw.dread as number | undefined) ?? 0 });
    const night = run.night;

    // the road walked has to be one that CAN be walked: from Start, road by
    // road, ending where the run stands (a settled node is on it; an open
    // one is a road out of its last)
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
    // a run standing on a node with no board open and no ending is settled
    // by definition; an unsettled run cannot be owed anything yet
    if (raw.owed !== null && raw.owed !== 'perk' && raw.owed !== 'find' && raw.owed !== 'trade') return null;
    if (raw.owed !== null && !raw.settled) return null;
    if (raw.carry !== null && !DROP_KINDS.includes(raw.carry as DropKind)) return null;
    const totals = readTotals(raw.totals);
    if (!totals) return null;
    // THE WATCHES STOOD: a field added since the save is empty, the honest
    // value; one present must be a count, or the night is refused — AND IT
    // IS MASKED TO THE NIGHT'S OWN NODES. A bitwise OR yields a signed
    // 32-bit int, so an unbounded `held` with bit 31 set folds into the
    // profile as a NEGATIVE, which the next read salvages to zero: a
    // hand-edited run would silently wipe every watch that place had
    // genuinely earned (found in review, 2026-09-18). Bits above the night's
    // node count mean nothing anyway.
    if (raw.held !== undefined && !isCount(raw.held)) return null;
    const held = ((raw.held as number | undefined) ?? 0) & ((1 << night.nodes.length) - 1);
    // the income ledger: a source added since the save starts at zero, and
    // what is present must be counts — a night refused over its ledger is
    // a night with a number in it that was never a number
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
    // a perk this build does not have is forgotten, not fatal — the run
    // holds rows only, exactly as `keep` insists
    run.perks.push(...ids(raw.perks).filter((id) => isRow(CONFIG.perks, id)));
    run.carry = raw.carry as DropKind | null;
    Object.assign(run.totals, totals);
    run.held = held;
    run.owed = raw.owed as Pay | null;
    Object.assign(run.reserved, reserved);
    Object.assign(run.carried, carried);
    run.spent = raw.spent;
    run.fallenMet = raw.fallenMet;
    run.recovered = recovered;
    run.leg = raw.leg;
    run.scoreFrom = Math.min(raw.scoreFrom, raw.score);
    run.carriedScrap = raw.carriedScrap;
    // the trader's ledger: an addition since v4 began, so absent is none
    run.traded = countOrZero(raw.traded) ?? 0;
    run.slots = Math.max(1, countOrZero(raw.slots) ?? 4) || 4;
    if (Array.isArray(raw.bought)) for (const i of raw.bought) if (isCount(i) && i < 8 && !run.bought.includes(i)) run.bought.push(i);
    // the ball the next board was picked on, if the pack still holds one —
    // the constructor could not know, the pack arriving after it
    run.ballKind = run.canPlay(ball) ? ball : 'standard';
    run.boardOver = raw.settled;

    return { run, board: raw.settled ? null : readLog(raw.board) };
  }
}

/** Bumped when a field here is renamed or changes meaning. A saved night
 *  from another version is dropped, not migrated: it lives a day or two, and
 *  the loss is one unfinished night. v2 is the day a night became a place
 *  and a difficulty instead of a seeded route through several places
 *  (2026-09-18) — a v1 night has no campaign to come back into, so there is
 *  nothing to migrate it to.
 *
 *  v3 IS THE DAY THE CAMPAIGNS WERE RESHAPED (2026-09-20). Nothing here was
 *  renamed; what changed is what the numbers MEAN. `node` and `path` are
 *  node IDS into `CONFIG.campaigns[place]`, and the Street went from seven
 *  layers to six and the Park to eight — so an old path still walks a legal
 *  route through the new graph and restores onto entirely different levels
 *  at a different depth. `restore` cannot catch that: every check it makes
 *  passes. A version is the only thing that can, which is exactly what
 *  "changes meaning" is for.
 *
 *  v4 IS THE DAY A BALL BECAME A THING SPENT (2026-09-24): a night carries
 *  a pack, may meet a fallen and may be a leg of a walk. A v3 night is
 *  dropped, and costs nothing — the stash is only settled when a night is
 *  banked, so a night that never comes back never touched it. */
export const RUN_SAVE_VERSION = 4;

/** the night as written down — `Run.save` and `Run.restore` are the two
 *  ends of it, and `app/save.ts` is where it lives */
export interface SavedRun {
  v: number;
  seed: number;
  place: SceneKind;
  tier: Tier;
  /** the rungs of Dread (`Run.dread`) */
  dread: number;
  node: number;
  path: number[];
  stars: number[];
  lives: number;
  shield: number;
  score: number;
  scrap: number;
  /** where the scrap came from, and whether the campaign was beaten before
   *  — both additions since v3, so a save without them reads as zeros and
   *  a first walk */
  income: Record<ScrapSource, number>;
  again: boolean;
  perks: string[];
  carry: DropKind | null;
  ball: BallKind;
  paddle: PaddleKind;
  survivor: SurvivorKind;
  totals: Totals;
  owed: Pay | null;
  /** levels cleared by hand this night, a bitmask of node ids (`Run.held`) */
  held: number;
  /** the pack: reserved from the stash, and still in it (`Run.reserved`) */
  reserved: Record<BallKind, number>;
  carried: Record<BallKind, number>;
  spent: number;
  /** the fallen this place holds, whether they have been met, and what came back */
  fallen: FallenOnRoad | null;
  fallenMet: boolean;
  recovered: { balls: Record<BallKind, number>; scrap: number } | null;
  /** the walk: which leg, the score it opened at, the scrap carried in */
  leg: number;
  scoreFrom: number;
  carriedScrap: number;
  /** scrap spent at traders, and the wares bought at this node's stall */
  traded: number;
  bought: number[];
  /** the pack's slots when it was packed */
  slots: number;
  /** between boards (true) or with a board open (false, and `board` says where it stands) */
  settled: boolean;
  board: BoardLog | null;
}

/** A COUNT READ BACK FROM A SAVE WITH A RULE FOR ITS ABSENCE: a field this
 *  build has and the save does not — an addition since, which does not bump
 *  `RUN_SAVE_VERSION` — is zero, the honest value; a field present must be
 *  a count, or the night is refused. `undefined` for a refusal. */
function countOrZero(v: unknown): number | undefined {
  if (v === undefined) return 0;
  return isCount(v) ? v : undefined;
}

/** THE BAG WITH NOTHING IN IT: every board played on the row as written */
export const noMods = (): RunMods => ({
  paddle: 1, shield: CONFIG.breach.shield, blast: 0, pierce: 0, drops: 1, knock: 1,
  burn: 1, chill: 1, arc: 0, pull: 1, charge: 1, vs: 1,
  contact: 1, charges: 0, paddleGain: 1,
});

/** a pack at today's rows, counts only — the Standard is never one */
const noPack = (): Record<BallKind, number> => recordsFor(BALL_KINDS, () => 0);

function readPack(raw: unknown): Record<BallKind, number> | null {
  if (!isObj(raw)) return null;
  const out = noPack();
  for (const k of BALL_KINDS) {
    const n = countOrZero(raw[k]);
    if (n === undefined) return null;
    out[k] = k === 'standard' ? 0 : n;
  }
  return out;
}

/** a fallen read back whole, or `undefined` for a refusal */
function readFallen(raw: unknown): FallenOnRoad | undefined {
  if (!isObj(raw) || !isCount(raw.depth) || !isCount(raw.scrap)) return undefined;
  const balls = readPack(raw.balls);
  if (!balls) return undefined;
  return {
    depth: raw.depth,
    balls,
    scrap: raw.scrap,
    survivor: isRow(CONFIG.survivors, raw.survivor) ? raw.survivor : 'sentry',
    paddle: isRow(CONFIG.paddles, raw.paddle) ? raw.paddle : 'hands',
  };
}

function readRecovered(raw: unknown): { balls: Record<BallKind, number>; scrap: number; paddle: PaddleKind | null } | undefined {
  if (!isObj(raw) || !isCount(raw.scrap)) return undefined;
  const balls = readPack(raw.balls);
  const paddle = isRow(CONFIG.paddles, raw.paddle) && raw.paddle !== 'hands' ? raw.paddle : null;
  return balls ? { balls, scrap: raw.scrap, paddle } : undefined;
}

/** a record table read back: a row or a field added since the save starts
 *  at zero, and what is present must be counts through and through */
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

/** a number as JSON left it — `NaN` comes back as `null`, and a paddle
 *  target of "none" is NaN, so the log has to be read with that in mind */
const finiteOr = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** the board log, or null if it is not one — which is not fatal to the run:
 *  the board restarts as it opened instead */
function readLog(raw: unknown): BoardLog | null {
  if (!isObj(raw) || !isObj(raw.ledger) || !Array.isArray(raw.frames)) return null;
  if (!isCount(raw.startedAt) || !isCount(raw.ticks) || !isCount(raw.hash)) return null;
  if (raw.ticks < raw.startedAt || raw.ticks - raw.startedAt > MAX_BOARD_TICKS || raw.frames.length > MAX_BOARD_TICKS) return null;
  const L = raw.ledger;
  if (!isCount(L.lives) || !isCount(L.score) || !isCount(L.shield)) return null;
  if (!isRow(CONFIG.balls, L.ball) || !isRow(CONFIG.paddles, L.paddle)) return null;
  // a survivor this build does not have, or a log from before there was
  // one on the ledger, is the row the game shipped with
  const survivor: SurvivorKind = isRow(CONFIG.survivors, L.survivor) ? L.survivor : 'sentry';
  const carry = L.carry === null || L.carry === undefined ? null : DROP_KINDS.includes(L.carry as DropKind) ? L.carry as DropKind : undefined;
  if (carry === undefined) return null;
  if (!isObj(L.mods)) return null;
  // every field there is: one a log from before it existed does not carry
  // is the row as written (`noMods`), and one it does must be a number
  const mods = noMods();
  for (const k of Object.keys(mods) as (keyof RunMods)[]) {
    const v = L.mods[k];
    if (v === undefined) continue;
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    mods[k] = v;
  }
  const frames: Frame[] = [];
  let lastTick = -1;
  for (const f of raw.frames) {
    if (!isObj(f) || !isCount(f.tick) || f.tick <= lastTick || typeof f.launch !== 'boolean') return null;
    lastTick = f.tick;
    frames.push({ tick: f.tick, move: finiteOr(f.move, 0), target: finiteOr(f.target, NaN), launch: f.launch });
  }
  return {
    startedAt: raw.startedAt,
    ledger: { lives: L.lives, score: L.score, shield: L.shield, ball: L.ball, paddle: L.paddle, survivor, mods, carry },
    frames,
    ticks: raw.ticks,
    hash: raw.hash,
  };
}
