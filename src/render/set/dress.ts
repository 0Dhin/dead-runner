// THE DRESSER — turns a scene's rules into boxes on the ground. Imports no
// three, on purpose: placement is arithmetic, and keeping it headless is what
// lets `test/dress.test.ts` hold it to the lane rule without a GPU.
//
// Deterministic from (scene, seed), and from its OWN Prng: the sim's streams
// are replay state, and a set that borrowed one would change how a body
// decided to walk the moment a bin was added. Same board, same street, every
// time; two boards in one place, two different streets.
//
// Output is fixed-capacity typed arrays sized from CONFIG.pools. A scene that
// does not fit throws rather than drawing part of itself — the same policy as
// an encounter that exceeds the zombie pool.
//
// Cross-section of a lane, left side (mirrored on the right):
//
//   pavement  | kerb |  gutter (barricade line)  | lane
//   x < −gutter        −gutter … 0                 0 … W
//
// Everything at x < −gutter stands on the pavement (pavementHeight); the
// barricade stands on the road at height 0, flush to the lane's edge.

import { CONFIG, type DressRule, type PropKind, type SceneDef } from '../../config.ts';
import { Prng } from '../../sim/prng.ts';
import { PROPS, extent } from './props.ts';
import type { V3 } from '../body.ts';

const W = CONFIG.arena.w;
const POOLS = CONFIG.pools;
const TAU = Math.PI * 2;
/** the set runs from the apron below the paddle to the end of the corridor */
export const NEAR = -CONFIG.render.apron;
export const FAR = CONFIG.arena.h + CONFIG.render.corridor;

export const GLOW_STEADY = 0;
export const GLOW_BLINK = 1;
export const GLOW_FLICKER = 2;
export const GLOW_FIRE = 3;

// ── shadows ──────────────────────────────────────────────────────────────
// One model, two users: the dresser bakes the props' shadows once when a
// board is dressed, and view.ts re-aims the horde's every frame. It lives
// here because it is arithmetic and this file imports no three, which is what
// lets `test/dress.test.ts` hold it to its bounds without a GPU.
//
// Every caster pulls on the shadow at once — the key by a fixed weight, each
// lamp by how near it is — and the pulls are SUMMED rather than the strongest
// picked. That is what stops a body midway between two lamps from snapping
// its shadow from one side to the other; instead the two cancel, which is
// both smooth and what actually happens. Walking into a pool of light
// therefore turns a faint moonlit shadow into a hard one that swings round
// the lamp, and that is most of the effect.

const SH = CONFIG.set.shadow;

/** The lights of a scene that throw one, in the form the maths wants. */
export interface Casters {
  /** the key's shadow direction (unit, sim space) and length per unit of height */
  kx: number;
  ky: number;
  kStretch: number;
  /** the lamps that were granted a real light: where they are and how high */
  n: number;
  x: Float32Array;
  y: Float32Array;
  h: Float32Array;
}

/** …and what one comes out as: a direction, a length and a darkness. */
export interface Shadow {
  dx: number;
  dy: number;
  len: number;
  alpha: number;
}

export function createCasters(): Casters {
  return { kx: 0, ky: 0, kStretch: 0, n: 0, x: new Float32Array(POOLS.lights), y: new Float32Array(POOLS.lights), h: new Float32Array(POOLS.lights) };
}

/** Read a dressed scene's shadow-throwing lights out of it. */
export function casters(scene: SceneDef, d: Dressing, out: Casters): void {
  const el = scene.key.elevation * Math.PI / 180;
  const az = scene.key.azimuth * Math.PI / 180;
  // the horizontal unit vector from the scene TOWARD the light; a shadow goes
  // the other way
  out.kx = -Math.sin(az);
  out.ky = -Math.cos(az);
  out.kStretch = 1 / Math.max(0.05, Math.tan(el));
  out.n = 0;
  for (let g = 0; g < d.gn; g++) {
    if (d.glight[g] < 0) continue; // painted light casts nothing
    out.x[out.n] = d.gx[g];
    out.y[out.n] = d.gy[g];
    out.h[out.n] = d.gh[g];
    out.n++;
  }
}

