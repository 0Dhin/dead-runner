// SACRED GEOMETRY, as edges (the Last Lodge's void, 2026-09-22): the five
// Platonic solids, the star tetrahedron, and Metatron's Cube — pure numbers,
// no three, so `test/beyond.test.ts` can count them. `render/beyond.ts` draws
// every one of them as glowing lines.

import type { SolidKind } from '../config.ts';

export type V3 = [number, number, number];
export type Segment = [V3, V3];

const PHI = (1 + Math.sqrt(5)) / 2;

/** the corners of each solid, at any size — scaled to a circumradius below */
function corners(kind: Exclude<SolidKind, 'merkaba'>): V3[] {
  const s = [-1, 1];
  const out: V3[] = [];
  switch (kind) {
    case 'tetra':
      return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    case 'cube':
      for (const x of s) for (const y of s) for (const z of s) out.push([x, y, z]);
      return out;
    case 'octa':
      return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    case 'icosa':
      for (const a of s) for (const b of s) out.push([0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]);
      return out;
    case 'dodeca':
      for (const x of s) for (const y of s) for (const z of s) out.push([x, y, z]);
      for (const a of s) for (const b of s) out.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [b * PHI, 0, a / PHI]);
      return out;
  }
}

/** a solid's EDGES: every pair of corners at the shortest distance there is
 *  between two of them — which, for a Platonic solid, is exactly its edges */
function edgesOf(points: V3[], r: number): Segment[] {
  const R = Math.hypot(...points[0]);
  const p = points.map((v) => v.map((c) => (c / R) * r) as V3);
  let min = Infinity;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) min = Math.min(min, dist(p[i], p[j]));
  const out: Segment[] = [];
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
    if (dist(p[i], p[j]) < min * 1.001) out.push([p[i], p[j]]);
  }
  return out;
}

const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** the edges of a solid of circumradius `r` about the origin. The MERKABA is
 *  the star tetrahedron: a tetrahedron and its mirror through the centre */
export function solid(kind: SolidKind, r: number): Segment[] {
  if (kind !== 'merkaba') return edgesOf(corners(kind), r);
  const up = edgesOf(corners('tetra'), r);
  return [...up, ...up.map(([a, b]) => [neg(a), neg(b)] as Segment)];
}

const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];

/** METATRON'S CUBE, flat in the x–z plane about the origin: the thirteen
 *  circles of the Fruit of Life (a centre, a ring of six at `2r`, a ring of
 *  six at `4r`, each circle of radius `r`, touching) with a line between
 *  every pair of their centres — seventy-eight — and a circle round the
 *  whole. A circle is `sides` straight segments. */
export function metatron(r: number, sides: number): { lines: Segment[]; circles: Segment[] } {
  const centres: V3[] = [[0, 0, 0]];
  for (const ring of [2, 4]) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      centres.push([Math.cos(a) * ring * r, 0, Math.sin(a) * ring * r]);
    }
  }
  const lines: Segment[] = [];
  for (let i = 0; i < centres.length; i++) for (let j = i + 1; j < centres.length; j++) lines.push([centres[i], centres[j]]);
  const circles: Segment[] = [];
  const ring = (c: V3, radius: number): void => {
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * Math.PI * 2;
      const a1 = ((k + 1) / sides) * Math.PI * 2;
      circles.push([
        [c[0] + Math.cos(a0) * radius, 0, c[2] + Math.sin(a0) * radius],
        [c[0] + Math.cos(a1) * radius, 0, c[2] + Math.sin(a1) * radius],
      ]);
    }
  };
  for (const c of centres) ring(c, r);
  ring([0, 0, 0], 5 * r);
  return { lines, circles };
}
