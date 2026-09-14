// WHAT A CAST SHADOW IS MADE OF — the sibling of glow.ts, and made the same
// way and for the same reason: the render budget forbids a shadow-map pass
// (plan §3), so a shadow is a sprite on a quad, stretched away from the light
// by the maths in `set/dress.ts`.
//
// Two pieces. A SILHOUETTE, because a stretched blob reads as a smear and a
// stretched person reads as a person — at this camera a walker's shadow is
// around 150 px long, which is plenty to tell the difference. And a way to
// give each instance its OWN darkness, because a body walking under a lamp
// has to deepen its shadow, and three has per-instance colour but no
// per-instance alpha.

import { BufferAttribute, type BufferGeometry, DataTexture, LinearFilter, type Material, RGBAFormat } from 'three';
import { lerp, smoothstep } from '../math.ts';

/** Half-width of the shadow at each point along it, feet (0) to head (1).
 *  Legs, then the spread of the torso and arms, then the neck and the head:
 *  the four steps that make a box-person's shadow read as one. */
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
 * The sprite, laid out ALONG the shadow: u runs feet → head, v across. Two
 * things make it look like light rather than a decal — the edge softens with
 * distance from the caster, because a real penumbra widens, and the whole
 * thing fades toward the far end for the same reason. Crisp where it touches
 * the feet is what sells the contact.
 */
export function shadowSprite(): DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let row = 0; row < SIZE; row++) {
    const across = Math.abs((row / (SIZE - 1)) * 2 - 1);
    for (let col = 0; col < SIZE; col++) {
      const t = col / (SIZE - 1);
      const soft = 0.1 + 0.42 * t;
      const a = smoothstep((widthAt(t) - across) / soft) * (1 - 0.5 * t);
      const i = (row * SIZE + col) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const tex = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Let each instance set its own alpha through `setColorAt`'s red channel.
 *
 * Three gives an InstancedMesh per-instance COLOUR and no per-instance alpha,
 * and a shadow needs the second and not the first — they are all black. So
 * the material takes vertex colours, which is the route the instance colour
 * reaches the fragment shader by, and one line downstream folds the red
 * channel into alpha. The material's own colour stays black, and the sprite's
 * rgb is black too, so nothing this touches can tint a shadow.
 *
 * THE GEOMETRY NEEDS A WHITE `color` ATTRIBUTE and that is why this takes it.
 * `vertexColors: true` defines USE_COLOR, and three's `color_vertex` then
 * reads `vColor.rgb *= color` — the geometry's attribute — BEFORE it applies
 * the instance colour. With no such attribute GL feeds the shader (0, 0, 0)
 * for it, vColor is zero before the instance colour is ever multiplied in,
 * every alpha comes out zero, and the shadows are silently invisible: they
 * are in the scene, they compile, they draw nothing. Setting the attribute to
 * white leaves the instance colour as the only thing in vColor.
 */
export function fadeByInstance(geometry: BufferGeometry, material: Material): void {
  const n = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n\tdiffuseColor.a *= vColor.r;',
    );
  };
}
