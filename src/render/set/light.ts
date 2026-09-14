// THE LIGHT FIELD — who casts, and what falls where. Imports no three, so
// `test/light.test.ts` can hold it to its bounds without a GPU, and so the
// dresser can call it while it is still arithmetic.
//
// ONE MODEL, THREE USERS. A scene's real lamps and its key are read out of
// a dressing once into `Casters`, and from then on the same few numbers are
// asked three different questions:
//
//   `shadowAt`     — which way does a thing at (x, y) throw, how far, how dark
//   `lampAt`       — how much lamp light lands on a thing at (x, y)
//   `bakeLampMap`  — the second question asked of every texel of the ground
//
// The first is re-aimed for the horde every frame and baked for the props;
// the second is written into an instanced attribute — every frame for the
// horde, once for the props — and the third is a texture the road multiplies
// itself by. None of them is a GPU light. The render budget forbids a shadow
// pass (plan §3), and a point light in three's forward path is paid per
// fragment on every lit surface in the frame; a lamp here costs a texel and
// a float, and the scene has one point light left, on the breach line.
//
// Two falloffs, on purpose. A shadow's PULL is a half-distance curve
// (`shadow.lampFalloff`) because that is about direction and has to stay
// smooth far past where the light has gone. A lamp's LIGHT is the physical
// one — a source at height h over a floor lights it as (h²/(h²+d²))^{p},
// bright under, thinning out; p is 1.5 for a bare bulb and steeper for a
// head that aims down, and 2.5 here is a cobra head — under a hood that ends
// it at `reach`, and stretched along the lane the way such a head throws.

import { CONFIG } from '../../config.ts';
import { smoothstep } from '../../math.ts';
import type { Dressing } from './dress.ts';
import type { SkyState } from '../sky.ts';

const SH = CONFIG.set.shadow;
const LAMP = CONFIG.set.lamp;
const POOLS = CONFIG.pools;
const DEG = Math.PI / 180;

/** The lights of a scene that throw one, in the form the maths wants. */
export interface Casters {
  /** the key's shadow direction (unit, sim space) and length per unit of height */
  kx: number;
  ky: number;
  kStretch: number;
  /** the lamps that were granted a real light: where they are and how high … */
  n: number;
  x: Float32Array;
  y: Float32Array;
  h: Float32Array;
  /** … where their light lands, how far it reaches, how it is stretched
   *  along the lane (and the lane's direction, as the lamp's yaw) … */
  px: Float32Array;
  py: Float32Array;
  reach: Float32Array;
  stretch: Float32Array;
  cos: Float32Array;
  sin: Float32Array;
  /** … and whether it is one of the flickering ones */
  flicker: Uint8Array;
}

/** what a shadow comes out as: a direction, a length and a darkness */
export interface Shadow {
  dx: number;
  dy: number;
  len: number;
  alpha: number;
}

/** what lamp light comes out as: the steady lamps' share and the flickering
 *  ones', each normalised so that directly under one lamp is 1 */
export interface Lamp {
  steady: number;
  flicker: number;
}

/**
 * Everything the horde needs to know about the light it is standing in,
 * owned by the scenery and handed to the view once per board. The scenery
 * mutates it every frame; nothing else writes to it.
 */
export interface SceneLight {
  casters: Casters;
  sky: SkyState;
  /** the lamps' light on THINGS this frame, per group: the scene's gain,
   *  the hour's dimming and the flicker already folded in, so a consumer
   *  multiplies `lampAt`'s two numbers by these and is done */
  steady: number;
  flicker: number;
}

export function createCasters(): Casters {
  const f = (): Float32Array => new Float32Array(POOLS.lights);
  return {
    kx: 0, ky: 0, kStretch: 0, n: 0,
    x: f(), y: f(), h: f(), px: f(), py: f(), reach: f(), stretch: f(), cos: f(), sin: f(),
    flicker: new Uint8Array(POOLS.lights),
  };
}

/** The key alone: where it is in the sky decides which way and how far
 *  everything throws. Separate from the lamps because the key MOVES (the
 *  hour turns it) and the lamps never do. */
export function aimKey(elevation: number, azimuth: number, out: Casters): void {
  const el = elevation * DEG;
  const az = azimuth * DEG;
  // the horizontal unit vector from the scene TOWARD the light; a shadow goes
  // the other way
  out.kx = -Math.sin(az);
  out.ky = -Math.cos(az);
  out.kStretch = 1 / Math.max(0.05, Math.tan(el));
}

/** Read a dressed scene's real lamps out of it. */
export function casters(d: Dressing, flickerMode: number, out: Casters): void {
  out.n = 0;
  for (let g = 0; g < d.gn; g++) {
    if (d.glight[g] < 0) continue; // painted light casts nothing
    const i = out.n++;
    out.x[i] = d.gx[g];
    out.y[i] = d.gy[g];
    out.h[i] = d.gh[g];
    out.px[i] = d.gpx[g];
    out.py[i] = d.gpy[g];
    out.reach[i] = d.gr[g];
    out.stretch[i] = d.gstretch[g];
    out.cos[i] = Math.cos(d.gyaw[g]);
    out.sin[i] = Math.sin(d.gyaw[g]);
    out.flicker[i] = d.gmode[g] === flickerMode ? 1 : 0;
  }
}

