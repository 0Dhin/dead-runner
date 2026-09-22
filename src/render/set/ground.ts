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

import {
  ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat,
  RepeatWrapping, type Texture, type Wrapping,
} from 'three';
import type { GrainDef } from '../../config.ts';
import { lerp, smoothstep } from '../../math.ts';
import { toByte } from '../paint.ts';

/**
 * THE GROUND'S OWN FINISH, which is not the sprites': mipmaps and
 * ANISOTROPY, because the road recedes at a grazing angle and without it
 * turns to mush a few units up the lane. The tile repeats and the macro
 * layer does not, which is the only thing the two callers disagree about.
 */
function groundFinish(tex: Texture, wrap: Wrapping, anisotropy: number): void {
  tex.wrapS = tex.wrapT = wrap;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
}

/**
 * A ground texel: a level, pulled warm or cool by `hue`. Red takes the hue,
 * blue takes it inverted and green takes a fraction of it — the fraction is
 * the caller's, because the road and the grain tile disagree about it by a
 * twentieth, which is a tuning difference and not a shape one.
 */
function writeTint(data: Uint8Array, i: number, level: number, hue: number, green: number): void {
  data[i] = toByte(level * (1 + hue));
  data[i + 1] = toByte(level * (1 + hue * green));
  data[i + 2] = toByte(level * (1 - hue));
  data[i + 3] = 255;
}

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

/**
 * MARBLE (2026-09-22): the level of a checker square as cut stone, at tile
 * (u, v) inside stone (cx, cy) — `pale` says which colour of stone. Every
 * stone draws its own direction, frequency and tone off its cell, so the
 * floor is sixty-four stones and not one pattern; the veins are the zero
 * crossings of a sine run through warped noise, which is what makes them
 * sinuous and thin, a main set and a fainter set across it. The warp is
 * the TILE's noise, so a vein does not kink at a stone's edge within one
 * stone and every stone is still its own.
 */
