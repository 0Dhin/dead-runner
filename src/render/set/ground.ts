// Ground textures, made here rather than shipped: a tileable grain for
// asphalt and paving, with optional grout lines for slabs. One small tile
// repeated every couple of units keeps texel density high where the grid
// used to be the only thing giving the floor a scale.
//
// Texels are linear multipliers around GRAIN_MEAN, and the material colour is
// divided by that mean, so a scene's `road` is the colour you actually see on
// average — not that colour times 0.8.
//
// The mottling has a HUE as well as a value (`tint`): slow patches pull warm
// and cool against each other, so the road is never one flat grey with
// noise on it. It is the painter's trick, and it is most of what "painterly"
// means on a surface with no detail to speak of — and since 2026-09-14 it is
// the ONLY blob mottle on the road. There was a second — drifting cloud
// cover, tiled at 34 units over a 9-wide street — and at that size it never
// passed, it just sat there reading as dirt. Two blob mottles at two scales
// on one surface is one too many. The `streak` term (2026-09-17) is not a
// third: it is DIRECTIONAL — wear polish and tar drag down the lane — and
// direction is exactly what the blobs could not say.

import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping } from 'three';
import type { GrainDef } from '../../config.ts';
import { lerp, smoothstep } from '../../math.ts';

export const GRAIN_MEAN = 0.8;
/** tile size in texels; a power of two, for the mipmaps. 512 since the road
 *  pass (2026-09-17): at 256 the near field magnified past a texel per pixel
 *  and the per-texel grit blurred to mush — which read as felt, not asphalt.
 *  1 MB per texture, a couple of textures a scene; the phone can afford it. */
const SIZE = 512;

const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

/** tileable value noise on a `cu` × `cv` lattice, in [−0.5, 0.5] — the two
 *  cell counts are what lets a grain be STRETCHED: many cells across and few
 *  along is a streak down the lane */
function value2(u: number, v: number, cu: number, cv: number, seed: number): number {
  const fx = u * cu;
  const fy = v * cv;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = smoothstep(fx - x0);
  const ty = smoothstep(fy - y0);
  const x1 = (x0 + 1) % cu;
  const y1 = (y0 + 1) % cv;
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return lerp(lerp(a, b, tx), lerp(c, d, tx), ty) - 0.5;
}

const value = (u: number, v: number, cells: number, seed: number): number => value2(u, v, cells, cells, seed);

export function grainTexture(o: GrainDef, seed: number, anisotropy: number): DataTexture {
  const size = SIZE;
  const data = new Uint8Array(size * size * 4);
  const pitch = o.lines ? size / o.lines : 0;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const v = py / size;
      let m = 1 + o.coarse * value(u, v, 5, seed) + o.coarse * 0.5 * value(u, v, 17, seed + 7) + o.fine * (hash(px, py, seed + 13) - 0.5) * 2;
      // the streak: grain stretched ALONG the lane (v), the polish and tar
      // drag a driven road carries — the directional term the mottle lacked
      if (o.streak) m += o.streak * (value2(u, v, 27, 3, seed + 41) + 0.6 * value2(u, v, 53, 5, seed + 47));
      const fleck = hash(px, py, seed + 29);
      if (fleck < o.specks) m *= 1.35;
      else if (fleck < o.specks * 2) m *= 0.7;
      if (pitch && ((px % pitch) < 2 || (py % pitch) < 2)) m *= 1 - (o.lineDepth ?? 0.35);
      const hue = (o.tint ?? 0) * value(u, v, 4, seed + 31);
      const to255 = (k: number): number => Math.max(0, Math.min(255, Math.round(GRAIN_MEAN * m * k * 255)));
      const i = (py * size + px) * 4;
      data[i] = to255(1 + hue);
      data[i + 1] = to255(1 + hue * 0.2);
      data[i + 2] = to255(1 - hue);
      data[i + 3] = 255;
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  // the road recedes at a grazing angle; without this it turns to mush a few
  // units up the lane
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
