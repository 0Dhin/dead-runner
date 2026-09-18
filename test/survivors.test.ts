// THE SURVIVOR TABLE (docs/brief.md, docs/night.md, 2026-09-18). A
// survivor is a row the rig dresses, the sim reads once at a board's
// opening, and the meta earns; every row is a sidegrade. Two rows carry the
// two mechanisms a survivor may have — the Keeper's DIVE, a sim verb, and
// the Relief's WATCH, which is input and a rule about what a board banks —
// and these pin both, so a third survivor is a row and nothing else.

import { describe, expect, it } from 'vitest';
import { CONFIG, type SceneKind, type SurvivorKind } from '../src/config.ts';
import { B } from '../src/render/body.ts';
import { bandOf, pastDusk } from '../src/meta/night.ts';
import { emptyProfile, heldByHand, heldFor, read, recordNight, reliefHolds, type Profile } from '../src/meta/profile.ts';
import { Run } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { Recorder, hashSim, logOf } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';
import { autoRun, cal, events, parkZombie, ticks } from './helpers.ts';

const KINDS = Object.keys(CONFIG.survivors) as SurvivorKind[];

/** a sim opened on a survivor, on a fresh sheet — what `Run.ledger` hands over */
const as = (kind: SurvivorKind, seed = 1, board = 0): Sim => new Sim(seed, cal(board), { lives: 3, score: 0, shield: 3, survivor: kind });

/** a ball a hair above the shield's top plane, `past` beyond its right end
 *  AFTER a tick of the given paddle motion, falling straight down — the
 *  shape of a ball about to be lost off the edge */
function pastTheEdge(sim: Sim, past: number, vx = 0): void {
  const p = sim.paddle;
  const b = sim.attachedBall() ?? sim.balls[0];
  b.alive = true; b.attached = false;
  b.x = b.px = p.x + p.w / 2 + vx * sim.dt + past;
  b.y = b.py = p.y + p.h / 2 + b.r + 0.05;
  b.vx = 0; b.vy = -10;
  sim.phase = 'playing';
}

const RIGHT: SimInput = { move: 1, target: NaN, launch: false };
const LEFT: SimInput = { move: -1, target: NaN, launch: false };
const STILL: SimInput = { move: 0, target: NaN, launch: false };

describe('the survivor table', () => {
  it('the Sentry is the survivor the game shipped with: no verb, no way in, open from the start', () => {
    const s = CONFIG.survivors.sentry;
    expect(s.dive ?? s.relief ?? s.ability).toBeUndefined();
    expect(s.unlock ?? s.cost ?? s.find).toBeUndefined();
    expect(KINDS[0]).toBe('sentry');
  });

  it('every row is well formed: one way in at most, a hidden row has a feat, and every bone it names exists', () => {
    for (const id of KINDS) {
      const row = CONFIG.survivors[id];
      expect([row.unlock, row.cost, row.find].filter((x) => x !== undefined).length, `${id}: one way in`).toBeLessThanOrEqual(1);
      if (row.hidden) expect(row.unlock, `${id}: hidden needs a feat`).toBeDefined();
      expect(row.build.height).toBeGreaterThan(1);
      expect(row.build.girth).toBeGreaterThan(0);
      expect(row.palette).toHaveLength(3);
      for (const gear of row.gear) expect(B[gear.bone], `${id}: gear on "${gear.bone}"`).toBeDefined();
      for (const bone of Object.keys(row.morph ?? {})) expect(B[bone], `${id}: morph of "${bone}"`).toBeDefined();
      // one verb at most: a dive, or the watch — never both
      expect([row.dive, row.relief].filter((x) => x !== undefined).length).toBeLessThanOrEqual(1);
      // a row with a verb says so on its page
      if (row.dive || row.relief) expect(row.ability).toBeDefined();
    }
    expect(CONFIG.survivors.keeper.dive).toBeDefined();
    expect(CONFIG.survivors.relief.relief).toBe(true);
    expect(CONFIG.survivors.relief.hidden).toBe(true);
    expect(CONFIG.survivors.relief.visor).toBeDefined();
  });

  it('the ledger carries the row, and the sim copies its verb without naming it', () => {
    const k = as('keeper');
    const d = CONFIG.survivors.keeper.dive!;
    expect(k.survivorKind).toBe('keeper');
    expect(k.survivor.reach).toBe(d.reach);
    expect(k.survivor.speed).toBe(d.speed);
    expect(k.survivor.downTicks).toBe(Math.round(d.down * CONFIG.sim.hz));
    const s = as('sentry');
    expect(s.survivor.reach).toBe(0);
    const bare = new Sim(1, cal(0));
    expect(bare.survivorKind).toBe('sentry');
    expect(bare.survivor.reach).toBe(0);
  });
});

