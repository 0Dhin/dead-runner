// Ground textures, baked rather than shipped: a tileable grain (grit, with
// optional slabs, stripes, a checker or marble) and the road's non-repeating
// macro layer. Texels are multipliers around GRAIN_MEAN and the material
// colour is divided by it, so a scene's `road` is the colour seen on average.
// The mottle carries a hue (`tint`) and is the only blob mottle on the road;
// `streak` is directional wear, not a second one.

import {
  ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat,
  RepeatWrapping, type Texture, type Wrapping,
} from 'three';
import type { GrainDef } from '../../config.ts';
import { lerp, smoothstep } from '../../math.ts';
import { toByte } from '../paint.ts';

/** mipmaps and anisotropy: the road recedes at a grazing angle and turns to
 *  mush without them */
function groundFinish(tex: Texture, wrap: Wrapping, anisotropy: number): void {
  tex.wrapS = tex.wrapT = wrap;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
}

/** a texel's level pulled warm or cool by `hue`: red takes it, blue its
 *  inverse, green the caller's fraction */
function writeTint(data: Uint8Array, i: number, level: number, hue: number, green: number): void {
  data[i] = toByte(level * (1 + hue));
  data[i + 1] = toByte(level * (1 + hue * green));
  data[i + 2] = toByte(level * (1 - hue));
  data[i + 3] = 255;
}

export const GRAIN_MEAN = 0.8;
/** tile size in texels, a power of two for the mipmaps; at 256 the near
 *  field magnifies the grit to mush */
const SIZE = 512;

const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

/** tileable value noise on a `cu` × `cv` lattice, in [−0.5, 0.5]; unequal
 *  counts stretch it into a streak */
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

/** A checker square as cut stone at tile (u, v) in stone (cx, cy): each
 *  stone draws its own vein direction, frequency and tone; veins are a sine's
 *  zero crossings through slow warped noise, faded in and out by a mask. */
function marbleLevel(o: NonNullable<GrainDef['marble']>, u: number, v: number, n: number, cx: number, cy: number, pale: boolean, depth: number, seed: number): number {
  const su = u * n - cx;
  const sv = v * n - cy;
  const a = hash(cx, cy, seed + 101) * Math.PI;
  const f = o.veins * (0.7 + 0.6 * hash(cx, cy, seed + 103));
  // keep the warp slow: fine octaves draw hairs, not stone
  const warp = o.warp * (value(u, v, n * 2, seed + 107) + 0.35 * value(u, v, n * 4, seed + 109));
  const along = (su * Math.cos(a) + sv * Math.sin(a)) * f + warp;
  const across = (su * Math.cos(a + 1.1) + sv * Math.sin(a + 1.1)) * f * 2.1 + warp * 1.6;
  // a slow mask, or the veins are a field of contours
  const mask = smoothstep(0.5 + 2.2 * value(u, v, n * 1.5, seed + 131));
  const maskFaint = smoothstep(0.35 + 2.2 * value(u, v, n * 2.5, seed + 137));
  const line = 1 - Math.abs(Math.sin(Math.PI * along));
  const vein = Math.pow(line, o.sharp) * mask;
  const halo = Math.pow(line, o.sharp / 6) * mask * 0.35;
  const faint = Math.pow(1 - Math.abs(Math.sin(Math.PI * across)), o.sharp * 2.2) * maskFaint * 0.5;
  const cloud = o.cloud * (value(u, v, n * 3, seed + 113) + 0.5 * value(u, v, n * 7, seed + 117));
  const tone = o.tone * (hash(cx, cy, seed + 127) - 0.5) * 2;
  const v2 = Math.min(1, vein + faint);
  const level = pale
    ? 1.25 * (1 - 0.45 * v2 - 0.18 * halo) * (1 + cloud + tone)
    : (1 - depth) * (1 + 2.8 * v2 + 0.9 * halo) * (1 + 2 * cloud + tone);
  const edge = Math.min(su, 1 - su, sv, 1 - sv);
  const grout = smoothstep(edge / Math.max(1e-4, o.grout));
  return level * (0.45 + 0.55 * grout);
}

export function grainTexture(o: GrainDef, seed: number, anisotropy: number): DataTexture {
  const size = o.size ?? SIZE;
  const data = new Uint8Array(size * size * 4);
  const pitch = o.lines ? size / o.lines : 0;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const v = py / size;
      let m = 1 + o.coarse * value(u, v, 5, seed) + o.coarse * 0.5 * value(u, v, 17, seed + 7) + o.fine * (hash(px, py, seed + 13) - 0.5) * 2;
      if (o.streak) m += o.streak * (value2(u, v, 27, 3, seed + 41) + 0.6 * value2(u, v, 53, 5, seed + 47));
      const fleck = hash(px, py, seed + 29);
      if (fleck < o.specks) m *= 1.35;
      else if (fleck < o.specks * 2) m *= 0.7;
      if (pitch && ((px % pitch) < 2 || (py % pitch) < 2)) m *= 1 - (o.lineDepth ?? 0.35);
      if (o.stripes) {
        const t = u * o.stripes;
        const f = t - Math.floor(t);
        const soft = smoothstep(Math.min(f, 1 - f) * 10);
        m *= 1 + (o.stripeDepth ?? 0.08) * 0.5 * (Math.floor(t) % 2 === 0 ? 1 : -1) * soft;
      }
      // a checker: 1.25 × the mean saturates the byte for the pale squares
      if (o.checker) {
        const cx = Math.floor(u * o.checker);
        const cy = Math.floor(v * o.checker);
        const pale = (cx + cy) % 2 === 0;
        m *= o.marble
          ? marbleLevel(o.marble, u, v, o.checker, cx, cy, pale, o.checkerDepth ?? 0.7, seed)
          : pale ? 1.25 : 1 - (o.checkerDepth ?? 0.7);
      }
      const hue = (o.tint ?? 0) * value(u, v, 4, seed + 31);
      writeTint(data, (py * size + px) * 4, GRAIN_MEAN * m, hue, 0.2);
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat);
  groundFinish(tex, RepeatWrapping, anisotropy);
  return tex;
}

