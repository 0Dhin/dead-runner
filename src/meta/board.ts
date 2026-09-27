// The board generator: one threat number, spent. The threat buys a budget
// (`CONFIG.board.cost` prices a body) and a shape (`CONFIG.board.shapes`)
// spends it; a new kind of board is a new shape row.
// See docs/systems/night-and-board.md.

import { CONFIG, dreadOf, type BallGood, type BallKind, type BoardLayout, type BoardShape, type EncounterDef, type LaneBlockDef, type PushShape, type SceneKind, type SpecialKind, type WaveDef, type ZombieType } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import type { NightNode } from './night.ts';
import { clamp } from '../math.ts';

/** most expensive first, which is how a push is spent, so a rounding error
 *  never turns a heavy board into a walker board */
const ORDER: ZombieType[] = ['warden', 'brute', 'runner', 'walker'];

type Counts = Record<ZombieType, number>;

const none = (): Counts => ({ walker: 0, runner: 0, brute: 0, warden: 0 });
const total = (c: Counts): number => c.walker + c.runner + c.brute + c.warden;

/** a push's budget as bodies; returns the remainder, carried to the next */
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

function cheapest(mix: PushShape['mix']): ZombieType | null {
  for (let i = ORDER.length - 1; i >= 0; i--) if (mix[ORDER[i]]) return ORDER[i];
  return null;
}

/** a shape the threat can afford, leaning toward what the node is for */
function shapeFor(node: NightNode, r: Prng): BoardShape {
  if (pinnedShape) return pinnedShape;
  // a level may pin its own (`LayerDef.shape`)
  if (node.shape) {
    const named = CONFIG.board.shapes.find((sh) => sh.name === node.shape);
    if (named) return named;
  }
  const afford = CONFIG.board.shapes.filter((s) => s.minThreat <= node.threat && node.threat <= s.maxThreat && (!s.places || s.places.includes(node.scene)));
  const pool = afford.length ? afford : [CONFIG.board.shapes[0]];
  // a special's lean outranks the node type's
  const pinned = pinnedSpecial ?? node.special;
  const want = (pinned ? CONFIG.specials[pinned].horde?.favours : undefined)
    ?? CONFIG.night.types[node.type].favours;
  const leaning = want ? pool.filter((s) => s.pushes.some((p) => (p.mix[want] ?? 0) > 0)) : [];
  const from = leaning.length ? leaning : pool;
  let total = 0;
  for (const s of from) total += s.weight ?? 1;
  let roll = r.next() * total;
  for (const s of from) {
    roll -= s.weight ?? 1;
    if (roll < 0) return s;
  }
  return from[from.length - 1];
}

/** `?shape=` and `?special=`, dev and harness only */
let pinnedShape: BoardShape | null = null;
export function pinShape(name: string | null): void {
  pinnedShape = CONFIG.board.shapes.find((s) => s.name === name) ?? null;
}

let pinnedSpecial: SpecialKind | null = null;
export function pinSpecial(kind: SpecialKind | null): void {
  pinnedSpecial = kind;
}

/** the place's one rule as a hazard (`SceneDef.lane`), on every board there */
export function laneOf(scene: SceneKind): Pick<EncounterDef, 'gap' | 'trip' | 'blocks' | 'hazardLine'> {
  const lane = CONFIG.scenes[scene].lane;
  return lane
    ? {
      ...(lane.gap ? { gap: { ...lane.gap } } : {}),
      ...(lane.trip ? { trip: { ...lane.trip } } : {}),
      ...(lane.blocks ? { blocks: lane.blocks.map((b) => ({ ...b })) } : {}),
      hazardLine: lane.line,
    }
    : {};
}

/** does a layout stand clear of the place's own blocks, wherever its jitter
 *  may slide it, and fit the sim's slots beside them */
function besideLane(l: BoardLayout, own: readonly LaneBlockDef[]): boolean {
  if (own.length === 0) return true;
  const HZ = CONFIG.board.hazard;
  if (own.length + (l.blocks?.length ?? 0) > HZ.maxBlocks) return false;
  // the slide is one offset in x and y both, so up to √2 of it
  const slide = (l.jitter ?? 0) * 1.42 + 0.2;
  for (const m of own) {
    for (const hb of l.blocks ?? []) if (Math.hypot(hb.x - m.x, hb.y - m.y) < hb.r + m.r + slide) return false;
    for (const bar of l.bars ?? []) {
      const inX = m.x + m.r > bar.x0 - slide && m.x - m.r < bar.x1 + slide;
      if (inX && Math.abs(bar.y - m.y) < HZ.barHalf + m.r + slide) return false;
    }
  }
  return true;
}

