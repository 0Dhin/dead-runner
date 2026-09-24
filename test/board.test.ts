// The generator: one threat number spent into a board. The thing this has to
// hold is the claim in docs/systems/night-and-board.md — that a generated board is the same kind
// of object as the three that were hand-authored, so the game's tuning still
// means something. The calibration case below is that claim as arithmetic.

import { describe, expect, it } from 'vitest';
import { CONFIG, PLACES, TIERS, type EncounterDef, type ZombieType } from '../src/config.ts';
import { boardCost, boardFor, bodyCount, streams } from '../src/meta/board.ts';
import { isSiege, nightFor, type Night, type NightNode } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun } from './helpers.ts';

const SEEDS = [1, 2, 7, 42, 99, 500, 12345, 31337];

/** EVERY CAMPAIGN THERE IS — each place at each difficulty (docs/systems/night-and-board.md).
 *  Since the route stopped being drawn from the date this is the whole space
 *  of boards the game can ask for, and it is small enough to walk rather
 *  than sample: six campaigns of ten levels apiece. */
const CAMPAIGNS: Night[] = PLACES
  // a siege is fed, not generated whole: `test/siege.test.ts` holds it
  .filter((place) => !isSiege(place))
  .flatMap((place) => TIERS.map((tier) => nightFor(place, tier)));

/** a node asking for a board at exactly this threat — the generator's whole
 *  input surface, without a route around it */
const ask = (threat: number, id = 0): NightNode => ({
  id, depth: 0, lane: 0, type: 'horde', scene: 'street', tier: 'easy', hard: false, dread: 0, hour: 23, threat, roads: [],
});

const has = (b: EncounterDef, t: ZombieType): boolean => b.waves.some((w) => w.type === t);

