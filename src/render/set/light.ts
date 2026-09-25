// The light field: a scene's real lamps read once into `Casters`, then asked
// three questions — `shadowAt` (which way a thing throws, how far, how dark),
// `lampAt` (how much lamp light lands on it, and from where) and
// `bakeLampMap` (the same for every ground texel). No GPU point lights: a
// lamp costs a texel and a float. The key is not here (it has a real shadow
// map), so a sprite shadow is a lamp's and fades out with the lamps. Imports
// no three. Sim axes: x across, y up the lane, h up.
// See docs/systems/render-light.md.

import { CONFIG } from '../../config.ts';
import type { Dressing } from './dress.ts';
import type { SkyState } from '../sky.ts';
import { clamp } from '../../math.ts';

const SH = CONFIG.set.shadow;
const LAMP = CONFIG.set.lamp;
const POOLS = CONFIG.pools;

/** the real lamps of a scene, in the form the maths wants */
export interface Casters {
  /** where each light stands: over its pool's centre, not its post, so the
   *  pool, the shadows and the lit faces agree */
  n: number;
  x: Float32Array;
  y: Float32Array;
  h: Float32Array;
  /** the pool: centre, reach, stretch along the lamp's yaw */
  px: Float32Array;
  py: Float32Array;
  reach: Float32Array;
  stretch: Float32Array;
  cos: Float32Array;
  sin: Float32Array;
  flicker: Uint8Array;
}

export interface Shadow {
  dx: number;
  dy: number;
  len: number;
  alpha: number;
}

/** lamp light by group, 1 directly under one lamp, and the unit direction it
 *  comes from (straight up where no lamp reaches) */
export interface Lamp {
  steady: number;
  flicker: number;
  dx: number;
  dy: number;
  dh: number;
}

/** the moving lights (the balls, a lit shield), rewritten every frame by the
 *  ball rig and read through `glowAt` */
