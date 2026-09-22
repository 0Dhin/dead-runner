// HOW THIS RENDERER MAKES PIXELS BY HAND — the colour arithmetic and the
// baked textures that MORE THAN ONE module needs. A helper with one caller
// stays with its caller; this is for the shapes that were written out twice.
//
// Nothing here is a decision; every value that is one lives in `CONFIG`.

import { AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Points, PointsMaterial, RGBAFormat } from 'three';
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

/**
 * THE STAR FIELD (2026-09-22): a sky for a place in space, as POINTS on a
 * SHELL — a cloud per row of `render.stars.clouds`, spread evenly over a
 * sphere of `radius` round the set, at a constant pixel size so distance
 * never smears them (a textured quad did, measured). White with a hint of
 * blue or warmth per star, up to `warmth`. Additive and unfogged: the stars
 * are what the void is made of, not something in the air. A shell rather
 * than a floor because the eye is inside it: the same density in every
 * direction the set does not cover, where a floor thinned to nothing under
 * the camera and bunched into a band at the horizon.
 */
export function starField(o: { clouds: { count: number; size: number; gain: number }[]; radius: number; warmth: number }): Group {
  const group = new Group();
  let seed = 0x9e3779b1;
  const rnd = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (const c of o.clouds) {
    const pos = new Float32Array(c.count * 3);
    const col = new Float32Array(c.count * 3);
    for (let i = 0; i < c.count; i++) {
      // uniform on the sphere: a height drawn flat and a bearing drawn flat
      const y = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      pos[i * 3] = Math.cos(a) * r * o.radius;
      pos[i * 3 + 1] = y * o.radius;
      pos[i * 3 + 2] = Math.sin(a) * r * o.radius;
      const warm = (rnd() * 2 - 1) * o.warmth;
      const k = c.gain * (0.45 + rnd() * 0.55);
      col[i * 3] = k * (1 + warm * 0.8);
      col[i * 3 + 1] = k;
      col[i * 3 + 2] = k * (1 - warm * 1.2);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('color', new BufferAttribute(col, 3));
    group.add(new Points(geo, new PointsMaterial({
      size: c.size, sizeAttenuation: false, vertexColors: true, transparent: true, blending: AdditiveBlending,
      depthWrite: false, fog: false, toneMapped: false,
    })));
  }
  return group;
}
