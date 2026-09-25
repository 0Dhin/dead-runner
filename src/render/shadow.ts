// A lamp's cast shadow: a sprite stretched away from the lamp by `set/light.ts`
// (a map per lamp is over budget; the key has the one real map). A silhouette, a
// darkness per instance, and a colour: the road multiplied by the hour's shadow
// hue, never black. Every sprite goes out with the lamps.

import {
  BufferAttribute, type BufferGeometry, Color, type DataTexture, type Material, MeshBasicMaterial, MultiplyBlending,
  type Texture,
} from 'three';
import { lerp, smoothstep } from '../math.ts';
import { alphaTexture } from './paint.ts';

/** half-width along the shadow, feet (0) to head (1): legs, torso, neck, head */
const PROFILE: [number, number][] = [
  [0.00, 0.30],
  [0.10, 0.40],
  [0.44, 0.46],
  [0.52, 1.00],
  [0.74, 0.92],
  [0.80, 0.32],
  [0.88, 0.58],
  [0.97, 0.44],
  [1.00, 0.00],
];

function widthAt(t: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    if (t > PROFILE[i][0]) continue;
    const [t0, w0] = PROFILE[i - 1];
    const [t1, w1] = PROFILE[i];
    return lerp(w0, w1, (t - t0) / (t1 - t0));
  }
  return 0;
}

const SIZE = 64;

/**
 * the sprite, laid along the shadow: the edge softens and the darkness fades away
 * from the caster, crisp at the feet, narrower than `PROFILE`'s features
 */
export function shadowSprite(): DataTexture {
  // x runs ALONG the shadow (feet to tip) and y ACROSS it
  return alphaTexture(SIZE, (col, row) => {
    const across = Math.abs((row / (SIZE - 1)) * 2 - 1);
    const t = col / (SIZE - 1);
    const soft = 0.07 + 0.26 * t;
    return smoothstep((widthAt(t) - across) / soft) * (1 - 0.62 * smoothstep(t));
  });
}

/** the colour every shadow multiplies the ground by at full darkness */
const SHADOW_TINT = { value: new Color(0, 0, 0) };

export function setShadowTint(c: Color): void {
  SHADOW_TINT.value.copy(c);
}

/** The ground times `mix(white, tint, darkness)`: a multiply, so it darkens a lamp
 *  pool by the same fraction as the road; tone mapping off, or 1 is not 1.
 *  Per-instance darkness rides the instance colour's red and needs a white `color`
 *  attribute — three multiplies the geometry's colour first, and with none every
 *  shadow is silently invisible — so passing the geometry adds it. */
export function shadowMaterial(map: Texture | null, instanced: BufferGeometry | null, opacity = 1, tint?: number): Material {
  // blood keeps its own colour whatever the hour
  const tintUniform = tint === undefined ? SHADOW_TINT : { value: new Color(tint) };
  const m = new MeshBasicMaterial({
    map, color: 0xffffff, transparent: true, opacity, depthWrite: false, blending: MultiplyBlending, vertexColors: !!instanced, toneMapped: false,
    // three's multiply path wants this; with an alpha of 1 it changes nothing
    premultipliedAlpha: true,
    // no fog: the ground under it is fogged already, and fogging a multiplier draws the quad
    fog: false,
  });
  if (instanced) {
    const n = instanced.getAttribute('position').count;
    instanced.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uShadowTint = tintUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uShadowTint;')
      .replace('#include <color_fragment>', instanced ? '#include <color_fragment>\ndiffuseColor.a *= vColor.r;' : '#include <color_fragment>')
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(mix(vec3(1.0), uShadowTint, diffuseColor.a), 1.0);');
  };
  return m;
}
