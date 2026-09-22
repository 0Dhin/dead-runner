// THE SIEGE — a board that never ends (2026-09-22).
//
// The engine under the free place: the sim's queue as a RING, fed a wave
// at a time by a pure function of (seed, wave), never cleared, replaying
// hash for hash; the run that ends only by losing; the note that survives
// a killed app; the day's record on the profile. Every claim here is about
// the engine and none about a place, so the board is played on the
// street's set with a synthetic node — the place comes later and changes
// none of it.

import { describe, expect, it } from 'vitest';
import { CONFIG, type SceneKind, type Tier } from '../src/config.ts';
import { siegeBoard, siegeWave } from '../src/meta/board.ts';
import { isSiege, nightFor, siegeNode, type NightNode } from '../src/meta/night.ts';
import { emptyProfile, read, recordNight, type Profile } from '../src/meta/profile.ts';
import { Run } from '../src/meta/run.ts';
import { noteOf, readNote, runOfNote } from '../src/meta/siege.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { hashSim, logOf, rebuild, Recorder } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';
import { IDLE, stepN, ticks } from './helpers.ts';

const L = CONFIG.night.siege;
const CAP = CONFIG.board.maxTotal;

/** a siege node on any set — the engine does not care where */
const node = (scene: SceneKind = 'street', tier: Tier = 'easy'): NightNode => siegeNode(scene, tier);

const fresh = (seed = 7): Sim => {
  const board = siegeBoard(seed, node());
  return new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield });
};

/** the reference player for so many seconds, or until the board is over */
function play(sim: Sim, seconds: number): void {
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const n = ticks(seconds);
  for (let i = 0; i < n && sim.phase !== 'over'; i++) {
    autopilot(sim, input);
    sim.step(input);
  }
}

/** THE STREET AS A SIEGE, for the run and the profile's claims: the table
 *  is a plain object, so a test may make a place a siege for its own span
 *  and put it back — the way a ball row is swept (`CLAUDE.md`) */
function asSiege<T>(fn: () => T): T {
  const was = CONFIG.campaigns.street;
  CONFIG.campaigns.street = { kind: 'siege' };
  try { return fn(); } finally { CONFIG.campaigns.street = was; }
}

describe('the waves', () => {
  it('a wave is pure over (seed, index), and two seeds are two boards', () => {
    const n = node();
    for (let k = 0; k < 8; k++) expect(siegeWave(7, n, k)).toEqual(siegeWave(7, n, k));
    // one early wave may coincide across seeds — the shapes are few down
    // there and there is no jitter — but the run of them never does
    const twenty = (seed: number): unknown[] => Array.from({ length: 20 }, (_, k) => siegeWave(seed, n, k));
    expect(twenty(7)).not.toEqual(twenty(8));
    expect(siegeWave(7, n, 30)).not.toEqual(siegeWave(7, n, 31));
  });

  it('every wave is schedulable, and never past the ring', () => {
    const n = node();
    for (let k = 0; k < 60; k++) {
      const waves = siegeWave(7, n, k);
      expect(waves.length, `wave ${k}`).toBeGreaterThan(0);
      let bodies = 0;
      for (const w of waves) {
        expect(w.count).toBeGreaterThanOrEqual(1);
        expect(w.at).toBeGreaterThanOrEqual(0);
        expect(w.gap).toBeGreaterThan(0);
        expect(w.from).toBeLessThan(w.to);
        bodies += w.count;
      }
      expect(bodies, `wave ${k}`).toBeLessThanOrEqual(CAP - L.feedAt);
    }
    // …and at the wave the cap saturates, and past it: a wave that could not
    // sit beside `feedAt` pending would never be fed, and the board would
    // run dry (found in review)
    const saturates = Math.ceil((CAP - L.wave.cap) / L.wave.grow);
    for (const k of [saturates, saturates + 1, saturates * 2]) {
      const bodies = siegeWave(7, n, k).reduce((s, w) => s + w.count, 0);
      expect(bodies, `wave ${k}`).toBeLessThanOrEqual(CAP - L.feedAt);
      expect(bodies, `wave ${k}`).toBeGreaterThan(CAP / 2);
    }
  });

  it('THE CLIMB: the waves get heavier, closer together, and never stop', () => {
    const n = node();
    const cost = (k: number): number => siegeWave(7, n, k).reduce((s, w) => s + w.count * CONFIG.board.cost[w.type], 0);
    // heavier, read over a stretch — a single wave's shape roll may dip
    expect(cost(20)).toBeGreaterThan(cost(0));
    expect(cost(40)).toBeGreaterThan(cost(10));
    // …and the RATE climbs: a late wave's bodies arrive at more a second
    // than an early one's, and every wave lands near the rate it was asked
    const rateOf = (k: number): number => {
      const ws = siegeWave(7, n, k);
      const span = Math.max(...ws.map((w) => w.at + (w.count - 1) * w.gap));
      return ws.reduce((s, w) => s + w.count, 0) / span;
    };
    expect(rateOf(40)).toBeGreaterThan(rateOf(0) * 2);
    for (const k of [0, 7, 13, 22, 38]) {
      const asked = Math.min(L.rate.max, L.rate.start + L.rate.per * k);
      expect(rateOf(k), `wave ${k}`).toBeGreaterThan(asked * 0.8);
      expect(rateOf(k), `wave ${k}`).toBeLessThan(asked * 1.25);
    }
    // a surge is a heavier wave than its neighbours
    const k = L.surge.every * 2;
    expect(cost(k)).toBeGreaterThan(Math.min(cost(k - 1), cost(k + 1)));
  });
});

