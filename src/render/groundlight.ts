// LIGHT ON THE GROUND (2026-09-22) — everything that lights the road from
// where it is, summed INTO the road's own irradiance: the lamps (baked into
// the lightmap, `set/light.ts`), and here the lights that MOVE — a ball's
// pool, a pickup's, a burning body's, a lit shield's — and the breach line.
//
// WHY IN THE ROAD AND NOT ON IT. The moving pools were additive sprites
// drawn over the road: a flat disc of colour with the asphalt's grain, its
// cracks and its wear all painted out under it, and two of them meeting
// stacked into a brighter lens. The lamps learned the other way on
// 2026-09-14 — a pool sits IN the road, multiplied by its own colour and
// grain — and every light on the ground takes that rule now: the road
// shader (`set/scenery.ts`'s `lampLit`) sums this list per pixel, so a pool
// lights the surface under it, a sprite shadow and a stain still fall over
// it, and two pools that meet MERGE into one shape (their falloffs are
// joined before they are stepped, the union and never the stack).
//
// ONE RULE FOR THE STEPS: `groundBand` is the only band function in the game.
// A falloff is stepped onto `levels` flat tones, `hard` of the way from the
// smooth value, each step's edge eased over a pixel and a half of the screen
// (`fwidth`) — and UNDER THE FIRST STEP THE FALLOFF STAYS SMOOTH, so a
// pool's outer reach melts into the road and only its inner shapes are
// crisp. That tail is what the first banded pools lacked: stepped all the
// way out they ended in a hard circle, a disc laid on the street. And each
// step's threshold is nudged by the surface's own grain (`edge`), so the
// edge of a pool follows the asphalt the way light catching a rough surface
// does, and is never a compass line.
//
// COST: the moving lights are a loop of at most `max` on the ground's
// pixels only, broken at the live count (one ball, a pickup or two is the
// common frame), where they used to be three instanced meshes of additive
// quads — overdraw, and three draw calls, gone. The breach line is one
// term. Presentation only: nothing here reads the sim or writes to it.

import { type ColorRepresentation, Color, Vector2, Vector3, Vector4 } from 'three';
import { CONFIG } from '../config.ts';

const G = CONFIG.render.groundLight;
const BL = CONFIG.render.breachLight;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;

/** the uniforms every ground material shares by reference (`lampLit`) */
export const GROUND = {
  uGroundN: { value: 0 },
  /** world x, world z, radius — per moving light */
  uGroundPos: { value: Array.from({ length: G.max }, () => new Vector3()) },
  /** linear colour × gain × `render.groundLight.gain` — per moving light */
  uGroundCol: { value: Array.from({ length: G.max }, () => new Vector3()) },
  /** the steps: levels, hard, how far the grain moves an edge */
  uGroundBands: { value: new Vector3(G.bands, G.hard, G.edge.grain) },
  /** how far the slow wander moves an edge, and the hot core's gain */
  uGroundShape: { value: new Vector2(G.edge.wander, G.core) },
  /** THE BREACH LINE (`render.breachLight`): world z of the line, its reach
   *  up the lane, how far it falls onto the apron, its mid-lane weight */
  uBreach: { value: new Vector4(H / 2 - CONFIG.breach.y, BL.reach, BL.below, BL.centre) },
  /** …its half-width across (the lane and a little of the gutters), and
   *  its colour × this frame's strength, zero while the line is out */
  uBreachHalf: { value: W / 2 + 0.6 },
  uBreachCol: { value: new Vector3() },
};

/** The GLSL the ground materials take: the uniforms, the one band function,
 *  and the moving lights plus the breach line summed at a world (x, z).
 *  The road's glare flatten (`set.lamp.flatten`) reads the LAMPS alone: a
 *  moving pool is the one light on the street that shows the asphalt it
 *  lands on, and that is most of what it gained by moving into the road. */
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

// ── the moving lights, for this frame ──────────────────────────────────────

const scratch = new Color();
let staged = 0;
const stagedPos = Array.from({ length: G.max }, () => new Vector3());
const stagedCol = Array.from({ length: G.max }, () => new Vector3());

/** A pool of light on the ground at world (x, z) FOR THIS FRAME, `radius`
 *  units out, in `colour` at `gain` (the additive brightness it was drawn at
 *  as a sprite; `render.groundLight.gain` turns that into irradiance). Past
 *  `max` a light is dropped, and a light that is only weather leaves
 *  `spare` slots for whatever is written after it: the balls write first,
 *  a burning crowd leaves room for the pickups drawn after it, so what is
 *  lost to a full list is only ever fire. */
export function groundPool(x: number, z: number, radius: number, colour: ColorRepresentation, gain: number, spare = 0): void {
  if (staged >= G.max - spare || gain <= 0 || radius <= 0) return;
  scratch.set(colour);
  const k = gain * G.gain;
  stagedPos[staged].set(x, z, radius);
  stagedCol[staged].set(scratch.r * k, scratch.g * k, scratch.b * k);
  staged++;
}

/** Hand this frame's pools to the ground and start the next frame's list.
 *  `on` false (the board's chrome under a screen) lights none of them. */
export function publishGround(on: boolean): void {
  const n = on ? staged : 0;
  for (let i = 0; i < n; i++) {
    GROUND.uGroundPos.value[i].copy(stagedPos[i]);
    GROUND.uGroundCol.value[i].copy(stagedCol[i]);
  }
  GROUND.uGroundN.value = n;
  staged = 0;
}

/** The breach line's light this frame, as a linear colour × strength — 0
 *  while the line is out. The stage writes it once a frame. */
export function breachGround(colour: Color, strength: number): void {
  GROUND.uBreachCol.value.set(colour.r, colour.g, colour.b).multiplyScalar(strength * G.gain);
}
