// THE BOARD GENERATOR — one threat number, spent (plan §8 P4).
//
// A board is where difficulty lives (docs/systems/night-and-board.md), and since 2026-09-14 the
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
// against: they spend 10, 24.4 and 48 points — threat 1.0, 3.4 and 7.3 since
// the horde's hp went up (2026-09-19) — and
// their arrangements are the first, second and fourth shape rows, so the
// generator asked for a board at their threats produces one of the same size
// and made of the same things as the ones the game was balanced on
// (`test/board.test.ts` holds that).
//
// Headless, like all of `src/meta/`: it never imports three and never touches
// the DOM.

import { CONFIG, dreadOf, type BallGood, type BallKind, type BoardLayout, type BoardShape, type EncounterDef, type PushShape, type SceneKind, type SpecialKind, type WaveDef, type ZombieType } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import type { NightNode } from './night.ts';
import { clamp } from '../math.ts';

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
function shapeFor(node: NightNode, r: Prng): BoardShape {
  // the harness's pin (`?shape=tide`): the named row, whatever the threat
  if (pinnedShape) return pinnedShape;
  // …and a LEVEL may pin one of its own (`LayerDef.shape`): the Park's Dawn
  // is always the tide, because the siege is what the place is for and
  // "usually" is not something a campaign's last level may be
  if (node.shape) {
    const named = CONFIG.board.shapes.find((sh) => sh.name === node.shape);
    if (named) return named;
  }
  // …and in the place's band: a shape that names places is only drawn
  // there (the tide belongs to open ground)
  const afford = CONFIG.board.shapes.filter((s) => s.minThreat <= node.threat && node.threat <= s.maxThreat && (!s.places || s.places.includes(node.scene)));
  const pool = afford.length ? afford : [CONFIG.board.shapes[0]];
  // a special may lean the arrangement its own way — the blood moon brings
  // the heavy, the blackout and the frost the quick — over the node type's
  const pinned = pinnedSpecial ?? node.special;
  const want = (pinned ? CONFIG.specials[pinned].horde?.favours : undefined)
    ?? CONFIG.night.types[node.type].favours;
  const leaning = want ? pool.filter((s) => s.pushes.some((p) => (p.mix[want] ?? 0) > 0)) : [];
  const from = leaning.length ? leaning : pool;
  // weighted, 1 apiece unless a row says otherwise — one roll either way,
  // so a table of equal weights draws exactly as the unweighted one did
  let total = 0;
  for (const s of from) total += s.weight ?? 1;
  let roll = r.next() * total;
  for (const s of from) {
    roll -= s.weight ?? 1;
    if (roll < 0) return s;
  }
  return from[from.length - 1];
}

/** `?shape=<name>` pins an arrangement onto every generated board — how
 *  the shots harness photographs the tide without hunting for a seed. Dev
 *  and harness only; a run so shaped is nobody's campaign. */
let pinnedShape: BoardShape | null = null;
export function pinShape(name: string | null): void {
  pinnedShape = CONFIG.board.shapes.find((s) => s.name === name) ?? null;
}

/** …and `?special=<name>` pins a SPECIAL onto every generated board, which
 *  is how the blood moon and the blackout are photographed without walking
 *  to the level that carries one. Dev and harness only. */
let pinnedSpecial: SpecialKind | null = null;
export function pinSpecial(kind: SpecialKind | null): void {
  pinnedSpecial = kind;
}

/** THE PLACE'S OWN RULE, as the board's hazard (`SceneDef.lane`): the one
 *  thing a place may change about play, merged onto every board played
 *  there. What the dev switch `?place=` and the generator both use. */
export function laneOf(scene: SceneKind): Pick<EncounterDef, 'gap' | 'trip' | 'hazardLine'> {
  const lane = CONFIG.scenes[scene].lane;
  return lane
    ? { ...(lane.gap ? { gap: { ...lane.gap } } : {}), ...(lane.trip ? { trip: { ...lane.trip } } : {}), hazardLine: lane.line }
    : {};
}

/** A SPECIAL'S OWN FIELDS, the way `laneOf` hands over a place's rule: what
 *  `CONFIG.specials` writes onto an encounter. Exported because a PINNED
 *  board (`?cal=`) never goes through the generator, so the one dev switch
 *  that pins a special has to merge them by hand — and a second copy of this
 *  mapping in `main.ts` is how the two would drift. */