/** what a special writes onto an encounter; exported so a pinned board
 *  (`?cal=`) merges it through this, never a second copy */
export function specialOf(kind: SpecialKind): Pick<EncounterDef, 'special' | 'sky' | 'lamps' | 'fog'> {
  const def = CONFIG.specials[kind];
  return {
    special: kind,
    ...(def.sky ? { sky: def.sky } : {}),
    ...(def.lamps !== undefined ? { lamps: def.lamps } : {}),
    ...(def.fog ? { fog: { ...def.fog } } : {}),
  };
}

/** one layout row, weighted within the threat band; drawn after the shape,
 *  so a new layout moves no board's horde */
function layoutFor(node: NightNode, r: Prng, own: readonly LaneBlockDef[] = []): BoardLayout {
  // a place with its own rule never draws a gap layout: one open wall is a
  // rule, two is a sieve; and nothing is drawn onto the place's own blocks
  const taken = !!CONFIG.scenes[node.scene].lane;
  const pool = CONFIG.board.layouts.filter((l) => l.minThreat <= node.threat && node.threat <= l.maxThreat && !(taken && l.gap) && besideLane(l, own));
  if (pool.length === 0) return CONFIG.board.layouts[0];
  let total = 0;
  for (const l of pool) total += l.weight;
  let roll = r.next() * total;
  for (const l of pool) {
    roll -= l.weight;
    if (roll < 0) return l;
  }
  return pool[pool.length - 1];
}

/** the board's own seed, stable for (run, node) */
const boardSeed = (runSeed: number, node: NightNode): number =>
  (runSeed ^ Math.imul(node.id + 1, 0x9e3779b1)) >>> 0;

export function boardFor(runSeed: number, node: NightNode): EncounterDef {
  if (node.type === 'siege') return siegeBoard(runSeed, node);
  const B = CONFIG.board;
  const D = CONFIG.difficulty[node.tier];
  // Dread's threat is in the node's already
  const X = dreadOf(node.dread ?? 0);
  const kind = pinnedSpecial ?? node.special;
  const special = kind ? CONFIG.specials[kind] : undefined;
  const seed = boardSeed(runSeed, node);
  const r = new Prng(seed);
  const shape = shapeFor(node, r);
  const lane = laneOf(node.scene);
  const layout = layoutFor(node, r, lane.blocks ?? []);
  // a gap layout's own threat is rebated off the body budget: a gap board
  // walks in lighter, not harder-plus-a-hole
  const spent = Math.max(0.5, node.threat - (layout.threat ?? 0));
  const horde = CONFIG.scenes[node.scene].horde;
  const budget = Math.max(B.minBodies, Math.round(
    (B.budget.base + B.budget.per * spent) * (shape.budget ?? 1) * (horde?.budget ?? 1)
    * D.budget * (special?.horde?.budget ?? 1) * X.budget,
  ));

  // one seeded slide for the whole layout (per-block jitter would tear a car
  // off its own circles), clamped clear of the walls
  const HZ = B.hazard;
  const j = layout.jitter ?? 0;
  const jx = j ? (r.next() - 0.5) * 2 * j : 0;
  const jy = j ? (r.next() - 0.5) * 2 * j : 0;
  // the place's own blocks first, unslid, then the layout's
  const drawn = layout.blocks?.map((hb) => ({
    ...hb,
    x: clamp(hb.x + jx, HZ.wallClear + hb.r, CONFIG.arena.w - HZ.wallClear - hb.r),
    y: clamp(hb.y + jy, HZ.yMin, HZ.yMax),
  })) ?? [];
  const blocks = lane.blocks || drawn.length ? [...(lane.blocks ?? []), ...drawn] : undefined;
  const bars = layout.bars?.map((bar) => ({ ...bar, y: clamp(bar.y + jy, HZ.yMin, HZ.yMax) }));

  // the live pool caps the crowd, never the board: a streaming board is
  // capped at `board.maxTotal` instead
  const cap = shape.stream || D.stream || X.stream
    ? B.maxTotal
    : Math.min(CONFIG.pools.zombies, Math.round((horde?.cap ?? B.maxBodies) * (D.cap / CONFIG.difficulty.easy.cap)));
  const counts = spendShape(shape, budget, cap, leansOf(node));

  const lines = [lane.hazardLine, layout.line].filter((l): l is string => !!l);
  return {
    name: CONFIG.night.types[node.type].label,
    seed,
    scene: node.scene,
    hour: node.hour,
    ...(node.hard || (node.dread ?? 0) > 0
      ? { scoreMult: (node.hard ? CONFIG.night.hardRoad.score : 1) * (1 + CONFIG.dread.score * (node.dread ?? 0)) }
      : {}),
    ...(kind ? specialOf(kind) : {}),
    waves: waves(shape.pushes, counts, (horde?.pace ?? 1) * D.pace * (special?.horde?.pace ?? 1) * X.pace),
    ...(blocks ? { blocks } : {}),
    ...(bars ? { bars } : {}),
    ...(layout.gap ? { gap: layout.gap } : lane.gap ? { gap: lane.gap } : {}),
    ...(!layout.gap && lane.trip ? { trip: lane.trip } : {}),
    ...(lines.length ? { hazardLine: lines.join(' ') } : {}),
  };
}