/**
 * The shadow a thing `height` tall standing at (x, y) throws. Allocation-free:
 * it writes into `out`, because the horde calls it for every body every frame.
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
    out.len = Math.min(SH.maxLength, Math.max(SH.minLength, (len / total) * (m / total)));
  }
  out.alpha = SH.opacity * Math.min(1, total);
}

/** Everything a scene swap writes into the meshes. Positions are sim x /
 *  height / sim y; `scenery.ts` does the one conversion to world. */
export interface Dressing {
  /** boxes: cel-lit and glowing together, `lit` says which */
  n: number;
  nLit: number;
  x: Float32Array;
  h: Float32Array;
  y: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
  yaw: Float32Array;
  color: Uint32Array;
  lit: Uint8Array;
  /** soft dark ground marks — the cast shadow under everything that stands,
   *  and the stains: centre, height, half-sizes, angle, and darkness */
  dn: number;
  dx: Float32Array;
  dy: Float32Array;
  dh: Float32Array;
  dsx: Float32Array;
  dsz: Float32Array;
  dangle: Float32Array;
  da: Float32Array;
  /** light: where the source is, where its pool lands, its mode, and which of
   *  the few real lights it was granted (−1: none, a pool only) */
  gn: number;
  gx: Float32Array;
  gy: Float32Array;
  gh: Float32Array;
  gpx: Float32Array;
  gpy: Float32Array;
  gr: Float32Array;
  /** …and how far the halo at the source reaches (0: none) */
  ghalo: Float32Array;
  gcolor: Uint32Array;
  gmode: Uint8Array;
  glight: Int8Array;
  /** its own lens in the lit mesh and that lens's colour, so a blink or a
   *  stutter shows in the lamp as well as on the ground (−1: no lens) */
  glens: Int16Array;
  glensColor: Uint32Array;
  /** seeds the set's own moving parts (litter, haze), so they start the same too */
  fxSeed: number;
}

export function createDressing(): Dressing {
  const nb = POOLS.props + POOLS.lit;
  const f = (n: number): Float32Array => new Float32Array(n);
  return {
    n: 0, nLit: 0,
    x: f(nb), h: f(nb), y: f(nb), sx: f(nb), sy: f(nb), sz: f(nb), yaw: f(nb),
    color: new Uint32Array(nb), lit: new Uint8Array(nb),
    dn: 0, dx: f(POOLS.decals), dy: f(POOLS.decals), dh: f(POOLS.decals), dsx: f(POOLS.decals), dsz: f(POOLS.decals), dangle: f(POOLS.decals), da: f(POOLS.decals),
    gn: 0, gx: f(POOLS.practicals), gy: f(POOLS.practicals), gh: f(POOLS.practicals), gpx: f(POOLS.practicals), gpy: f(POOLS.practicals),
    gr: f(POOLS.practicals), ghalo: f(POOLS.practicals), gcolor: new Uint32Array(POOLS.practicals), gmode: new Uint8Array(POOLS.practicals), glight: new Int8Array(POOLS.practicals),
    glens: new Int16Array(POOLS.practicals), glensColor: new Uint32Array(POOLS.practicals),
    fxSeed: 0,
  };
}

// ── footprints, so the scatter and line rules keep things apart ──────────
// Only things that STAND take one: a marking on the road is not in anyone's
// way, and the kerb (`noFoot`) is everywhere and is what furniture stands on.
const FOOT_CAP = 256;
const feet = { n: 0, x: new Float32Array(FOOT_CAP), y: new Float32Array(FOOT_CAP), r: new Float32Array(FOOT_CAP) };

function addFoot(x: number, y: number, r: number): void {
  if (feet.n >= FOOT_CAP) return; // past this many, the scatter simply gets less careful
  feet.x[feet.n] = x;
  feet.y[feet.n] = y;
  feet.r[feet.n] = r;
  feet.n++;
}

/** a disc against the placed feet — the scatter rule's test */
function discBlocked(x: number, y: number, r: number): boolean {
  for (let i = 0; i < feet.n; i++) {
    const d = feet.r[i] + r;
    const dx = feet.x[i] - x;
    const dy = feet.y[i] - y;
    if (dx * dx + dy * dy < d * d) return true;
  }
  return false;
}

