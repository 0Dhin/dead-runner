// The route. Two of P4's three exit conditions live here: the same seed makes
// the same night, and every route reaches Dawn — the second one proved
// exhaustively rather than sampled, because a layered DAG has at most 2^5
// paths through it and there is no reason to guess.

import { describe, expect, it } from 'vitest';
import { CONFIG, type NodeType, type SceneKind } from '../src/config.ts';
import { nightFor, tonight } from '../src/meta/night.ts';
import type { Night } from '../src/meta/night.ts';

const SEEDS = [1, 2, 7, 42, 99, 500, 12345, 31337, 0xbeef, 0xffffffff];

/** every road through the night, start to finish */
function paths(night: Night): number[][] {
  const out: number[][] = [];
  const walk = (id: number, so: number[]): void => {
    const here = [...so, id];
    if (night.nodes[id].roads.length === 0) { out.push(here); return; }
    for (const next of night.nodes[id].roads) walk(next, here);
  };
  walk(night.start, []);
  return out;
}

describe('the night', () => {
  it('the same seed is the same night, down to the last node', () => {
    for (const seed of SEEDS) expect(nightFor(seed)).toEqual(nightFor(seed));
  });

  it('…and different seeds are different nights', () => {
    const shapes = new Set(SEEDS.map((s) => JSON.stringify(nightFor(s).nodes.map((n) => `${n.type}${n.lane}`))));
    expect(shapes.size).toBeGreaterThan(SEEDS.length / 2);
  });

  it('every route is seven boards and every route reaches Dawn', () => {
    for (const seed of SEEDS) {
      const night = nightFor(seed);
      const all = paths(night);
      expect(all.length).toBe(2 ** CONFIG.night.forks);
      for (const path of all) {
        expect(path.length).toBe(CONFIG.night.nodes);
        expect(night.nodes[path[path.length - 1]].type).toBe('dawn');
        // …and each step is exactly one layer deeper: no road skips a board
        path.forEach((id, d) => expect(night.nodes[id].depth).toBe(d));
      }
    }
  });

  it('the layers are one or two wide, and exactly three of them fork', () => {
    for (const seed of SEEDS) {
      const { layers } = nightFor(seed);
      expect(layers.length).toBe(CONFIG.night.nodes);
      expect(layers[0].length).toBe(1);
      expect(layers[layers.length - 1].length).toBe(1);
      expect(layers.filter((l) => l.length === 2).length).toBe(CONFIG.night.forks);
      for (const l of layers) expect(l.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('A FORK IS A DIAMOND: no two wide layers are ever adjacent', () => {
    // This is what stops two roads crossing on the map, and it is a fact
    // about the graph rather than about the drawing: a real choice at a
    // forked layer whose next layer also forks REQUIRES the lines to cross.
    for (const seed of SEEDS) {
      const { layers } = nightFor(seed);
      for (let d = 1; d < layers.length; d++) {
        expect(layers[d - 1].length === 2 && layers[d].length === 2, `layers ${d - 1} and ${d} of ${seed}`).toBe(false);
      }
    }
  });

  it('…so every road on the map is one somebody can walk, and none cross', () => {
    for (const seed of SEEDS) {
      const night = nightFor(seed);
      let roads = 0;
      for (const node of night.nodes) roads += node.roads.length;
      // a diamond is two roads out and two back in, per fork; everything else
      // is one road. Twelve for a seven-deep night with three forks.
      expect(roads).toBe(2 * 2 * CONFIG.night.forks);
      // and a crossing needs two nodes in a layer BOTH leading to two nodes
      for (const layer of night.layers) {
        if (layer.length < 2) continue;
        for (const id of layer) expect(night.nodes[id].roads).toHaveLength(1);
      }
    }
  });

  it('a fork asks two different things, or it is not a decision', () => {
    for (const seed of SEEDS) {
      const night = nightFor(seed);
      for (const layer of night.layers) {
        if (layer.length < 2) continue;
        const [a, b] = layer.map((id) => night.nodes[id]);
        expect(a.type).not.toBe(b.type);
        // the road not taken is the other KIND of thing: pressure against pay
        expect(CONFIG.night.types[a.type].against).toContain(b.type);
      }
    }
  });

  it('the spine places its specials where they belong', () => {
    for (const seed of SEEDS) {
      const night = nightFor(seed);
      const spine = night.layers.map((l) => night.nodes[l[0]]);
      expect(spine[0].type).toBe('start');
      expect(spine[spine.length - 1].type).toBe('dawn');
      const at = (t: NodeType): number => spine.findIndex((n) => n.type === t);
      // one of each, on the primary road
      for (const t of ['nest', 'shelter', 'cache'] as NodeType[]) {
        expect(spine.filter((n) => n.type === t).length).toBe(1);
      }
      expect(at('nest'), 'a nest never opens a night').toBeGreaterThanOrEqual(3);
      expect(at('shelter'), 'a breath in the first two boards is wasted').toBeGreaterThanOrEqual(2);
    }
  });

  it('the clock runs 22:00 to dawn, one step a board', () => {
    for (const seed of SEEDS) {
      const night = nightFor(seed);
      const spine = night.layers.map((l) => night.nodes[l[0]]);
      expect(spine[0].hour).toBe(CONFIG.night.from);
      expect(spine[spine.length - 1].hour).toBeCloseTo((CONFIG.night.from + CONFIG.night.span) % 24, 6);
      // …and both nodes of a fork open at the same hour: a road is a choice of
      // board, never of how much of the night is left
      for (const layer of night.layers) {
        for (const id of layer) expect(night.nodes[id].hour).toBe(night.nodes[layer[0]].hour);
      }
    }
  });

  it('the threat climbs across the night', () => {
    for (const seed of SEEDS) {
      const night = nightFor(seed);
      const spine = night.layers.map((l) => night.nodes[l[0]]);
      expect(spine[spine.length - 1].threat).toBeGreaterThan(spine[0].threat + 3);
      for (const n of night.nodes) expect(n.threat).toBeGreaterThan(0);
    }
  });

  it('a route never enters a place that is not unlocked', () => {
    const places: SceneKind[] = ['street'];
    for (const seed of SEEDS) {
      for (const n of nightFor(seed, places).nodes) expect(places).toContain(n.scene);
    }
  });

  it('the place band is a run of boards, not a flicker', () => {
    for (const seed of SEEDS) {
      const night = nightFor(seed);
      const spine = night.layers.map((l) => night.nodes[l[0]].scene);
      let runLength = 1;
      for (let d = 1; d < spine.length; d++) {
        if (spine[d] === spine[d - 1]) runLength++;
        else { expect(runLength).toBeGreaterThanOrEqual(2); runLength = 1; }
      }
      expect(runLength).toBeGreaterThanOrEqual(2);
    }
  });

  it('tonight is the date’s night, and it is the same one all day', () => {
    const noon = new Date(2026, 8, 15, 12, 0, 0);
    const dusk = new Date(2026, 8, 15, 23, 30, 0);
    expect(tonight(noon)).toEqual(tonight(dusk));
    expect(tonight(noon).day).toBe(20260915);
    expect(tonight(new Date(2026, 8, 16, 12)).nodes).not.toEqual(tonight(noon).nodes);
  });
});
