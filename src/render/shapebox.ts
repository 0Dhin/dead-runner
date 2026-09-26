// The shaped box: a unit box that tapers and bevels per instance in the vertex
// shader, still one draw. Its 24 vertices plus 32 stitch triangles have no area
// until a bevel pulls each face in (`inset`) and opens the edges into chamfers.
// The bevel is in world units (over the instance's scale), the taper a fraction,
// > 0 narrowing +Y. A WELDED end (`weldUp`, `weldDown`) turns about its own centre
// by half its joint's bend, and its neighbour's end back by the same half, so the
// two meet on one plane and a knee or an elbow closes; a weld may carry an end's
// corners past the unit box, which no mesh here culls by. A cloth or skin box
// shades as the rounded thing inside it (`uShapeK`). Only the unit box's corners
// move: a box is still 24 vertices.

import {
  BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, MeshDepthMaterial, Vector3,
} from 'three';
import { CONFIG } from '../config.ts';

/** the cap on a bevel's inset, as a fraction of the unit box's side */
const INSET_MAX = 0.35;

/** the unit box, stitched: 24 vertices, 44 triangles, wound as BoxGeometry is */
export function shapedBoxGeometry(): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const ins: number[] = [];
  const idx: number[] = [];
  const at = new Map<string, number>();
  const key = (face: number, x: number, y: number, z: number): string => `${face}:${x}${y}${z}`;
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
    // (u, v, axis) is right-handed, so the corner order is counter-clockwise from +axis
    if (sign > 0) idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
    else idx.push(first, first + 2, first + 1, first, first + 3, first + 2);
  });
  const faceOf = (axis: number, sign: number): number => faces.findIndex(([a, s]) => a === axis && s === sign);
  const vert = (face: number, c: number[]): number => at.get(key(face, c[0], c[1], c[2]))!;
  // wound to face away from the centre, flipped if its normal points in
  const tri = (a: number, b: number, c: number): void => {
    const A = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]];
    const B = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
    const C = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
    // the corners coincide on the unit box, so the winding is judged on bevelled positions
    const bev = (k: number, P: number[]): number[] => P.map((x, j) => x - ins[k * 3 + j] * 0.1);
    const pa = bev(a, A), pb = bev(b, B), pc = bev(c, C);
    const e1 = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const e2 = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const mid = [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3];
    if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };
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

/** per instance: taper x, taper z, bevel (world units), surface: 0 flat, 1 cloth,
 *  2 skin, or an OBJECT shaded round as cloth (3) or skin (4) — a character's
 *  shield, which takes the round and none of the character light */
export function shapeAttribute(geometry: BufferGeometry, count: number): InstancedBufferAttribute {
  const a = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  a.setUsage(DynamicDrawUsage);
  geometry.setAttribute('shape', a);
  return a;
}

/** An instance's two ends, the +Y's and the −Y's: a quaternion each, NEGATED
 *  where the end is welded (the same turn; `w < 0` is the mark), identity where
 *  it is not. Written each frame by `weldInto` (`body.ts`). */
export interface WeldAttributes {
  up: InstancedBufferAttribute;
  down: InstancedBufferAttribute;
}

export function weldAttributes(geometry: BufferGeometry, count: number): WeldAttributes {
  const end = (name: string): InstancedBufferAttribute => {
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) data[i * 4 + 3] = 1;
    const a = new InstancedBufferAttribute(data, 4);
    a.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  return { up: end('weldUp'), down: end('weldDown') };
}

/** …and another geometry drawing the same instances (a caster) on the same buffers */
export function shareWelds(geometry: BufferGeometry, w: WeldAttributes): void {
  geometry.setAttribute('weldUp', w.up);
  geometry.setAttribute('weldDown', w.down);
}

/** how much of a joint's bend the welded ends take (0 the rigid boxes), and how
 *  far a cloth and a skin box lean to the rounded thing inside them (0 flat faces):
 *  one uniform, every character program and its depth pass. The set's is its
 *  own: its welds whole, and how far a soft and a clump face lean
 *  (`set.round`), so the dev key's rigid bodies leave the trees alone. */
const J = CONFIG.render.character.joints;
const SHAPE_K = { value: new Vector3(J.weld, J.round.cloth, J.round.skin) };
const SET_SHAPE_K = { value: new Vector3(1, CONFIG.set.round.soft, CONFIG.set.round.clump) };

export function setShapeLook(weld: number, cloth: number, skin: number): void {
  SHAPE_K.value.set(weld, cloth, skin);
}

export function shapeLook(): { weld: number; cloth: number; skin: number } {
  const v = SHAPE_K.value;
  return { weld: v.x, cloth: v.y, skin: v.z };
}

/** the dev server's comparison: the table's joined bodies, or the rigid flat
 *  boxes; says which it is now */