describe('the dive', () => {
  it('saves a ball going past the edge when the shield is moving hard toward it', () => {
    const sim = as('keeper');
    pastTheEdge(sim, 0.3, CONFIG.paddle.keySpeed);
    const b = sim.balls.find((x) => x.alive)!;
    sim.step(RIGHT);
    expect(events(sim, 'dive')).toBe(1);
    expect(events(sim, 'paddle')).toBe(1); // it is a catch, by the offset rule
    expect(b.vy).toBeGreaterThan(0);
    expect(sim.diveUntil).toBe(sim.tick - 1 + sim.survivor.downTicks);
    expect(sim.stats.dives).toBe(1);
  });

  it('never fires with the shield still, moving away, or too far short', () => {
    for (const [input, past, why] of [[STILL, 0.3, 'still'], [LEFT, 0.3, 'moving away'], [RIGHT, CONFIG.survivors.keeper.dive!.reach + 0.2, 'beyond reach']] as const) {
      const sim = as('keeper');
      pastTheEdge(sim, past, input.move * CONFIG.paddle.keySpeed);
      const b = sim.balls.find((x) => x.alive)!;
      sim.step(input);
      expect(events(sim, 'dive'), why).toBe(0);
      expect(b.vy, why).toBeLessThan(0);
      expect(sim.diveUntil).toBe(-1);
    }
  });

  it('is the Keeper\'s alone: the same ball past the Sentry is lost', () => {
    const sim = as('sentry');
    pastTheEdge(sim, 0.3, CONFIG.paddle.keySpeed);
    const b = sim.balls.find((x) => x.alive)!;
    sim.step(RIGHT);
    expect(events(sim, 'dive')).toBe(0);
    expect(b.vy).toBeLessThan(0);
  });

  it('costs the shield: frozen and open for `down`, then solid again', () => {
    const sim = as('keeper');
    pastTheEdge(sim, 0.3, CONFIG.paddle.keySpeed);
    sim.step(RIGHT);
    expect(events(sim, 'dive')).toBe(1);
    const p = sim.paddle;
    const x = p.x;
    // frozen: a hard drag the other way moves nothing
    sim.step({ move: 0, target: 1, launch: false });
    expect(p.x).toBe(x);
    // open: a body standing INSIDE the box is not pushed out
    const z = parkZombie(sim.zombies[0], 'walker', p.x, p.y);
    sim.zombieCount = Math.max(sim.zombieCount, 1);
    for (let i = 1; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    sim.step(STILL);
    expect(z.x).toBe(p.x);
    expect(z.y).toBe(p.y);
    // …until the bearer is up
    while (sim.tick < sim.diveUntil) sim.step(STILL);
    sim.step(STILL);
    expect(Math.abs(z.x - p.x) > 1e-6 || Math.abs(z.y - p.y) > 1e-6).toBe(true);
    // and the shield moves again
    sim.step({ move: 0, target: 1, launch: false });
    expect(p.x).toBeLessThan(x);
  });

  it('is replay state: a Keeper board replays hash for hash', () => {
    const seed = 99;
    const ledger = { lives: 3, score: 0, shield: 3, survivor: 'keeper' as const };
    const live = new Sim(seed, cal(1), ledger);
    const rec = new Recorder();
    const input: SimInput = { move: 0, target: NaN, launch: false };
    const N = ticks(40);
    for (let t = 0; t < N; t++) {
      autopilot(live, input);
      rec.record(live.tick, input);
      live.step(input);
    }
    // `replay` opens a bare sim, which is the Sentry: the row has to be on
    // the ledger to come back, which is what `rebuild` does with a board
    // log — so the replay here is by hand, onto the same ledger
    const again = new Sim(seed, cal(1), ledger);
    const inp: SimInput = { move: 0, target: NaN, launch: false };
    const player = rec.frames;
    let k = 0;
    for (let t = 0; t < N; t++) {
      while (k + 1 < player.length && player[k + 1].tick <= again.tick) k++;
      const f = player[k];
      inp.move = f && f.tick <= again.tick ? f.move : 0;
      inp.target = f && f.tick <= again.tick ? f.target : NaN;
      inp.launch = f && f.tick === again.tick ? f.launch : false;
      again.step(inp);
    }
    expect(hashSim(again)).toBe(hashSim(live));
  });

  it('the reference player clears the calibration boards as the Keeper', () => {
    for (const board of [0, 1, 2]) {
      for (const seed of [1, 7]) {
        const sim = as('keeper', seed, board);
        autoRun(sim, 240, (s) => s.phase === 'cleared' || s.phase === 'over');
        expect(sim.phase, `board ${board} seed ${seed}`).toBe('cleared');
      }
    }
  });
});

// ── the Relief ────────────────────────────────────────────────────────────

/** a board that was cleared without costing anything, with something to
 *  bank — so what the run keeps of it is the whole question */
const clearedSim = (survivor: SurvivorKind = 'relief'): Sim => ({
  phase: 'cleared', lives: 3, score: 400, shield: 2, stars: 3, tick: 600, ballKind: 'standard', paddleKind: 'cordon', survivorKind: survivor,
  stats: { kills: 5, killsBy: { walker: 5, runner: 0, brute: 0 }, hits: 9, breaches: 0, ballsLost: 0, livesLost: 0, drops: { multi: 0, pierce: 0, blast: 0 }, startedAt: 0, dives: 0 },
} as unknown as Sim);

const bandOfNode = (run: Run): number => bandOf(pastDusk(run.node.hour));

describe('the Relief', () => {
  it('holds a place in an hour cleared by hand, and no other', () => {
    const run = new Run({ seed: 5, survivor: 'relief' });
    const p: Profile = { ...emptyProfile(), held: {} };
    expect(reliefHolds(p, run)).toBe(false);
    const withIt: Profile = { ...p, held: { [run.node.scene]: 1 << bandOfNode(run) } };
    expect(reliefHolds(withIt, run)).toBe(true);
    const other: Profile = { ...p, held: { [run.node.scene]: 1 << ((bandOfNode(run) + 1) % CONFIG.night.bands.length) } };
    expect(reliefHolds(other, run)).toBe(false);
    // a card PLAYED is not a watch stood
    const played: Profile = { ...p, cards: { [run.node.scene]: 1 << bandOfNode(run) } };
    expect(reliefHolds(played, run)).toBe(false);
    // and the rule is the Relief's: the Sentry with the same record holds nothing
    const sentry = new Run({ seed: 5, survivor: 'sentry' });
    expect(reliefHolds(withIt, sentry)).toBe(false);
    expect(heldByHand(withIt, sentry, sentry.node)).toBe(true);
  });

  it('a board it held banks nothing; a board the thumb held marks the watch stood', () => {
    const run = new Run({ seed: 5, survivor: 'relief' });
    run.watch = 'relief';
    run.finish(clearedSim());
    expect(run.score).toBe(0);
    expect(run.totals.boards).toBe(0);
    expect(run.totals.kills).toBe(0);
    expect(run.totals.byBall.standard.boards).toBe(0);
    expect(run.owed).toBeNull();
    expect(run.held).toEqual({});
    expect(run.settled).toBe(true);
    // what it can lose is real: lives and pips come back as the sim left them
    expect(run.shield).toBe(2);
    expect(run.path).toHaveLength(1);

    const hand = new Run({ seed: 5, survivor: 'relief' });
    hand.watch = 'hand';
    hand.finish(clearedSim());
    expect(hand.score).toBe(400);
    expect(hand.totals.boards).toBe(1);
    expect(hand.held[hand.node.scene]).toBe(1 << bandOfNode(hand));
    // …and a board cleared tonight by hand is one it may hold tonight
    expect(heldByHand(emptyProfile(), hand, hand.node)).toBe(true);
  });

  it('a board it held that was lost is still a board lost', () => {
    const run = new Run({ seed: 5, survivor: 'relief' });
    run.watch = 'relief';
    run.finish({ ...clearedSim(), phase: 'over', lives: 0 } as unknown as Sim);
    expect(run.outcome).toBe('overrun');
    expect(run.lives).toBe(0);
  });

  it('the night folds the watches stood into the profile, and practice never does', () => {
    const run = new Run({ seed: 5, survivor: 'sentry' });
    run.watch = 'hand';
    run.finish(clearedSim('sentry'));
    run.leave();
    const p = recordNight(emptyProfile(), run);
    expect(p.held[run.node.scene]).toBe(1 << bandOfNode(run));
    expect(heldFor(p, run.node.scene)[bandOfNode(run)]).toBe(true);
    const practice = new Run({ seed: 5, practice: true, survivor: 'sentry' });
    practice.watch = 'hand';
    practice.finish(clearedSim('sentry'));
    practice.leave();
    expect(recordNight(emptyProfile(), practice).held).toEqual({});
  });

  it('the save carries the watches stood, and salvages them like the cards', () => {
    const p = read({ v: 1, held: { street: 5, nowhere: 1, park: 'x' } });
    expect(p.held).toEqual({ street: 5, nowhere: 1 });
    expect(read({ v: 1, held: 'garbage' }).held).toEqual({});
    expect(read({ v: 1, held: { street: -1 } }).held).toEqual({});
    // and a night left for now keeps them
    const run = new Run({ seed: 5, survivor: 'relief' });
    run.watch = 'hand';
    run.finish(clearedSim());
    const back = Run.restore(JSON.parse(JSON.stringify(run.save())));
    expect(back).not.toBeNull();
    expect(back!.run.held).toEqual(run.held);
    // a save from before the field is an empty record, not a refusal
    const old = JSON.parse(JSON.stringify(run.save()));
    delete old.held;
    expect(Run.restore(old)!.run.held).toEqual({});
    // a poisoned one is refused whole
    expect(Run.restore({ ...JSON.parse(JSON.stringify(run.save())), held: { street: 'x' } })).toBeNull();
  });

  it('a board log carries the survivor row, so a rebuilt board dives like the one that was left', () => {
    const run = new Run({ seed: 5, survivor: 'keeper' });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    const back = Run.restore(JSON.parse(JSON.stringify(run.save(logOf(sim, run.ledger(), [])))));
    expect(back?.board?.ledger.survivor).toBe('keeper');
    const older = JSON.parse(JSON.stringify(run.save(logOf(sim, run.ledger(), []))));
    delete older.board.ledger.survivor;
    expect(Run.restore(older)?.board?.ledger.survivor).toBe('sentry');
  });

  it('is hidden until a dawn has been reached by hand', () => {
    const p = emptyProfile();
    expect(CONFIG.survivors.relief.unlock).toEqual({ stat: 'dawns', n: 1, line: expect.any(String) });
    expect(p.dawns).toBe(0);
    const scenes = Object.keys(CONFIG.scenes) as SceneKind[];
    expect(scenes.length).toBeGreaterThan(0);
  });
});