/** …and a rectangle, which is what the line rule lays */
function rectBlocked(x0: number, x1: number, y0: number, y1: number): boolean {
  for (let i = 0; i < feet.n; i++) {
    const dx = Math.max(x0, Math.min(x1, feet.x[i])) - feet.x[i];
    const dy = Math.max(y0, Math.min(y1, feet.y[i])) - feet.y[i];
    if (dx * dx + dy * dy < feet.r[i] * feet.r[i]) return true;
  }
  return false;
}

let lightsUsed = 0;
let sceneName = '';

/** what has been stood up so far, waiting for the lights to be counted */
const STAND_CAP = 128;
const stand = {
  n: 0,
  x: new Float32Array(STAND_CAP), y: new Float32Array(STAND_CAP), h: new Float32Array(STAND_CAP),
  top: new Float32Array(STAND_CAP), ex: new Float32Array(STAND_CAP), ey: new Float32Array(STAND_CAP),
};
const scratch: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };
const cast: Casters = createCasters();

const lift = (c: number, k: number): number => {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return (Math.round(r + (255 - r) * k) << 16) | (Math.round(g + (255 - g) * k) << 8) | Math.round(b + (255 - b) * k);
};

const pick = <T>(list: readonly T[], r: Prng): T => list[Math.floor(r.next() * list.length)];

/** a rule's stretch of lane: what it says, or the whole set */
const span = (rule: { from?: number; to?: number }): [number, number] => [rule.from ?? NEAR, rule.to ?? FAR];

const onPavement = (scene: SceneDef, x: number): boolean => x < -scene.ground.gutter || x > W + scene.ground.gutter;

/** the extent of a prop on the ground once it is turned by `yaw` */
function turned(kind: PropKind, yaw: number, ground: boolean): { ex: number; ey: number } {
  const e = extent(kind, ground);
  const c = Math.abs(Math.cos(yaw));
  const s = Math.abs(Math.sin(yaw));
  return { ex: e.hx * c + e.hz * s, ey: e.hx * s + e.hz * c };
}

function pushBox(out: Dressing, x: number, h: number, y: number, size: V3, yaw: number, color: number, lit: boolean): void {
  if (lit) {
    if (out.nLit >= POOLS.lit) throw new Error(`scene '${sceneName}' needs more than ${POOLS.lit} lit boxes (pools.lit)`);
    out.nLit++;
  } else if (out.n - out.nLit >= POOLS.props) {
    throw new Error(`scene '${sceneName}' needs more than ${POOLS.props} prop boxes (pools.props)`);
  }
  const i = out.n++;
  out.x[i] = x;
  out.h[i] = h;
  out.y[i] = y;
  out.sx[i] = size[0];
  out.sy[i] = size[1];
  out.sz[i] = size[2];
  out.yaw[i] = yaw;
  out.color[i] = color;
  out.lit[i] = lit ? 1 : 0;
}

/** Record a light: where it is, where it lands, how it behaves. The one
 *  place a glow enters a dressing, so a prop's and the backlight's are the
 *  same kind of thing downstream. */
function pushGlow(
  out: Dressing, x: number, y: number, h: number, px: number, py: number,
  radius: number, halo: number, color: number, mode: number, light: boolean, lens: number, lensColor: number,
): void {
  if (out.gn >= POOLS.practicals) throw new Error(`scene '${sceneName}' needs more than ${POOLS.practicals} light pools (pools.practicals)`);
  const i = out.gn++;
  out.gx[i] = x;
  out.gy[i] = y;
  out.gh[i] = h;
  out.gpx[i] = px;
  out.gpy[i] = py;
  out.gr[i] = radius;
  out.ghalo[i] = halo;
  out.gcolor[i] = color;
  out.gmode[i] = mode;
  out.glight[i] = light && lightsUsed < POOLS.lights ? lightsUsed++ : -1;
  out.glens[i] = lens;
  out.glensColor[i] = lensColor;
}

