// WHAT A CAST SHADOW IS MADE OF — the sibling of glow.ts, and made the same
// way and for the same reason: the render budget forbids a shadow-map pass
// (plan §3), so a shadow is a sprite on a quad, stretched away from the light
// by the maths in `set/light.ts`.
//
// Three pieces. A SILHOUETTE, because a stretched blob reads as a smear and a
// stretched person reads as a person — at this camera a walker's shadow is
// around 150 px long, which is plenty to tell the difference. A way to give
// each instance its OWN darkness, because a body walking under a lamp has to
// deepen its shadow, and three has per-instance colour but no per-instance
// alpha. And a COLOUR: a shadow here is not black laid over the road, it is
// the road MULTIPLIED by the sky's shadow colour — blue by day, indigo at
// night — because black shadows are what makes a painted world look like a
// render. The colour is the hour's (`SkyDef.shadow`), one uniform for every
// shadow in the game.

import {
  BufferAttribute, type BufferGeometry, Color, DataTexture, LinearFilter, type Material, MeshBasicMaterial, MultiplyBlending, RGBAFormat,
  type Texture,
} from 'three';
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
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const tex = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** the colour every shadow multiplies the ground by at full darkness */
const SHADOW_TINT = { value: new Color(0, 0, 0) };

export function setShadowTint(c: Color): void {
  SHADOW_TINT.value.copy(c);
}

/**
 * A shadow material: the ground times `mix(white, tint, darkness)`, where
 * the darkness is the sprite's alpha (if any) times the material's opacity
 * times, for an instanced geometry, that instance's own value.
 *
 * MULTIPLY, not a black quad over the road. A black quad at 60 % lands on a
 * dark road and a lamp pool alike as "60 % toward black", which reads as a
 * decal; a multiply darkens the pool by the same fraction it darkens the
 * road, which reads as less light. Tone mapping is OFF on it — ACES would
 * push a multiplier of 1 down to 0.8 and dim everything under the quad's
 * corners — and the colour-space encode at the end is correct as it stands,
 * since the framebuffer blends in sRGB and (a·b)^γ = a^γ·b^γ.
 *
 * PER-INSTANCE DARKNESS rides in through the instance colour's red channel,
 * and the geometry needs a WHITE `color` attribute for that to work.
 * `vertexColors: true` defines USE_COLOR, and three's `color_vertex` reads
 * `vColor.rgb *= color` — the geometry's attribute — BEFORE it applies the
 * instance colour. With no such attribute GL feeds the shader (0, 0, 0),
 * every darkness comes out zero, and the shadows are silently invisible:
 * in the scene, compiling, drawing nothing. Passing the geometry here is
 * what makes that impossible to get half right.
 */
export function shadowMaterial(map: Texture | null, instanced: BufferGeometry | null, opacity = 1, tint?: number): Material {
  // blood is a shadow that keeps its own colour whatever the hour
  const tintUniform = tint === undefined ? SHADOW_TINT : { value: new Color(tint) };
  const m = new MeshBasicMaterial({
    map, color: 0xffffff, transparent: true, opacity, depthWrite: false, blending: MultiplyBlending, vertexColors: !!instanced, toneMapped: false,
    // three's multiply path wants this flag; it only multiplies rgb by the
    // output alpha, which is 1 here, so it changes nothing but the warning
    premultipliedAlpha: true,
    // NO FOG: the ground under a shadow has already taken it. Fog on a
    // multiplier mixes the whole quad toward the fog colour — transparent
    // corners included — and every shadow in the corridor drew its rectangle.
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