describe('the board generator', () => {
  it('the same node of the same campaign is always the same board', () => {
    for (const night of CAMPAIGNS) {
      for (const node of night.nodes) expect(boardFor(night.seed, node)).toEqual(boardFor(night.seed, node));
    }
    // …and the same level at another difficulty is not, or a tier would be
    // the seven boards you already know with a bigger number written on them
    const easy = nightFor('street', 'easy');
    const hard = nightFor('street', 'hard');
    expect(boardFor(hard.seed, hard.nodes[3])).not.toEqual(boardFor(easy.seed, easy.nodes[3]));
  });

  it('every board a night can ask for fits the pools', () => {
    for (const night of CAMPAIGNS) {
      for (const node of night.nodes) {
        const b = boardFor(night.seed, node);
        const n = bodyCount(b);
        const where = `${night.place} ${night.tier}: ${node.type} at threat ${node.threat.toFixed(1)}`;
        expect(n, where).toBeGreaterThanOrEqual(CONFIG.board.minBodies);
        // the live pool is the cap on the CROWD, never on the board: a
        // board that STREAMS queues what the pool cannot hold and walks it
        // in as slots free, so what caps it is what the sim can schedule
        expect(n, where).toBeLessThanOrEqual(CONFIG.board.maxTotal);
        if (streams(b)) {
          // …and nothing streams by accident: only the tide, and Hard,
          // which streams every shape it is given
          expect(CONFIG.difficulty[night.tier].stream || night.place === 'park', where).toBe(true);
        } else {
          expect(n, where).toBeLessThanOrEqual(CONFIG.pools.zombies);
          expect(n, where).toBeLessThanOrEqual(CONFIG.pools.corpses);
        }
      }
    }
  });

  it('every wave is schedulable: a band inside the walls, a count, a time', () => {
    for (const night of CAMPAIGNS) {
      for (const node of night.nodes) {
        const b = boardFor(night.seed, node);
        expect(b.waves.length).toBeGreaterThan(0);
        for (const w of b.waves) {
          expect(w.count).toBeGreaterThanOrEqual(1);
          expect(w.at).toBeGreaterThanOrEqual(0);
          expect(w.gap).toBeGreaterThan(0);
          expect(w.from).toBeGreaterThanOrEqual(0);
          expect(w.to).toBeLessThanOrEqual(1);
          expect(w.from).toBeLessThan(w.to);
        }
        // and the sim agrees, which is the only definition of schedulable
        const sim = new Sim(night.seed, b);
        expect(sim.remaining()).toBe(bodyCount(b));
      }
    }
  });

  it('a board spends its threat: more threat is more board', () => {
    for (const seed of SEEDS) {
      let last = 0;
      for (const t of [1, 3, 5, 7, 9]) {
        const cost = boardCost(boardFor(seed, ask(t)));
        expect(cost, `threat ${t} bought less than threat ${t - 2}`).toBeGreaterThan(last);
        last = cost;
      }
    }
  });

  it('…and spends it on harder things, not just more of them', () => {
    // a walker trickle is not a hard board at threat 8, it is a long one
    for (const seed of SEEDS) {
      const low = boardFor(seed, ask(1));
      const high = boardFor(seed, ask(8));
      expect(has(low, 'brute'), 'a brute in the night’s first board').toBe(false);
      expect(has(high, 'runner') || has(high, 'brute')).toBe(true);
      expect(boardCost(high) / bodyCount(high)).toBeGreaterThan(boardCost(low) / bodyCount(low));
    }
  });

  it('the calibration boards are what the generator makes at their threats', () => {
    // the three authored boards, and the threat each one's spend implies
    CONFIG.run.calibration.forEach((authored, i) => {
      const cost = boardCost(authored);
      const threat = (cost - CONFIG.board.budget.base) / CONFIG.board.budget.per;
      const bodies = bodyCount(authored);
      for (const seed of SEEDS) {
        const made = boardFor(seed, ask(threat, i));
        expect(boardCost(made), `board ${i} at threat ${threat.toFixed(1)}`).toBeGreaterThan(cost * 0.8);
        expect(boardCost(made)).toBeLessThan(cost * 1.2);
        expect(bodyCount(made)).toBeGreaterThan(bodies * 0.6);
        expect(bodyCount(made)).toBeLessThan(bodies * 1.45);
      }
    });
  });

  it('a Brutes node leans heavy the moment it can afford to', () => {
    // 4.5 is where the lean can be seen: a walker arrangement and a brute one
    // are both allowed there, and the node type is the only thing choosing
    let heavy = 0;
    let light = 0;
    SEEDS.forEach((seed, i) => {
      if (has(boardFor(seed, { ...ask(4.5, i), type: 'brutes' }), 'brute')) heavy++;
      if (has(boardFor(seed, { ...ask(4.5, i), type: 'cache' }), 'brute')) light++;
    });
    expect(heavy).toBe(SEEDS.length);
    expect(light).toBeLessThan(SEEDS.length);
  });

  it('…but it is a lean, not a code path: too early and it is just a board', () => {
    // a Brutes node at threat 1 affords ONE brute out of its lean (half of
    // ten points, `board.lean`) and is still a board of walkers around it,
    // not a special case — no brute shape is affordable that early
    SEEDS.forEach((seed, i) => {
      const b = boardFor(seed, { ...ask(1, i), type: 'brutes' });
      expect(b.waves.filter((w) => w.type === 'brute').reduce((s, w) => s + w.count, 0)).toBeLessThanOrEqual(1);
      expect(bodyCount(b)).toBeGreaterThanOrEqual(CONFIG.board.minBodies);
    });
  });

  it('A BOARD IS WHAT IT IS CALLED: a Brutes board is brutes by cost, a Nest runners', () => {
    // the preview's word is the crowd (`board.lean`): over the seeds, a
    // Brutes node at a mid-night threat spends near half its points on
    // brutes, a Nest near half on runners, and a plain Horde leans on
    // neither
    const share = (type: 'brutes' | 'nest' | 'horde', kind: 'brute' | 'runner'): number => {
      let of = 0;
      let all = 0;
      SEEDS.forEach((seed, i) => {
        const b = boardFor(seed, { ...ask(5, i), type });
        for (const w of b.waves) {
          const c = w.count * CONFIG.board.cost[w.type];
          all += c;
          if (w.type === kind) of += c;
        }
      });
      return of / all;
    };
    expect(share('brutes', 'brute')).toBeGreaterThan(0.4);
    expect(share('nest', 'runner')).toBeGreaterThan(0.45);
    // …and a Horde is the horde as it comes: well short of either
    expect(share('horde', 'brute')).toBeLessThan(share('brutes', 'brute') / 2);
    expect(share('horde', 'runner')).toBeLessThan(share('nest', 'runner') * 0.8);
  });

  it('the autopilot clears a generated board at every threat a night uses', () => {
    // the generator's own version of the clear-time test the three authored
    // boards have always had — an unclearable board is a night that cannot end.
    //
    // HAZARDS STRIPPED, deliberately: this test holds the HORDE tuning, and
    // a broken cordon eats balls whoever is holding the paddle — losing a
    // gap board is its design, not a tuning failure. Hazard clearability
    // has its own tests (`test/hazard.test.ts`), which ask a hazard board
    // to END, not to be won.
    for (const t of [1, 2.5, 4, 5.5, 7, 8.5]) {
      const board = { ...boardFor(777, ask(t)), blocks: undefined, bars: undefined, gap: undefined };
      const sim = new Sim(777, board);
      const at = autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
      expect(at, `threat ${t} did not end in 300 s`).toBeGreaterThan(0);
      expect(sim.phase, `threat ${t} was lost by the autopilot`).toBe('cleared');
    }
  });
});