function pushDecal(out: Dressing, x: number, y: number, h: number, sx: number, sz: number, angle: number, alpha: number): void {
  if (out.dn >= POOLS.decals) throw new Error(`scene '${sceneName}' needs more than ${POOLS.decals} ground decals (pools.decals)`);
  const k = out.dn++;
  out.dx[k] = x;
  out.dy[k] = y;
  out.dh[k] = h;
  out.dsx[k] = sx;
  out.dsz[k] = sz;
  out.dangle[k] = angle;
  out.da[k] = alpha;
}

/**
 * Lay one shadow on the ground: a quad anchored at the caster's feet and
 * stretched away along the light. Its long axis is the decal's local +x, so
 * the angle is just the direction's — sim +y is world −z, which the renderer
 * undoes once when it writes the matrix.
 */
export function layShadow(out: Dressing, x: number, y: number, h: number, ex: number, ey: number, sh: Shadow): void {
  const half = (sh.len + Math.hypot(ex, ey)) / 2;
  pushDecal(out, x + sh.dx * (half - 0.05), y + sh.dy * (half - 0.05), h,
    half + SH.spread, Math.max(ex, ey) + SH.spread, Math.atan2(sh.dy, sh.dx), sh.alpha);
}

/**
 * Stand one prop at (x, y) with a yaw. Boxes rotate about the prop's origin
 * with three's own Y-rotation convention (x' = x·c + z·s, z' = −x·s + z·c),
 * so the set can hand the same yaw straight to an instance. Prop +z is world
 * +z is sim −y, hence the sign on y.
 *
 * Everything that stands is remembered so `dress` can throw its shadow once
 * every light in the scene is placed — which is why it is a second pass and
 * not done here: a prop laid before the lamps would otherwise be lit by a
 * street that did not exist yet.
 */
function put(
  scene: SceneDef, out: Dressing, r: Prng, kind: PropKind, x: number, y: number, yaw: number,
  paint = -1, light = false, flicker = false, hOverride = -1, foot = true,
): void {
  const def = PROPS[kind];
  const h = hOverride >= 0 ? hOverride : onPavement(scene, x) ? scene.ground.pavementHeight : 0;
  if (paint < 0) paint = def.paints ? pick(def.paints, r) : 0x808080;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const litBefore = out.nLit;
  let lensColor = 0;
  let top = 0;
  for (const b of def.boxes) {
    const lit = typeof b.color === 'object';
    const color = typeof b.color === 'number' ? b.color : b.color === 'paint' ? paint : b.color.lit;
    if (lit && out.nLit === litBefore) lensColor = color;
    pushBox(out, x + b.at[0] * c + b.at[2] * s, h + b.at[1], y + b.at[0] * s - b.at[2] * c, b.size, yaw + (b.yaw ?? 0), color, lit);
    top = Math.max(top, b.at[1] + b.size[1] / 2);
  }
  if (def.glow) {
    const g = def.glow;
    pushGlow(
      out, x + g.at[0] * c + g.at[2] * s, y + g.at[0] * s - g.at[2] * c, h + g.at[1],
      x + g.pool[0] * c + g.pool[2] * s, y + g.pool[0] * s - g.pool[2] * c,
      g.poolRadius, g.haloRadius, g.color,
      flicker ? GLOW_FLICKER : g.mode === 'blink' ? GLOW_BLINK : GLOW_STEADY,
      light, out.nLit > litBefore ? litBefore : -1, lensColor,
    );
  }
  // a marking has no footprint and casts no shadow; nor does a roof prop,
  // which is not on the ground the camera can see under
  if (hOverride >= 0 || def.noFoot || def.flat) return;
  const { ex, ey } = turned(kind, yaw, true);
  if (foot) addFoot(x, y, Math.hypot(ex, ey));
  if (stand.n < STAND_CAP) {
    stand.x[stand.n] = x;
    stand.y[stand.n] = y;
    stand.h[stand.n] = h;
    stand.top[stand.n] = top;
    stand.ex[stand.n] = ex;
    stand.ey[stand.n] = ey;
    stand.n++;
  }
}

/**
 * The barricade: pieces laid end to end along the lane's edge, each placed at
 * its own half-width so its inner face IS the edge. Both sides, near end to
 * far. A piece that would stand through something already placed (a lamp)
 * falls back to the first kind in the list; if that is blocked too the line
 * steps past and leaves a gap. Only pieces wider than the gutter (a car across
 * the kerb) leave a footprint for the pavement scatter to avoid — a barrier's
 * would only fence off the pavement behind it.
 */
