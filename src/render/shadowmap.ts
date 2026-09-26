// The key's shadow filter, replacing three's PCF, whose per-pixel rotated taps are
// noise meant for a temporal pass this game never has. A fixed pattern that
// scouts: where the centre and four outer taps agree (nearly every pixel) that is
// the answer, and only a penumbra pays for all seventeen. The radius is in texels.

import { MeshDepthMaterial, ShaderChunk } from 'three';
import { glsl } from './paint.ts';
import { SHAPE_PARS, SHAPE_POSITION, bindShape } from './shapebox.ts';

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

/** the weights fall toward the rim: a hill, since a flat disk gives the penumbra corners */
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

// the seam is three's own: if three moves either end this fails at boot, not quietly
const HEAD = 'float getShadow( sampler2DShadow shadowMap,';
const TAIL = '#elif defined( SHADOWMAP_TYPE_VSM )';
{
  const src = ShaderChunk.shadowmap_pars_fragment;
  const a = src.indexOf(HEAD);
  const b = a < 0 ? -1 : src.indexOf(TAIL, a);
  if (a < 0 || b < 0) throw new Error('shadowmap.ts: three\'s PCF getShadow has moved — re-read the chunk before patching it');
  ShaderChunk.shadowmap_pars_fragment = src.slice(0, a) + FILTER.trimStart() + '\t' + src.slice(b);
}

/** The set's depth pass without its far end: a box whose centre is past world z
 *  `cutZ` throws no shadow, or the junction would lay a moon from up the lane over
 *  the street. Per instance in the vertex shader (out behind the near plane, no
 *  `discard`), because three copies clipping planes onto depth materials too. A
 *  `shaped` batch's boxes throw their bevelled, tapered shadow; a `welded` one's
 *  close their joints in it too. */
export function depthCutAt(cutZ: number, shape: 'shaped' | 'welded' | null = null): MeshDepthMaterial {
  const m = new MeshDepthMaterial();
  if (shape === 'welded') m.defines = { CEL_WELD: '' };
  m.onBeforeCompile = (shader) => {
    let vs = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
	if ( ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).z < ${glsl(cutZ)} ) gl_Position = vec4( 0.0, 0.0, -2.0, 1.0 );
#endif`);
    if (shape) {
      bindShape(shader.uniforms, true);
      vs = vs
        .replace('#include <common>', `#include <common>\n${SHAPE_PARS}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SHAPE_POSITION}`);
    }
    shader.vertexShader = vs;
  };
  // the cut is baked into the source, so it has to be in the program's key
  m.customProgramCacheKey = () => `depthCut:${glsl(cutZ)}:${shape ?? 'box'}`;
  return m;
}
