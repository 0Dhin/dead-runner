// GROWN TREES (2026-09-18) — the dead kit's tree (`content/scenery/tree/
// view.ts` there), in boxes. Branches by SPACE COLONISATION: attraction
// points fill the crown's volume, a trunk climbs to it, then every node with
// attractors in reach grows a segment toward their mean and consumes what it
// reaches (Runions et al., the algorithm under most believable procedural
// trees) — so limbs spread to fill the crown without crossing, and no two
// archetypes are alike. Radii by MURRAY'S PIPE MODEL from the twigs down: a
// limb is as thick as what it carries, so the trunk is thick because the
// crown is wide and not because a number said so. A tropism leans growth
// up; a jitter keeps limbs off ruler-straight.
//
// What the kit draws as tubes and a few hundred leaf cards, this draws as
// the set's own boxes — one per limb, collapsed from the node chain, and a
// dozen LEAF boxes at the twigs' ends — because a fully dressed set is one
// draw call of unit cubes and stays one. The budget is stated per kind and
// spent thickest-first. What it buys over the hand-placed tree it replaced:
// a bare tree that reads from above as a spread of branches rather than as
// antennae, an oak whose limbs actually reach into its crown, and four of
// each instead of one. The crown's own read is not here — it is `cel.ts`'s
// crown normal, which the leaf boxes carry (`PropBox.leaf`, `PropDef.crown`).
//
// Grown ONCE, at load, per kind and seed, and shared by every placement;
// the dresser picks an archetype and a scale. Unit space is a tree of
// height 1, multiplied out at the end.

import { Prng } from '../../sim/prng.ts';
import { clamp } from '../../math.ts';
import type { V3 } from '../body.ts';
import type { CrownDef, PropBox } from './props.ts';

export type TreeKind = 'oak' | 'bare' | 'bush';

/** A kind's recipe: the unit tree's shape, how it grows, what it may spend. */
export interface TreeRecipe {
  /** units tall at scale 1 */
  height: number;
  /** the trunk's clear run before branching, as a fraction of height */
  trunk: number;
  /** stems from the ground: one, or a bush's three */
  stems: number;
  /** the crown the attractors fill: centre height and radii, fractions of height */
  crown: { cy: number; rx: number; ry: number };
  attractors: number;
  tropism: number;
  /** bark boxes kept, thickest first, and leaf boxes placed (0: bare wood) */
  budget: number;
  leaves: number;
  /** a leaf box's width as a fraction of the crown's half-width, lo..hi */
  leaf: [number, number];
  /** a flared foot: two root boxes at the base */
  flare: boolean;
}

export const RECIPES: Record<TreeKind, TreeRecipe> = {
  // the park's oak: a wide low crown on a short clear trunk. Twelve limbs is
  // what shows under a crown from this camera — the rest is leaves
  // THE LEAF BOXES ARE THE GRAIN OF THE TREE (2026-09-18): at [0.5, 0.68]
  // of the crown's half-width a leaf was 1.4–1.9 units across — nearly the
  // crown's own radius — so an oak was five enormous cubes and read in
  // daylight as a stack of crates. Finer and more of them: the count is the
  // silhouette, and the crown's area wants about (rx / leaf)² of them.
  oak: { height: 6.8, trunk: 0.34, stems: 1, crown: { cy: 0.66, rx: 0.4, ry: 0.3 }, attractors: 80, tropism: 0.1, budget: 12, leaves: 22, leaf: [0.3, 0.42], flare: true },
  // the bare tree is ALL limbs, so it spends twice the wood and no leaves
  bare: { height: 6.4, trunk: 0.3, stems: 1, crown: { cy: 0.66, rx: 0.38, ry: 0.32 }, attractors: 80, tropism: 0.02, budget: 24, leaves: 0, leaf: [0, 0], flare: true },
  // a bush: three stems from the ground into one low crown, few boxes
  // A BUSH IS A MASS, NOT A SPRINKLE: ten leaves at 0.38–0.52 of a crown
  // 1.27 wide never touched each other, so a bush read from above as a
  // handful of cubes dropped on the grass. Covering a crown's silhouette
  // takes about (rx / leaf)² of them, and a bush is small enough that a
  // proportionally BIGGER leaf still has grain at this distance.
  bush: { height: 2.3, trunk: 0.06, stems: 3, crown: { cy: 0.5, rx: 0.45, ry: 0.4 }, attractors: 40, tropism: 0.05, budget: 6, leaves: 14, leaf: [0.55, 0.72], flare: false },
};

/** Segment length, kill and influence radii — the kit's own proportions,
 *  coarser: a box per chain here, not a tube per step there. */
const STEP = 0.07;
const KILL = STEP * 2.2;
const REACH = STEP * 5.5;
const ITER = 60;
/** twig radius, the pipe exponent, and the thickest a trunk may be */
const R_TIP = 0.007;
const PIPE = 2.4;
const R_MAX = 0.036;
/** a chain of nodes is cut into boxes this long at most, or where it bends
 *  past this — a straight box across a bent chain misses its own nodes */