export function toggleJoints(): boolean {
  const on = SHAPE_K.value.lengthSq() === 0;
  if (on) setShapeLook(J.weld, J.round.cloth, J.round.skin);
  else setShapeLook(0, 0, 0);
  return on;
}

/** into a program's uniforms, from its `onBeforeCompile`: a character's, or the set's */
export function bindShape(uniforms: Record<string, { value: unknown }>, set = false): void {
  uniforms.uShapeK = set ? SET_SHAPE_K : SHAPE_K;
}

export const SHAPE_PARS = /* glsl */ `
attribute vec4 shape;
attribute vec3 inset;
#ifdef CEL_WELD
attribute vec4 weldUp;
attribute vec4 weldDown;
#endif
uniform vec3 uShapeK;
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
#ifdef CEL_WELD
// the weld on this vertex's end of the box, × the weld's amount (0 unwelded)
float shapeWelded() {
	return ( position.y > 0.0 ? weldUp.w : weldDown.w ) < 0.0 ? uShapeK.x : 0.0;
}
// …and the turn it gives: the stored quaternion un-negated, eased from none
vec4 shapeWeld() {
	vec4 q = position.y > 0.0 ? weldUp : weldDown;
	if ( q.w >= 0.0 ) return vec4( 0.0, 0.0, 0.0, 1.0 );
	return normalize( mix( vec4( 0.0, 0.0, 0.0, 1.0 ), -q, uShapeK.x ) );
}
#else
// a program with no welds (the set's props): every end is square
float shapeWelded() {
	return 0.0;
}
vec4 shapeWeld() {
	return vec4( 0.0, 0.0, 0.0, 1.0 );
}
#endif
vec3 shapeTurn( vec4 q, vec3 v ) {
	return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v );
}
// the inset, square along a welded end: its sides run to the joint's plane
vec3 shapeInsetAt() {
	vec3 ins = inset * shapeInset();
	ins.y *= 1.0 - shapeWelded();
	return ins;
}
`;

/** after `begin_vertex`: pull the faces in, taper the box, and turn a welded end
 *  about its centre — in the box's own metres, the unit box times its scale */
export const SHAPE_POSITION = /* glsl */ `
#ifdef USE_INSTANCING
{
	transformed -= shapeInsetAt();
	transformed.xz *= shapeTaper( transformed.y + 0.5 );
	vec3 sc = shapeScale();
	vec3 joint = vec3( 0.0, sign( position.y ) * 0.5 * sc.y, 0.0 );
	transformed = ( shapeTurn( shapeWeld(), transformed * sc - joint ) + joint ) / sc;
}
#endif
`;

/** after `beginnormal_vertex`. The round first: a cloth (1) or skin (2) face leans
 *  toward the normal of the ellipsoid inside the box, which in the unit box is
 *  the sphere's (three's instanced normal carries it through the scale), and
 *  square along a welded end so both sides of a joint shade alike. Then the
 *  taper's normals through F(p) = (p.x·sx(y), p.y, p.z·sz(y)) inverse-transposed,
 *  scaled by sx·sz: n' = (n.x/sx, n.y + t.x·p.x·n.x/sx + t.z·p.z·n.z/sz, n.z/sz).
 *  Then the weld's turn, in metres: the normal over the scale, turned, times it. */
export const SHAPE_NORMAL = /* glsl */ `
#ifdef USE_INSTANCING
{
	vec3 p0 = position - shapeInsetAt();
	float surf = shape.w > 2.5 ? shape.w - 2.0 : shape.w;
	float roundK = surf > 1.5 ? uShapeK.z : surf > 0.5 ? uShapeK.y : 0.0;
	vec3 toward = vec3( p0.x, p0.y * ( 1.0 - shapeWelded() ), p0.z );
	objectNormal = normalize( mix( objectNormal, normalize( toward ), roundK ) );
	vec2 st = shapeTaper( p0.y + 0.5 );
	vec3 n0 = objectNormal;
	objectNormal = vec3(
		n0.x / st.x,
		n0.y + shape.x * p0.x * n0.x / st.x + shape.y * p0.z * n0.z / st.y,
		n0.z / st.y
	);
	vec3 sc = shapeScale();
	objectNormal = shapeTurn( shapeWeld(), objectNormal / sc ) * sc;
}
#endif
`;

/** the depth pass through the same deformation and welds, or a tapered thigh throws a brick's shadow */
let shapedDepth: MeshDepthMaterial | null = null;
export function shapedDepthMaterial(): MeshDepthMaterial {
  if (shapedDepth) return shapedDepth;
  const m = new MeshDepthMaterial();
  m.defines = { CEL_WELD: '' };
  m.onBeforeCompile = (shader) => {
    bindShape(shader.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SHAPE_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SHAPE_POSITION}`);
  };
  m.customProgramCacheKey = () => 'shapedDepth';
  shapedDepth = m;
  return m;
}