// ── the road macro ────────────────────────────────────────────────────────
// A tile carries grit but never composition, so the road is two maps: this
// one baked once over the whole street (the lamp map's rect, so the shader
// reuses `vLampUv`), times the grain tile. Big to small: washes, pours, the
// wheels' bands, the gutters' grime, then cracks walked down the lane.

export interface MacroDef {
  /** value amplitude of the two big washes, and how far they pull the hue */
  wash: number;
  washTint: number;
  /** value step of the pour zones (soft-thresholded blobs) */
  pour: number;
  /** darkness of the four wheel bands, and of the kerbside grime */
  tracks: number;
  gutter: number;
  /** how many cracks wander the lane, and how dark they cut */
  cracks: number;
  crackDepth: number;
}

/** stored around this mean; the shader multiplies it back out */
const MACRO_MEAN = 0.6;

export function roadMacroTexture(
  o: MacroDef, seed: number, anisotropy: number,
  simX0: number, simY0: number, simW: number, simH: number, laneW: number, gutterW: number,
): DataTexture {
  const w = 256;
  const h = 1024;
  const data = new Uint8Array(w * h * 4);
  const rng = (() => { let s2 = seed >>> 0; return () => { s2 = (Math.imul(s2, 1664525) + 1013904223) >>> 0; return s2 / 4294967296; }; })();

  const crack = new Float32Array(w * h);
  const splat = (sx: number, sy: number, k: number): void => {
    const px = ((sx - simX0) / simW) * w;
    const py = ((sy - simY0) / simH) * h;
    const R = 1.3;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = Math.round(px + dx);
        const y = Math.round(py + dy);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const d2 = (px - x) * (px - x) + (py - y) * (py - y);
        const g = Math.exp(-d2 / (R * R)) * k;
        const i = y * w + x;
        if (g > crack[i]) crack[i] = g;
      }
    }
  };
  const walkCrack = (x: number, y: number, len: number, k: number, drift: number): void => {
    let heading = (rng() < 0.5 ? 1 : -1) * (0.12 + rng() * 0.25); // radians off down-lane — near-parallel, or it reads as a skid
    for (let t = 0; t < len; t += 0.06) {
      heading += (rng() - 0.5) * 0.14;
      heading *= 0.985; // it keeps coming back to the lane's own direction
      x += Math.sin(heading) * 0.06 + drift * 0.002;
      y += Math.cos(heading) * 0.06;
      if (x < simX0 + 0.4 || x > simX0 + simW - 0.4 || y > simY0 + simH - 0.5) break;
      splat(x, y, k * (0.75 + rng() * 0.25));
      if (rng() < 0.006) walkCrack(x, y, 0.7 + rng() * 1.2, k * 0.7, drift);
    }
  };
  for (let c = 0; c < o.cracks; c++) {
    walkCrack(simX0 + 1 + rng() * (simW - 2), simY0 + rng() * simH * 0.9, 2.5 + rng() * 7, 1, (rng() - 0.5) * 2);
  }

  const laneMid = laneW / 2;
  const trackX = [laneW * 0.25 - 0.8, laneW * 0.25 + 0.8, laneW * 0.75 - 0.8, laneW * 0.75 + 0.8];

  for (let py = 0; py < h; py++) {
    const v = py / h;
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const sx = simX0 + u * simW;
      const n1 = value2(u, v, 3, 11, seed + 3);
      const n2 = value2(u, v, 7, 29, seed + 11);
      const hue = value2(u, v, 2, 7, seed + 17) * o.washTint;
      let m = 1 + o.wash * n1 + o.wash * 0.6 * n2;
      const p = value2(u, v, 3, 6, seed + 23);
      m += o.pour * (smoothstep(Math.min(1, Math.abs(p) * 4)) * (p > 0 ? 1 : -1));
      const wobble = value2(0.5, v, 1, 9, seed + 31) * 0.5;
      for (const tx of trackX) {
        const d = sx - (tx + wobble);
        m *= 1 - o.tracks * Math.exp(-(d * d) / (0.45 * 0.45));
      }
      const toKerb = Math.abs(sx - laneMid) - (laneMid + gutterW - 1.1);
      if (toKerb > 0) m *= 1 - o.gutter * Math.min(1, toKerb / 1.0);
      m *= 1 - o.crackDepth * crack[py * w + px];
      writeTint(data, (py * w + px) * 4, MACRO_MEAN * m, hue, 0.15);
    }
  }
  const tex = new DataTexture(data, w, h, RGBAFormat);
  groundFinish(tex, ClampToEdgeWrapping, anisotropy);
  return tex;
}
