// Grown trees, in the set's boxes. Branches by space colonisation (Runions
// et al.): attractors fill the crown, and every node with attractors in reach
// grows toward their mean and consumes what it reaches, so limbs fill the
// crown without crossing. Radii by Murray's pipe model from the twigs down.
// One box per limb chain, spent thickest-first to a budget, tapered from its
// base's radius to its tip's and WELDED to the limb it carries on into, as a
// body's knee is (`PropBox.bark`, `shapebox.ts`); a side branch sinks into its
// parent as a collar. Each limb's frame is its parent's carried by the
// shortest swing, so a chain never twists and a weld closes only the bend.
// Leaf boxes are rounded clumps that take their light from the crown
// (`PropBox.leaf`). Grown once at load per kind and seed, in a unit space of
// height 1.

import { Prng } from '../../sim/prng.ts';
import { type Quat, clamp, qAxisAngle, qMul } from '../../math.ts';
import type { V3 } from '../body.ts';
import type { CrownDef, PropBox } from './props.ts';

export type TreeKind = 'oak' | 'bare' | 'bush';

/** a kind's recipe, in fractions of height */
export interface TreeRecipe {
  /** units tall at scale 1 */
  height: number;
  /** the trunk's clear run before branching, as a fraction of height */
  trunk: number;
  stems: number;
  /** the crown the attractors fill: centre height and radii */
  crown: { cy: number; rx: number; ry: number };
  attractors: number;
  tropism: number;
  /** bark boxes kept, thickest first, and leaf boxes placed (0: bare wood) */
  budget: number;
  leaves: number;
  /** a leaf box's width as a fraction of the crown's half-width, lo..hi */
  leaf: [number, number];
  flare: boolean;
}

export const RECIPES: Record<TreeKind, TreeRecipe> = {
  // Leaf boxes are the tree's grain: too big and a crown reads as crates.
  // Covering a crown takes about (rx / leaf)² of them.
  oak: { height: 6.8, trunk: 0.34, stems: 1, crown: { cy: 0.66, rx: 0.4, ry: 0.3 }, attractors: 80, tropism: 0.1, budget: 12, leaves: 22, leaf: [0.3, 0.42], flare: true },
  bare: { height: 6.4, trunk: 0.3, stems: 1, crown: { cy: 0.66, rx: 0.38, ry: 0.32 }, attractors: 80, tropism: 0.02, budget: 24, leaves: 0, leaf: [0, 0], flare: true },
  // a bush is small enough that a proportionally bigger leaf still has grain
  bush: { height: 2.3, trunk: 0.06, stems: 3, crown: { cy: 0.5, rx: 0.45, ry: 0.4 }, attractors: 40, tropism: 0.05, budget: 6, leaves: 14, leaf: [0.55, 0.72], flare: false },
};

/** segment length, kill and influence radii, in unit height */
const STEP = 0.07;
const KILL = STEP * 2.2;
const REACH = STEP * 5.5;
const ITER = 60;
/** twig radius, the pipe exponent, and the thickest a trunk may be */
const R_TIP = 0.007;
const PIPE = 2.4;
const R_MAX = 0.036;
/** a chain is cut into boxes this long at most, or where it bends past this */
const MAX_SEG = 0.22;
const BEND = 0.55;
/** leaf boxes keep this far apart, as a fraction of the crown's half-width */
const LEAF_SEP = 0.3;
/** the thinnest a limb is drawn at its base and at its tip, units */
const THICK_MIN = 0.05;
const TIP_MIN = 0.03;
const TAU = Math.PI * 2;

interface Node {
  x: number;
  y: number;
  z: number;
  parent: number;
  r: number;
  kids: number[];
}

