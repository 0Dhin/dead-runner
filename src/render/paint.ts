// Pixels made by hand: the colour arithmetic and baked textures more than one
// module needs. A helper with one caller stays with its caller.

import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import { clamp } from '../math.ts';

/** a 0–1 level to a texel byte */
export const toByte = (v: number): number => clamp(Math.round(v * 255), 0, 255);

/** a GLSL float literal: always with a point, which GLSL ES demands and `String(2)` omits */
export const glsl = (n: number): string => n.toFixed(5);

/** a packed 0xRRGGBB with each channel scaled and clamped */
export function scaleHex(c: number, k: readonly [number, number, number]): number {
  const ch = (v: number, m: number): number => clamp(Math.round(v * m), 0, 255);
  return (ch((c >> 16) & 255, k[0]) << 16) | (ch((c >> 8) & 255, k[1]) << 8) | ch(c & 255, k[2]);
}

/**
 * a square white texture whose only content is its alpha, tinted at the material;
 * `alphaAt` takes (x, y) in texels
 */
export function alphaTexture(size: number, alphaAt: (x: number, y: number) => number): DataTexture {
  return rgbaTexture(size, size, (x, y, out) => { out[0] = out[1] = out[2] = 1; out[3] = alphaAt(x, y); });
}

/** A baked RGBA texture, each texel written by `at` into `out` as four 0–1 levels
 *  (a flame lick carries two colours, which an instance tint cannot draw). Row 0 is
 *  the bottom, as GL reads a DataTexture. */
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
