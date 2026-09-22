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
// itself by. None of them is a GPU light: a point light in three's forward
// path is paid per fragment on every lit surface in the frame, where a lamp
// here costs a texel and a float. The scene has no point light at all since
// 2026-09-22: the breach line's was the last, and it lights the road through
// `render/groundlight.ts` now, as every light on the ground does.
//
// THE KEY IS NOT IN THIS FILE. It has a real shadow map (`render.keyShadow`),
// so everything here is about the LAMPS and only the lamps — which is also
// the answer to why the map is affordable for one light and not for eight.
// A sprite shadow is therefore a lamp's shadow, and it FADES OUT WITH THE
// LAMPS: `shadowAt` takes the hour's `lamps` gain, and at nine in the
// morning it returns nothing to draw. Missing that gain is what put two
// shadows under every body by day — the real one from the map, and a sprite
// thrown by lamps that were switched off.
//
// Two falloffs, on purpose. A shadow's PULL is a half-distance curve
// (`shadow.lampFalloff`) because that is about direction and has to stay
// smooth far past where the light has gone. A lamp's LIGHT is a SKIRT and a
// CORE (`set.lamp.skirt`, `set.lamp.core`): a soft wide skirt to the hood's
// edge and a tight bright core under the head, the second in a colour of
// its own. The physical term was tried and is the wrong half of the curve
// here — a cobra head 4.2 up barely falls across a 3-unit hood — so it drew
// a plateau, and a plateau with a soft edge is a stain.
//
// AND LIGHT HAS A DIRECTION (2026-09-16). What lands on a thing is a float
// AND where it comes from — the lamps' heads, weighted by how much each
// lands here — so the cel material can shade the lamp term by the face:
// the kerb side of a barricade and the lamp side of a walker light up and
// the far side keeps the shade floor. The same for the balls' light
// (`glowAt`). Sim axes throughout: x across, y up the lane, h up.

import { CONFIG } from '../../config.ts';
import type { Dressing } from './dress.ts';
import type { SkyState } from '../sky.ts';
import { clamp } from '../../math.ts';

const SH = CONFIG.set.shadow;
const LAMP = CONFIG.set.lamp;
const POOLS = CONFIG.pools;