function marbleLevel(o: NonNullable<GrainDef['marble']>, u: number, v: number, n: number, cx: number, cy: number, pale: boolean, depth: number, seed: number): number {
  const su = u * n - cx;
  const sv = v * n - cy;
  const a = hash(cx, cy, seed + 101) * Math.PI;
  const f = o.veins * (0.7 + 0.6 * hash(cx, cy, seed + 103));
  // the warp is SLOW: a vein bends across a stone and never curls — fine
  // octaves in it drew hairs and scribbles, not stone
  const warp = o.warp * (value(u, v, n * 2, seed + 107) + 0.35 * value(u, v, n * 4, seed + 109));
  const along = (su * Math.cos(a) + sv * Math.sin(a)) * f + warp;
  const across = (su * Math.cos(a + 1.1) + sv * Math.sin(a + 1.1)) * f * 2.1 + warp * 1.6;
  // a vein COMES AND GOES: a slow mask over each set, so a stone carries a
  // bold vein or two and a fine one branching, never a field of contours
  const mask = smoothstep(0.5 + 2.2 * value(u, v, n * 1.5, seed + 131));
  const maskFaint = smoothstep(0.35 + 2.2 * value(u, v, n * 2.5, seed + 137));
  const line = 1 - Math.abs(Math.sin(Math.PI * along));
  const vein = Math.pow(line, o.sharp) * mask;
  // …with a soft halo round it, the cloud a vein bleeds into the stone
  const halo = Math.pow(line, o.sharp / 6) * mask * 0.35;
  const faint = Math.pow(1 - Math.abs(Math.sin(Math.PI * across)), o.sharp * 2.2) * maskFaint * 0.5;
  const cloud = o.cloud * (value(u, v, n * 3, seed + 113) + 0.5 * value(u, v, n * 7, seed + 117));
  const tone = o.tone * (hash(cx, cy, seed + 127) - 0.5) * 2;
  const v2 = Math.min(1, vein + faint);
  // the pale stone takes its veins as soft grey; the dark takes them pale
  const level = pale
    ? 1.25 * (1 - 0.45 * v2 - 0.18 * halo) * (1 + cloud + tone)
    : (1 - depth) * (1 + 2.8 * v2 + 0.9 * halo) * (1 + 2 * cloud + tone);
  // the grout: a thin dark line round every stone, eased so it is a line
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
      // the streak: grain stretched ALONG the lane (v), the polish and tar
      // drag a driven road carries — the directional term the mottle lacked
      if (o.streak) m += o.streak * (value2(u, v, 27, 3, seed + 41) + 0.6 * value2(u, v, 53, 5, seed + 47));
      const fleck = hash(px, py, seed + 29);
      if (fleck < o.specks) m *= 1.35;
      else if (fleck < o.specks * 2) m *= 0.7;
      if (pitch && ((px % pitch) < 2 || (py % pitch) < 2)) m *= 1 - (o.lineDepth ?? 0.35);
      // MOWN STRIPES (2026-09-18): bands along the lane a step lighter and
      // darker by turns, soft-edged — a lawn that was cut is a park's
      // surest cue, and the tile carries it for free
      if (o.stripes) {
        const t = u * o.stripes;
        const f = t - Math.floor(t);
        const soft = smoothstep(Math.min(f, 1 - f) * 10);
        m *= 1 + (o.stripeDepth ?? 0.08) * 0.5 * (Math.floor(t) % 2 === 0 ? 1 : -1) * soft;
      }
      // A CHECKERBOARD (2026-09-22): the light squares lifted as far as a
      // texel goes (1.25 × the mean saturates the byte), the dark ones cut
      // by `checkerDepth` — a mosaic pavement, with the grit and the hue
      // riding under both so neither square is one flat value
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

// ── THE ROAD MACRO (2026-09-17) ───────────────────────────────────────────
//
// The tile alone was judged twice and lost twice: a repeating square can
// carry GRIT but never COMPOSITION — no wear that follows the lane, no crack
// that wanders eight units, no pour that happens once. So the road is now
// two maps: this one, baked ONCE over the whole street (the lamp map's own
// rect, so the shader reuses `vLampUv` and pays one fetch), times the small
// grain tile for the per-texel grit the macro's texels are too coarse for.
// Painterly on purpose: washes and strokes, not photo speckle — the layers
// are a painter's, big to small: warm/cool washes, pour zones, the wheels'
// worn bands, the gutters' grime, then a handful of cracks walked down the
// lane by a Prng and stamped as soft dark strokes.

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

  // the cracks: polylines walked down the lane, splatted into a field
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
      // a branch, occasionally, that dies quickly
      if (rng() < 0.006) walkCrack(x, y, 0.7 + rng() * 1.2, k * 0.7, drift);
    }
  };
  for (let c = 0; c < o.cracks; c++) {
    walkCrack(simX0 + 1 + rng() * (simW - 2), simY0 + rng() * simH * 0.9, 2.5 + rng() * 7, 1, (rng() - 0.5) * 2);
  }

  // the wheels' four lines, wobbling a little as real wear does
  const laneMid = laneW / 2;
  const trackX = [laneW * 0.25 - 0.8, laneW * 0.25 + 0.8, laneW * 0.75 - 0.8, laneW * 0.75 + 0.8];

  for (let py = 0; py < h; py++) {
    const v = py / h;
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const sx = simX0 + u * simW;
      // washes: two scales of value, one of hue — the painter's ground
      const n1 = value2(u, v, 3, 11, seed + 3);
      const n2 = value2(u, v, 7, 29, seed + 11);
      const hue = value2(u, v, 2, 7, seed + 17) * o.washTint;
      let m = 1 + o.wash * n1 + o.wash * 0.6 * n2;
      // pours: soft-thresholded zones a step lighter or darker
      const p = value2(u, v, 3, 6, seed + 23);
      m += o.pour * (smoothstep(Math.min(1, Math.abs(p) * 4)) * (p > 0 ? 1 : -1));
      // the wheels' worn bands, inside the lane only
      const wobble = value2(0.5, v, 1, 9, seed + 31) * 0.5;
      for (const tx of trackX) {
        const d = sx - (tx + wobble);
        m *= 1 - o.tracks * Math.exp(-(d * d) / (0.45 * 0.45));
      }
      // grime toward each kerb
      const toKerb = Math.abs(sx - laneMid) - (laneMid + gutterW - 1.1);
      if (toKerb > 0) m *= 1 - o.gutter * Math.min(1, toKerb / 1.0);
      // the cracks cut last, over everything
      m *= 1 - o.crackDepth * crack[py * w + px];
      writeTint(data, (py * w + px) * 4, MACRO_MEAN * m, hue, 0.15);
    }
  }
  const tex = new DataTexture(data, w, h, RGBAFormat);
  groundFinish(tex, ClampToEdgeWrapping, anisotropy);
  return tex;
}