export function specialOf(kind: SpecialKind): Pick<EncounterDef, 'special' | 'sky' | 'lamps' | 'fog'> {
  const def = CONFIG.specials[kind];
  return {
    special: kind,
    ...(def.sky ? { sky: def.sky } : {}),
    ...(def.lamps !== undefined ? { lamps: def.lamps } : {}),
    ...(def.fog ? { fog: { ...def.fog } } : {}),
  };
}

/** Which hazards stand in this board's lane: one layout row, weighted within
 *  the threat band (`CONFIG.board.layouts`). Drawn AFTER the shape, so
 *  adding layouts moved no board that already existed. `clear` rows at high
 *  weight are what keep hazards occasional. */
function layoutFor(node: NightNode, r: Prng): BoardLayout {
  // a place whose own rule is a gap never draws a layout with another: one
  // open wall is a rule, two is a sieve
  const taken = !!CONFIG.scenes[node.scene].lane;
  const pool = CONFIG.board.layouts.filter((l) => l.minThreat <= node.threat && node.threat <= l.maxThreat && !(taken && l.gap));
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

/** the board's own seed: stable for (run, node), so re-entering a board plays
 *  the same one and the daily is the same night for everybody */
const boardSeed = (runSeed: number, node: NightNode): number =>
  (runSeed ^ Math.imul(node.id + 1, 0x9e3779b1)) >>> 0;

/** The board a node is: its place, its hour, and the horde its threat buys. */
export function boardFor(runSeed: number, node: NightNode): EncounterDef {
  if (node.type === 'siege') return siegeBoard(runSeed, node);
  const B = CONFIG.board;
  // HOW HARD THE NIGHT WAS ASKED TO BE, and what the level's own special
  // brings (docs/systems/difficulty-and-dread.md). Both are numbers on the board and nothing else:
  // the sim reads the waves they bought and never learns either name.
  const D = CONFIG.difficulty[node.tier];
  // …AND THE DREAD ON IT (`CONFIG.dread`): the rungs past Hard, one number
  // of the horde each — its threat is the node's already
  const X = dreadOf(node.dread ?? 0);
  const kind = pinnedSpecial ?? node.special;
  const special = kind ? CONFIG.specials[kind] : undefined;
  const seed = boardSeed(runSeed, node);
  const r = new Prng(seed);
  const shape = shapeFor(node, r);
  const layout = layoutFor(node, r);
  // a gap layout carries threat of its own, and it is REBATED off the body
  // budget: a broken cordon is danger already paid for, so a gap board
  // walks in lighter rather than harder-plus-a-hole
  const spent = Math.max(0.5, node.threat - (layout.threat ?? 0));
  // a streaming shape spends more of the same: a siege is bodies over time;
  // and a place may bring more horde than the street does (`SceneDef.horde`)
  const horde = CONFIG.scenes[node.scene].horde;
  const budget = Math.max(B.minBodies, Math.round(
    (B.budget.base + B.budget.per * spent) * (shape.budget ?? 1) * (horde?.budget ?? 1)
    * D.budget * (special?.horde?.budget ?? 1) * X.budget,
  ));

  // one seeded slide for the WHOLE layout — per-block jitter would tear a
  // car off its own circles — clamped so nothing walks into the wall
  // clearance the guardrails demand
  const HZ = B.hazard;
  const j = layout.jitter ?? 0;
  const jx = j ? (r.next() - 0.5) * 2 * j : 0;
  const jy = j ? (r.next() - 0.5) * 2 * j : 0;
  const blocks = layout.blocks?.map((hb) => ({
    ...hb,
    x: clamp(hb.x + jx, HZ.wallClear + hb.r, CONFIG.arena.w - HZ.wallClear - hb.r),
    y: clamp(hb.y + jy, HZ.yMin, HZ.yMax),
  }));
  const bars = layout.bars?.map((bar) => ({ ...bar, y: clamp(bar.y + jy, HZ.yMin, HZ.yMax) }));

  // THE LIVE POOL IS THE CAP ON THE CROWD, never on the board. The street
  // keeps well under it (`board.maxBodies`); a place may raise its own
  // boards' cap toward the pool (`SceneDef.horde.cap`); a DIFFICULTY scales
  // both by the same ratio against Easy's, so the Park stays three times the
  // street at every tier; and a streaming shape — or Hard, which always
  // streams — queues past it, with `board.maxTotal` the cap instead. That is
  // what "a crazy amount of zombies" has to mean when the pool is fixed at
  // 96 and posing them is CPU: more in TOTAL, arriving closer together.
  const cap = shape.stream || D.stream || X.stream
    ? B.maxTotal
    : Math.min(CONFIG.pools.zombies, Math.round((horde?.cap ?? B.maxBodies) * (D.cap / CONFIG.difficulty.easy.cap)));
  const counts = spendShape(shape, budget, cap, leansOf(node));

  // the place's own rule rides under the layout's: a park board with a
  // wreck in it says both, the drop first
  const lane = laneOf(node.scene);
  const lines = [lane.hazardLine, layout.line].filter((l): l is string => !!l);
  return {
    name: CONFIG.night.types[node.type].label,
    seed,
    scene: node.scene,
    hour: node.hour,
    // THE HARD ROAD PAYS (`night.hardRoad.score`): a multiplier the sim
    // spends on every point, so the road that costs more is worth more and
    // neither half of that is a special case anywhere else
    // …and DREAD pays on every point too, on top of it
    ...(node.hard || (node.dread ?? 0) > 0
      ? { scoreMult: (node.hard ? CONFIG.night.hardRoad.score : 1) * (1 + CONFIG.dread.score * (node.dread ?? 0)) }
      : {}),
    // …and a SPECIAL brings its picture: the cast, the lamps, the murk
    ...(kind ? specialOf(kind) : {}),
    waves: waves(shape.pushes, counts, (horde?.pace ?? 1) * D.pace * (special?.horde?.pace ?? 1) * X.pace),
    ...(blocks ? { blocks } : {}),
    ...(bars ? { bars } : {}),
    ...(layout.gap ? { gap: layout.gap } : lane.gap ? { gap: lane.gap } : {}),
    ...(!layout.gap && lane.trip ? { trip: lane.trip } : {}),
    ...(lines.length ? { hazardLine: lines.join(' ') } : {}),
  };
}

/** A SHAPE'S PUSHES SPENT: the budget shared out push by push, no push
 *  ever empty, the whole trimmed to `cap` and padded to `minBodies`. Both
 *  the board generator and the siege's waves spend this way. */
function spendShape(shape: BoardShape, budget: number, cap: number, leans: readonly Lean[] = []): Counts[] {
  const B = CONFIG.board;
  const counts = shape.pushes.map(none);
  // THE LEAN FIRST (`board.lean`): each favoured kind's share of the budget,
  // as bodies of that kind, laid across the pushes by their own shares —
  // largest remainder, so a board that can afford four brutes has four and
  // the push that is most of the board carries most of them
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
    // no push is ever empty: an arrangement that names five pushes is five
    // moments in a board, and one of them arriving with nobody in it is a
    // board that reads as shorter than it is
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

// ── the siege: a board fed for ever (2026-09-22) ──────────────────────────

/**
 * WAVE `k` OF A SIEGE, as the sim's authoring surface. PURE over (the
 * board's seed, the wave's index): the same wave of the same day is the
 * same bodies for everyone, which is what makes the daily board a fair
 * contest and the replay a replay. The threat climbs with the index and
 * never stops (`NIGHT.siege.climb`); the shape is drawn from the same
 * table a level's is, so the climb buys composition the way a night does —
 * walkers, then runners, then the heavy openers — and past the shapes' own
 * top it buys pace (every gap closing toward the floor) and count (the
 * wave's cap growing). Every `surge.every`th wave is a surge.
 */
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
  // never more than the ring can take BESIDE what is waiting (`Sim.append`
  // refuses a wave that does not fit next to `feedAt` pending), or the feed
  // fails from that wave on and the board runs dry — unreachable at any
  // wave a player sees, and held by a test at the wave the cap saturates
  const cap = Math.min(B.maxTotal - L.feedAt, Math.round((L.wave.cap + L.wave.grow * k) * (surging ? L.surge.budget : 1)));
  const counts = spendShape(shape, budget, cap);
  // THE PACE IS SOLVED FROM THE RATE: the wave's bodies over the span its
  // shape would take at pace 1, scaled so they arrive at the wave's rate —
  // the place's and the difficulty's pace still multiply, so the Park's
  // crowd is still the Park's
  const raw = waves(shape.pushes, counts, 1);
  const bodies = raw.reduce((s, w) => s + w.count, 0);
  const span = Math.max(1, ...raw.map((w) => w.at + (w.count - 1) * w.gap));
  const rate = Math.min(L.rate.max, L.rate.start + L.rate.per * k) * (surging ? L.surge.rate : 1);
  const pace = (horde?.pace ?? 1) * D.pace * (bodies / (span * rate));
  return waves(shape.pushes, counts, pace);
}

/** THE SIEGE'S BOARD: its first wave, and the feed that answers every wave
 *  after it. The place's own rule rides on it as on any board; no layout
 *  hazard is ever drawn, because a hazard is a level's and a siege has
 *  none. Never cleared — `EncounterDef.feed` is what the sim reads that by. */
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
    ...(lane.hazardLine ? { hazardLine: lane.hazardLine } : {}),
  };
}

