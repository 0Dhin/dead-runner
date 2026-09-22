// THE RALLY AND THE THROW (2026-09-22): two counters the sim keeps for the
// picture and the music and never reads itself — clean catches in a row,
// and bodies put down since the last catch. They live in the sim so that
// the HUD's count and the notes' climb are one number, and they are replay
// state because they are state.
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { hashSim } from '../src/sim/replay.ts';
import { IDLE, alone, cal, events, parkZombie, placeBall } from './helpers.ts';

/** a board that stays open: one body parked far up the lane, nothing else */
function quiet(seed = 5): Sim {
  const sim = new Sim(seed);
  alone(sim);
  parkZombie(sim.zombies[0], 'walker', 4.5, 20);
  return sim;
}

/** drop the ball onto the shield from just above it and step until it is caught */
function catchOne(sim: Sim): void {
  placeBall(sim, sim.paddle.x, sim.paddle.y + 1.2, 0, -6);
  let n = 0;
  do sim.step(IDLE); while (events(sim, 'paddle') === 0 && n++ < 200);
  expect(events(sim, 'paddle')).toBe(1);
}

describe('the rally', () => {
  it('counts clean catches, and any lost ball breaks it', () => {
    const sim = quiet();
    expect(sim.streak).toBe(0);
    catchOne(sim);
    catchOne(sim);
    catchOne(sim);
    expect(sim.streak).toBe(3);
    const b = sim.balls.find((x) => x.alive)!;
    b.y = CONFIG.ball.loseY - 1;
    b.vy = -1;
    sim.step(IDLE);
    expect(events(sim, 'ballLost')).toBe(1);
    expect(sim.streak).toBe(0);
  });

  it('is shown from fewer catches than the first tier the music climbs at', () => {
    const R = CONFIG.score.rally;
    expect(R.show).toBeGreaterThan(1);
    expect(R.show).toBeLessThanOrEqual(R.tiers[0]);
    expect(R.tiers[0]).toBeLessThan(R.tiers[1]);
    expect(CONFIG.audio.music.streak.at).toBe(R.tiers);
  });
});

describe('one throw', () => {
  it('counts the bodies it puts down, and the catch closes the count', () => {
    const sim = quiet();
    // a second body in the ball's path, one hit from dead
    sim.zombieCount = 2;
    parkZombie(sim.zombies[1], 'walker', 4.5, 10, 1);
    placeBall(sim, 4.5, 8, 0, 8);
    let n = 0;
    do sim.step(IDLE); while (events(sim, 'kill') === 0 && n++ < 200);
    expect(events(sim, 'kill')).toBe(1);
    expect(sim.flightKills).toBe(1);
    catchOne(sim);
    expect(sim.flightKills).toBe(0);
    expect(CONFIG.score.combo.from).toBeGreaterThanOrEqual(2);
  });

  it('and a fresh board opens with both counts at zero', () => {
    const sim = quiet();
    sim.streak = 7;
    sim.flightKills = 3;
    sim.startBoard(cal(1), { lives: 2, score: 0, shield: 1 });
    expect(sim.streak).toBe(0);
    expect(sim.flightKills).toBe(0);
  });

  it('both are replay state', () => {
    const a = new Sim(5);
    const b = new Sim(5);
    expect(hashSim(a)).toBe(hashSim(b));
    a.streak = 1;
    expect(hashSim(a)).not.toBe(hashSim(b));
    a.streak = 0;
    a.flightKills = 1;
    expect(hashSim(a)).not.toBe(hashSim(b));
  });
});