function line(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'line' }>, r: Prng): void {
  const [from, to] = span(rule);
  for (const right of [false, true]) {
    let y = from;
    while (y < to - 0.5) {
      let kind = pick(rule.kinds, r);
      let e = extent(kind);
      const blocked = (): boolean => {
        const len = PROPS[kind].span;
        if (len === undefined) throw new Error(`scene '${sceneName}': '${kind}' has no span and cannot be laid in a line`);
        return right ? rectBlocked(W, W + 2 * e.hx, y, y + len) : rectBlocked(-2 * e.hx, 0, y, y + len);
      };
      if (blocked()) {
        kind = rule.kinds[0];
        e = extent(kind);
        if (blocked()) { y += 0.5; continue; }
      }
      const len = PROPS[kind].span as number;
      if (y + len > to + 0.6) break;
      const flip = PROPS[kind].along && r.next() < 0.5;
      put(scene, out, r, kind, right ? W + e.hx : -e.hx, y + len / 2, (right ? Math.PI : 0) + (flip ? Math.PI : 0),
        -1, false, false, -1, 2 * e.hx > scene.ground.gutter);
      y += len + r.range(rule.gap[0], rule.gap[1]);
    }
  }
}

/** Furniture on the pavement bands either side: `band` is distance out from
 *  the pavement's inner edge, and a piece is rejected where it would stand
 *  through something already placed. */
function scatter(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'scatter' }>, r: Prng): void {
  const G = scene.ground;
  const [from, to] = span(rule);
  for (let k = 0; k < rule.count; k++) {
    const kind = pick(rule.kinds, r);
    const paint = rule.paints ? pick(rule.paints, r) : -1;
    for (let attempt = 0; attempt < 12; attempt++) {
      // parked things line up with the lane; dropped things lie any way
      const yaw = PROPS[kind].along ? (r.next() < 0.5 ? 0 : Math.PI) + (r.next() - 0.5) * 0.5 : r.next() * TAU;
      const { ex, ey } = turned(kind, yaw, true);
      // the prop's own reach back toward the kerb is the floor on the band,
      // the building fronts the ceiling
      const lo = Math.max(rule.band[0], ex + 0.05);
      const hi = Math.min(rule.band[1], G.pavementWidth - ex);
      if (hi <= lo) break;
      const d = G.gutter + r.range(lo, hi);
      const x = r.next() < 0.5 ? -d : W + d;
      const y = r.range(from + ey, to - ey);
      if (discBlocked(x, y, Math.hypot(ex, ey))) continue;
      put(scene, out, r, kind, x, y, yaw, paint);
      break;
    }
  }
}

/**
 * Low fronts behind the pavement, both sides, near end to far. Under the
 * pitched orthographic camera only a building's ROOF and the face toward the
 * paddle can be seen, and that face only where the segment in front is
 * shorter — so windows go on that face and only above the previous height,
 * which keeps the box count to what the camera can actually show.
 */
function facade(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'facade' }>, r: Prng): void {
  const [from, to] = span(rule);
  for (const right of [false, true]) {
    const front = right ? W + rule.setback : -rule.setback;
    const cx = right ? front + rule.depth / 2 : front - rule.depth / 2;
    let y = from;
    let prevH = 0;
    while (y < to - 0.5) {
      let w = r.range(rule.width[0], rule.width[1]);
      if (to - (y + w) < rule.width[0]) w = to - y; // the last one runs to the end
      const hgt = r.range(rule.height[0], rule.height[1]);
      const paint = pick(rule.paints, r);
      pushBox(out, cx, hgt / 2, y + w / 2, [rule.depth, hgt, w], 0, paint, false);
      pushBox(out, cx, hgt + 0.11, y + w / 2, [rule.depth + 0.12, 0.22, w + 0.04], 0, lift(paint, 0.12), false);
      const x0 = right ? front + 0.7 : front - 0.7;
      const step = right ? 1.15 : -1.15;
      for (let row = 1.6; row + 0.45 < hgt; row += 1.35) {
        if (row - 0.4 < prevH - 0.1) continue;
        for (let col = 0; col < 6; col++) {
          const wx = x0 + col * step;
          if (Math.abs(wx - front) > rule.depth - 0.6) break;
          const lit = r.next() < rule.litChance;
          pushBox(out, wx, row, y - 0.03, [0.55, 0.75, 0.05], 0, lit ? 0x8a5a24 : 0x0e1216, lit);
        }
      }
      if (w > 2.4 && r.next() < 0.4) {
        put(scene, out, r, 'rooftop', cx + r.range(-rule.depth / 2 + 1.2, rule.depth / 2 - 1.2), y + r.range(1, w - 1), r.next() * TAU, -1, false, false, hgt);
      }
      prevH = hgt;
      y += w;
    }
  }
}