export interface Glows {
  n: number;
  x: Float32Array;
  y: Float32Array;
  h: Float32Array;
  reach: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

/** a linear colour to add as emission, and its unit direction */
export interface Glow {
  r: number;
  g: number;
  b: number;
  dx: number;
  dy: number;
  dh: number;
}

/** the light the horde stands in: the scenery writes it every frame, except
 *  `glows`, which the ball rig fills */
export interface SceneLight {
  casters: Casters;
  sky: SkyState;
  /** per group, with the scene's gain, the hour and the flicker folded in: a
   *  consumer multiplies `lampAt`'s two numbers by these */
  steady: number;
  flicker: number;
  glows: Glows;
}

export function createGlows(): Glows {
  // every ball, and a shield that is a light (`PaddleDef.glow`)
  const f = (): Float32Array => new Float32Array(CONFIG.ball.maxBalls + 1);
  return { n: 0, x: f(), y: f(), h: f(), reach: f(), r: f(), g: f(), b: f() };
}

/** the moving lights at (x, y) on a thing whose middle is `height` up: a
 *  squared falloff to each reach, summed. Allocation-free. */
export function glowAt(g: Glows, x: number, y: number, height: number, out: Glow): void {
  let r = 0;
  let gg = 0;
  let b = 0;
  let vx = 0;
  let vy = 0;
  let vh = 0;
  for (let i = 0; i < g.n; i++) {
    const ox = g.x[i] - x;
    const oy = g.y[i] - y;
    const reach = g.reach[i];
    const d2 = ox * ox + oy * oy;
    if (d2 >= reach * reach) continue;
    const k = 1 - Math.sqrt(d2) / reach;
    const w = k * k;
    r += g.r[i] * w;
    gg += g.g[i] * w;
    b += g.b[i] * w;
    const oh = g.h[i] - height;
    const m = Math.sqrt(d2 + oh * oh);
    if (m > 1e-6) { vx += (ox / m) * w; vy += (oy / m) * w; vh += (oh / m) * w; }
  }
  out.r = r;
  out.g = gg;
  out.b = b;
  unit(vx, vy, vh, out);
}

function unit(vx: number, vy: number, vh: number, out: { dx: number; dy: number; dh: number }): void {
  const m = Math.sqrt(vx * vx + vy * vy + vh * vh);
  if (m < 1e-6) { out.dx = 0; out.dy = 0; out.dh = 1; return; }
  out.dx = vx / m;
  out.dy = vy / m;
  out.dh = vh / m;
}

export function createCasters(): Casters {
  const f = (): Float32Array => new Float32Array(POOLS.lights);
  return {
    n: 0,
    x: f(), y: f(), h: f(), px: f(), py: f(), reach: f(), stretch: f(), cos: f(), sin: f(),
    flicker: new Uint8Array(POOLS.lights),
  };
}

/** read a dressing's real lamps; `flickers` says which modes join the
 *  flickering group */
export function casters(d: Dressing, flickers: (mode: number) => boolean, out: Casters): void {
  out.n = 0;
  for (let g = 0; g < d.gn; g++) {
    if (d.glight[g] < 0) continue; // painted light casts nothing
    const i = out.n++;
    out.x[i] = d.gpx[g];
    out.y[i] = d.gpy[g];
    out.h[i] = d.gh[g];
    out.px[i] = d.gpx[g];
    out.py[i] = d.gpy[g];
    out.reach[i] = d.gr[g];
    out.stretch[i] = d.gstretch[g];
    out.cos[i] = Math.cos(d.gyaw[g]);
    out.sin[i] = Math.sin(d.gyaw[g]);
    out.flicker[i] = flickers(d.gmode[g]) ? 1 : 0;
  }
}

/** no light says anything: a short mark under it */
function unlit(out: Shadow): void {
  out.dx = 0;
  out.dy = -1;
  out.len = SH.minLength;
}

/** The lamp shadow of a thing `height` tall at (x, y), with the lamps `gain`
 *  on (0..1). Every lamp's pull is summed, not the strongest picked, so a
 *  body between two lamps never snaps. `gain` scales only the darkness; at 0
 *  there is no shadow, or every body would have two by day. Allocation-free. */
export function shadowAt(c: Casters, x: number, y: number, height: number, gain: number, out: Shadow): void {
  if (gain <= 0) {
    unlit(out);
    out.alpha = 0;
    return;
  }
  let wx = 0;
  let wy = 0;
  let len = 0;
  let total = 0;
  for (let i = 0; i < c.n; i++) {
    const ox = x - c.x[i];
    const oy = y - c.y[i];
    const d = Math.sqrt(ox * ox + oy * oy);
    if (d < 1e-4) continue; // directly under it: no direction to throw in
    const w = (SH.lampFalloff * SH.lampFalloff) / (SH.lampFalloff * SH.lampFalloff + d * d);
    wx += (ox / d) * w;
    wy += (oy / d) * w;
    // d·H/(lampHeight − H), floored so a lamp at head height is not infinite
    len += (d * height) / Math.max(0.5, c.h[i] - height) * w;
    total += w;
  }
  const m = Math.sqrt(wx * wx + wy * wy);
  if (m < 1e-4) {
    unlit(out);
  } else {
    out.dx = wx / m;
    out.dy = wy / m;
    // `m / total` is how much the pulls agreed: lit from both sides, a stub.
    // The cap is per unit of height first (`set.shadow.maxPerHeight`).
    const cap = Math.min(SH.maxLength, SH.maxPerHeight * height);
    out.len = clamp((len / total) * (m / total), SH.minLength, cap);
  }
  out.alpha = SH.opacity * Math.min(1, total) * gain;
}

const pool = { skirt: 0, core: 0 };

/** What lamp `i` lands at (x, y), in its own frame: the skirt
 *  `(1 − d/reach)^skirt` (never level near the head, or it reads as a disc)
 *  and a gaussian core of `core.radius` the eye reads as a source. */
function poolAt(c: Casters, i: number, x: number, y: number): void {
  const dx = x - c.px[i];
  const dy = y - c.py[i];
  const ax = dx * c.cos[i] + dy * c.sin[i];
  const az = (dx * c.sin[i] - dy * c.cos[i]) / c.stretch[i];
  const d2 = ax * ax + az * az;
  const reach = c.reach[i];
  if (d2 >= reach * reach) { pool.skirt = 0; pool.core = 0; return; }
  pool.skirt = Math.pow(1 - Math.sqrt(d2) / reach, LAMP.skirt);
  const cr = LAMP.core.radius;
  pool.core = Math.exp(-d2 / (cr * cr));
}

/** the two as one number for a thing, 1 under the head */
function lampFrom(c: Casters, i: number, x: number, y: number): number {
  poolAt(c, i, x, y);
  return (pool.skirt + pool.core * LAMP.core.things) / (1 + LAMP.core.things);
}

/** the lamp light at (x, y) by group, and its direction: each head pulls by
 *  how much of it lands here. Allocation-free. */
export function lampAt(c: Casters, x: number, y: number, out: Lamp): void {
  let s = 0;
  let f = 0;
  let vx = 0;
  let vy = 0;
  let vh = 0;
  for (let i = 0; i < c.n; i++) {
    const k = lampFrom(c, i, x, y);
    if (k <= 0) continue;
    if (c.flicker[i]) f += k;
    else s += k;
    const ox = c.x[i] - x;
    const oy = c.y[i] - y;
    const oh = c.h[i];
    const m = Math.sqrt(ox * ox + oy * oy + oh * oh);
    if (m > 1e-6) { vx += (ox / m) * k; vy += (oy / m) * k; vh += (oh / m) * k; }
  }
  out.steady = s;
  out.flicker = f;
  unit(vx, vy, vh, out);
}

const byte = (v: number): number => (v >= 1 ? 255 : Math.round(v * 255));
let bakeSum = new Float64Array(0);

/** Every ground texel's lamp light, as RGBA bytes the road multiplies by:
 *  the skirt in R (steady) and G (flickering), the core in B and A, so one
 *  uniform can stutter a group. (`x0`, `y0`) is texel (0, 0) in sim units.
 *  Per board, and each lamp walks only its own reach's texels. */
export function bakeLampMap(c: Casters, x0: number, y0: number, w: number, h: number, texelsPerUnit: number, out: Uint8Array): void {
  const step = 1 / texelsPerUnit;
  const n = w * h * 4;
  if (bakeSum.length < n) bakeSum = new Float64Array(n);
  else bakeSum.fill(0, 0, n);
  for (let i = 0; i < c.n; i++) {
    const r = c.reach[i] * Math.max(1, c.stretch[i]);
    const col0 = Math.max(0, Math.floor((c.px[i] - r - x0) * texelsPerUnit));
    const col1 = Math.min(w - 1, Math.ceil((c.px[i] + r - x0) * texelsPerUnit));
    const row0 = Math.max(0, Math.floor((c.py[i] - r - y0) * texelsPerUnit));
    const row1 = Math.min(h - 1, Math.ceil((c.py[i] + r - y0) * texelsPerUnit));
    const skirt = c.flicker[i] ? 1 : 0;
    for (let row = row0; row <= row1; row++) {
      const y = y0 + (row + 0.5) * step;
      for (let col = col0; col <= col1; col++) {
        poolAt(c, i, x0 + (col + 0.5) * step, y);
        const p = (row * w + col) * 4;
        bakeSum[p + skirt] += pool.skirt;
        bakeSum[p + 2 + skirt] += pool.core;
      }
    }
  }
  for (let p = 0; p < n; p++) out[p] = byte(bakeSum[p]);
}
