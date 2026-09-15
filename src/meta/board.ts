// THE BOARD GENERATOR — one threat number, spent (plan §8 P4).
//
// A board is where difficulty lives (docs/night.md), and since 2026-09-14 the
// seven a night needs are generated rather than authored: twenty-one hand
// rows would be twenty-one things to retune every time a walker's speed
// moved, and the route has to be free to ask for a board at any threat.
//
// So there are two tables and no code path. `CONFIG.board.cost` says what a
// body costs; `CONFIG.board.shapes` says the ARRANGEMENTS a budget can be
// spent in — when each push walks in, through which band of the width, and
// what it is made of by budget rather than by head count. The threat buys the
// budget; the shape spends it. A new kind of board is a new shape row.
//
// The three boards in `CONFIG.run.calibration` are what the numbers are tuned
// against: they spend 10, 23 and 43 points — threat 1.0, 3.2 and 6.5 — and
// their arrangements are the first, second and fourth shape rows, so the
// generator asked for a board at their threats produces one of the same size
// and made of the same things as the ones the game was balanced on
// (`test/board.test.ts` holds that).
//
// Headless, like all of `src/meta/`: it never imports three and never touches
// the DOM.

import { CONFIG, type EncounterDef, type PushShape, type WaveDef, type ZombieType } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import type { NightNode } from './night.ts';

/** most expensive first, which is how a push is spent: a mix that names a
 *  brute buys the brute before it buys the crowd around it, or a rounding
 *  error is the difference between a heavy board and a walker board */
const ORDER: ZombieType[] = ['brute', 'runner', 'walker'];

type Counts = Record<ZombieType, number>;

const none = (): Counts => ({ walker: 0, runner: 0, brute: 0 });
const total = (c: Counts): number => c.walker + c.runner + c.brute;

/** A push's budget turned into bodies. Returns what it could not spend, which
 *  carries into the next push rather than being rounded away — over five
 *  pushes a floor per type quietly loses a brute. */
function spend(points: number, mix: PushShape['mix'], out: Counts): number {
  let weight = 0;
  for (const t of ORDER) weight += mix[t] ?? 0;
  if (weight <= 0) return points;

  let left = points;
  for (const t of ORDER) {
    const w = mix[t];
    if (!w) continue;
    const cost = CONFIG.board.cost[t];
    const n = Math.floor((points * (w / weight)) / cost);
    out[t] += n;
    left -= n * cost;
  }
  // the remainder buys the cheapest thing this push is made of
  for (let i = ORDER.length - 1; i >= 0; i--) {
    const t = ORDER[i];
    if (!mix[t]) continue;
    const n = Math.floor(left / CONFIG.board.cost[t]);
    out[t] += n;
    left -= n * CONFIG.board.cost[t];
    break;
  }
  return left;
}

/** the cheapest type a push is made of — what it is padded and trimmed with */
function cheapest(mix: PushShape['mix']): ZombieType | null {
  for (let i = ORDER.length - 1; i >= 0; i--) if (mix[ORDER[i]]) return ORDER[i];
  return null;
}

/** Which arrangement this node gets: one the threat can afford, leaning
 *  toward what the node type is FOR. The lean is not a guarantee — a Brutes
 *  node early in the night cannot afford a brute opener, and it is still a
 *  board rather than a special case. */
function shapeFor(node: NightNode, r: Prng): (typeof CONFIG.board.shapes)[number] {
  const afford = CONFIG.board.shapes.filter((s) => s.minThreat <= node.threat && node.threat <= s.maxThreat);
  const pool = afford.length ? afford : [CONFIG.board.shapes[0]];
  const want = CONFIG.night.types[node.type].favours;
  const leaning = want ? pool.filter((s) => s.pushes.some((p) => (p.mix[want] ?? 0) > 0)) : [];
  const from = leaning.length ? leaning : pool;
  return from[Math.floor(r.next() * from.length)];
}

/** the board's own seed: stable for (run, node), so re-entering a board plays
 *  the same one and the daily is the same night for everybody */
export const boardSeed = (runSeed: number, node: NightNode): number =>
  (runSeed ^ Math.imul(node.id + 1, 0x9e3779b1)) >>> 0;

/** The board a node is: its place, its hour, and the horde its threat buys. */
export function boardFor(runSeed: number, node: NightNode): EncounterDef {
  const B = CONFIG.board;
  const seed = boardSeed(runSeed, node);
  const r = new Prng(seed);
  const shape = shapeFor(node, r);
  const budget = Math.max(B.minBodies, Math.round(B.budget.base + B.budget.per * node.threat));

  const counts = shape.pushes.map(none);
  let purse = 0;
  shape.pushes.forEach((p, i) => {
    purse = spend(p.share * budget + purse, p.mix, counts[i]);
    // no push is ever empty: an arrangement that names five pushes is five
    // moments in a board, and one of them arriving with nobody in it is a
    // board that reads as shorter than it is
    if (total(counts[i]) === 0) {
      const t = cheapest(p.mix);
      if (t) { counts[i][t] = 1; purse -= B.cost[t]; }
    }
  });

  // the pools are 32 bodies and 32 corpses, so a board that fills one leaves
  // the floor with nowhere to lay the next kill down
  for (let n = total0(counts); n > B.maxBodies; n = total0(counts)) if (!trim(counts, shape.pushes)) break;
  for (let n = total0(counts); n < B.minBodies; n = total0(counts)) {
    const t = cheapest(shape.pushes[0].mix) ?? 'walker';
    counts[0][t]++;
  }

  return {
    name: CONFIG.night.types[node.type].label,
    seed,
    scene: node.scene,
    hour: node.hour,
    waves: waves(shape.pushes, counts),
  };
}

const total0 = (counts: Counts[]): number => counts.reduce((s, c) => s + total(c), 0);

/** Take one body off the fullest push, cheapest first — trimming the heavy
 *  end would turn an over-budget brute board into a walker board, which is
 *  the shape changing because of an arithmetic cap. */
function trim(counts: Counts[], pushes: readonly PushShape[]): boolean {
  let at = -1;
  let most = 0;
  for (let i = 0; i < counts.length; i++) if (total(counts[i]) > most) { most = total(counts[i]); at = i; }
  if (at < 0) return false;
  for (let i = ORDER.length - 1; i >= 0; i--) {
    const t = ORDER[i];
    if (pushes[at].mix[t] && counts[at][t] > 0) { counts[at][t]--; return true; }
  }
  return false;
}

/** The shape's pushes and their counts as the sim's authoring surface. A push
 *  of two types is two waves: the heavier leads and the lighter follows half a
 *  gap behind, so a brute is never lost inside the rank it arrives with. */
function waves(pushes: readonly PushShape[], counts: Counts[]): WaveDef[] {
  const out: WaveDef[] = [];
  pushes.forEach((p, i) => {
    let k = 0;
    for (const type of ORDER) {
      const count = counts[i][type];
      if (count <= 0) continue;
      out.push({ type, count, at: p.at + k * p.gap * 0.5, gap: p.gap, from: p.from, to: p.to });
      k++;
    }
  });
  return out;
}

/** How many bodies a board holds — the number the pool cap is about. */
export const bodyCount = (board: EncounterDef): number => board.waves.reduce((s, w) => s + w.count, 0);

/** …and what it costs, which is what the threat bought. */
export const boardCost = (board: EncounterDef): number =>
  board.waves.reduce((s, w) => s + w.count * CONFIG.board.cost[w.type], 0);