/** dark blotches, most of them in the lane where the traffic was */
function stains(scene: SceneDef, out: Dressing, r: Prng): void {
  const { count, size, opacity } = scene.stains;
  const G = scene.ground;
  for (let i = 0; i < count; i++) {
    const inLane = r.next() < 0.6;
    const out0 = G.gutter + 0.4;
    const out1 = G.gutter + G.pavementWidth - 0.6;
    const x = inLane ? r.range(0.4, W - 0.4) : r.next() < 0.5 ? -r.range(out0, out1) : W + r.range(out0, out1);
    const s = r.range(size[0], size[1]);
    pushDecal(out, x, r.range(NEAR + 1, FAR - 1), (inLane ? 0 : G.pavementHeight) + 0.003, s * r.range(1, 1.9), s, r.next() * Math.PI, opacity * r.range(0.6, 1));
  }
}

export function dress(scene: SceneDef, seed: number, out: Dressing): void {
  // decorrelated from the sim's own (run seed + encounter seed) stream out of
  // tidiness, not necessity: it is a different generator either way
  const r = new Prng((Math.imul(seed, 0x85ebca6b) ^ 0x2545f491) >>> 0);
  out.n = out.nLit = out.dn = out.gn = 0;
  feet.n = 0;
  stand.n = 0;
  lightsUsed = 0;
  sceneName = scene.name;
  for (const rule of scene.dress) {
    switch (rule.rule) {
      case 'place':
        put(scene, out, r, rule.kind, rule.x, rule.y, rule.yaw ?? 0, rule.paint ?? -1, !!rule.light, !!rule.flicker);
        break;
      case 'repeat': {
        const [from, to] = span(rule);
        let i = 0;
        for (let y = from; y <= to + 1e-6; y += rule.every, i++) {
          const right = !!rule.mirror && (i & 1) === 1;
          put(scene, out, r, rule.kind, right ? W - rule.x : rule.x, y, (rule.yaw ?? 0) + (right ? Math.PI : 0), -1,
            rule.lights?.includes(i) ?? false, rule.flicker?.includes(i) ?? false);
        }
        break;
      }
      case 'line':
        line(scene, out, rule, r);
        break;
      case 'scatter':
        scatter(scene, out, rule, r);
        break;
      case 'facade':
        facade(scene, out, rule, r);
        break;
      default:
        break;
    }
  }
  // Something burning past the end of the street, if the scene has one. It
  // gets no REAL light and casts nothing: the fog already has the bodies up
  // there at black, so what it buys is the silhouette, not the lighting, and
  // the lamp at the top of the corridor is the warm source that close.
  const b = scene.backlight;
  if (b) pushGlow(out, W / 2, b.y, b.height, W / 2, b.y, b.radius, b.halo, b.color, GLOW_FIRE, false, -1, 0);

  // Now that every lamp is up, throw the shadow of everything standing. The
  // props never move and neither do the lamps, so this is the whole cost of
  // them: computed once a board, drawn as decals thereafter.
  casters(scene, out, cast);
  for (let i = 0; i < stand.n; i++) {
    shadowAt(cast, stand.x[i], stand.y[i], stand.top[i], scratch);
    layShadow(out, stand.x[i], stand.y[i], stand.h[i] + 0.003, stand.ex[i], stand.ey[i], scratch);
  }
  stains(scene, out, r);
  out.fxSeed = (r.next() * 4294967296) >>> 0;
}
