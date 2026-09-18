// THE NIGHT — seven boards between 22:00 and dawn, laid out as a branching
// map (docs/night.md, plan §8 P4). Generated from the daily seed, so everyone
// who opens the app on the same day walks the same night and the daily is a
// fair contest.
//
// A night owns NOTHING of its own. It arranges the other two layers — which
// place a stretch of the route sits in, and what threat each board is asked
// to be — and the board generator and `CONFIG.scenes` do the rest. Difficulty
// lives in the board; the picture lives in the place.
//
// THE SHAPE IS A LAYERED DAG, seven deep, with layers of one or two, and
// every node of a layer leads to every node of the next. That one constraint
// is why "every route is seven boards" and "every route reaches Dawn" are
// facts about the shape rather than properties a seed has to be lucky enough
// to have: a fork always rejoins at the layer after it, so there is no dead
// end to generate and none to test for. It also gives W6 exactly what it
// wants, which is ONE road not taken to show beside the road taken.
//
// AND A FORK IS A DIAMOND: it opens from one node and closes into one, which
// is why the wide layers are every other layer rather than wherever a seed
// put them. This is a drawing constraint that turned out to be a modelling
// one. Three forks scattered through five middle layers put two wide layers
// next to each other on most seeds, and a wide layer leading to a wide layer
// is all-to-all — four roads that CROSS, drawn as an X. There is no way to
// draw that well, because the crossing is in the graph and not in the
// drawing: a real choice at a forked layer whose next layer also forks
// requires the lines to cross. Alternating the widths removes it at the
// source. Twelve roads, no crossings, and every line on the map is one
// somebody can walk (docs/ui.md, 2026-09-15).
//
// Headless, like everything in `src/meta/`: it never imports three and never
// touches the DOM, and it borrows the sim's Prng rather than carrying a
// second one.

import { CONFIG, type NodeType, type SceneKind } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { dailySeed, dayNumber } from './daily.ts';

export interface NightNode {
  id: number;
  /** 0..nodes−1 — how deep into the night it is, and its column on the map */
  depth: number;
  /** which of its layer's roads it is: 0 or 1. A layer of one is always 0 */
  lane: number;
  type: NodeType;
  scene: SceneKind;
  /** the clock as this board opens, 0..24 */
  hour: number;
  /** the one difficulty number. `meta/board.ts` spends it */
  threat: number;
  /** the roads out of it — every node at the next depth */
  roads: number[];
}

export interface Night {
  seed: number;
  /** the calendar day this was generated for, or 0 when seeded by hand */
  day: number;
  nodes: NightNode[];
  /** node ids by depth: the map draws a column at a time */
  layers: number[][];
  start: number;
  dawn: number;
}

/** Distinct streams off one seed, so adding a decision to one of them never
 *  shifts the others — the daily's route must not change because the threat
 *  jitter learned to roll twice. */
const STREAM = { types: 0x85ebca6b, alt: 0x7feb352d, places: 0xc2b2ae35, threat: 0x27d4eb2f } as const;

const stream = (seed: number, s: number): Prng => new Prng((seed ^ Math.imul(s, 0x45d9f3b)) >>> 0);

/** pick one, and remove it — the bag draw the whole route is built out of */
function take<T>(from: T[], r: Prng): T {
  return from.splice(Math.floor(r.next() * from.length), 1)[0];
}

/**
 * Which layers fork: every other one, starting at the first board after Start.
 *
 * It is not seeded, and that is the point — a fork has to open from one node
 * and close into one, so the wide layers cannot be scattered without two of
 * them landing side by side. What varies between nights is what stands ON the
 * shape, which is the part a player reads anyway.
 */
function forkedDepths(count: number, depth: number): Set<number> {
  const out = new Set<number>();
  for (let i = 0, d = 1; i < count && d < depth - 1; i++, d += 2) out.add(d);
  return out;
}

/**
 * The spine: the type of the primary road at each of the five middle layers.
 *
 * Placed rather than shuffled-and-repaired, because the constraints are
 * placement rules and a repair pass can undo the repair before it. A nest
 * never opens a night (it is the spike, and it unlocks the Underpass, so it
 * is the board you CHOOSE to fight), and a shelter in the first two boards is
 * a breath nobody needs yet.
 */
function spine(r: Prng, middle: number[]): Map<number, NodeType> {
  const free = middle.slice();
  const out = new Map<number, NodeType>();
  const put = (depth: number, type: NodeType): void => {
    out.set(depth, type);
    free.splice(free.indexOf(depth), 1);
  };
  put(take(free.filter((d) => d >= middle[0] + 2), r), 'nest');
  put(take(free.filter((d) => d >= middle[0] + 1), r), 'shelter');
  put(take(free.slice(), r), 'cache');
  for (const d of free.slice()) put(d, r.next() < 0.5 ? 'brutes' : 'horde');
  return out;
}

