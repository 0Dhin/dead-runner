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
//   close below is what takes a body COMPLETELY rather than leaving it
//   floating head-and-shoulders over a road that has gone; `fog.over` was
//   the constant that used to do that and is gone with the old curve.
//
//   TWO MEDIA, TWO COLOURS — and this is what killed the seam. One fog
//   colour was being asked to be both the air in the street and the thing
//   the far end resolves to, and it cannot be: if it matches the sky there
//   is no murk, and if it does not, the road's far end meets the background
//   at a different value and that difference IS a line across the picture.
//   So there are two now, exactly as the sibling kit splits its ground mist
//   from its distance haze: `fogColor` is the MURK, the air at road level,
//   and `uHaze` is what everything resolves to — the same colour the scene
//   background is painted (`stage.atmosphere`), so at the closed end there
//   is nothing left to make an edge against. A fragment takes whichever
//   pulls harder: height lifts it toward the haze (a rooftop is against the
//   sky, not in the street) and so does distance (the closed end is the
//   sky). Near and low is the murk; far or high is the haze.
//
//   THE CLOSE — `1 − exp(−k·u²)`, where u is the fraction of the way from
//   `fogNear` to `fogFar`. Squaring is borrowed and deliberately unphysical:
//   what it buys is a flat foot and a fast close, which is precisely the
//   pair of things this game needs and cannot get from Beer-Lambert. The
//   old shape was a smoothstep times an overshoot constant, and the
//   overshoot existed only to make the far end saturate before `fogFar`; at
//   k = 5.3 it saturates on its own and the constant is gone.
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
//   a clock is a uniform per material — which is the cost the haze below
//   already pays once and should not pay twice.
//
// It costs one varying and ONE uniform of its own: `fogNear` and `fogFar`
// are three's, REINTERPRETED as arena units up the lane (`stage.atmosphere`
// writes them through `fogNear`/`fogFar` here), and everything else is a
// constant folded into the chunk at boot. The one addition is `uHaze`, and
// it is a SHARED uniform object — every material that compiles this chunk
// points at the same `{ value }`, so writing the hour's haze once reaches
// all of them and there is still no per-material list to keep. That is the
// whole reason this is a ShaderChunk patch and not an `onBeforeCompile`:
// fog has to reach every material in the game — the road, the horde, the
// props, the litter, the game's own marks — and a per-material patch is a
// list somebody eventually forgets to add to, which fails by quietly not
// fogging one thing.

import { Color, Material, ShaderChunk } from 'three';
import { CONFIG } from '../config.ts';
import { clamp } from '../math.ts';
import { glsl } from './paint.ts';

const F = CONFIG.render.fog;
/** sim y from world z: `wz(y) = arena.h / 2 − y`, so y is this less z */
const ORIGIN = CONFIG.arena.h / 2;
/** halve the density every `fog.half` units up */
const RISE = Math.LN2 / F.half;
/** the deep haze closes over `hazeDepth` where the murk closes over `depth`:
 *  the same fraction of the way, scaled */
const DEEP = F.depth / F.hazeDepth;
/** …and only this far: the sky is never quite reached, so a far thing keeps
 *  a silhouette (`fog.hazeMax`) */
const HAZE_MAX = F.hazeMax;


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
// texture is a sampler, and a sampler cannot be folded into the chunk the
// way these constants are. Four is where it stops reading as interference
// and starts reading as weather.
//
// THE WEIGHTS ARE NEARLY FLAT, and that is the fix rather than the
// amplitude. They used to fall away — 1, 0.70, 0.45, 0.30 — which put most
// of the wander in the SLOWEST wave, and the slowest completes less than
// half a cycle across a 9-unit road. All that can do is tilt the leading
// edge. The road only ever sees a few units of x, so the waves that break
// an edge across it are the fast ones; levelling the weights is what turns
// one slope into two or three tongues.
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

