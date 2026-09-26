// The bag (docs/systems/stash-and-fallen.md): the balls a survivor brings are
// the ones the night plays with. A ball is spent when a rally is lost with it
// in play, never by being played; the next serve is another of its kind, then
// the next kind the bag holds, then the Standard; and while the ball waits on
// the shield to be served, the switch (the HUD's ball) puts in the next.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { LODGE, siegeOpts } from '../src/meta/lodge.ts';
import { Run, noMods } from '../src/meta/run.ts';
import { noBalls } from '../src/meta/record.ts';
import { Sim } from '../src/sim/sim.ts';
import { Recorder, logOf, rebuild } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';
import { IDLE, SCRIPTED_DAY, SWAP, alone, bagged, cal, events, loseRally, parkZombie, placeBall, stepN, ticks } from './helpers.ts';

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

  it('never without a bag: a bare sim\'s ball is the board\'s', () => {
    const sim = new Sim(3, cal(0), { lives: 3, score: 0, shield: 3, ball: 'frost', mods: noMods() });
    expect(sim.bagged).toBe(false);
    loseRally(sim);
    expect(events(sim, 'spent')).toBe(0);
    expect(sim.ballKind).toBe('frost');
  });

  it('never on a siege: the day\'s ball is the board\'s', () => {
    const run = new Run({ ...siegeOpts(LODGE, SCRIPTED_DAY), ball: 'frost' });
    expect(run.ledger().bag).toBeUndefined();
    const sim = new Sim(run.seed, run.board(), run.ledger());
    loseRally(sim);
    expect(events(sim, 'spent')).toBe(0);
  });

  it('only when the last ball of a rally is lost: a split lost with one still up spends nothing', () => {
    const sim = bagged('frost', { frost: 2 });
    sim.step({ ...IDLE, launch: true });
    sim.step(IDLE);
    placeBall(sim, 5, 10, 0, 8);
    const second = sim.balls.find((b) => !b.alive)!;
    second.alive = true;
    second.kind = 'frost';
    second.x = second.px = 3; second.y = second.py = CONFIG.ball.loseY - 1; second.vx = 0; second.vy = -10;
    sim.step(IDLE);
    expect(sim.aliveBalls()).toBe(1);
    expect(sim.carried.frost).toBe(2);
    loseRally(sim);
    expect(sim.carried.frost).toBe(1);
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

  it('only while the ball waits: in flight, the switch does nothing, and says so', () => {
    const sim = bagged('frost', { frost: 1, wildfire: 1 });
    expect(sim.switchable).toBe(true);
    sim.step({ ...IDLE, launch: true });
    sim.step(IDLE);
    expect(sim.attachedBall()).toBeNull();
    expect(sim.switchable).toBe(false);
    sim.step(SWAP);
    expect(sim.ballKind).toBe('frost');
    expect(events(sim, 'swap')).toBe(0);
  });

  it('never mid-rally: a ball held by a sticky catch is the rally, not a serve', () => {
    const sim = bagged('frost', { frost: 1, wildfire: 1 }, 3, 'net');
    sim.step({ ...IDLE, launch: true });
    sim.step(IDLE);
    placeBall(sim, sim.paddle.x, sim.paddle.y + 1.5, 0, -6);
    for (let i = 0; i < 30 && !sim.attachedBall(); i++) sim.step(IDLE);
    expect(sim.attachedBall()?.holdSpeed).toBeGreaterThan(0);
    expect(sim.switchable).toBe(false);
    sim.step(SWAP);
    expect(sim.ballKind).toBe('frost');
  });

  it('with nothing to switch to, is not offered: a bag of one kind, the Standard gone round to', () => {
    const sim = bagged('standard', {});
    expect(sim.bagged).toBe(true);
    expect(sim.holdsOwn).toBe(false);
    expect(sim.switchable).toBe(false);
    const own = bagged('frost', { frost: 1 });
    expect(own.holdsOwn).toBe(true);
    // the Standard is always among the switch's
    expect(own.switchable).toBe(true);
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
    const carried = { ember: 1, frost: 1, wildfire: 1 };
    const live = bagged('frost', carried, 11);
    const opened = { lives: 3, score: 0, shield: 3, ball: 'frost' as const, mods: noMods(), bag: { carried: { ...noBalls(), ...carried }, mods: { standard: noMods(), ember: noMods(), frost: noMods(), wildfire: noMods() } } };
    const rec = new Recorder();
    // switched once, served, then the shield run to the wall so the ball
    // comes down past it: the Wildfire is spent
    const at = (t: number): SimInput => (t === 0 ? SWAP : t === 2 ? { ...IDLE, launch: true } : t > 4 ? { ...IDLE, move: live.paddle.x < 3 ? 0 : -1 } : IDLE);
    for (let t = 0; t < ticks(20) && events(live, 'spent') === 0; t++) {
      const input = at(t);
      rec.record(live.tick, input);
      live.step(input);
    }
    expect(live.carried.wildfire).toBe(0);
    stepN(live, 2);
    const again = rebuild(11, cal(0), logOf(live, opened, rec.frames));
    expect(again).not.toBeNull();
    expect(again!.ballKind).toBe(live.ballKind);
  });
});

describe('a ball\'s record', () => {
  it('is what fell to it, and the board is every ball\'s that was served on it', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, ball: 'frost', pack: { ...noBalls(), frost: 1 } });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    alone(sim);
    sim.zombieCount = Math.max(sim.zombieCount, 2);
    const z = parkZombie(sim.zombies[0], 'walker', 5, 8, 1);
    // a second body far up the lane, so the first kill does not clear it
    const y = parkZombie(sim.zombies[1], 'walker', 2, 20, 1);
    sim.step({ ...IDLE, launch: true });
    placeBall(sim, z.x, z.y - 1, 0, 6);
    for (let i = 0; i < 20 && z.alive; i++) sim.step(IDLE);
    expect(z.alive).toBe(false);
    // the Frost is lost, and the Standard comes in to put the next one down
    loseRally(sim);
    expect(sim.ballKind).toBe('standard');
    for (let i = 0; i < ticks(5) && !sim.attachedBall(); i++) sim.step(IDLE);
    sim.step({ ...IDLE, launch: true });
    placeBall(sim, y.x, y.y - 1, 0, 6);
    for (let i = 0; i < 20 && y.alive; i++) sim.step(IDLE);
    expect(y.alive).toBe(false);
    expect(sim.stats.byBall.frost.kills).toBe(1);
    expect(sim.stats.byBall.standard.kills).toBe(1);
    run.finish(sim);
    const t = run.totals;
    expect(t.byBall.frost.kills).toBe(1);
    expect(t.byBall.standard.kills).toBe(1);
    expect(t.byBall.frost.boards).toBe(1);
    expect(t.byBall.standard.boards).toBe(1);
    expect(t.byBall.frost.ballsLost).toBe(1);
    expect(t.byBall.frost.points + t.byBall.standard.points).toBe(t.byPaddle[sim.paddleKind].points);
  });
});

describe('the run\'s bag', () => {
  it('is handed to the board with every kind under its own numbers, and taken back at its end', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, ball: 'frost', pack: { ...noBalls(), frost: 1, wildfire: 1 } });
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