/** a shape's pushes spent: no push empty, trimmed to `cap`, padded to
 *  `minBodies` — boards and siege waves alike */
function spendShape(shape: BoardShape, budget: number, cap: number, leans: readonly Lean[] = []): Counts[] {
  const B = CONFIG.board;
  const counts = shape.pushes.map(none);
  // the lean first (`board.lean`), across the pushes by largest remainder
  let reserved = 0;
  for (const l of leans) {
    const n = Math.floor((l.share * budget) / B.cost[l.type]);
    if (n <= 0) continue;
    reserved += n * B.cost[l.type];
    const raw = shape.pushes.map((p) => p.share * n);
    const got = raw.map(Math.floor);
    let left = n - got.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
    for (let k = 0; left > 0; k = (k + 1) % order.length, left--) got[order[k].i]++;
    got.forEach((g, i) => { counts[i][l.type] += g; });
  }
  const rest = Math.max(0, budget - reserved);
  let purse = 0;
  shape.pushes.forEach((p, i) => {
    purse = spend(p.share * rest + purse, p.mix, counts[i]);
    // no push is ever empty, or the board reads as shorter than it is
    if (total(counts[i]) === 0) {
      const t = cheapest(p.mix);
      if (t) { counts[i][t] = 1; purse -= B.cost[t]; }
    }
  });
  for (let n = total0(counts); n > cap; n = total0(counts)) if (!trim(counts, shape.pushes, leans)) break;
  for (let n = total0(counts); n < B.minBodies; n = total0(counts)) {
    const t = cheapest(shape.pushes[0].mix) ?? 'walker';
    counts[0][t]++;
  }
  return counts;
}

// ── the siege: a board fed for ever ───────────────────────────────────────

/** Wave `k` of a siege, pure over (seed, k) so a replay is a replay. The
 *  threat climbs with k; every `surge.every`th wave is a surge. */
