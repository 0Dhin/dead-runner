// THE MURK the far end of the street ends in — and why it is not three's
// fog, which this file replaces wholesale for every material in the game.
//
// THREE'S FOG IS VIEW DEPTH, AND VIEW DEPTH IS THE WRONG QUESTION HERE. The
// camera looks down the lane at a pitch, so a point higher off the ground is
// NEARER the camera than the road beneath it — a standing body's head is a
// good half-metre of depth closer than its own feet. Depth fog therefore ate
// the road and the legs and left the heads clear, which read exactly as what
// it was: grey dust lying on the ground with the horde standing on top of it,
// fully visible at the top of the corridor. The day made it plain, because a
// pale fog cannot hide behind darkness the way the night one did.
//
// So the murk is stated UP THE LANE instead. Two pieces:
//
//   DISTANCE — how far up the lane a fragment is, eased. Every fragment in a
//   given row of the street is equally deep in it, whatever its height and
//   whatever its x, which is what makes a body fade as one thing instead of
//   from the ankles up. This is also simply easier to author: `fogNear` and
//   `fogFar` below are arena units up the lane, the same numbers everything
//   else in the game is written in, where the old ones had to be derived
//   from the live camera because nobody can hand-type a view depth.
//
//   HEIGHT — and it THINS as it rises, halving every `fog.half` units, so it
//   lies in the street rather than filtering it. That is the difference
//   between fog and a fade: the road at the far end goes first, then the
//   crowd standing on it, and a rooftop up there still shows through. The
//   closed end overshoots (`fog.over`) so a body is taken completely rather
//   than left floating head-and-shoulders over a road that has gone.
//
//   BILLOW — and the edge WANDERS. Fog of one variable is a horizontal band
//   across the screen however well the other two are shaped, and it read as
//   one: the murk had a straight leading edge and a flat interior. So a
//   standing wave field in world xz moves the near and far edges together
//   by up to `fog.billow` units — the murk reaches down the street in
//   tongues and pulls back in others — and shades the murk's own colour by
//   `fog.mottle`, which is the only thing the DEEP end can vary by, a
//   saturated fog having nothing left to thin. It is STATIC, and does not
//   need to move: the mist quads drift over it, the litter blows through
//   it, and the horde walks into it. Drifting it would want a clock, and
//   the whole point of what follows is that it needs no uniform of its own.
//
// It costs one varying and no uniforms of its own: `fogNear` and `fogFar`
// are three's, REINTERPRETED as arena units up the lane (`stage.atmosphere`
// writes them through `fogNear`/`fogFar` here), and everything else is a
// constant folded into the chunk at boot. That is the whole reason this is a
// ShaderChunk patch and not an `onBeforeCompile`: fog has to reach every
// material in the game — the road, the horde, the props, the litter, the
// game's own marks — and a per-material patch is a list somebody eventually
// forgets to add to, which fails by quietly not fogging one thing.

import { ShaderChunk } from 'three';
import { CONFIG } from '../config.ts';

const F = CONFIG.render.fog;
/** sim y from world z: `wz(y) = arena.h / 2 − y`, so y is this less z */
const ORIGIN = CONFIG.arena.h / 2;
/** halve the density every `fog.half` units up */
const RISE = Math.LN2 / F.half;

const glsl = (n: number): string => n.toFixed(5);

ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
	varying vec3 vFogWorld;
#endif`;

// The world position, built the way `project_vertex` builds its own — the
// instance matrix included, because `transformed` has not been through it yet
// at this point and the whole horde is one InstancedMesh.
ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
	vec4 fogWorld = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		fogWorld = instanceMatrix * fogWorld;
	#endif
	vFogWorld = ( modelMatrix * fogWorld ).xyz;
#endif`;

// Four waves, no two of them square to the lane or to each other, summed
// and normalised to about ±1. Sines rather than a noise texture because a
// texture is a sampler, a sampler is a uniform, and a uniform is a list of
// materials to remember — see the note above. Four is where it stops
// reading as interference and starts reading as weather.
ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
	uniform vec3 fogColor;
	uniform float fogNear;
	uniform float fogFar;
	varying vec3 vFogWorld;
	float fogBillow( vec2 p ) {
		float n = sin( p.x * 0.31 + p.y * 0.52 );
		n += 0.70 * sin( p.x * -0.83 + p.y * 0.29 + 2.3 );
		n += 0.45 * sin( p.x * 0.67 + p.y * -1.27 + 4.1 );
		n += 0.30 * sin( p.x * 1.71 + p.y * 1.09 + 0.7 );
		return n * 0.41;
	}
#endif`;

// The edges move TOGETHER, so the murk's depth is the same everywhere and
// only where it begins changes. Shifting them apart would thin the fog
// where it reaches furthest, which is backwards — a tongue of fog is the
// thick part.
ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
	float fogN = fogBillow( vFogWorld.xz );
	float fogEdge = fogN * ${glsl(F.billow)};
	float fogUp = smoothstep( fogNear + fogEdge, fogFar + fogEdge, ${glsl(ORIGIN)} - vFogWorld.z );
	float fogAmt = fogUp * ${glsl(F.over)} * exp( - max( vFogWorld.y, 0.0 ) * ${glsl(RISE)} );
	vec3 fogMurk = fogColor * ( 1.0 + ${glsl(F.mottle)} * fogN );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogMurk, clamp( fogAmt, 0.0, 1.0 ) );
#endif`;

/** where the murk starts, in arena units up the lane */
export const fogNear = (): number => CONFIG.arena.h + F.from;

/** …and where it closes, which is the hour's to stretch (`SkyDef.fogSpan`) */
export const fogFar = (span: number): number => fogNear() + F.depth * span;
