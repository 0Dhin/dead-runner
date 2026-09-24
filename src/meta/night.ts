// THE NIGHT — a place's levels, at one difficulty (docs/systems/night-and-board.md).
//
// Until 2026-09-18 this file GENERATED a route from the date: a seed picked
// seven node types, scattered them across whatever places the profile had
// opened, rolled a sky and jittered every threat. That is what made the
// levels feel mixed up, and it is gone. A night is now one walk through ONE
// place's campaign — `CONFIG.campaigns[place]`, a fixed table of layers —
// at one of three difficulties, and it is the same boards every time you
// walk it. "Beat the Street" names a thing now.
//
// A night still owns NOTHING of its own. It arranges the other two layers —
// which place, and what threat each level is asked to be — and the board
// generator and `CONFIG.scenes` do the rest. Difficulty lives in the board;
// the picture lives in the place.
//
// THE SHAPE IS A LAW rather than a lucky seed: a layered DAG, layers of one
// or two, every node of a layer leading to every node of the next. That one
// constraint is why "every route is the whole night" and "every route
// reaches Dawn" are facts about the shape rather than properties a seed has
// to be lucky enough to have: a fork always rejoins at the layer after it,
// so there is no dead end to generate and none to test for. It also gives
// W6 exactly what it wants, which is ONE road not taken to show beside the
// road taken. HOW DEEP, and where the forks fall, is the PLACE'S
// (2026-09-20): the Street is six boards and the Park eight, and no two
// places may share a length or a silhouette — two tables with the same
// shape were reading as one night with the paint changed.
//
// AND A FORK IS A DIAMOND: it opens from one node and closes into one. This
// was a drawing constraint that turned out to be a modelling one — a wide
// layer leading to a wide layer is all-to-all, four roads that CROSS, and
// there is no way to draw that well because the crossing is in the graph and
// not in the drawing. It used to be enforced by generating the wide layers
// every other layer; now it is a claim about the TABLE, and
// `test/night.test.ts` holds every campaign to it.
//
// ONE ROAD IS CONSIDERABLY HARDER (`CONFIG.night.hardRoad`). A fork's second
// road is named by the table, carries +2 threat on top of its node type's
// own bias — more than a Nest's spike — and pays 1.5× on every point the
// board scores plus scrap for clearing it. A fork where both roads cost the
// same is not a decision.
//
// Headless, like everything in `src/meta/`: it never imports three and never
// touches the DOM, and it borrows the sim's Prng rather than carrying a
// second one.

import { CONFIG, PLACES, TIERS, dreadOf, type NodeType, type SceneKind, type SpecialKind, type Tier } from '../config.ts';

export interface NightNode {
  id: number;
  /** 0..nodes−1 — how deep into the night it is, and its column on the map */
  depth: number;
  /** which of its layer's roads it is: 0 the safe one, 1 the hard one. A
   *  layer of one is always 0 */
  lane: number;
  type: NodeType;
  scene: SceneKind;
  /** how hard the whole night was asked to be. The board spends it */
  tier: Tier;
  /** IS THIS THE HARD ROAD? The map rings it, W6 leads with what it costs,
   *  and the board multiplies its score (`CONFIG.night.hardRoad`) */
  hard: boolean;
  /** a SPECIAL ROUND (`CONFIG.specials`) — only ever on a hard road or on
   *  Dawn, so it is a thing walked into with the eyes open */
  special?: SpecialKind;
  /** an arrangement pinned on this level by name (the Park's Dawn is always
   *  the tide). `CONFIG.board.shapes` */
  shape?: string;
  /** the clock as this board opens, 0..24 */
  hour: number;
  /** the one difficulty number. `meta/board.ts` spends it */
  threat: number;
  /** DREAD (2026-09-24, `CONFIG.dread`): how many rungs past Hard the night
   *  was asked for — 0 on any night that asked for none. The board spends
   *  its budget, pace and streaming; its threat is in `threat` already */
  dread: number;
  /** the roads out of it — every node at the next depth */
  roads: number[];
}

export interface Night {
  /** the place this whole night is walked in. A night no longer crosses
   *  places: a place IS the campaign (docs/systems/night-and-board.md) */
  place: SceneKind;
  tier: Tier;
  /** the board seeds hang off this — `hash(place, tier)`, so the same
   *  campaign at the same difficulty is the same boards, always */
  seed: number;
  nodes: NightNode[];
  /** node ids by depth: the map draws a column at a time */
  layers: number[][];
  start: number;
  dawn: number;
}

/** A CAMPAIGN'S SEED. Two campaigns must not be neighbours — the Street on
 *  Easy and the Street on Medium would otherwise draw near-identical
 *  arrangements out of every weighted table — so the pair goes through the
 *  same avalanche `meta/daily.ts` puts a date through. */
