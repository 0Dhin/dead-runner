// The bag (docs/systems/stash-and-fallen.md): the balls a survivor brings are
// the ones the night plays with. A ball is spent by being lost past the
// shield, never by being played; the next serve is another of its kind, then
// the next kind the bag holds, then the Standard; and while the ball waits
// on the shield a tap on the tray switches it.

import { describe, expect, it } from 'vitest';
import { CONFIG, type BallKind } from '../src/config.ts';
import { Run, noMods } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { Recorder, hashSim } from '../src/sim/replay.ts';
import type { Ledger, SimInput } from '../src/sim/types.ts';
import { IDLE, cal, events, loseRally, parkZombie, ticks } from './helpers.ts';

const noBag = (): Record<BallKind, number> => Object.fromEntries(Object.keys(CONFIG.balls).map((k) => [k, 0])) as Record<BallKind, number>;

/** a board opened on `ball` with this bag, each kind under the bag as written */
function bagged(ball: BallKind, carried: Partial<Record<BallKind, number>>, seed = 3): Sim {
  const c = { ...noBag(), ...carried };
  const mods: Ledger['bag'] = { carried: c, mods: { standard: noMods() } };
  for (const k of Object.keys(c) as BallKind[]) if (c[k] > 0) mods.mods[k] = noMods();
  return new Sim(seed, cal(0), { lives: 3, score: 0, shield: 3, ball, mods: noMods(), bag: mods });
}

const SWAP: SimInput = { ...IDLE, swap: true };

describe('a ball spent', () => {
  it('by a rally lost: the next serve is another of its kind, then the next kind, then the Standard', () => {
    const sim = bagged('frost', { frost: 2, wildfire: 1 });
    loseRally(sim);
    expect(events(sim, 'spent')).toBe(1);
    expect(sim.carried.frost).toBe(1);
    expect(sim.ballKind).toBe('frost');
    loseRally(sim);
    expect(sim.carried.frost).toBe(0);
    expect(sim.ballKind).toBe('wildfire');
    loseRally(sim);
    expect(sim.carried.wildfire).toBe(0);
    expect(sim.ballKind).toBe('standard');
    // the Standard is never spent
    loseRally(sim);
    expect(events(sim, 'spent')).toBe(0);
    expect(sim.ballKind).toBe('standard');
  });

  it('never without a bag: a siege\'s ball, a held board\'s, a bare sim\'s is the board\'s', () => {
    const sim = new Sim(3, cal(0), { lives: 3, score: 0, shield: 3, ball: 'frost', mods: noMods() });
    expect(sim.bagged).toBe(false);
    loseRally(sim);
    expect(events(sim, 'spent')).toBe(0);
    expect(sim.ballKind).toBe('frost');
  });
});

describe('a switch at the serve', () => {
  it('goes round the bag in the table\'s order with the Standard among them, once a tap', () => {
    const sim = bagged('frost', { frost: 1, wildfire: 2 });
    sim.step(SWAP);
    expect(sim.ballKind).toBe('wildfire');
    expect(events(sim, 'swap')).toBe(1);
    // held, it is one tap
    sim.step(SWAP);
    expect(sim.ballKind).toBe('wildfire');
    sim.step(IDLE);
    sim.step(SWAP);
    expect(sim.ballKind).toBe('standard');
    sim.step(IDLE);
    sim.step(SWAP);
    expect(sim.ballKind).toBe('frost');
    // the waiting ball is the one switched to
    expect(sim.attachedBall()?.kind).toBe('frost');
  });

  it('only while the ball waits: in flight, a tap does nothing', () => {
    const sim = bagged('frost', { frost: 1, wildfire: 1 });
    sim.step({ ...IDLE, launch: true });
    sim.step(IDLE);
    expect(sim.attachedBall()).toBeNull();
    sim.step(SWAP);
    expect(sim.ballKind).toBe('frost');
    expect(events(sim, 'swap')).toBe(0);
  });

  it('switched away from the Wildfire, what is alight burns on; the ball in play lights nothing', () => {
    const sim = bagged('wildfire', { wildfire: 1, frost: 1 });
    const z = parkZombie(sim.zombies[0], 'walker', 5, 12);
    sim.zombieCount = Math.max(sim.zombieCount, 1);
    z.burnUntil = sim.tick + ticks(3);
    z.burnNext = sim.tick + 1;
    // the Standard is first in the table, so it comes round before the Frost
    sim.step(SWAP);
    expect(sim.ballKind).toBe('standard');
    expect(sim.ball.ignites).toBe(false);
    expect(sim.fire.ticks).toBe(Math.round(CONFIG.balls.wildfire.burn!.seconds * CONFIG.sim.hz));
    const hp = z.hp;
    for (let i = 0; i < ticks(2) && z.alive; i++) sim.step(IDLE);
    expect(z.hp < hp || !z.alive).toBe(true);
  });

  it('is replay state: a board switched and spent replays hash for hash', () => {
    const live = bagged('frost', { frost: 1, wildfire: 1, ember: 1 }, 11);
    const rec = new Recorder();
    const script: SimInput[] = [SWAP, IDLE, SWAP, IDLE, { ...IDLE, launch: true }, IDLE, IDLE, SWAP];
    for (let t = 0; t < ticks(20); t++) {
      const input = script[t] ?? IDLE;
      rec.record(live.tick, input);
      live.step(input);
    }
    const again = bagged('frost', { frost: 1, wildfire: 1, ember: 1 }, 11);
    const inp: SimInput = { ...IDLE };
    let k = 0;
    const f = rec.frames;
    for (let t = 0; t < ticks(20); t++) {
      while (k + 1 < f.length && f[k + 1].tick <= again.tick) k++;
      const x = f[k] && f[k].tick <= again.tick ? f[k] : null;
      inp.move = x ? x.move : 0; inp.target = x ? x.target : NaN; inp.launch = x ? x.launch : false; inp.swap = x ? x.swap : false;
      again.step(inp);
    }
    expect(hashSim(again)).toBe(hashSim(live));
    expect(again.ballKind).toBe(live.ballKind);
  });
});

describe('the run\'s bag', () => {
  it('is handed to the board with every kind under its own numbers, and taken back at its end', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, ball: 'frost', pack: { ...noBag(), frost: 1, wildfire: 1 } });
    run.perks.push('kindling');
    const L = run.ledger();
    expect(L.bag?.carried.frost).toBe(1);
    expect(Object.keys(L.bag!.mods).sort()).toEqual(['frost', 'standard', 'wildfire']);
    // a ball's perk is its own kind's alone
    expect(L.bag!.mods.wildfire!.burn).toBe(CONFIG.perks.kindling.mods!.burn);
    expect(L.bag!.mods.frost!.burn).toBe(1);
    // no bag on a board the Relief holds
    expect(run.ledger(true).bag).toBeUndefined();
  });
});
