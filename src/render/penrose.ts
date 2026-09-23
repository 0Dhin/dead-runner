// PENROSE'S RHOMBS (the Last Lodge's void, 2026-09-22): a patch of the P3
// tiling — thick and thin rhombs, never repeating — and the RIBBONS it is
// made of, pure numbers with no three so `test/beyond.test.ts` can hold it.
//
// Built the way Jeff Preshing's "Penrose Tiling Explained" builds it: a
// wheel of ten Robinson triangles, each subdivided `levels` times by the
// golden ratio, and every pair of triangles sharing a base is one rhomb
// (a triangle whose partner fell outside the wheel is dropped). Every edge
// of the tiling runs in one of FIVE directions, and a RIBBON (de Bruijn's
// worm) is the chain of rhombs that share edges of one direction, joined
// through those edges — each rhomb sits on exactly two ribbons, one per
// pair of its parallel sides. Lit one at a time, a ribbon is a line of
// light snaking across a floor that never repeats: the hidden pentagrid.

export interface Rhomb {
  thick: boolean;
  /** the corners in order round it, [x, y] */
  v: [number, number][];
  cx: number;
  cy: number;
  /** its two ribbons, and how far along each it sits */
  ribbon: [number, number];
  along: [number, number];
}

export interface Ribbon {
  id: number;
  /** the edge direction its rhombs share, 0..4 */
  k: number;
  count: number;
  min: number;
  max: number;
}

const PHI = (1 + Math.sqrt(5)) / 2;
type C = [number, number];
type Tri = [0 | 1, C, C, C];

const lerp = (a: C, b: C, t: number): C => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function subdivide(tris: Tri[]): Tri[] {
  const out: Tri[] = [];
  for (const [color, A, B, Cc] of tris) {
    if (color === 0) {
      const P = lerp(A, B, 1 / PHI);
      out.push([0, Cc, P, B], [1, P, Cc, A]);
    } else {
      const Q = lerp(B, A, 1 / PHI);
      const R = lerp(B, Cc, 1 / PHI);
      out.push([1, R, Cc, A], [1, Q, R, B], [0, R, Q, A]);
    }
  }
  return out;
}

/** a point as a map key, rounded well under any edge */
const key = (p: C): string => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
const pairKey = (a: C, b: C): string => {
  const ka = key(a);
  const kb = key(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};

/** which of the five directions an edge runs in: every edge of this wheel
 *  is at an odd multiple of 18°, taken modulo a half turn */
function dirOf(a: C, b: C): number {
  let t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (t < 0) t += Math.PI;
  if (t >= Math.PI) t -= Math.PI;
  return ((Math.round((t - Math.PI / 10) / (Math.PI / 5)) % 5) + 5) % 5;
}

/** the P3 tiling of a disc of `radius`, subdivided `levels` times */
export function penrose(levels: number, radius: number): { rhombs: Rhomb[]; ribbons: Ribbon[] } {
  let tris: Tri[] = [];
  for (let i = 0; i < 10; i++) {
    let B: C = [Math.cos(((2 * i - 1) * Math.PI) / 10) * radius, Math.sin(((2 * i - 1) * Math.PI) / 10) * radius];
    let Cc: C = [Math.cos(((2 * i + 1) * Math.PI) / 10) * radius, Math.sin(((2 * i + 1) * Math.PI) / 10) * radius];
    if (i % 2 === 0) [B, Cc] = [Cc, B];
    tris.push([0, [0, 0], B, Cc]);
  }
  for (let l = 0; l < levels; l++) tris = subdivide(tris);

  // two triangles on one base are one rhomb, their apexes its far corners
  const byBase = new Map<string, Tri[]>();
  for (const t of tris) {
    const k = pairKey(t[2], t[3]);
    const list = byBase.get(k);
    if (list) list.push(t); else byBase.set(k, [t]);
  }
  const rhombs: Rhomb[] = [];
  for (const pair of byBase.values()) {
    if (pair.length !== 2) continue;
    const [[, A1, B, Cc], [, A2]] = pair;
    // thin is 36° at the apex, thick 72°
    const ux = B[0] - A1[0]; const uy = B[1] - A1[1];
    const vx = Cc[0] - A1[0]; const vy = Cc[1] - A1[1];
    const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy));
    rhombs.push({
      thick: cos < Math.cos((54 * Math.PI) / 180),
      v: [A1, B, A2, Cc],
      cx: (A1[0] + A2[0]) / 2,
      cy: (A1[1] + A2[1]) / 2,
      ribbon: [-1, -1],
      along: [0, 0],
    });
  }

  // THE RIBBONS: a union–find per direction, joined through shared edges
  const parent = new Int32Array(rhombs.length * 5);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (i: number): number => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const edges = new Map<string, { r: number; k: number }[]>();
  const dirs: [number, number][] = [];
  rhombs.forEach((rh, r) => {
    const [a, b, c, d] = rh.v;
    const k1 = dirOf(a, b); // a–b and c–d
    const k2 = dirOf(b, c); // b–c and d–a
    dirs.push([k1, k2]);
    for (const [p, q, k] of [[a, b, k1], [b, c, k2], [c, d, k1], [d, a, k2]] as [C, C, number][]) {
      const e = pairKey(p, q);
      const list = edges.get(e);
      if (list) list.push({ r, k }); else edges.set(e, [{ r, k }]);
    }
  });
  for (const list of edges.values()) {
    if (list.length !== 2) continue;
    const k = list[0].k;
    const ra = find(list[0].r * 5 + k);
    const rb = find(list[1].r * 5 + k);
    if (ra !== rb) parent[ra] = rb;
  }
  const ribbons = new Map<number, Ribbon>();
  rhombs.forEach((rh, r) => {
    for (let s = 0; s < 2; s++) {
      const k = dirs[r][s];
      const id = find(r * 5 + k);
      // along the ribbon is across its shared edges: the direction's normal
      const t = Math.PI / 10 + (k * Math.PI) / 5;
      const along = -Math.sin(t) * rh.cx + Math.cos(t) * rh.cy;
      rh.ribbon[s] = id;
      rh.along[s] = along;
      const rb = ribbons.get(id);
      if (rb) { rb.count++; rb.min = Math.min(rb.min, along); rb.max = Math.max(rb.max, along); }
      else ribbons.set(id, { id, k, count: 1, min: along, max: along });
    }
  });
  return { rhombs, ribbons: [...ribbons.values()] };
}