export function campaignSeed(place: SceneKind, tier: Tier): number {
  let h = (Math.max(0, PLACES.indexOf(place)) * 16 + Math.max(0, TIERS.indexOf(tier)) + 1) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * A place's campaign at one difficulty: its levels, laid out as the map
 * draws them.
 *
 * Every number here comes off the table or off the tier — there is no roll
 * in this function at all, which is the point of D2 (docs/systems/night-and-board.md): a
 * level a player can learn is a level that is the same twice.
 */
export function nightFor(place: SceneKind, tier: Tier, dread = 0): Night {
  const N = CONFIG.night;
  const camp = CONFIG.campaigns[place];
  const D = CONFIG.difficulty[tier];
  // DREAD IS HARD'S LADDER (`CONFIG.dread`): only ever on Hard, never on a
  // siege, and never past the rungs there are
  const rung = tier === 'hard' && camp.kind === 'route' ? Math.max(0, Math.min(dread, CONFIG.dread.rungs.length)) : 0;
  const X = dreadOf(rung);
  const seed = campaignSeed(place, tier);
  // A SIEGE IS ONE NODE AND NO ROADS (2026-09-22): the board that never
  // ends, its clock standing still, opening at the climb's base. It has no
  // Dawn — the run knows never to settle one — and no fork, no special, no
  // hard road: the wave index is its whole route.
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
      // a special belongs to the HARD road where the layer forks, and to the
      // level itself where it does not — which by the table's own law is
      // only ever Dawn
      const special = wide ? (hard ? L.special : undefined) : L.special;
      // the climb is spread over THIS night's depth, so Dawn asks the same
      // of a six-board night and an eight-board one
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
  // every node of a layer leads to every node of the next, which is what
  // makes a fork rejoin and Dawn reachable from anywhere
  for (let d = 0; d < depth - 1; d++) for (const id of layers[d]) nodes[id].roads = layers[d + 1].slice();

  return { place, tier, seed, nodes, layers, start: layers[0][0], dawn: layers[depth - 1][0] };
}

/** The hours this place's night runs between — its own clock, sitting inside
 *  the canonical one (`CONFIG.night.from`/`span`).
 *
 *  Every screen that draws an hour asks through here rather than reaching
 *  into the table: the map's sky clock, Tonight's route line, a place's page
 *  and the endings' "you made it to" all want the same two numbers, and four
 *  copies of `CONFIG.campaigns[place]` is four things to find when a place's
 *  clock moves. */
export const clockOf = (place: SceneKind): { from: number; span: number } => {
  const c = CONFIG.campaigns[place];
  // a siege's clock stands at the night's start and runs nowhere: a span of nothing
  return c.kind === 'siege' ? { from: CONFIG.night.from, span: 0 } : { from: c.from, span: c.span };
};

/** THE ONE NODE OF A SIEGE (2026-09-22): what `nightFor` makes of a siege
 *  campaign, and what the instrument and the tests build a board on. Its
 *  hour is the night's start — a siege place with a sky of its own never
 *  reads it, and one without gets the canonical dusk; `deepest` and the
 *  bands never learn it was played. Its threat is the climb's base and the
 *  difficulty's offset, which `siegeWave` recomputes per wave. */
export function siegeNode(place: SceneKind, tier: Tier): NightNode {
  return {
    id: 0, depth: 0, lane: 0, type: 'siege', scene: place, tier, hard: false, dread: 0,
    hour: CONFIG.night.from, threat: Math.max(0.2, CONFIG.night.siege.climb.base + CONFIG.difficulty[tier].threat), roads: [],
  };
}

/** IS THIS PLACE A SIEGE — one board that never ends (2026-09-22). The one
 *  question every screen that draws a route, a Dawn or a "board 2 of 6"
 *  asks first. */
export const isSiege = (place: SceneKind): boolean => CONFIG.campaigns[place].kind === 'siege';

/** how many BOARDS a night there is — the "of six" the HUD and the map
 *  count in, and said once. The place's own: six on the Street, eight in
 *  the Park, and one on a siege */
export const lengthOf = (place: SceneKind): number => {
  const c = CONFIG.campaigns[place];
  return c.kind === 'siege' ? 1 : c.layers.length;
};

/** …and how many LEVELS the place holds, which is more: a forked layer is
 *  two of them, and only one is walked on any given night. What the Relief's
 *  page counts its watches against */
export const levelsOf = (place: SceneKind): number => {
  const c = CONFIG.campaigns[place];
  return c.kind === 'siege' ? 1 : c.layers.reduce((n, l) => n + (l.hard ? 2 : 1), 0);
};


// ── the clock, as the night counts it ─────────────────────────────────────

/** a node's hour as hours past dusk — one number that only grows across a
 *  night, where the clock itself wraps at midnight. Stated against the
 *  CANONICAL night (`CONFIG.night.from`), never a place's own, so the Park's
 *  23:00 and the Street's 23:00 are the same hour of the same night */
export const pastDusk = (hour: number): number => (hour - CONFIG.night.from + 24) % 24;

/** which hour band an hour-past-dusk falls in (`CONFIG.night.bands`) — the
 *  three the stats dial and the overrun chart are kept in */
export function bandOf(pastDusk: number): number {
  const bands = CONFIG.night.bands;
  for (let i = 0; i < bands.length; i++) if (pastDusk < bands[i].to) return i;
  return bands.length - 1;
}