/** does this board STREAM — bring more than the live pool, queued? */
export const streams = (board: EncounterDef): boolean => bodyCount(board) > CONFIG.pools.zombies;

const total0 = (counts: Counts[]): number => counts.reduce((s, c) => s + total(c), 0);

/** Take one body off the fullest push, cheapest first — trimming the heavy
 *  end would turn an over-budget brute board into a walker board, which is
 *  the shape changing because of an arithmetic cap. */
function trim(counts: Counts[], pushes: readonly PushShape[], leans: readonly Lean[] = []): boolean {
  let at = -1;
  let most = 0;
  for (let i = 0; i < counts.length; i++) if (total(counts[i]) > most) { most = total(counts[i]); at = i; }
  if (at < 0) return false;
  // the cheapest body the push is made of goes first — and a LEANED kind
  // last, so the cap takes the filler before it takes what the board is
  // called for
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

/** one kind a board is LEANED toward, and the share of its budget spent on it */
interface Lean { type: ZombieType; share: number }

/** WHAT A BOARD IS CALLED FOR (`board.lean`): the node type's favoured kind
 *  at its share, and a special's favoured kind at the special's — the same
 *  kind twice compounding rather than adding past the whole */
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
  // never more than most of the board: the shape keeps something to spend
  const sum = out.reduce((s, l) => s + l.share, 0);
  if (sum > 0.85) for (const l of out) l.share *= 0.85 / sum;
  return out;
}