/**
 * The place band. A night crosses into a new place at most twice and never on
 * consecutive boards — a stretch you pass through in one board is not a
 * stretch, and the band in the map's gutter is the only thing that says a
 * night is a journey rather than seven boards in a row.
 *
 * With one place unlocked this is one band, which is every night until P6's
 * profile starts unlocking them.
 */
function placeBand(r: Prng, depth: number, places: readonly SceneKind[]): SceneKind[] {
  const out: SceneKind[] = new Array(depth);
  const bag = places.slice();
  let here = take(bag, r);
  const cuts = Math.min(bag.length, 2);
  const at = new Set<number>();
  const room: number[] = [];
  for (let d = 2; d <= depth - 2; d++) room.push(d);
  for (let i = 0; i < cuts && room.length; i++) {
    const d = take(room, r);
    at.add(d);
    for (let k = room.length - 1; k >= 0; k--) if (Math.abs(room[k] - d) < 2) room.splice(k, 1);
  }
  for (let d = 0; d < depth; d++) {
    if (at.has(d)) here = take(bag, r);
    out[d] = here;
  }
  return out;
}

/** Tonight's route. `places` is what the profile has unlocked — the route
 *  never enters a place that is not on it, so a new player's nights are all
 *  street (docs/night.md). */
export function nightFor(seed: number, places: readonly SceneKind[] = CONFIG.night.places, day = 0): Night {
  const N = CONFIG.night;
  const depth = N.nodes;
  const middle: number[] = [];
  for (let d = 1; d <= depth - 2; d++) middle.push(d);

  const forked = forkedDepths(N.forks, depth);
  const types = spine(stream(seed, STREAM.types), middle);
  const scenes = placeBand(stream(seed, STREAM.places), depth, places);
  const alt = stream(seed, STREAM.alt);
  const threat = stream(seed, STREAM.threat);

  const nodes: NightNode[] = [];
  const layers: number[][] = [];
  for (let d = 0; d < depth; d++) {
    const wide = forked.has(d);
    const primary: NodeType = d === 0 ? 'start' : d === depth - 1 ? 'dawn' : types.get(d)!;
    const ids: number[] = [];
    for (let lane = 0; lane < (wide ? 2 : 1); lane++) {
      // the road not taken is never the same kind of thing as the road taken:
      // a fork is only a decision if it asks pressure against pay
      const against = CONFIG.night.types[primary].against;
      const type = lane === 0 ? primary : against[Math.floor(alt.next() * against.length)];
      const t = N.threat.base + N.threat.step * d + CONFIG.night.types[type].threat
        + threat.range(-N.threat.jitter, N.threat.jitter);
      ids.push(nodes.length);
      nodes.push({
        id: nodes.length,
        depth: d,
        lane,
        type,
        scene: scenes[d],
        hour: (N.from + (N.span * d) / (depth - 1)) % 24,
        threat: Math.max(0.2, t),
        roads: [],
      });
    }
    layers.push(ids);
  }
  // every node of a layer leads to every node of the next, which is what
  // makes a fork rejoin and Dawn reachable from anywhere
  for (let d = 0; d < depth - 1; d++) for (const id of layers[d]) nodes[id].roads = layers[d + 1].slice();

  return { seed: seed >>> 0, day, nodes, layers, start: layers[0][0], dawn: layers[depth - 1][0] };
}

/** The night the date makes — the one everybody is playing. */
export function tonight(now: Date = new Date(), places?: readonly SceneKind[]): Night {
  return nightFor(dailySeed(now), places, dayNumber(now));
}

export const roadsFrom = (night: Night, id: number): NightNode[] => night.nodes[id].roads.map((r) => night.nodes[r]);

// ── the clock, as the night counts it ─────────────────────────────────────

/** a node's hour as hours past dusk — one number that only grows across a
 *  night, where the clock itself wraps at midnight */
export const pastDusk = (hour: number): number => (hour - CONFIG.night.from + 24) % 24;

/** which hour band an hour-past-dusk falls in (`CONFIG.night.bands`) — the
 *  three the hour cards and the watches stood are kept in */
export function bandOf(pastDusk: number): number {
  const bands = CONFIG.night.bands;
  for (let i = 0; i < bands.length; i++) if (pastDusk < bands[i].to) return i;
  return bands.length - 1;
}