function grow(R: TreeRecipe, rng: Prng): Node[] {
  const c = R.crown;
  const inCrown = (x: number, y: number, z: number): boolean => {
    const dx = x / c.rx;
    const dy = (y - c.cy) / c.ry;
    const dz = z / c.rx;
    return dx * dx + dy * dy + dz * dz <= 1;
  };
  const ax: number[] = [];
  const ay: number[] = [];
  const az: number[] = [];
  while (ax.length < R.attractors) {
    const x = (rng.next() * 2 - 1) * c.rx;
    const y = c.cy - c.ry + rng.next() * 2 * c.ry;
    const z = (rng.next() * 2 - 1) * c.rx;
    if (inCrown(x, y, z)) {
      ax.push(x);
      ay.push(y);
      az.push(z);
    }
  }
  const nodes: Node[] = [];
  const add = (x: number, y: number, z: number, parent: number): number => {
    nodes.push({ x, y, z, parent, r: R_TIP, kids: [] });
    if (parent >= 0) nodes[parent].kids.push(nodes.length - 1);
    return nodes.length - 1;
  };
  for (let s = 0; s < R.stems; s++) {
    const ang = (s / R.stems) * TAU + rng.next();
    const bx = R.stems > 1 ? Math.cos(ang) * 0.08 : 0;
    const bz = R.stems > 1 ? Math.sin(ang) * 0.08 : 0;
    const lean = R.stems > 1 ? 0.35 : 0;
    let n = add(bx, 0, bz, -1);
    for (let y = STEP; y < R.trunk; y += STEP) n = add(bx + Math.cos(ang) * lean * y, y, bz + Math.sin(ang) * lean * y, n);
  }
  const dead = new Uint8Array(ax.length);
  let alive = ax.length;
  for (let iter = 0; iter < ITER && alive > 0; iter++) {
    const gx = new Float32Array(nodes.length);
    const gy = new Float32Array(nodes.length);
    const gz = new Float32Array(nodes.length);
    const gn = new Uint16Array(nodes.length);
    for (let a = 0; a < ax.length; a++) {
      if (dead[a]) continue;
      let best = -1;
      let bd = REACH * REACH;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const dx = ax[a] - n.x;
        const dy = ay[a] - n.y;
        const dz = az[a] - n.z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best < 0) continue;
      const n = nodes[best];
      const l = Math.sqrt(bd) || 1;
      gx[best] += (ax[a] - n.x) / l;
      gy[best] += (ay[a] - n.y) / l;
      gz[best] += (az[a] - n.z) / l;
      gn[best]++;
    }
    const count = nodes.length;
    let grew = 0;
    for (let i = 0; i < count; i++) {
      if (!gn[i]) continue;
      const n = nodes[i];
      let dx = gx[i] / gn[i] + (rng.next() - 0.5) * 0.35;
      let dy = gy[i] / gn[i] + R.tropism + (rng.next() - 0.5) * 0.35;
      let dz = gz[i] / gn[i] + (rng.next() - 0.5) * 0.35;
      const l = Math.hypot(dx, dy, dz) || 1;
      dx = n.x + (dx / l) * STEP;
      dy = n.y + (dy / l) * STEP;
      dz = n.z + (dz / l) * STEP;
      let crowded = false;
      for (let j = 0; j < nodes.length; j++) {
        const m = nodes[j];
        if ((m.x - dx) ** 2 + (m.y - dy) ** 2 + (m.z - dz) ** 2 < (STEP * 0.5) ** 2) {
          crowded = true;
          break;
        }
      }
      if (crowded) continue;
      add(dx, dy, dz, i);
      grew++;
    }
    for (let a = 0; a < ax.length; a++) {
      if (dead[a]) continue;
      for (let i = count; i < nodes.length; i++) {
        const n = nodes[i];
        if ((ax[a] - n.x) ** 2 + (ay[a] - n.y) ** 2 + (az[a] - n.z) ** 2 < KILL * KILL) {
          dead[a] = 1;
          alive--;
          break;
        }
      }
    }
    if (!grew) break;
  }
  // a child is always added after its parent, so walking from the end sums
  // every child's radius before its parent needs it
  const acc = new Float64Array(nodes.length);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    n.r = n.kids.length === 0 ? R_TIP : Math.min(R_MAX, Math.pow(acc[i], 1 / PIPE));
    if (n.parent >= 0) acc[n.parent] += Math.pow(n.r, PIPE);
  }
  return nodes;
}

/** one limb from node `a` to `b`: `r0` at its joint (what the budget sorts
 *  by), `r1` at its tip, `r` on average */
interface Seg {
  a: number;
  b: number;
  r0: number;
  r1: number;
  r: number;
}

