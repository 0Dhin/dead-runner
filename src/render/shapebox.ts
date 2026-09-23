// THE SHAPED BOX (2026-09-23, the character pass) — a unit box that can
// TAPER and BEVEL per instance, in the vertex shader, so a body is still
// boxes in one draw call and stops being a stack of bricks.
//
// WHY: BotW's figures are simple, big, SOFT forms, and ours were cubes with
// knife edges. Two numbers a box make the difference. A TAPER narrows one
// end — a thigh to the knee, a chest to the waist, a jaw under a crown —
// which is most of what turns a mannequin into a sculpted figure. A BEVEL
// cuts every edge back and gives the cut the two faces' normals, so the cel
// ramp rolls across it: the edge catches a highlight, and the rim light
// (`cel.ts`) has a curve to sit on instead of lighting a whole face or none.
//
// THE GEOMETRY IS THE BOX'S OWN 24 VERTICES — four a face, each carrying its
// face's normal, all sitting on the unit cube's corners — plus 32 more
// TRIANGLES: two across each of the twelve edges, joining the two faces'
// vertices there, and one at each of the eight corners, joining three. With
// no bevel those triangles have no area and nothing draws; with one, every
// face's four vertices are pulled IN along the face (`inset`, a vertex
// attribute: which way is in), the edge strips open into chamfers, and the
// normals across a strip run from one face's to the other's — a rounded
// edge from 44 triangles and the vertex count of a plain box.
//
// THE BEVEL IS IN WORLD UNITS, the taper a fraction. The instance matrix
// carries a box's size as its scale, so a bevel stated in the unit cube
// would be ten times wider on a chest than on a finger; the shader divides
// it by the instance's own scale per axis, and caps the inset at 0.35 of a
// side so a small box goes round rather than inside out. The taper scales
// x and z by height up the box: `taper` > 0 narrows the +Y end, < 0 the −Y
// end, and the normals are carried through the same map (its inverse
// transpose, worked below), so a tapered face leans in the light as it
// leans in space.
//
// WHAT READS IT: the `shape` attribute, a vec4 per instance — taper across
// x, taper across z, bevel, and what the surface IS (0 an object, 1 cloth,
// 2 skin), which `cel.ts` reads for the character light. The horde's
// puppets and the bearer's rig write it; nothing else takes this geometry
// (the horde's shadow CASTERS are plain boxes that share the attribute and
// draw through `shapedDepthMaterial`, with no inset: taper, no bevel).
// A shaped box is never bigger than the unit box it came from, so every
// bound the renderer and the harnesses read off a matrix (a corpse's lift,
// a part's lie, `npm run shots`' grounded check) still bounds it.

import {
  BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, MeshDepthMaterial,
} from 'three';

/** the cap on a bevel's inset, as a fraction of the unit box's side */
const INSET_MAX = 0.35;

/**
 * The unit box with its edges and corners stitched: 24 vertices, 44
 * triangles. Faces are wound counter-clockwise from outside, as three's
 * BoxGeometry is, so front-face culling agrees with every other box.
 */
