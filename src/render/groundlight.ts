// Light on the ground: what moves (a ball's pool, a pickup's, a fire's, a lit
// shield's) and the breach line, summed into the road's irradiance by the ground
// shader beside the lamps' lightmap — in the road, not on it, so stains and
// shadows fall over a pool and two pools merge. `groundBand` is the only band function.

import { type ColorRepresentation, Color, Vector2, Vector3, Vector4 } from 'three';
import { CONFIG } from '../config.ts';

const G = CONFIG.render.groundLight;
const BL = CONFIG.render.breachLight;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;

/** the uniforms every ground material shares by reference (`lampLit`) */
export const GROUND = {
  uGroundN: { value: 0 },
  /** world x, world z, radius, per moving light */
  uGroundPos: { value: Array.from({ length: G.max }, () => new Vector3()) },
  /** linear colour × gain × `render.groundLight.gain` */
  uGroundCol: { value: Array.from({ length: G.max }, () => new Vector3()) },
  uGroundBands: { value: new Vector3(G.bands, G.hard, G.edge.grain) },
  uGroundShape: { value: new Vector2(G.edge.wander, G.core) },
  /** the breach line: its world z, reach up the lane, fall onto the apron, mid-lane weight */
  uBreach: { value: new Vector4(H / 2 - CONFIG.breach.y, BL.reach, BL.below, BL.centre) },
  /** …its half-width, and its colour × this frame's strength */
  uBreachHalf: { value: W / 2 + 0.6 },
  uBreachCol: { value: new Vector3() },
};

/** the ground materials' GLSL. The glare flatten reads the lamps alone, so a moving
 *  pool still shows the asphalt it lands on. */
export const GROUND_GLSL = /* glsl */`
uniform int uGroundN;
uniform vec3 uGroundPos[ ${G.max} ];
uniform vec3 uGroundCol[ ${G.max} ];
uniform vec3 uGroundBands;
uniform vec2 uGroundShape;
uniform vec4 uBreach;
uniform float uBreachHalf;
uniform vec3 uBreachCol;

float groundBand( float v, float grain ) {
	if ( uGroundBands.x < 0.5 ) return v;
	float x = v * uGroundBands.x + grain;
	float w = fwidth( x ) * 0.75 + 1e-4;
	float q = ( floor( x ) + smoothstep( 0.5 - w, 0.5 + w, fract( x ) ) ) / uGroundBands.x;
	// under the first step the falloff stays smooth: the tail melts into the road
	float inside = smoothstep( 0.5 - w, 0.5 + w, x );
	return max( 0.0, mix( v, q, uGroundBands.y * inside ) );
}

// the SLOW WANDER a step's edge takes across the ground: two crossed
// waves in world space, a unit or so long, so a pool's edge is a shape and
// never a compass line — stable where it lies, the same pool every frame
float groundWander( vec2 p ) {
	return ( sin( p.x * 2.3 + sin( p.y * 1.7 ) * 1.4 ) + sin( p.y * 2.9 + sin( p.x * 1.3 ) * 1.2 ) ) * 0.5 * uGroundShape.x;
}

vec3 groundLight( vec2 p, float grain ) {
	// the moving lights: their falloffs JOINED (1 − Π(1 − v)) and their
	// colours weighted by how much each lands here, then stepped once — so
	// two pools that meet are one shape, never two discs stacked. Each also
	// keeps a smooth HOT CORE under its source, the lamps' own anatomy.
	float miss = 1.0;
	float weight = 0.0;
	vec3 colour = vec3( 0.0 );
	vec3 hot = vec3( 0.0 );
	for ( int i = 0; i < ${G.max}; i ++ ) {
		if ( i >= uGroundN ) break;
		float k = max( 0.0, 1.0 - length( p - uGroundPos[ i ].xy ) / uGroundPos[ i ].z );
		float v = k * k;
		miss *= 1.0 - v;
		weight += v;
		colour += uGroundCol[ i ] * v;
		hot += uGroundCol[ i ] * ( v * v * v );
	}
	float joined = 1.0 - miss;
	// stepped OUTSIDE any branch: fwidth is only defined in uniform flow
	vec3 lit = colour / max( weight, 1e-4 ) * groundBand( joined, grain ) + hot * uGroundShape.y;
	// the breach line: a band laid along the whole line, falling reach up
	// the lane and below onto the apron, a little brighter mid-lane
	float up = uBreach.x - p.y;
	float fall = up >= 0.0 ? 1.0 - up / uBreach.y : 1.0 + up / uBreach.z;
	fall = clamp( fall, 0.0, 1.0 );
	float across = min( 1.0, abs( p.x ) / uBreachHalf );
	float side = ( 1.0 - pow( across, 6.0 ) ) * ( 1.0 - uBreach.w * across * across );
	return lit + uBreachCol * groundBand( fall * fall * side, grain );
}
`;

// ── the moving lights, for this frame ──

const scratch = new Color();
let staged = 0;
const stagedPos = Array.from({ length: G.max }, () => new Vector3());
const stagedCol = Array.from({ length: G.max }, () => new Vector3());

/** a pool of light for this frame at world (x, z). Past `max` a light is dropped;
 *  weather leaves `spare` slots, so the balls (first) and pickups never lose to fire. */
export function groundPool(x: number, z: number, radius: number, colour: ColorRepresentation, gain: number, spare = 0): void {
  if (staged >= G.max - spare || gain <= 0 || radius <= 0) return;
  scratch.set(colour);
  const k = gain * G.gain;
  stagedPos[staged].set(x, z, radius);
  stagedCol[staged].set(scratch.r * k, scratch.g * k, scratch.b * k);
  staged++;
}

/** hand this frame's pools to the ground; `on` false (under a screen) lights none */
export function publishGround(on: boolean): void {
  const n = on ? staged : 0;
  for (let i = 0; i < n; i++) {
    GROUND.uGroundPos.value[i].copy(stagedPos[i]);
    GROUND.uGroundCol.value[i].copy(stagedCol[i]);
  }
  GROUND.uGroundN.value = n;
  staged = 0;
}

export function breachGround(colour: Color, strength: number): void {
  GROUND.uBreachCol.value.set(colour.r, colour.g, colour.b).multiplyScalar(strength * G.gain);
}
