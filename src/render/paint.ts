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
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = toByte(alphaAt(x, y));
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