describe('a board that never ends', () => {
  it('is never cleared, however well it is played, and is fed as it drains', () => {
    const sim = fresh();
    expect(sim.endless).toBe(true);
    const first = sim.total;
    play(sim, 90);
    expect(sim.phase).not.toBe('cleared');
    expect(sim.total).toBeGreaterThan(first);
    expect(sim.wave).toBeGreaterThan(0);
    expect(sim.waveOn).toBeGreaterThanOrEqual(0);
    // the queue never runs dry for more than a moment, and never overflows
    expect(sim.queued()).toBeLessThanOrEqual(CAP);
    expect(sim.remaining()).toBeGreaterThan(0);
  });

  it('THE RING WRAPS: past `board.maxTotal` bodies the queue is still sound', () => {
    // nobody plays, so the crowd fills the pool and every freed slot (a
    // breach) is re-armed from the ring — long enough to schedule more
    // bodies than the ring holds
    const sim = fresh(11);
    let guard = 0;
    while (sim.total < CAP * 2 && guard++ < 600) {
      stepN(sim, ticks(1));
      // lives are the only way off the board; keep it on
      sim.lives = 3;
    }
    expect(sim.total).toBeGreaterThan(CAP);
    expect(sim.queued()).toBeLessThanOrEqual(CAP);
    expect(sim.queued()).toBeGreaterThanOrEqual(0);
    // every slot holds a body of a wave that has been fed, and no slot a
    // body of the future
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      if (z.alive || z.pending) expect(z.enterTick).toBeGreaterThanOrEqual(0);
    }
    expect(sim.waveOn).toBeLessThanOrEqual(sim.wave);
  });

  it('the waves are SAID in order, once each, and a rest relights the shield', () => {
    const sim = fresh(3);
    // a wave is said when its first body walks on, the first wave included
    const said: number[] = [];
    let rests = 0;
    let guard = 0;
    while (sim.waveOn < L.rest.every && guard++ < ticks(400)) {
      sim.step(IDLE);
      for (let i = 0; i < sim.eventCount; i++) {
        const e = sim.events[i];
        if (e.kind === 'wave') said.push(e.value);
        if (e.kind === 'rest') { rests++; expect(sim.shield).toBe(sim.maxShield); }
      }
      // nobody holds the shield here: keep the board on, and the shield
      // empty, so a rest is the only thing that could fill it
      sim.lives = 3;
      sim.shield = 0;
    }
    expect(said[0]).toBe(0);
    for (let i = 1; i < said.length; i++) expect(said[i]).toBe(said[i - 1] + 1);
    expect(said[said.length - 1]).toBe(L.rest.every);
    expect(rests).toBe(1);
    // …and the score's multiplier climbs with the wave
    expect(sim.scoreMult).toBeCloseTo(1 + L.score.perWave * sim.waveOn, 6);
  });

  it('an ordinary board says its one wave as it walks on, no more, and clears as it did', () => {
    const board = CONFIG.run.calibration[0];
    const sim = new Sim(101, board);
    expect(sim.endless).toBe(false);
    expect(sim.scoreMult).toBe(1);
    const input: SimInput = { move: 0, target: NaN, launch: false };
    const said: number[] = [];
    for (let i = 0; i < ticks(120) && sim.phase !== 'cleared'; i++) {
      autopilot(sim, input);
      sim.step(input);
      for (let e = 0; e < sim.eventCount; e++) if (sim.events[e].kind === 'wave') said.push(sim.events[e].value);
    }
    expect(sim.phase).toBe('cleared');
    // the first wave — which the HUD never cards — and nothing after it
    expect(said).toEqual([0]);
    expect(sim.scoreMult).toBe(1);
  });

  it('REPLAYS HASH FOR HASH across the feed: the same inputs are the same siege', () => {
    const a = fresh(5);
    const b = fresh(5);
    const input: SimInput = { move: 0, target: NaN, launch: false };
    const rec = new Recorder();
    const opened = { lives: a.lives, score: a.score, shield: a.shield, ball: a.ballKind, paddle: a.paddleKind, survivor: a.survivorKind, mods: undefined, carry: null };
    for (let i = 0; i < ticks(60); i++) {
      autopilot(a, input);
      rec.record(a.tick, input);
      a.step(input);
      b.step(input);
    }
    expect(a.wave).toBeGreaterThan(0);
    expect(hashSim(b)).toBe(hashSim(a));
    // …and a log rebuilds the board mid-siege, waves and all
    const board = siegeBoard(5, node());
    const back = rebuild(board.seed, board, logOf(a, { lives: opened.lives, score: opened.score, shield: opened.shield }, rec.frames));
    expect(back).not.toBeNull();
    expect(back!.wave).toBe(a.wave);
    expect(back!.waveOn).toBe(a.waveOn);
    expect(back!.total).toBe(a.total);
  });

  it('ends on the last life, and only then', () => {
    const sim = fresh(9);
    // nobody holds the shield: the horde walks through and the lives go
    stepN(sim, ticks(240), IDLE);
    expect(sim.phase).toBe('over');
    expect(sim.lives).toBe(0);
    expect(sim.waveOn).toBeGreaterThanOrEqual(0);
  });
});

