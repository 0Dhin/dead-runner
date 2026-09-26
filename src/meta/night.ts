// The night: one place's campaign table at one difficulty, laid out as the
// map draws it — the same boards every time. A layered DAG, layers of one or
// two, every node leading to every node of the next; a fork is a diamond, or
// the roads would cross. `test/night.test.ts` holds every campaign to it.
// See docs/systems/night-and-board.md.

import { CONFIG, PLACES, TIERS, dreadOf, type NodeType, type Pay, type SceneKind, type SpecialKind, type Tier } from '../config.ts';

export interface NightNode {
  id: number;
  /** how deep into the night: its column on the map */
  depth: number;
  /** 0 the safe road, 1 the hard one */
  lane: number;
  type: NodeType;
  scene: SceneKind;
  tier: Tier;
  hard: boolean;
  /** a special round (`CONFIG.specials`), only ever on a hard road or Dawn */
  special?: SpecialKind;
  /** a shape pinned on this level by name */
  shape?: string;
  /** the clock as this board opens, 0..24 */
  hour: number;
  /** the one difficulty number; the board spends it */
  threat: number;
  /** rungs of Dread; its threat is in `threat` already */
  dread: number;
  roads: number[];
}

export interface Night {
  place: SceneKind;
  tier: Tier;
  /** the board seeds hang off this (`campaignSeed`) */
  seed: number;
  nodes: NightNode[];
  /** node ids by depth */
  layers: number[][];
  start: number;
  dawn: number;
}

/** A campaign's seed, through an avalanche so two neighbouring campaigns do
 *  not draw near-identical arrangements. It hashes the place's index, so
 *  `PLACES` may only grow at its end. */
export function campaignSeed(place: SceneKind, tier: Tier): number {
  let h = (Math.max(0, PLACES.indexOf(place)) * 16 + Math.max(0, TIERS.indexOf(tier)) + 1) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** no roll here: a level a player can learn is the same twice */
export function nightFor(place: SceneKind, tier: Tier, dread = 0): Night {
  const N = CONFIG.night;
  const camp = CONFIG.campaigns[place];
  const D = CONFIG.difficulty[tier];
  // Dread only on Hard, never on a siege, never past the rungs there are
  const rung = tier === 'hard' && camp.kind === 'route' ? Math.max(0, Math.min(dread, CONFIG.dread.rungs.length)) : 0;
  const X = dreadOf(rung);
  const seed = campaignSeed(place, tier);
  if (camp.kind === 'siege') return { place, tier, seed, nodes: [siegeNode(place, tier)], layers: [[0]], start: 0, dawn: 0 };
  const depth = camp.layers.length;

  const nodes: NightNode[] = [];
  const layers: number[][] = [];
  for (let d = 0; d < depth; d++) {
    const L = camp.layers[d];
    const wide = !!L.hard;
    const ids: number[] = [];
    for (let lane = 0; lane < (wide ? 2 : 1); lane++) {
      const hard = lane === 1;
      const type = hard ? L.hard! : L.type;
      // a special belongs to the hard road where the layer forks, and to the
      // level itself where it does not (by the table's law, only Dawn)
      const special = wide ? (hard ? L.special : undefined) : L.special;
      // the climb is spread over this night's depth, so every Dawn asks the
      // same whatever the night's length
      const threat = N.threat.base + (N.threat.climb * d) / (depth - 1) + N.types[type].threat
        + (hard ? N.hardRoad.threat : 0) + D.threat + X.threat;
      ids.push(nodes.length);
      nodes.push({
        id: nodes.length,
        depth: d,
        lane,
        type,
        scene: place,
        tier,
        hard,
        ...(special ? { special } : {}),
        ...(L.shape ? { shape: L.shape } : {}),
        hour: (camp.from + (camp.span * d) / (depth - 1)) % 24,
        threat: Math.max(0.2, threat),
        dread: rung,
        roads: [],
      });
    }
    layers.push(ids);
  }
  for (let d = 0; d < depth - 1; d++) for (const id of layers[d]) nodes[id].roads = layers[d + 1].slice();

  return { place, tier, seed, nodes, layers, start: layers[0][0], dawn: layers[depth - 1][0] };
}

/** this place's hours, inside the canonical night; every screen asks here */
export const clockOf = (place: SceneKind): { from: number; span: number } => {
  const c = CONFIG.campaigns[place];
  return c.kind === 'siege' ? { from: CONFIG.night.from, span: 0 } : { from: c.from, span: c.span };
};

/** a siege's one node; `siegeWave` recomputes its threat per wave */
export function siegeNode(place: SceneKind, tier: Tier): NightNode {
  return {
    id: 0, depth: 0, lane: 0, type: 'siege', scene: place, tier, hard: false, dread: 0,
    hour: CONFIG.night.from, threat: Math.max(0.2, CONFIG.night.siege.climb.base + CONFIG.difficulty[tier].threat), roads: [],
  };
}

/** is this place a siege — one board that never ends */
export const isSiege = (place: SceneKind): boolean => CONFIG.campaigns[place].kind === 'siege';

/** what a node pays its clearer: a shelter's pips would land on nothing in
 *  bare hands, so for a bare bearer it is a find (`Run.finish`) */
export const paysFor = (node: NightNode, bare: boolean): Pay => {
  const pays = CONFIG.night.types[node.type].pays;
  return pays === 'shield' && bare ? 'find' : pays;
};

/** boards a night is walked in; one on a siege */
export const lengthOf = (place: SceneKind): number => {
  const c = CONFIG.campaigns[place];
  return c.kind === 'siege' ? 1 : c.layers.length;
};

/** how many levels the place holds: a forked layer is two */
export const levelsOf = (place: SceneKind): number => {
  const c = CONFIG.campaigns[place];
  return c.kind === 'siege' ? 1 : c.layers.reduce((n, l) => n + (l.hard ? 2 : 1), 0);
};


// ── the clock, as the night counts it ─────────────────────────────────────

/** hours past the canonical dusk, which only grows across a night */
export const pastDusk = (hour: number): number => (hour - CONFIG.night.from + 24) % 24;

/** past midnight on the canonical night, where a trait of the hour turns */
export const afterMidnight = (hour: number): boolean => pastDusk(hour) >= 24 - CONFIG.night.from;

/** which hour band an hour-past-dusk falls in (`CONFIG.night.bands`) */
export function bandOf(pastDusk: number): number {
  const bands = CONFIG.night.bands;
  for (let i = 0; i < bands.length; i++) if (pastDusk < bands[i].to) return i;
  return bands.length - 1;
}