/** node chains collapsed into boxes, cut at a fork, an end, `MAX_SEG` or `BEND` */
function segments(nodes: Node[]): Seg[] {
  const out: Seg[] = [];
  const d0: V3 = [0, 0, 0];
  const d1: V3 = [0, 0, 0];
  const dir = (i: number, j: number, o: V3): void => {
    const p = nodes[i];
    const q = nodes[j];
    const l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) || 1;
    o[0] = (q.x - p.x) / l;
    o[1] = (q.y - p.y) / l;
    o[2] = (q.z - p.z) / l;
  };
  const walk = (joint: number): void => {
    for (const first of nodes[joint].kids) {
      let start = joint;
      let head = first;
      let prev = joint;
      let n = first;
      let len = 0;
      dir(joint, first, d0);
      for (;;) {
        const p = nodes[prev];
        const q = nodes[n];
        len += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
        let cut = q.kids.length !== 1 || len >= MAX_SEG;
        if (!cut) {
          dir(n, q.kids[0], d1);
          cut = Math.acos(clamp(d0[0] * d1[0] + d0[1] * d1[1] + d0[2] * d1[2], -1, 1)) > BEND;
        }
        if (cut) {
          out.push({ a: start, b: n, r0: nodes[head].r, r1: q.r, r: (nodes[head].r + q.r) / 2 });
          if (q.kids.length === 1) {
            start = n;
            head = q.kids[0];
            dir(n, head, d0);
            prev = n;
            n = head;
            len = 0;
            continue;
          }
          walk(n);
          break;
        }
        prev = n;
        n = q.kids[0];
      }
    }
  };
  for (let i = 0; i < nodes.length; i++) if (nodes[i].parent < 0) walk(i);
  return out;
}

/** the yaw and roll `dress.ts`'s `boxQuat` needs to turn a box's +y along a
 *  direction (`test/grow.test.ts` holds it) */
export function dirToYawRoll(dx: number, dy: number, dz: number): [number, number] {
  const l = Math.hypot(dx, dy, dz) || 1;
  const roll = Math.acos(clamp(dy / l, -1, 1));
  const s = Math.sin(roll);
  return [s < 1e-6 ? 0 : Math.atan2(dz / l, -dx / l), roll];
}

/** the shortest turn taking unit `u` to unit `v` */
function qFromTo(u: V3, v: V3): Quat {
  const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  if (d < -0.999999) return qAxisAngle(Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], Math.PI);
  const q: Quat = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0], 1 + d];
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

const qConj = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];

/** half of a turn, the short way round: what each end of a weld takes */
function qHalf(q: Quat): Quat {
  const k = q[3] < 0 ? -1 : 1;
  const x = q[0] * k;
  const y = q[1] * k;
  const z = q[2] * k;
  const w = q[3] * k + 1;
  const n = Math.hypot(x, y, z, w);
  return [x / n, y / n, z / n, w / n];
}

export interface GrownTree {
  boxes: PropBox[];
  crown: CrownDef;
}