export function siegeWave(seed: number, node: NightNode, k: number): WaveDef[] {
  const B = CONFIG.board;
  const L = CONFIG.night.siege;
  const D = CONFIG.difficulty[node.tier];
  const threat = L.climb.base + L.climb.step * k + D.threat;
  const r = new Prng((seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0);
  const shape = shapeFor({ ...node, threat }, r);
  const horde = CONFIG.scenes[node.scene].horde;
  const surging = L.surge.every > 0 && k > 0 && k % L.surge.every === 0;
  const budget = Math.max(B.minBodies, Math.round(
    (B.budget.base + B.budget.per * threat) * (shape.budget ?? 1) * (horde?.budget ?? 1) * D.budget * (surging ? L.surge.budget : 1),
  ));
  // never more than the ring can take beside `feedAt` waiting, or
  // `Sim.append` refuses the wave and the board runs dry
  const cap = Math.min(B.maxTotal - L.feedAt, Math.round((L.wave.cap + L.wave.grow * k) * (surging ? L.surge.budget : 1)));
  const counts = spendShape(shape, budget, cap);
  // the pace is solved from the rate (bodies a second), not the shape
  const raw = waves(shape.pushes, counts, 1);
  const bodies = raw.reduce((s, w) => s + w.count, 0);
  const span = Math.max(1, ...raw.map((w) => w.at + (w.count - 1) * w.gap));
  const rate = Math.min(L.rate.max, L.rate.start + L.rate.per * k) * (surging ? L.surge.rate : 1);
  const pace = (horde?.pace ?? 1) * D.pace * (bodies / (span * rate));
  return waves(shape.pushes, counts, pace);
}

/** the siege's board and its feed; no layout hazard is ever drawn */
export function siegeBoard(runSeed: number, node: NightNode): EncounterDef {
  const seed = boardSeed(runSeed, node);
  const lane = laneOf(node.scene);
  return {
    name: CONFIG.night.types.siege.label,
    seed,
    scene: node.scene,
    hour: node.hour,
    waves: siegeWave(seed, node, 0),
    feed: (k) => siegeWave(seed, node, k),
    ...(lane.gap ? { gap: lane.gap } : {}),
    ...(lane.trip ? { trip: lane.trip } : {}),
    ...(lane.blocks ? { blocks: lane.blocks } : {}),
    ...(lane.hazardLine ? { hazardLine: lane.hazardLine } : {}),
  };
}

/** does this board bring more than the live pool, queued */
export const streams = (board: EncounterDef): boolean => bodyCount(board) > CONFIG.pools.zombies;

const total0 = (counts: Counts[]): number => counts.reduce((s, c) => s + total(c), 0);

/** Take one body off the fullest push, cheapest first, so a cap never turns
 *  a brute board into a walker board. */
function trim(counts: Counts[], pushes: readonly PushShape[], leans: readonly Lean[] = []): boolean {
  let at = -1;
  let most = 0;
  for (let i = 0; i < counts.length; i++) if (total(counts[i]) > most) { most = total(counts[i]); at = i; }
  if (at < 0) return false;
  // a leaned kind goes last, so the cap takes the filler first
  const leaned = (t: ZombieType): boolean => leans.some((l) => l.type === t);
  for (const pass of [false, true]) {
    for (let i = ORDER.length - 1; i >= 0; i--) {
      const t = ORDER[i];
      if (leaned(t) !== pass) continue;
      if ((pushes[at].mix[t] || leaned(t)) && counts[at][t] > 0) { counts[at][t]--; return true; }
    }
  }
  return false;
}

interface Lean { type: ZombieType; share: number }

/** the node's and the special's favoured kinds (`board.lean`); one kind
 *  twice compounds rather than adds */
function leansOf(node: NightNode): Lean[] {
  const L = CONFIG.board.lean;
  const out: Lean[] = [];
  const add = (type: ZombieType, share: number): void => {
    const was = out.find((l) => l.type === type);
    if (was) was.share = 1 - (1 - was.share) * (1 - share);
    else out.push({ type, share });
  };
  const own = CONFIG.night.types[node.type].favours;
  if (own) add(own, L.node[own]);
  const kind = pinnedSpecial ?? node.special;
  const theirs = kind ? CONFIG.specials[kind].horde?.favours : undefined;
  if (theirs) add(theirs, L.special);
  // never more than most of the budget: the shape keeps something to spend
  const sum = out.reduce((s, l) => s + l.share, 0);
  if (sum > 0.85) for (const l of out) l.share *= 0.85 / sum;
  return out;
}

/** The pushes and counts as waves. A push of two types is two waves, the
 *  heavier leading and the lighter half a gap behind, so a brute is never lost
 *  inside its rank. */
function waves(pushes: readonly PushShape[], counts: Counts[], pace = 1): WaveDef[] {
  const out: WaveDef[] = [];
  pushes.forEach((p, i) => {
    let k = 0;
    for (const type of ORDER) {
      const count = counts[i][type];
      if (count <= 0) continue;
      // pace stretches the timeline, never the bodies' own speed
      out.push({ type, count, at: (p.at + k * p.gap * 0.5) * pace, gap: p.gap * pace, from: p.from, to: p.to });
      k++;
    }
  });
  return out;
}

export const bodyCount = (board: EncounterDef): number => board.waves.reduce((s, w) => s + w.count, 0);

export const boardCost = (board: EncounterDef): number =>
  board.waves.reduce((s, w) => s + w.count * CONFIG.board.cost[w.type], 0);

// ── the right ball for the board ──────────────────────────────────────────

/** what a board is, in a ball's `good` words; a dark board is `dark` and
 *  nothing else, as `npm run counters` counts it */
export function boardKinds(node: NightNode, board: EncounterDef): BallGood[] {
  const special = board.special ?? node.special;
  if (special === 'blackout' || special === 'fog') return ['dark'];
  const out: BallGood[] = [];
  if (node.type === 'brutes') out.push('brutes');
  if (node.type === 'nest') out.push('runners');
  // a crowd is walkers in number, or a board that streams
  const n = bodyCount(board);
  let runners = 0;
  let brutes = 0;
  for (const w of board.waves) { if (w.type === 'runner') runners += w.count; else if (w.type === 'brute') brutes += w.count; }
  if (streams(board) || (n >= 30 && runners < 0.3 * n && brutes < 4)) out.push('crowd');
  if (n < 30) out.push('sparse');
  if ((board.blocks?.length ?? 0) > 0 || (board.bars?.length ?? 0) > 0) out.push('hazard');
  return out;
}

/** is this ball right for this board — "Good here" on the picker */
export function goodOn(ball: BallKind, node: NightNode, board: EncounterDef): boolean {
  const good = CONFIG.balls[ball].good;
  if (good.length === 0) return false;
  return boardKinds(node, board).some((k) => good.includes(k));
}
