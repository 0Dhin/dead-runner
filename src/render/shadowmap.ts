// THE KEY'S SHADOW FILTER (2026-09-22) — three's PCF lookup, replaced.
//
// WHAT IT REPLACED, AND WHY IT READ AS LOW QUALITY. three r186's PCF is five
// hardware-compared taps on a Vogel disk ROTATED PER PIXEL by interleaved
// gradient noise. That is a sampler built for a renderer with a temporal
// pass behind it: the noise is meant to be averaged away over frames. This
// game has no post pass and never will (plan §3), so the noise stayed on
// screen — a fine stipple over every penumbra, a screen-door grid across a
// soft facade's shadow at noon, and the edge of a body's shadow dissolving
// into grain. It was photographed in every still that had a shadow in it;
// the soft `shadow.radius` the hours were authored at (4.5–6.5 texels)
// spread five noisy taps over ten texels, which is what made it visible.
//
// WHAT THIS IS: a FIXED pattern — the same taps at every pixel, so there is
// nothing to average and nothing to crawl — in two rings round a centre tap,
// each tap a hardware 2×2 compare (the map is LinearFilter), weighted toward
// the middle. And it SCOUTS: the centre and every other tap of the outer
// ring go first, and where all five agree (fully lit, fully in shadow —
// nearly every pixel on the screen) that IS the answer. Only a pixel whose
// scouts disagree, which is to say one in a penumbra, pays for the other
// twelve. So the price is five taps almost everywhere — three's own count —
// and seventeen on a thin band, and the result is smooth, still, and the
// same on every frame.
//
// What the early answer can miss is bounded: a shadow edge coming in
// between two scouts 90° apart is 29 % of the radius in before one sees it,
// and by then it covers the one outer tap between them — 4.4 % of the
// kernel's weight, a step of a grey level or so at the outer edge of a soft
// shadow at night, which nothing on a road shows. (Nine scouts were the
// first cut and bought that 4 % down to 1 % for 80 % more taps on every
// pixel on the screen.)
//
// The radius is in TEXELS here, as three's uniform is; the stage converts
// the hour's penumbra from world units through the fitted box's texel
// (`Stage`'s fit), so a phone's 1024 map and a desktop's 2048 draw the same
// shadow. Directional and spot lights share this function; the game has one
// directional shadow and nothing else, so nothing else is affected.

import { MeshDepthMaterial, ShaderChunk } from 'three';
import { glsl } from './paint.ts';

/** the pattern turned off the texel grid's axes, so no ring lines up with it */
const TWIST = 0.37;

function ring(n: number, radius: number, phase: number): string {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = TWIST + phase + (i / n) * Math.PI * 2;
    out.push(`vec2( ${glsl(Math.cos(a) * radius)}, ${glsl(Math.sin(a) * radius)} )`);
  }
  return `vec2[ ${n} ]( ${out.join(', ')} )`;
}

/** the weights: the centre, each of the inner eight, each of the outer eight
 *  — a fall toward the rim, so the kernel is a soft hill and not a disk with
 *  an edge (a flat disk draws the penumbra as a ramp with two corners) */
const W_CENTRE = 1;
const W_INNER = 0.8;
const W_OUTER = 0.5;
const W_SUM = W_CENTRE + 8 * W_INNER + 8 * W_OUTER;

const FILTER = /* glsl */`
		const vec2 ZB_SCOUT[ 4 ] = ${ring(4, 1, 0)};
		const vec2 ZB_OUTER[ 4 ] = ${ring(4, 1, Math.PI / 4)};
		const vec2 ZB_INNER[ 8 ] = ${ring(8, 0.5, Math.PI / 8)};

		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {

			float shadow = 1.0;

			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;

			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;

			if ( frustumTest ) {

				vec2 r = vec2( shadowRadius ) / shadowMapSize;
				float centre = texture( shadowMap, shadowCoord.xyz );
				float outer = 0.0;
				for ( int i = 0; i < 4; i ++ ) outer += texture( shadowMap, vec3( shadowCoord.xy + ZB_SCOUT[ i ] * r, shadowCoord.z ) );

				float scout = centre + outer;
				if ( scout < 0.01 || scout > 4.99 ) {

					// all five agree: fully lit or fully in shadow
					shadow = scout / 5.0;

				} else {

					for ( int i = 0; i < 4; i ++ ) outer += texture( shadowMap, vec3( shadowCoord.xy + ZB_OUTER[ i ] * r, shadowCoord.z ) );
					float inner = 0.0;
					for ( int i = 0; i < 8; i ++ ) inner += texture( shadowMap, vec3( shadowCoord.xy + ZB_INNER[ i ] * r, shadowCoord.z ) );
					shadow = ( centre * ${glsl(W_CENTRE)} + inner * ${glsl(W_INNER)} + outer * ${glsl(W_OUTER)} ) / ${glsl(W_SUM)};

				}

			}

			return mix( 1.0, shadow, shadowIntensity );

		}

`;

// The seam is three's own: from the PCF `getShadow` to the VSM branch that
// follows it. A three that has moved either end has changed the shadow code
// under this patch, and that has to fail loudly at boot rather than quietly
// ship three's noise again.
const HEAD = 'float getShadow( sampler2DShadow shadowMap,';
const TAIL = '#elif defined( SHADOWMAP_TYPE_VSM )';
{
  const src = ShaderChunk.shadowmap_pars_fragment;
  const a = src.indexOf(HEAD);
  const b = a < 0 ? -1 : src.indexOf(TAIL, a);
  if (a < 0 || b < 0) throw new Error('shadowmap.ts: three\'s PCF getShadow has moved — re-read the chunk before patching it');
  ShaderChunk.shadowmap_pars_fragment = src.slice(0, a) + FILTER.trimStart() + '\t' + src.slice(b);
}

/**
 * THE SET'S DEPTH PASS, WITH ITS FAR END LEFT OUT (2026-09-22): a box whose
 * centre stands past world z `cutZ` — up the lane, past the corridor's end
 * — is not drawn into the key's map, so it throws no shadow. The set's own
 * boxes take it (`set/scenery.ts`, as `customDepthMaterial`); nothing else
 * stands out there.
 *
 * WHY: the street ends at a JUNCTION, a row of fronts 6 to 15 units tall
 * across the lane's far end, and the moon comes from up the lane. At 24° a
 * 15-unit front throws 34 units — the whole street — and it did: the dark
 * slab over the lower lane in every midnight still was the junction's
 * shadow, invisible only while the moon was too weak to be missed. The
 * junction stands in the deep haze where nobody can see it; its shadow on
 * the lane was the one thing about it anybody could.
 *
 * PER INSTANCE, IN THE VERTEX SHADER: the instance's own origin decides and
 * a box that is out goes out whole, behind the near plane, so there is no
 * `discard` and the pass keeps its early depth test. three copies the
 * object's clipping planes onto any depth material it uses, custom or not,
 * so a world clip plane could not have been the shadow's alone.
 */
export function depthCutAt(cutZ: number): MeshDepthMaterial {
  const m = new MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
	if ( ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).z < ${glsl(cutZ)} ) gl_Position = vec4( 0.0, 0.0, -2.0, 1.0 );
#endif`);
  };
  // the cut is baked into the source, so it has to be in the program's key
  m.customProgramCacheKey = () => `depthCut:${glsl(cutZ)}`;
  return m;
}