// The edges move TOGETHER, so the murk's depth is the same everywhere and
// only where it begins changes. Shifting them apart would thin the fog
// where it reaches furthest, which is backwards — a tongue of fog is the
// thick part.
//
// `fogUp` is the RAW fraction of the way up the lane, and the close is
// `1 - exp(-k·u²)` on it. The square is the flat foot — nothing in play is
// fogged — and the exponential is the curtain.
//
// `fogAir` is which of the two colours a fragment resolves to, and it takes
// WHICHEVER PULLS HARDER: height (`1 - fogLow`, so a rooftop is against the
// sky rather than in the street) or distance (`fogUp`, so the closed end is
// the sky and meets the background at the same value). The mottle rides the
// murk only — the haze is the background's own colour and varying it would
// put the seam straight back.
//
// TWO CLOSES, since the camera came down (2026-09-16). The MURK is the one
// above: it lies in the street and thins with height, so the road at the
// far end goes first and a rooftop shows through. The DEEP HAZE is the
// second: the same curve over `fog.hazeDepth` instead of `fog.depth`, with
// NO height term, so by the corridor's end it has taken everything — the
// facades' tops, the far lamps' posts, the backdrop the set ends in. It has
// to exist because the far end is on screen now: under the old camera the
// corridor's end was above the top of the frame, and a rooftop that never
// resolved was never seen not to. The two combine as transmittances
// (1 − (1 − murk)(1 − haze)), which is what two media in a line do. The
// deep haze PLATEAUS at `fog.hazeMax` rather than 1: what stands up out of
// the murk at the far end keeps a few percent of its own colour, which is
// a silhouette — the junction's roofline against the backlight, the last
// pools as faint warm patches — while the murk still takes the road itself.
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
 * THE HAZE, as one uniform every fogged material in the game shares.
 *
 * `fogColor`, `fogNear` and `fogFar` are three's own and arrive for free;
 * the second colour does not, and the note at the top of this file is the
 * reason it could not be a per-material patch. So the DEFAULT
 * `onBeforeCompile` binds it — every material inherits that, which is the
 * same "reaches everything, no list" property the ShaderChunk patch has.
 * The two materials that set their own (`render/cel.ts` and the road's, in
 * `set/scenery.ts`) shadow the prototype, so they call `bindHaze` first;
 * both were already patching fog-adjacent code, and if one ever forgets,
 * `uHaze` reads (0, 0, 0) and that material's far end goes black — loud,
 * not silent. `render/shadow.ts` learned the same lesson the other way.
 */
// (a material of its own must not name a uniform `uHaze`: this binds over
// it, and the shared colour then takes whatever that material writes)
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

/** A SPECIAL'S MURK (`EncounterDef.fog`, `CONFIG.specials`, 2026-09-18): the
 *  board may close the fog earlier and harder than the place would — the
 *  Underpass's one rule, built before the place is, and the murk special's
 *  whole content. A module-level override rather than an argument because
 *  `fogNear`, `fogFar` and `hazeAt` all have to agree and they are called
 *  from three places including a shader binding; one of them reading the
 *  place's numbers while another read the board's is the bug this shape
 *  cannot have. `null` is the place's own.
 *
 *  THE MURK TEST STILL HOLDS: nothing in play may ever be fogged, so an
 *  override may move where the close BEGINS but never below the ball's
 *  ceiling — `test/sky.test.ts` holds every row of `CONFIG.specials` to it. */
let murk: { from: number; depth: number } | null = null;

export function setMurk(o: { from: number; depth: number } | null): void {
  murk = o;
}

/** where the murk starts, in arena units up the lane */
export const fogNear = (): number => CONFIG.arena.h + (murk ?? F).from;

/** THE DEEP HAZE at a point `y` up the lane, 0..1 — the shader's own second
 *  close, without the billow, for the things drawn UNFOGGED that still have
 *  to go with distance: the mist quads and the lamps' halos, which are
 *  additive and cannot take the fog chunk (fog on an additive sprite ADDS
 *  the haze colour to what is behind it, which brightens the far end it is
 *  meant to fade into). Scaling their colour by (1 − this) is the same
 *  curtain, applied by hand. */
export function hazeAt(y: number, span: number): number {
  const raw = (y - fogNear()) / Math.max(0.001, fogFar(span) - fogNear());
  const deep = clamp(raw * DEEP, 0, 1);
  return HAZE_MAX * (1 - Math.exp(-F.close * deep * deep));
}

/** …and where it closes, which is the hour's to stretch (`SkyDef.fogSpan`) */
export const fogFar = (span: number): number => fogNear() + (murk ?? F).depth * span;

/** THE DEEP HAZE'S LAW for a shader of its own (`render/beyond.ts`): where
 *  it starts and closes up the lane, the scale on that, and its ceiling —
 *  `hazeAt` evaluated per fragment is `max · (1 − exp(−close · d²))` with
 *  `d = clamp((y − near) / (far − near) · deep, 0, 1)`, and `close` is
 *  `hazeClose`. Written into `out` so a frame allocates nothing. */
export function hazeLaw(span: number, out: { set(x: number, y: number, z: number, w: number): unknown }): void {
  out.set(fogNear(), fogFar(span), DEEP, HAZE_MAX);
}
export const hazeClose = F.close;
