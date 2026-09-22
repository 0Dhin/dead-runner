// HOW THIS RENDERER MAKES PIXELS BY HAND — the colour arithmetic and the
// baked textures that MORE THAN ONE module needs. A helper with one caller
// stays with its caller; this is for the shapes that were written out twice.
//
// Nothing here is a decision; every value that is one lives in `CONFIG`.

import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import { clamp } from '../math.ts';

/** a 0–1 level to a texel byte. Every baked texture in the set ends in one
 *  of these, and every one of them used to spell out its own clamp. */
export const toByte = (v: number): number => clamp(Math.round(v * 255), 0, 255);

/** a number as a GLSL float literal — always with a point, which GLSL ES
 *  demands of a float and `String(2)` would not give. The murk's chunk and
 *  the shadow filter bake their constants into the source with it. */
export const glsl = (n: number): string => n.toFixed(5);

/**
 * A packed 0xRRGGBB with each channel scaled and clamped.
 *
 * The sky's cast is this (`SkyVariant`, a multiplier per channel over the
 * hour's colours) and so is a leaf's paint (`lotColor` in `set/dress.ts`,
 * which varies value and hue per lot) — the second was a private copy of the
 * first with its own name for the same three lines.
 */
export function scaleHex(c: number, k: readonly [number, number, number]): number {
  const ch = (v: number, m: number): number => clamp(Math.round(v * m), 0, 255);
  return (ch((c >> 16) & 255, k[0]) << 16) | (ch((c >> 8) & 255, k[1]) << 8) | ch(c & 255, k[2]);
}

/**
 * A square white texture whose only content is its ALPHA — the shape of the
 * glow every light in the game is made of (`glow.ts`) and of the silhouette
 * every lamp's shadow is (`shadow.ts`).
 *
 * White on purpose: both are tinted at the material, so one ramp serves
 * every hue. `alphaAt` is given (x, y) in texels, x across.
 */
export function alphaTexture(size: number, alphaAt: (x: number, y: number) => number): DataTexture {
  return rgbaTexture(size, size, (x, y, out) => { out[0] = out[1] = out[2] = 1; out[3] = alphaAt(x, y); });
}

/**
 * A baked RGBA texture, `w × h` texels, each written by `at` into `out` as
 * four 0–1 levels. The white alpha sprite above is the one-colour case; the
 * particle atlas (`render/vfx.ts`) is the other caller, because a flame lick
 * is the one sprite whose colour is IN the texture — a flame is two colours
 * at once, a hot core and a cooler edge, and an instance tint can only
 * scale that, not draw it. Row 0 is the BOTTOM, as GL reads a DataTexture.
 */
export function rgbaTexture(w: number, h: number, at: (x: number, y: number, out: Float32Array) => void): DataTexture {
  const data = new Uint8Array(w * h * 4);
  const px = new Float32Array(4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      px.fill(0);
      at(x, y, px);
      const i = (y * w + x) * 4;
      data[i] = toByte(px[0]);
      data[i + 1] = toByte(px[1]);
      data[i + 2] = toByte(px[2]);
      data[i + 3] = toByte(px[3]);
    }
  }
  const tex = new DataTexture(data, w, h, RGBAFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