const MAX_SEG = 0.22;
const BEND = 0.55;
/** leaf boxes keep this far apart, as a fraction of the crown's half-width.
 *  0.45 until the leaves got finer (2026-09-18) — at the old spacing a
 *  smaller leaf box simply left holes in the crown instead of filling it. */
const LEAF_SEP = 0.3;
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
  // the stems: a trunk, or a bush's three leaning out from the ground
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
      // not on top of a node that is already there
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
  // radii, twigs down: a child is always added after its parent, so a walk
  // from the end has every child's radius before its parent sums them
  const acc = new Float64Array(nodes.length);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    n.r = n.kids.length === 0 ? R_TIP : Math.min(R_MAX, Math.pow(acc[i], 1 / PIPE));
    if (n.parent >= 0) acc[n.parent] += Math.pow(n.r, PIPE);
  }
  return nodes;
}

/** one limb: a straight run from node `a` to node `b`, `r0` thick where it
 *  leaves its joint (the pipe's number, what the budget sorts by) and `r`
 *  thick on average (what is drawn) */
interface Seg {
  a: number;
  b: number;
  r0: number;
  r: number;
}

/** The node chains, collapsed: a box runs from a joint along single-child
 *  nodes until the chain forks, ends, reaches `MAX_SEG`, or bends past
 *  `BEND`; a cut chain carries on as a new box from where it was cut. */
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
          out.push({ a: start, b: n, r0: nodes[head].r, r: (nodes[head].r + q.r) / 2 });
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

/**
 * A direction as the yaw and roll `dress.ts`'s `boxQuat` turns a box's own
 * +y to: roll about z first (down from vertical), then yaw about up. The
 * one piece of maths a grown limb needs to be a `PropBox`; `test/grow.test.ts`
 * holds it against the quaternion composition itself.
 */
export function dirToYawRoll(dx: number, dy: number, dz: number): [number, number] {
  const l = Math.hypot(dx, dy, dz) || 1;
  const roll = Math.acos(clamp(dy / l, -1, 1));
  const s = Math.sin(roll);
  return [s < 1e-6 ? 0 : Math.atan2(dz / l, -dx / l), roll];
}

export interface GrownTree {
  boxes: PropBox[];
  crown: CrownDef;
}

/** Grow one archetype of `kind` from `seed`, as the prop table's boxes and
 *  the crown its leaves are lit by. Bark boxes first, then leaves. */
export function growTree(kind: TreeKind, seed: number, bark: number, barkLight: number): GrownTree {
  const R = RECIPES[kind];
  const rng = new Prng(seed);
  const h = R.height;
  const nodes = grow(R, rng);
  // thickest first, and the lower of two alike, so what the budget keeps is
  // always a connected tree: the pipe model makes a parent at least as thick
  // as any child
  const segs = segments(nodes)
    .sort((p, q) => q.r0 - p.r0 || nodes[p.a].y - nodes[q.a].y)
    .slice(0, R.budget);
  const boxes: PropBox[] = [];
  if (R.flare) {
    const foot = Math.max(0.12, nodes[0].r * 2 * h * 1.2);
    boxes.push(
      { size: [foot * 1.6, foot * 0.55, foot * 0.55], at: [foot * 0.35, foot * 0.27, foot * 0.3], color: bark, yaw: 0.5 },
      { size: [foot * 1.5, foot * 0.5, foot * 0.55], at: [-foot * 0.4, foot * 0.25, -foot * 0.2], color: bark, yaw: -1.2 },
    );
  }
  for (const s of segs) {
    const a = nodes[s.a];
    const b = nodes[s.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz) || 1e-3;
    const [yaw, roll] = dirToYawRoll(dx, dy, dz);
    const r = Math.max(0.004, s.r);
    // a joint overrun at both ends so limbs meet without a gap — except at
    // the ground, where a trunk stands on its foot
    const over0 = a.parent < 0 ? 0 : r * 0.7;
    const over1 = r * 0.7;
    const l = len + over0 + over1;
    const t = (len + over1 - over0) / 2 / len;
    const thick = Math.max(0.05, 2 * r * h);
    boxes.push({
      size: [thick, l * h, thick],
      at: [(a.x + dx * t) * h, (a.y + dy * t) * h, (a.z + dz * t) * h],
      color: s.r0 > R_MAX * 0.4 ? bark : barkLight,
      yaw,
      roll,
    });
  }
  const c = R.crown;
  if (R.leaves > 0) {
    // leaf boxes at the twigs' ends, outermost first — the silhouette — then
    // the crown's own shell fills what the twigs left, the apex first: a
    // crown is a volume and the boxes have to cover it
    const sep = LEAF_SEP * c.rx;
    const spots: V3[] = [];
    const tryPlace = (x: number, y: number, z: number): void => {
      if (spots.length >= R.leaves) return;
      for (const s of spots) if (Math.hypot(s[0] - x, s[1] - y, s[2] - z) < sep) return;
      spots.push([x, y, z]);
    };
    const ends = new Set(segs.map((s) => s.a));
    // INSIDE the crown, strictly: a leaf box is the crown's reach, and the
    // dresser stands a tree by its crown's reach against the lane's edge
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