/** The lights of a scene that throw one, in the form the maths wants. */
export interface Casters {
  /** the lamps that were granted a real light: where their light LANDS —
   *  the pool's centre, a unit into the lane from the head for a lamp
   *  (`PropGlow.pool`) — and how high. Shadows are thrown from here and
   *  faces are lit from here, so the pool, the shadows and the lit sides
   *  of things agree with each other and with the picture … */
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
 *  ones', each normalised so that directly under one lamp is 1 — and the
 *  direction it comes FROM, unit length, straight up where no lamp reaches */
export interface Lamp {
  steady: number;
  flicker: number;
  dx: number;
  dy: number;
  dh: number;
}

/**
 * THE MOVING LIGHTS — the balls in play this frame — asked the lamps' own
 * question: how much of each lands on a thing at (x, y). A lamp is a texel
 * and a float; a ball is a colour and a reach, rewritten every frame by the
 * ball rig (`render/ball.ts`) and read by every body and the bearer through
 * `glowAt`, the way `lampAt` is. Sim coordinates, like everything here.
 */
export interface Glows {
  n: number;
  x: Float32Array;
  y: Float32Array;
  /** how high the light is: on the road, or in the bearer's hand */
  h: Float32Array;
  reach: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

/** what a moving light comes out as: a colour, linear, to add as emission,
 *  and the direction it comes from, unit length, up where nothing does */
export interface Glow {
  r: number;
  g: number;
  b: number;
  dx: number;
  dy: number;
  dh: number;
}

/**
 * Everything the horde needs to know about the light it is standing in,
 * owned by the scenery and handed to the view once per board. The scenery
 * mutates it every frame; nothing else writes to it — except `glows`,
 * which the ball rig fills, because the balls are the view's.
 */
export interface SceneLight {
  casters: Casters;
  sky: SkyState;
  /** the lamps' light on THINGS this frame, per group: the scene's gain,
   *  the hour's dimming and the flicker already folded in, so a consumer
   *  multiplies `lampAt`'s two numbers by these and is done */
  steady: number;
  flicker: number;
  /** the balls' light on things this frame */
  glows: Glows;
}

export function createGlows(): Glows {
  // every ball, and a shield that is a light (`PaddleDef.glow`, the Beacon)
  const f = (): Float32Array => new Float32Array(CONFIG.ball.maxBalls + 1);
  return { n: 0, x: f(), y: f(), h: f(), reach: f(), r: f(), g: f(), b: f() };
}

/** The balls' light at (x, y), on a thing whose middle is `height` up.
 *  Allocation-free, for the horde: a squared falloff to the reach, summed
 *  over every ball, in the ball's own colour, from the balls' direction. */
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

/** a direction, normalised — or straight up when nothing pulled */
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

/** Read a dressed scene's real lamps out of it; `flickers` says which
 *  glow modes join the lightmap's FLICKERING group (a dying lamp's
 *  stutter, or a fire's breath — the scene says which the group does) */
export function casters(d: Dressing, flickers: (mode: number) => boolean, out: Casters): void {
  out.n = 0;
  for (let g = 0; g < d.gn; g++) {
    if (d.glight[g] < 0) continue; // painted light casts nothing
    const i = out.n++;
    // the light stands over its pool, not over its post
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

/** No light is telling it anything: it keeps a mark under it and no
 *  direction worth speaking of. Two callers, one reason. */
function unlit(out: Shadow): void {
  out.dx = 0;
  out.dy = -1;
  out.len = SH.minLength;
}

/**
 * The shadow a thing `height` tall standing at (x, y) throws under the LAMPS,
 * with `gain` being how far on they are this hour (`SkyDef.lamps`, 0..1).
 * Allocation-free: it writes into `out`, because the horde calls it for every
 * body every frame.
 *
 * Every lamp pulls at once, by how near it is, and the pulls are SUMMED
 * rather than the strongest picked. That is what stops a body midway between
 * two lamps from snapping its shadow from one side to the other; instead the
 * two cancel, which is both smooth and what actually happens. Walking into a
 * pool of light therefore turns a faint shadow into a hard one that swings
 * round the lamp.
 *
 * `gain` scales the DARKNESS and nothing else — a single number over every
 * lamp cancels out of the direction when the pulls are normalised, so there
 * is nothing else for it to change. At 0 there is no work to do at all.
 */
export function shadowAt(c: Casters, x: number, y: number, height: number, gain: number, out: Shadow): void {
  if (gain <= 0) {
    // the lamps are out: the key's own shadow is a depth map and this has
    // nothing left to say. Every daylight board takes this branch.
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
    // a lamp above the caster's head throws it d·H/(lampHeight − H); one at
    // or below head height would throw it to infinity, so the drop is floored
    len += (d * height) / Math.max(0.5, c.h[i] - height) * w;
    total += w;
  }
  const m = Math.sqrt(wx * wx + wy * wy);
  if (m < 1e-4) {
    // every pull cancelled, or there are no lamps at all
    unlit(out);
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
    out.len = clamp((len / total) * (m / total), SH.minLength, cap);
  }
  out.alpha = SH.opacity * Math.min(1, total) * gain;
}

/** the two terms of one lamp's pool at a point, written by `poolAt` */
const pool = { skirt: 0, core: 0 };

/**
 * THE POOL'S SHAPE — what lamp `i` lands at (x, y), as its SKIRT and its
 * CORE (`set.lamp`). The offset is turned into the lamp's own frame (the
 * inverse of the dresser's `put` rotation) so a pool may still be longer
 * along the lane than across, though the street lamp's is round now. The
 * skirt is `(1 − d/reach)^skirt`: 1 under the head and falling from the
 * first step out, gone at the hood, level nowhere — a dome was tried and
 * photographed as discs, because level near the head is a plateau whatever
 * the edge does. The core is a gaussian of `core.radius` on top, which is
 * what the skirt alone never had — a bright centre the eye reads as a
 * source.
 */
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

/** …and what lands on a THING there: the two as one number, normalised so
 *  that directly under the head is 1 (`core.things` is the core's weight) */
function lampFrom(c: Casters, i: number, x: number, y: number): number {
  poolAt(c, i, x, y);
  return (pool.skirt + pool.core * LAMP.core.things) / (1 + LAMP.core.things);
}

/** The lamp light at (x, y), by group, and the direction it comes from —
 *  each lamp's HEAD pulling by how much of it lands here, so a thing between
 *  two lamps is lit from between them. Allocation-free, for the horde. */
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

/**
 * The same question asked of every texel of the ground, into an RGBA byte
 * image the road multiplies itself by: the SKIRT in R (steady lamps) and G
 * (the flickering ones), the CORE in B and A the same way — so one uniform
 * a frame can stutter the second group without touching the texture, and
 * the core takes a colour of its own. `x0`/`y0` are the sim coordinates of texel (0, 0)
 * and the image runs +x across and +y up the lane; the shader turns a
 * world position back into this rectangle with two uniforms.
 *
 * Per board, not per frame: a lamp never moves. EACH LAMP WALKS ONLY ITS
 * OWN TEXELS (2026-09-22): it asked every lamp of every texel — the whole
 * ground, eight texels a unit, times every lamp — when a pool reaches a
 * couple of units, and it was the largest piece of the frame that opens a
 * board, measured on a throttled CPU. Now each lamp sums into the texels of
 * its own reach's box, in lamp order, so every texel adds the same numbers
 * in the same order as before and the bytes are the same bytes.
 */
const byte = (v: number): number => (v >= 1 ? 255 : Math.round(v * 255));
/** the four channels' sums before they are bytes, kept between boards */
let bakeSum = new Float64Array(0);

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
    // the skirt in R (steady) or G (flickering), the core in B or A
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