/**
 * The shadow a thing `height` tall standing at (x, y) throws. Allocation-free:
 * it writes into `out`, because the horde calls it for every body every frame.
 *
 * Every caster pulls at once — the key by a fixed weight, each lamp by how
 * near it is — and the pulls are SUMMED rather than the strongest picked.
 * That is what stops a body midway between two lamps from snapping its
 * shadow from one side to the other; instead the two cancel, which is both
 * smooth and what actually happens. Walking into a pool of light therefore
 * turns a faint moonlit shadow into a hard one that swings round the lamp.
 */
export function shadowAt(c: Casters, x: number, y: number, height: number, out: Shadow): void {
  // the key: a fixed direction and a fixed stretch, at a fixed weight
  let wx = c.kx * SH.keyWeight;
  let wy = c.ky * SH.keyWeight;
  let len = c.kStretch * height * SH.keyWeight;
  let total = SH.keyWeight;
  for (let i = 0; i < c.n; i++) {
    const ox = x - c.x[i];
    const oy = y - c.y[i];
    const d = Math.hypot(ox, oy);
    if (d < 1e-4) continue; // directly under it: no direction to throw in
    const w = (SH.lampFalloff * SH.lampFalloff) / (SH.lampFalloff * SH.lampFalloff + d * d);
    wx += (ox / d) * w;
    wy += (oy / d) * w;
    // a lamp above the caster's head throws it d·H/(lampHeight − H); one at
    // or below head height would throw it to infinity, so the drop is floored
    len += (d * height) / Math.max(0.5, c.h[i] - height) * w;
    total += w;
  }
  const m = Math.hypot(wx, wy);
  if (m < 1e-4) {
    // every pull cancelled — the thing is between lights, so it keeps a mark
    // under it and no direction worth speaking of
    out.dx = 0;
    out.dy = -1;
    out.len = SH.minLength;
  } else {
    out.dx = wx / m;
    out.dy = wy / m;
    // the cancellation shortens it too: `m / total` is how much the pulls
    // agreed, so a thing lit from both sides throws a stub, not a spear
    //
    // The limit is PER UNIT OF HEIGHT (and only then the absolute ceiling),
    // because a flat clamp is a clamp on the one thing the shadow is saying:
    // see `set.shadow.maxPerHeight`.
    const cap = Math.min(SH.maxLength, SH.maxPerHeight * height);
    out.len = Math.min(cap, Math.max(SH.minLength, (len / total) * (m / total)));
  }
  out.alpha = SH.opacity * Math.min(1, total);
}

/**
 * How much of lamp `i` lands at (x, y). The offset is turned into the
 * lamp's own frame (the inverse of the dresser's `put` rotation) so the
 * pool can be longer along the lane than across it, and the hood is a soft
 * taper over `set.lamp.rim` of the reach.
 *
 * THE TAPER IS THE POOL'S SHAPE, not a trim on it — see `set.lamp.rim` for
 * the argument. The physical term barely falls inside a 3-unit hood slung
 * 4.2 up, so on its own it draws a plateau; every version of this that read
 * as a stain on the road was a version where the taper only touched the
 * rim.
 */
function lampFrom(c: Casters, i: number, x: number, y: number): number {
  const dx = x - c.px[i];
  const dy = y - c.py[i];
  const ax = dx * c.cos[i] + dy * c.sin[i];
  const az = (dx * c.sin[i] - dy * c.cos[i]) / c.stretch[i];
  const d2 = ax * ax + az * az;
  const reach = c.reach[i];
  if (d2 >= reach * reach) return 0;
  const h2 = c.h[i] * c.h[i];
  const k = h2 / (h2 + d2);
  return k * k * Math.sqrt(k) * smoothstep((reach - Math.sqrt(d2)) / (LAMP.rim * reach));
}

/** The lamp light at (x, y), by group. Allocation-free, for the horde. */
export function lampAt(c: Casters, x: number, y: number, out: Lamp): void {
  let s = 0;
  let f = 0;
  for (let i = 0; i < c.n; i++) {
    const k = lampFrom(c, i, x, y);
    if (c.flicker[i]) f += k;
    else s += k;
  }
  out.steady = s;
  out.flicker = f;
}

/**
 * The same question asked of every texel of the ground, into an RGBA byte
 * image the road multiplies itself by: R the steady lamps, G the flickering
 * ones, so one uniform a frame can stutter the second group without
 * touching the texture. `x0`/`y0` are the sim coordinates of texel (0, 0)
 * and the image runs +x across and +y up the lane; the shader turns a
 * world position back into this rectangle with two uniforms.
 *
 * Per board, not per frame: a lamp never moves. At eight texels a unit a
 * street is ~40k texels × four lamps, a few milliseconds where the dresser
 * is already spending a few.
 */
export function bakeLampMap(c: Casters, x0: number, y0: number, w: number, h: number, texelsPerUnit: number, out: Uint8Array): void {
  const step = 1 / texelsPerUnit;
  let p = 0;
  for (let row = 0; row < h; row++) {
    const y = y0 + (row + 0.5) * step;
    for (let col = 0; col < w; col++) {
      const x = x0 + (col + 0.5) * step;
      let s = 0;
      let f = 0;
      for (let i = 0; i < c.n; i++) {
        const k = lampFrom(c, i, x, y);
        if (c.flicker[i]) f += k;
        else s += k;
      }
      out[p++] = s >= 1 ? 255 : Math.round(s * 255);
      out[p++] = f >= 1 ? 255 : Math.round(f * 255);
      out[p++] = 0;
      out[p++] = 255;
    }
  }
}