/** The shape's pushes and their counts as the sim's authoring surface. A push
 *  of two types is two waves: the heavier leads and the lighter follows half a
 *  gap behind, so a brute is never lost inside the rank it arrives with. */
function waves(pushes: readonly PushShape[], counts: Counts[], pace = 1): WaveDef[] {
  const out: WaveDef[] = [];
  pushes.forEach((p, i) => {
    let k = 0;
    for (const type of ORDER) {
      const count = counts[i][type];
      if (count <= 0) continue;
      // a place's pace stretches the whole timeline — when a push lands and
      // how far apart its bodies walk on — never the bodies themselves
      out.push({ type, count, at: (p.at + k * p.gap * 0.5) * pace, gap: p.gap * pace, from: p.from, to: p.to });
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

// ── the right ball for the board (2026-09-24) ─────────────────────────────

/** WHAT A BOARD IS, in the vocabulary a ball's `good` is written in — read
 *  off the node and the generated board, the same facts the preview shows.
 *  The dark is the dark and nothing else, as `npm run counters` counts it:
 *  the Street's Blackout is a Brutes board, and a dim ball on it is the
 *  wrong ball whatever its kind */
export function boardKinds(node: NightNode, board: EncounterDef): BallGood[] {
  const special = board.special ?? node.special;
  if (special === 'blackout' || special === 'fog') return ['dark'];
  const out: BallGood[] = [];
  if (node.type === 'brutes') out.push('brutes');
  if (node.type === 'nest') out.push('runners');
  // a CROWD is walkers in number — the kind a plough and a fire go
  // through — or a board that streams past the pool; a Horde of runners is
  // not one, and a Street Horde often is not (measured on the Bowling ball)
  const n = bodyCount(board);
  let runners = 0;
  let brutes = 0;
  for (const w of board.waves) { if (w.type === 'runner') runners += w.count; else if (w.type === 'brute') brutes += w.count; }
  if (streams(board) || (n >= 30 && runners < 0.3 * n && brutes < 4)) out.push('crowd');
  if (n < 30) out.push('sparse');
  // a HAZARD standing in the lane — a wreck, a barrier — is what the
  // preview's lane line says, and the Rift's board
  if ((board.blocks?.length ?? 0) > 0 || (board.bars?.length ?? 0) > 0) out.push('hazard');
  return out;
}

/** IS THIS BALL THE RIGHT ONE FOR THIS BOARD — its `good` meeting what the
 *  board is (`boardKinds`). What the per-board picker marks "Good here" */
export function goodOn(ball: BallKind, node: NightNode, board: EncounterDef): boolean {
  const good = CONFIG.balls[ball].good;
  if (good.length === 0) return false;
  return boardKinds(node, board).some((k) => good.includes(k));
}