/** one archetype of `kind` from `seed`: bark boxes, then leaves, and its crown */
export function growTree(kind: TreeKind, seed: number, bark: number, barkLight: number): GrownTree {
  const R = RECIPES[kind];
  const rng = new Prng(seed);
  const h = R.height;
  const nodes = grow(R, rng);
  // thickest first keeps the budget a connected tree: a parent is at least
  // as thick as any child
  const segs = segments(nodes)
    .sort((p, q) => q.r0 - p.r0 || nodes[p.a].y - nodes[q.a].y)
    .slice(0, R.budget);
  const pending: (Quat | undefined)[] = [];
  const boxes: PropBox[] = [];
  if (R.flare) {
    const foot = Math.max(0.12, nodes[0].r * 2 * h * 1.2);
    boxes.push(
      { size: [foot * 1.6, foot * 0.55, foot * 0.55], at: [foot * 0.35, foot * 0.27, foot * 0.3], color: bark, yaw: 0.5, finish: 'bark', bark: {} },
      { size: [foot * 1.5, foot * 0.5, foot * 0.55], at: [-foot * 0.4, foot * 0.25, -foot * 0.2], color: bark, yaw: -1.2, finish: 'bark', bark: {} },
    );
  }
  // each kept limb's parent (the kept limb ending where it starts) and the one
  // it carries on into (the thickest kept limb starting where it ends)
  const dirs = segs.map((g): V3 => {
    const a = nodes[g.a];
    const b = nodes[g.b];
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1e-3;
    return [(b.x - a.x) / l, (b.y - a.y) / l, (b.z - a.z) / l];
  });
  const parent = segs.map((g) => segs.findIndex((p) => p.b === g.a));
  const next = segs.map((g) => {
    let best = -1;
    segs.forEach((k, i) => { if (k.a === g.b && (best < 0 || k.r0 > segs[best].r0)) best = i; });
    return best;
  });
  const welded = new Set(next.filter((i) => i >= 0));
  // a limb's frame: its parent's, swung the shortest way onto its own line
  const frames: (Quat | undefined)[] = [];
  const frameOf = (i: number): Quat => {
    const had = frames[i];
    if (had) return had;
    const p = parent[i];
    const f = p < 0 ? qFromTo([0, 1, 0], dirs[i]) : qMul(qFromTo(dirs[p], dirs[i]), frameOf(p));
    frames[i] = f;
    return f;
  };
  segs.forEach((g, i) => {
    const a = nodes[g.a];
    const b = nodes[g.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz) || 1e-3;
    const [yaw, roll] = dirToYawRoll(dx, dy, dz);
    // the spin that turns yaw-then-roll's frame into the carried one: a turn about +y
    const f = frameOf(i);
    const d = qMul(qAxisAngle([0, 1, 0], yaw), qAxisAngle([0, 0, 1], roll));
    const r = qMul(qConj(d), f);
    const spin = 2 * Math.atan2(r[1], r[3]);
    // a welded end meets its neighbour's on the joint's plane; a side branch's
    // foot sinks into its parent as a collar; the ground and a tip end square
    const cont = next[i];
    const into = welded.has(i);
    const over0 = into || a.parent < 0 ? 0 : Math.max(0.004, g.r) * 0.7;
    const l = len + over0;
    const t = (len - over0) / 2 / len;
    // on a chain cut mid-run the child's base is the parent's tip
    const r0 = into && nodes[segs[parent[i]].b].kids.length === 1 ? segs[parent[i]].r1 : g.r0;
    const base = Math.max(THICK_MIN, 2 * r0 * h);
    const tip = Math.max(TIP_MIN, 2 * g.r1 * h);
    const box: PropBox = {
      size: [base, l * h, base],
      at: [(a.x + dx * t) * h, (a.y + dy * t) * h, (a.z + dz * t) * h],
      color: g.r0 > R_MAX * 0.4 ? bark : barkLight,
      yaw,
      roll,
      spin,
      finish: 'bark',
      taper: [clamp(1 - tip / base, 0, 0.8), clamp(1 - tip / base, 0, 0.8)],
      bark: {},
    };
    boxes.push(box);
    // the weld: this end turns half the bend, the next limb's foot the other half back
    if (cont >= 0) {
      const H = qHalf(qMul(qConj(f), frameOf(cont)));
      box.bark = { ...box.bark, up: H };
      pending[cont] = qConj(H);
    }
  });
  // a limb's foot is welded once its parent has been seen
  segs.forEach((_, i) => {
    const down = pending[i];
    if (down) boxes[boxes.length - segs.length + i].bark = { ...boxes[boxes.length - segs.length + i].bark, down };
  });
  const c = R.crown;
  if (R.leaves > 0) {
    // leaves at the twigs' ends, outermost first, then the crown's shell
    const sep = LEAF_SEP * c.rx;
    const spots: V3[] = [];
    const tryPlace = (x: number, y: number, z: number): void => {
      if (spots.length >= R.leaves) return;
      for (const s of spots) if (Math.hypot(s[0] - x, s[1] - y, s[2] - z) < sep) return;
      spots.push([x, y, z]);
    };
    const ends = new Set(segs.map((s) => s.a));
    // strictly inside the crown: the dresser keeps the crown off the lane
    const tips = segs
      .filter((s) => !ends.has(s.b))
      .map((s) => nodes[s.b])
      .filter((n) => (n.x / c.rx) ** 2 + ((n.y - c.cy) / c.ry) ** 2 + (n.z / c.rx) ** 2 <= 1)
      .sort((p, q) => Math.hypot(q.x, q.y - c.cy, q.z) - Math.hypot(p.x, p.y - c.cy, p.z));
    for (const t of tips) tryPlace(t.x, t.y, t.z);
    tryPlace(0, c.cy + c.ry * 0.7, 0);
    for (let k = 0; k < 200 && spots.length < R.leaves; k++) {
      const u = rng.next() * TAU;
      const v = rng.next() * 2 - 1;
      const sv = Math.sqrt(1 - v * v);
      const rad = 0.5 + 0.4 * rng.next();
      tryPlace(Math.cos(u) * sv * c.rx * rad, c.cy + v * c.ry * rad, Math.sin(u) * sv * c.rx * rad);
    }
    for (const [x, y, z] of spots) {
      const w = rng.range(R.leaf[0], R.leaf[1]) * c.rx * h;
      boxes.push({ size: [w, w * 0.62, w * 0.9], at: [x * h, y * h, z * h], color: 'paint', yaw: rng.next() * Math.PI, leaf: true });
    }
  }
  return { boxes, crown: { at: [0, c.cy * h, 0], rx: c.rx * h, ry: c.ry * h } };
}