describe('the run', () => {
  it('a siege night is one node, its run never settles a dawn, and it pays by the wave', () => asSiege(() => {
    expect(isSiege('street')).toBe(true);
    const run = new Run({ place: 'street', tier: 'easy', day: 20_000 });
    expect(run.siege).toBe(true);
    expect(run.length).toBe(1);
    expect(run.day).toBe(20_000);
    const board = run.board();
    expect(board.feed).toBeDefined();
    const sim = new Sim(run.seed, board, run.ledger());
    stepN(sim, ticks(240), IDLE);
    expect(sim.phase).toBe('over');
    run.finish(sim);
    expect(run.outcome).toBe('overrun');
    expect(run.done).toBe(true);
    expect(run.wave).toBe(Math.max(0, sim.waveOn));
    expect(run.income.waves).toBe(Math.round(run.wave * CONFIG.night.pay.wave * CONFIG.difficulty.easy.pay));
    expect(run.income.dawn).toBe(0);
    expect(run.held).toBe(0);
  }));

  it('ENDING IT BY HAND banks the board as it stands: a siege left is a siege folded', () => asSiege(() => {
    const run = new Run({ place: 'street', tier: 'easy', day: 20_002, ball: 'standard', paddle: 'cordon' });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    play(sim, 120);
    expect(sim.score).toBeGreaterThan(0);
    run.leave(sim);
    expect(run.done).toBe(true);
    expect(run.outcome).toBe('left');
    expect(run.score).toBe(sim.score);
    expect(run.wave).toBe(Math.max(0, sim.waveOn));
    expect(run.totals.kills).toBe(sim.stats.kills);
    expect(run.income.waves).toBe(Math.round(run.wave * CONFIG.night.pay.wave * CONFIG.difficulty.easy.pay));
    // and the ending is the note's ending: the same numbers either way
    const back = runOfNote(readNote(JSON.parse(JSON.stringify(noteOf(new Run({ place: 'street', tier: 'easy', day: 20_002, ball: 'standard', paddle: 'cordon' }), sim))))!);
    expect(back.score).toBe(run.score);
    expect(back.wave).toBe(run.wave);
    // a ROUTE left mid-board is left as it was: nothing folded
    const route = new Run({ place: 'park', tier: 'easy' });
    const rsim = new Sim(route.seed, route.board(), route.ledger());
    play(rsim, 20);
    route.leave();
    expect(route.score).toBe(0);
  }));

  it('is never a night to come back to', () => asSiege(() => {
    const run = new Run({ place: 'street', tier: 'easy' });
    expect(Run.restore(run.save())).toBeNull();
  }));

  it("THE NOTE: a run the phone killed comes back as one that ended where it stood", () => asSiege(() => {
    const run = new Run({ place: 'street', tier: 'easy', day: 20_001, ball: 'standard', paddle: 'cordon' });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    play(sim, 30);
    const note = noteOf(run, sim);
    expect(note.score).toBe(sim.score);
    expect(note.wave).toBe(Math.max(0, sim.waveOn));
    const read = readNote(JSON.parse(JSON.stringify(note)));
    expect(read).toEqual(note);
    const back = runOfNote(read!);
    expect(back.done).toBe(true);
    expect(back.score).toBe(sim.score);
    expect(back.wave).toBe(note.wave);
    expect(back.totals.kills).toBe(sim.stats.kills);
    expect(back.day).toBe(20_001);
    // a note that is not one — or is not a siege's — is nothing
    expect(readNote(null)).toBeNull();
    expect(readNote({ ...note, v: 99 })).toBeNull();
    expect(readNote({ ...note, place: 'park' })).toBeNull();
    expect(readNote({ ...note, score: -1 })).toBeNull();
  }));
});

