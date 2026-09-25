// The murk the street ends in, replacing three's fog for every material by a
// ShaderChunk patch. Three's fog is view depth, which under this pitched camera
// fogs legs and leaves heads clear; this is stated up the lane in arena units
// (three's `fogNear`/`fogFar` reinterpreted), thins with height, closes as
// 1 − exp(−k·u²) and wanders at its edge. Two colours: `fogColor` the murk at road
// level, `uHaze` what the far and high resolve to — the background's own colour,
// so the closed end draws no line. See docs/systems/render-light.md.

import { Color, Material, ShaderChunk } from 'three';
import { CONFIG } from '../config.ts';
import { clamp } from '../math.ts';
import { glsl } from './paint.ts';

const F = CONFIG.render.fog;
/** sim y from world z: `wz(y) = arena.h / 2 − y` */
const ORIGIN = CONFIG.arena.h / 2;
/** halve the density every `fog.half` units up */
const RISE = Math.LN2 / F.half;
/** the deep haze closes over `hazeDepth` at the murk's fraction of `depth` */
const DEEP = F.depth / F.hazeDepth;
/** …and only so far, so a far thing keeps a silhouette */
const HAZE_MAX = F.hazeMax;


ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
	varying vec3 vFogWorld;
#endif`;

// the world position as `project_vertex` builds it, the instance matrix included
ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
	vec4 fogWorld = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		fogWorld = instanceMatrix * fogWorld;
	#endif
	vFogWorld = ( modelMatrix * fogWorld ).xyz;
#endif`;

// Four waves, none square to the lane, as sines because a sampler cannot be folded
// into the chunk. The weights are nearly flat: the road sees a few units of x, so
// the fast waves are what break an edge into tongues.
ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
	uniform vec3 fogColor;
	uniform vec3 uHaze;
	uniform float fogNear;
	uniform float fogFar;
	varying vec3 vFogWorld;
	float fogBillow( vec2 p ) {
		float n = sin( p.x * 0.31 + p.y * 0.52 );
		n += 0.86 * sin( p.x * -0.83 + p.y * 0.29 + 2.3 );
		n += 0.80 * sin( p.x * 0.67 + p.y * -1.27 + 4.1 );
		n += 0.72 * sin( p.x * 1.71 + p.y * 1.09 + 0.7 );
		return n * 0.30;
	}
#endif`;

// The edges move together (a tongue is the thick part). Two closes combined as
// transmittances: the murk, thinning with height, and the deep haze with none,
// plateauing so the far end keeps a silhouette. `fogAir` takes whichever pulls
// harder; the mottle rides the murk only, or the seam comes back.
ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
	float fogN = fogBillow( vFogWorld.xz );
	float fogEdge = fogN * ${glsl(F.billow)};
	float fogRaw = ( ( ${glsl(ORIGIN)} - vFogWorld.z ) - fogNear - fogEdge ) / max( fogFar - fogNear, 0.001 );
	float fogUp = clamp( fogRaw, 0.0, 1.0 );
	float fogDeep = clamp( fogRaw * ${glsl(DEEP)}, 0.0, 1.0 );
	float fogLow = exp( - max( vFogWorld.y, 0.0 ) * ${glsl(RISE)} );
	float fogMurkAmt = ( 1.0 - exp( - ${glsl(F.close)} * fogUp * fogUp ) ) * fogLow;
	float fogHazeAmt = ${glsl(HAZE_MAX)} * ( 1.0 - exp( - ${glsl(F.close)} * fogDeep * fogDeep ) );
	float fogAmt = 1.0 - ( 1.0 - fogMurkAmt ) * ( 1.0 - fogHazeAmt );
	vec3 fogMurk = fogColor * ( 1.0 + ${glsl(F.mottle)} * fogN );
	vec3 fogAir = mix( fogMurk, uHaze, max( 1.0 - fogLow, fogUp ) );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogAir, clamp( fogAmt, 0.0, 1.0 ) );
#endif`;

/**
 * The haze: one shared uniform, bound by the default `onBeforeCompile`; the two
 * materials with hooks of their own (`cel.ts`, the road) call `bindHaze`, and one
 * that forgets goes black at its far end. A material must never name its own
 * uniform `uHaze`: this binds over it.
 */
const HAZE = { value: new Color(0, 0, 0) };

export function bindHaze(shader: { uniforms: Record<string, unknown> }): void {
  shader.uniforms.uHaze = HAZE;
}

export function setHaze(c: Color): void {
  HAZE.value.copy(c);
}

Material.prototype.onBeforeCompile = function onBeforeCompile(shader): void {
  bindHaze(shader);
};

/** a special's murk (`EncounterDef.fog`): module-level so `fogNear`, `fogFar` and
 *  `hazeAt` agree; `null` the place's own. Never below the ball's ceiling (`test/sky.test.ts`). */
let murk: { from: number; depth: number } | null = null;

export function setMurk(o: { from: number; depth: number } | null): void {
  murk = o;
}

/** where the murk starts, in arena units up the lane */
export const fogNear = (): number => CONFIG.arena.h + (murk ?? F).from;

/** the deep haze at `y` up the lane, 0..1, for additive things drawn unfogged (the
 *  mist, the halos), scaled by (1 − this): fog on an additive would brighten them */
export function hazeAt(y: number, span: number): number {
  const raw = (y - fogNear()) / Math.max(0.001, fogFar(span) - fogNear());
  const deep = clamp(raw * DEEP, 0, 1);
  return HAZE_MAX * (1 - Math.exp(-F.close * deep * deep));
}

/** …and where it closes, which is the hour's to stretch (`SkyDef.fogSpan`) */
export const fogFar = (span: number): number => fogNear() + (murk ?? F).depth * span;

/** the deep haze's law for a shader of its own (`beyond.ts`): `max · (1 − exp(−close
 *  · d²))`, `d = clamp((y − near) / (far − near) · deep, 0, 1)` */
export function hazeLaw(span: number, out: { set(x: number, y: number, z: number, w: number): unknown }): void {
  out.set(fogNear(), fogFar(span), DEEP, HAZE_MAX);
}
export const hazeClose = F.close;