export function shapedBoxGeometry(): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const ins: number[] = [];
  const idx: number[] = [];
  // a vertex per (face, corner): `key` finds it again for the stitching
  const at = new Map<string, number>();
  const key = (face: number, x: number, y: number, z: number): string => `${face}:${x}${y}${z}`;
  // the six faces: the axis they face along and its sign
  const faces: [number, number][] = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  faces.forEach(([axis, sign], f) => {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const first = pos.length / 3;
    for (const [cu, cv] of corners) {
      const p = [0, 0, 0];
      p[axis] = sign;
      p[u] = cu;
      p[v] = cv;
      const n = [0, 0, 0];
      n[axis] = sign;
      const i = [0, 0, 0];
      i[u] = cu;
      i[v] = cv;
      at.set(key(f, p[0], p[1], p[2]), pos.length / 3);
      pos.push(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5);
      nor.push(n[0], n[1], n[2]);
      ins.push(i[0], i[1], i[2]);
    }
    // outward winding: (u, v, axis) is right-handed for axis 0, 1, 2 in turn,
    // so the corner order above is counter-clockwise seen from +axis
    if (sign > 0) idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
    else idx.push(first, first + 2, first + 1, first, first + 3, first + 2);
  });
  const faceOf = (axis: number, sign: number): number => faces.findIndex(([a, s]) => a === axis && s === sign);
  const vert = (face: number, c: number[]): number => at.get(key(face, c[0], c[1], c[2]))!;
  // a triangle wound to face away from the box's centre, whatever order the
  // corners came in: flip it if its normal points inward
  const tri = (a: number, b: number, c: number): void => {
    const A = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]];
    const B = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
    const C = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
    // the face normals the vertices carry say which way is out; the corners
    // coincide on the unit box, so the winding is judged on the BEVELLED
    // positions (each vertex pulled in along its face by a little)
    const bev = (k: number, P: number[]): number[] => P.map((x, j) => x - ins[k * 3 + j] * 0.1);
    const pa = bev(a, A), pb = bev(b, B), pc = bev(c, C);
    const e1 = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const e2 = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const mid = [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3];
    if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };
  // the twelve edges: every pair of faces on different axes, both signs
  for (let a = 0; a < 3; a++) {
    for (let b = a + 1; b < 3; b++) {
      const c = 3 - a - b;
      for (const sa of [1, -1]) {
        for (const sb of [1, -1]) {
          const fa = faceOf(a, sa);
          const fb = faceOf(b, sb);
          const p0 = [0, 0, 0];
          const p1 = [0, 0, 0];
          p0[a] = p1[a] = sa;
          p0[b] = p1[b] = sb;
          p0[c] = -1;
          p1[c] = 1;
          const a0 = vert(fa, p0), a1 = vert(fa, p1), b0 = vert(fb, p0), b1 = vert(fb, p1);
          tri(a0, a1, b1);
          tri(a0, b1, b0);
        }
      }
    }
  }
  // the eight corners: the three faces' vertices at each
  for (const x of [1, -1]) {
    for (const y of [1, -1]) {
      for (const z of [1, -1]) {
        const c = [x, y, z];
        tri(vert(faceOf(0, x), c), vert(faceOf(1, y), c), vert(faceOf(2, z), c));
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('inset', new Float32BufferAttribute(ins, 3));
  g.setIndex(idx);
  return g;
}

/** THE PER-INSTANCE SHAPE: taper x, taper z, bevel (world units), and what
 *  the surface is (0 an object, 1 cloth, 2 skin). Written by the rig. */
export function shapeAttribute(geometry: BufferGeometry, count: number): InstancedBufferAttribute {
  const a = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  a.setUsage(DynamicDrawUsage);
  geometry.setAttribute('shape', a);
  return a;
}

/** the declarations, for a vertex shader's `common` */
export const SHAPE_PARS = /* glsl */ `
attribute vec4 shape;
attribute vec3 inset;
// the instance's scale per axis: the box's size, which a world-unit bevel
// is divided by. A shaped box is only ever instanced; a mesh that is not
// has no scale here to divide by, and no bevel
vec3 shapeScale() {
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	return max( vec3( length( im[ 0 ] ), length( im[ 1 ] ), length( im[ 2 ] ) ), vec3( 1e-4 ) );
#else
	return vec3( 1e4 );
#endif
}
// the bevel's inset in the unit box, capped so a small box goes round
vec3 shapeInset() {
	return min( vec3( shape.z ) / shapeScale(), vec3( ${INSET_MAX.toFixed(2)} ) );
}
// x and z scale at unit height u (0 the −Y end, 1 the +Y end)
vec2 shapeTaper( float u ) {
	return max( vec2( 1.0 ) + min( shape.xy, vec2( 0.0 ) ) - shape.xy * u, vec2( 0.05 ) );
}
`;

/** after `begin_vertex`: pull the faces in and taper the box */
export const SHAPE_POSITION = /* glsl */ `
#ifdef USE_INSTANCING
{
	transformed -= inset * shapeInset();
	transformed.xz *= shapeTaper( transformed.y + 0.5 );
}
#endif
`;

/** after `beginnormal_vertex`: the taper's normals. The map is
 *  F(p) = (p.x·sx(y), p.y, p.z·sz(y)) with sx' = −taper.x, and a normal goes
 *  through F's inverse transpose — worked out, and scaled through by sx·sz:
 *  n' = (n.x/sx, n.y + t.x·p.x·n.x/sx + t.z·p.z·n.z/sz, n.z/sz) */
export const SHAPE_NORMAL = /* glsl */ `
#ifdef USE_INSTANCING
{
	vec3 p0 = position - inset * shapeInset();
	vec2 st = shapeTaper( p0.y + 0.5 );
	vec3 n0 = objectNormal;
	objectNormal = vec3(
		n0.x / st.x,
		n0.y + shape.x * p0.x * n0.x / st.x + shape.y * p0.z * n0.z / st.y,
		n0.z / st.y
	);
}
#endif
`;

/** THE SHADOW OF A SHAPED BOX: the key's depth pass drawn through the same
 *  deformation, or a tapered thigh throws a brick's shadow. One material
 *  for every shaped mesh (the horde's casters, the bearer), made once. */
let shapedDepth: MeshDepthMaterial | null = null;
export function shapedDepthMaterial(): MeshDepthMaterial {
  if (shapedDepth) return shapedDepth;
  const m = new MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SHAPE_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SHAPE_POSITION}`);
  };
  m.customProgramCacheKey = () => 'shapedDepth';
  shapedDepth = m;
  return m;
}