describe('the profile', () => {
  const runOn = (day: number, score: number, wave: number): Run => {
    const run = new Run({ place: 'street', tier: 'easy', day });
    run.score = score;
    run.wave = wave;
    run.leave();
    return run;
  };

  it("keeps the DAY's best and the all-time best apart, and starts a new day afresh", () => asSiege(() => {
    let p: Profile = { ...emptyProfile(), full: true };
    p = recordNight(p, runOn(100, 900, 6)).profile;
    expect(p.siege).toEqual({ day: 100, best: 900, wave: 6, runs: 1 });
    p = recordNight(p, runOn(100, 600, 9)).profile;
    expect(p.siege).toEqual({ day: 100, best: 900, wave: 9, runs: 2 });
    expect(p.bests.street?.easy).toBe(900);
    // a new day: today's best starts over, the all-time best does not
    p = recordNight(p, runOn(101, 300, 2)).profile;
    expect(p.siege).toEqual({ day: 101, best: 300, wave: 2, runs: 1 });
    expect(p.bests.street?.easy).toBe(900);
    expect(p.stats.nights).toBe(3);
    // …and it never deepens the night, opens nothing, and is a place record
    expect(p.deepest).toBe(0);
    expect(p.dawns).toBe(0);
    expect(p.cleared.street).toBeUndefined();
    expect(p.stats.places.street.nights).toBe(3);
    expect(p.stats.places.street.overruns[0]).toBe(3);
  }));

  it('a run banked twice on the same day is still one best', () => asSiege(() => {
    const p = recordNight({ ...emptyProfile(), full: true }, runOn(100, 500, 3)).profile;
    const again = recordNight(p, runOn(100, 500, 3)).profile;
    expect(again.siege.best).toBe(500);
    expect(again.siege.runs).toBe(2);
  }));

  it('the siege record is salvaged like the rest: a poisoned field costs that field', () => {
    expect(emptyProfile().siege).toEqual({ day: 0, best: 0, wave: 0, runs: 0 });
    const p = read({ ...emptyProfile(), siege: { day: NaN, best: -1, wave: 'x', runs: 3 } });
    expect(p.siege).toEqual({ day: 0, best: 0, wave: 0, runs: 3 });
    expect(read({ ...emptyProfile(), siege: null }).siege).toEqual({ day: 0, best: 0, wave: 0, runs: 0 });
  });
});

describe('a siege night', () => {
  it('is what nightFor makes of a siege campaign', () => asSiege(() => {
    const night = nightFor('street', 'easy');
    expect(night.nodes).toHaveLength(1);
    expect(night.nodes[0].type).toBe('siege');
    expect(night.nodes[0].roads).toEqual([]);
  }));
});
