// The dresser: a scene's rules turned into boxes on the ground. Imports no
// three, so `test/dress.test.ts` can hold it to the lane rule headless.
// Deterministic from (scene, seed) on its own Prng: borrowing a sim stream
// would change the horde's decisions whenever a bin was added. Output is
// fixed-capacity arrays sized from CONFIG.pools; a scene that does not fit
// throws rather than drawing part of itself. See docs/systems/render-set.md.
//
// Cross-section of a lane, left side (mirrored on the right):
//
//   pavement  | kerb |  gutter (barricade line)  | lane
//   x < −gutter        −gutter … 0                 0 … W

import { CONFIG, type DressRule, type FinishKind, type LaneBarDef, type LaneBlockDef, type PropKind, type SceneDef, type Tilt, type WallGapDef } from '../../config.ts';
import { type Quat, clamp, mixHex, qAxisAngle, qMul, qRotate, scaleHex } from '../../math.ts';
import { Prng } from '../../sim/prng.ts';
import { PROPS, type PropBox, type PropDef, extent } from './props.ts';
import { type Casters, type Lamp, type Shadow, casters, createCasters, lampAt, shadowAt } from './light.ts';
import type { V3 } from '../body.ts';

const W = CONFIG.arena.w;
const POOLS = CONFIG.pools;
const TAU = Math.PI * 2;
/** the set runs from the apron below the paddle to the end of the corridor */
export const NEAR = -CONFIG.render.apron;
export const FAR = CONFIG.arena.h + CONFIG.render.corridor;

export const GLOW_STEADY = 0;
const GLOW_BLINK = 1;
export const GLOW_FLICKER = 2;
export const GLOW_FIRE = 3;
/** the modes in the lightmap's flickering group; whether it stutters or
 *  breathes is the scene's (`lamp.fire`) */
export const FLICKERS = (mode: number): boolean => mode === GLOW_FLICKER || mode === GLOW_FIRE;

// ── light ────────────────────────────────────────────────────────────────
// The maths is `light.ts`. Shadows are a second pass after every rule, or a
// prop laid before the lamps would be lit by a street that is not there yet.

const SH = CONFIG.set.shadow;

/** everything a scene swap writes into the meshes. Positions are sim x /
 *  height / sim y; `scenery.ts` converts to world once. */
export interface Dressing {
  /** boxes of all four meshes together; `lit`, `round` and `bark` say which */
  n: number;
  nLit: number;
  nRound: number;
  nBark: number;
  /** boxes from here on are the board's hazards, the one exception to
   *  nothing dressed standing in the lane (the tests read it) */
  hazardFrom: number;
  x: Float32Array;
  h: Float32Array;
  y: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
  qx: Float32Array;
  qy: Float32Array;
  qz: Float32Array;
  qw: Float32Array;
  flap: Float32Array;
  phase: Float32Array;
  color: Uint32Array;
  lit: Uint8Array;
  round: Uint8Array;
  bark: Uint8Array;
  /** each box's shape (`shapebox.ts`): taper across x and z, the bevel in
   *  units, and how its faces shade (`FinishDef.surface`) */
  tx: Float32Array;
  tz: Float32Array;
  bevel: Float32Array;
  surface: Uint8Array;
  /** a limb's two ends, +y's then −y's, a quaternion each as the shader reads
   *  them: negated where welded, the identity where square */
  weld: Float32Array;
  /** lamp light on each box by group, and its direction: sampled once, since
   *  neither box nor lamp moves */
  lampS: Float32Array;
  lampF: Float32Array;
  lampDx: Float32Array;
  lampDy: Float32Array;
  lampDh: Float32Array;
  /** a leaf box's crown, blend and sway; `leafK` 0 is not a leaf (`cel.ts`) */
  crownX: Float32Array;
  crownH: Float32Array;
  crownY: Float32Array;
  crownA: Float32Array;
  leafK: Float32Array;
  leafPhase: Float32Array;
  leafAmp: Float32Array;
  /** ground decals, shadows first then stains */
  dn: number;
  dx: Float32Array;
  dy: Float32Array;
  dh: Float32Array;
  dsx: Float32Array;
  dsz: Float32Array;
  dangle: Float32Array;
  da: Float32Array;
  /** lights; `glight` is the real-lamp slot granted (−1: painted) */
  gn: number;
  gx: Float32Array;
  gy: Float32Array;
  gh: Float32Array;
  gpx: Float32Array;
  gpy: Float32Array;
  gr: Float32Array;
  gstretch: Float32Array;
  gyaw: Float32Array;
  ghalo: Float32Array;
  gcolor: Uint32Array;
  gmode: Uint8Array;
  glight: Int8Array;
  /** its lens in the lit mesh (−1: none), so a blink shows in the lamp too */
  glens: Int16Array;
  glensColor: Uint32Array;
  fxSeed: number;
  /** everything that throws a shadow, kept so `throwShadows` can re-run when
   *  the lamps dim; the shadows are the first `stand.n` decals, in order */
  stand: { n: number; x: Float32Array; y: Float32Array; h: Float32Array; top: Float32Array; ex: Float32Array; ey: Float32Array };
  /** props that answer the ball (`react.ts`): a `react`, the barricade line,
   *  or a hazard. Boxes are [from, to); `side` 0 left, 1 right, −1 not the
   *  line; `hz` indexes the blocks then the bars (−1: the scene's own) */
  pieces: Pieces;
}

export interface Pieces {
  n: number;
  kind: PropKind[];
  from: Int32Array;
  to: Int32Array;
  x: Float32Array;
  y: Float32Array;
  h: Float32Array;
  yaw: Float32Array;
  glow: Int16Array;
  side: Int8Array;
  span: Float32Array;
  hz: Int8Array;
}

export const PIECE_CAP = 192;

const STAND_CAP = 128;

export function createDressing(): Dressing {
  const nb = POOLS.props + POOLS.lit + POOLS.round + POOLS.bark;
  const f = (n: number): Float32Array => new Float32Array(n);
  return {
    n: 0, nLit: 0, nRound: 0, nBark: 0, hazardFrom: 0,
    x: f(nb), h: f(nb), y: f(nb), sx: f(nb), sy: f(nb), sz: f(nb), qx: f(nb), qy: f(nb), qz: f(nb), qw: f(nb), flap: f(nb), phase: f(nb),
    color: new Uint32Array(nb), lit: new Uint8Array(nb), round: new Uint8Array(nb), bark: new Uint8Array(nb),
    tx: f(nb), tz: f(nb), bevel: f(nb), surface: new Uint8Array(nb), weld: f(nb * 8), lampS: f(nb), lampF: f(nb), lampDx: f(nb), lampDy: f(nb), lampDh: f(nb),
    crownX: f(nb), crownH: f(nb), crownY: f(nb), crownA: f(nb), leafK: f(nb), leafPhase: f(nb), leafAmp: f(nb),
    dn: 0, dx: f(POOLS.decals), dy: f(POOLS.decals), dh: f(POOLS.decals), dsx: f(POOLS.decals), dsz: f(POOLS.decals), dangle: f(POOLS.decals), da: f(POOLS.decals),
    gn: 0, gx: f(POOLS.practicals), gy: f(POOLS.practicals), gh: f(POOLS.practicals), gpx: f(POOLS.practicals), gpy: f(POOLS.practicals),
    gr: f(POOLS.practicals), gstretch: f(POOLS.practicals), gyaw: f(POOLS.practicals), ghalo: f(POOLS.practicals), gcolor: new Uint32Array(POOLS.practicals), gmode: new Uint8Array(POOLS.practicals), glight: new Int8Array(POOLS.practicals),
    glens: new Int16Array(POOLS.practicals), glensColor: new Uint32Array(POOLS.practicals),
    fxSeed: 0,
    stand: { n: 0, x: f(STAND_CAP), y: f(STAND_CAP), h: f(STAND_CAP), top: f(STAND_CAP), ex: f(STAND_CAP), ey: f(STAND_CAP) },
    pieces: {
      n: 0, kind: new Array<PropKind>(PIECE_CAP).fill('kerb'),
      from: new Int32Array(PIECE_CAP), to: new Int32Array(PIECE_CAP),
      x: f(PIECE_CAP), y: f(PIECE_CAP), h: f(PIECE_CAP), yaw: f(PIECE_CAP),
      glow: new Int16Array(PIECE_CAP), side: new Int8Array(PIECE_CAP), span: f(PIECE_CAP), hz: new Int8Array(PIECE_CAP),
    },
  };
}

/** set around one `put`: a piece of the lane's line (its side), or a hazard */
const mark = { side: -1, hz: -1 };

// ── footprints, so the scatter and line rules keep things apart ──────────
// Only standing things take one, and it is a rectangle: a disc round a car
// fences off half a pavement.
const FOOT_CAP = 256;
const feet = { n: 0, x: new Float32Array(FOOT_CAP), y: new Float32Array(FOOT_CAP), ex: new Float32Array(FOOT_CAP), ey: new Float32Array(FOOT_CAP) };

function addFoot(x: number, y: number, ex: number, ey: number): void {
  if (feet.n >= FOOT_CAP) return; // past this many, the scatter simply gets less careful
  feet.x[feet.n] = x;
  feet.y[feet.n] = y;
  feet.ex[feet.n] = ex;
  feet.ey[feet.n] = ey;
  feet.n++;
}

function rectBlocked(x0: number, x1: number, y0: number, y1: number): boolean {
  for (let i = 0; i < feet.n; i++) {
    if (x0 < feet.x[i] + feet.ex[i] + 0.1 && x1 > feet.x[i] - feet.ex[i] - 0.1 && y0 < feet.y[i] + feet.ey[i] + 0.1 && y1 > feet.y[i] - feet.ey[i] - 0.1) return true;
  }
  return false;
}

let lightsUsed = 0;
let sceneName = '';
/** the board's gap and trip while `dress` runs, read by `line` */
let hazardGap: WallGapDef | null = null;
let hazardTrip: { from: number; to: number } | null = null;

/** the blinking amber that marks a bar's open end and a gap's lips */
export const HAZARD_WARN = 0xffa53c;

/** the board's hazards (`EncounterDef.blocks/bars/gap`): the sim collides
 *  with the same rows the dresser draws, so picture and physics agree */
export interface BoardHazard {
  blocks?: readonly LaneBlockDef[] | undefined;
  bars?: readonly LaneBarDef[] | undefined;
  gap?: WallGapDef | undefined;
  trip?: { from: number; to: number } | undefined;
}

const scratch: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };
const lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
const cast: Casters = createCasters();

const tiltOf = (rule: Tilt, r: Prng): [number, number] => [(rule.pitch ?? 0) + (rule.lean ? r.range(-rule.lean, rule.lean) : 0), rule.roll ?? 0];

/** the yaw that points a prop's front (+z, landing on sim (sin yaw,
 *  −cos yaw)) at a place (`DressRule.face`) */
const facing = (x: number, y: number, at: [number, number]): number => Math.atan2(at[0] - x, -(at[1] - y));

const span = (rule: { from?: number; to?: number }): [number, number] => [rule.from ?? NEAR, rule.to ?? FAR];

/** the ground's height at an x: 0 on the road and gutters, the pavement's on
 *  the flanks, below the road where a flank drops (`ground.drop`). Everything
 *  on a flank asks this, never `pavementHeight` alone. */
export function groundHeightAt(scene: SceneDef, x: number): number {
  const G = scene.ground;
  if (x < -G.gutter) return G.drop ? -G.drop.depth : G.pavementHeight;
  if (x > W + G.gutter) return G.drop?.sides === 'both' ? -G.drop.depth : G.pavementHeight;
  return 0;
}

// ── a posed prop's bounds ────────────────────────────────────────────────
// Half-extents about the prop's origin, heights absolute. `ground` counts
// only boxes near the ground, so a lamp's footprint is its plinth, not its arm.

const X_AXIS = [1, 0, 0] as const;
const Y_AXIS = [0, 1, 0] as const;
const Z_AXIS = [0, 0, 1] as const;
const UPRIGHT: Quat = [0, 0, 0, 1];
const v3: [number, number, number] = [0, 0, 0];
const bounds = { ex: 0, ey: 0, minY: 0, maxY: 0 };

function propBounds(boxes: readonly PropBox[], q: Quat, ground: boolean, scale = 1): typeof bounds {
  let ex = 0;
  let ey = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    // a leaf counts however high it sits: a canopy is the room a tree takes
    if (ground && !b.leaf && (b.at[1] - b.size[1] / 2) * scale > 0.6) continue;
    const bq = boxQuat(q, b);
    qRotate(q, b.at[0] * scale, b.at[1] * scale, b.at[2] * scale, v3);
    const cx = v3[0];
    const cy = v3[1];
    const cz = v3[2];
    for (let k = 0; k < 8; k++) {
      qRotate(bq, (k & 1 ? 0.5 : -0.5) * b.size[0] * scale, (k & 2 ? 0.5 : -0.5) * b.size[1] * scale, (k & 4 ? 0.5 : -0.5) * b.size[2] * scale, v3);
      ex = Math.max(ex, Math.abs(cx + v3[0]));
      ey = Math.max(ey, Math.abs(cz + v3[2]));
      minY = Math.min(minY, cy + v3[1]);
      maxY = Math.max(maxY, cy + v3[1]);
    }
  }
  bounds.ex = ex;
  bounds.ey = ey;
  bounds.minY = minY;
  bounds.maxY = maxY;
  return bounds;
}

function boxQuat(q: Quat, b: { yaw?: number; roll?: number; spin?: number }): Quat {
  let out = q;
  if (b.yaw) out = qMul(out, qAxisAngle(Y_AXIS, b.yaw));
  if (b.roll) out = qMul(out, qAxisAngle(Z_AXIS, b.roll));
  if (b.spin) out = qMul(out, qAxisAngle(Y_AXIS, b.spin));
  return out;
}

function pose(yaw: number, pitch: number, roll: number): Quat {
  const q = qAxisAngle(Y_AXIS, yaw);
  return pitch || roll ? qMul(q, qMul(qAxisAngle(X_AXIS, pitch), qAxisAngle(Z_AXIS, roll))) : q;
}

export function boxBounds(d: Dressing, i: number): { ex: number; ey: number; top: number; bottom: number } {
  const q: Quat = [d.qx[i], d.qy[i], d.qz[i], d.qw[i]];
  let ex = 0;
  let ey = 0;
  let top = -Infinity;
  let bottom = Infinity;
  for (let k = 0; k < 8; k++) {
    qRotate(q, (k & 1 ? 0.5 : -0.5) * d.sx[i], (k & 2 ? 0.5 : -0.5) * d.sy[i], (k & 4 ? 0.5 : -0.5) * d.sz[i], v3);
    ex = Math.max(ex, Math.abs(v3[0]));
    ey = Math.max(ey, Math.abs(v3[2]));
    top = Math.max(top, d.h[i] + v3[1]);
    bottom = Math.min(bottom, d.h[i] + v3[1]);
  }
  return { ex, ey, top, bottom };
}

/** a leaf's colour swung light/dark and warm/cool per box; `up` (0..1 in the
 *  crown) lifts it toward the top */
function lotColor(c: number, r: Prng, up: number): number {
  const F = CONFIG.set.foliage;
  const v = (1 + F.lot * (r.next() * 2 - 1)) * (0.92 + 0.16 * up);
  const h = F.hue * (r.next() * 2 - 1);
  return scaleHex(c, [v * (1 + h), v, v * (1 - h)]);
}

const FINISH = CONFIG.set.finish;
/** a box pushed with no shape of its own: square, untapered, unwelded */
const PLAIN: PropBox = { size: [1, 1, 1], at: [0, 0, 0], color: 0 };

/** One box into the dressing: `finish` rounds its edges off its own thinnest
 *  side, and `b` brings its taper, and a limb's welds into the bark mesh. */
function pushBox(
  out: Dressing, x: number, h: number, y: number, size: V3, q: Quat, color: number, lit: boolean, round = false,
  finish: FinishKind = 'hard', b: PropBox = PLAIN,
): void {
  const bark = !!b.bark && !lit && !round;
  if (lit) {
    if (out.nLit >= POOLS.lit) throw new Error(`scene '${sceneName}' needs more than ${POOLS.lit} lit boxes (pools.lit)`);
    out.nLit++;
  } else if (round) {
    if (out.nRound >= POOLS.round) throw new Error(`scene '${sceneName}' needs more than ${POOLS.round} round boxes (pools.round)`);
    out.nRound++;
  } else if (bark) {
    if (out.nBark >= POOLS.bark) throw new Error(`scene '${sceneName}' needs more than ${POOLS.bark} limbs (pools.bark)`);
    out.nBark++;
  } else if (out.n - out.nLit - out.nRound - out.nBark >= POOLS.props) {
    throw new Error(`scene '${sceneName}' needs more than ${POOLS.props} prop boxes (pools.props)`);
  }
  const i = out.n++;
  const F = FINISH[finish];
  const g = F.grow ?? 1;
  out.x[i] = x;
  out.h[i] = h;
  out.y[i] = y;
  out.sx[i] = size[0] * g;
  out.sy[i] = size[1] * g;
  out.sz[i] = size[2] * g;
  out.qx[i] = q[0];
  out.qy[i] = q[1];
  out.qz[i] = q[2];
  out.qw[i] = q[3];
  out.flap[i] = 0;
  out.leafK[i] = 0;
  out.leafAmp[i] = 0;
  out.color[i] = color;
  out.lit[i] = lit ? 1 : 0;
  out.round[i] = round ? 1 : 0;
  out.bark[i] = bark ? 1 : 0;
  out.bevel[i] = Math.min(F.max, F.rel * g * Math.min(size[0], size[1], size[2]));
  out.surface[i] = F.surface;
  out.tx[i] = b.taper?.[0] ?? 0;
  out.tz[i] = b.taper?.[1] ?? 0;
  weldEnd(out.weld, i * 8, bark ? b.bark?.up : undefined);
  weldEnd(out.weld, i * 8 + 4, bark ? b.bark?.down : undefined);
}

/** an end's turn as the shader reads it: negated, the mark of a weld (taken the
 *  short way, so its w is positive before), or the identity for a square end */
function weldEnd(a: Float32Array, o: number, t: Quat | undefined): void {
  if (!t) {
    a[o] = a[o + 1] = a[o + 2] = 0;
    a[o + 3] = 1;
    return;
  }
  const k = t[3] < 0 ? 1 : -1;
  a[o] = k * t[0];
  a[o + 1] = k * t[1];
  a[o + 2] = k * t[2];
  a[o + 3] = k * t[3];
}

function pushGlow(
  out: Dressing, x: number, y: number, h: number, px: number, py: number, yaw: number,
  radius: number, stretch: number, halo: number, color: number, mode: number, light: boolean, lens: number, lensColor: number,
): void {
  if (out.gn >= POOLS.practicals) throw new Error(`scene '${sceneName}' needs more than ${POOLS.practicals} light pools (pools.practicals)`);
  const i = out.gn++;
  out.gx[i] = x;
  out.gy[i] = y;
  out.gh[i] = h;
  out.gpx[i] = px;
  out.gpy[i] = py;
  out.gr[i] = radius;
  out.gstretch[i] = stretch;
  out.gyaw[i] = yaw;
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

/** a shadow quad from the caster's feet along the light; its long axis is
 *  the decal's +x (the renderer undoes sim +y = world −z once) */
function layShadow(out: Dressing, k: number, x: number, y: number, h: number, ex: number, ey: number, sh: Shadow): void {
  const half = (sh.len + Math.hypot(ex, ey)) / 2;
  out.dx[k] = x + sh.dx * (half - 0.05);
  out.dy[k] = y + sh.dy * (half - 0.05);
  out.dh[k] = h;
  out.dsx[k] = half + SH.spread;
  out.dsz[k] = Math.max(ex, ey) + SH.spread;
  out.dangle[k] = Math.atan2(sh.dy, sh.dx);
  out.da[k] = sh.alpha;
}

/** throw the shadow of everything standing with the lamps `gain` on; the
 *  lamps are read from the dressing each time, so two boards never share them */
export function throwShadows(d: Dressing, gain: number): void {
  casters(d, FLICKERS, cast);
  const st = d.stand;
  for (let i = 0; i < st.n; i++) {
    shadowAt(cast, st.x[i], st.y[i], st.top[i], gain, scratch);
    layShadow(d, i, st.x[i], st.y[i], st.h[i] + 0.003, st.ex[i], st.ey[i], scratch);
  }
}

/** Stand one prop at (x, y) with a yaw and perhaps a tilt, in three's
 *  conventions (prop +z is world +z is sim −y, hence the sign on y). A tilted
 *  thing is dropped until its lowest corner touches the ground. */
function put(
  scene: SceneDef, out: Dressing, r: Prng, kind: PropKind, x: number, y: number, yaw: number,
  paint = -1, light = false, flicker = false, hOverride = -1, foot = true, pitch = 0, roll = 0, scale = 1,
): void {
  const def = PROPS[kind];
  // drawn only for a prop with variants, so other scenes' streams are unchanged
  const boxes = def.variants ? def.variants[Math.floor(r.next() * def.variants.length)] : def.boxes;
  if (paint < 0) paint = def.paints ? r.pick(def.paints) : 0x808080;
  let wearLen = 1;
  let wearDim = 1;
  if (def.wear) {
    if (r.next() < def.wear.skip) return;
    wearLen = r.range(def.wear.len[0], def.wear.len[1]);
    wearDim = r.range(def.wear.fade[0], def.wear.fade[1]);
  }
  const q = pose(yaw, pitch, roll);
  const all = propBounds(boxes, q, false, scale);
  const lift = pitch || roll ? -Math.min(0, all.minY) : 0;
  const top = all.maxY + lift;
  const h = (hOverride >= 0 ? hOverride : groundHeightAt(scene, x)) + lift;
  const litBefore = out.nLit;
  let lensColor = 0;
  // the crown in sim space, and one sway phase a prop so a crown moves as one
  const crown = def.crown;
  const F = CONFIG.set.foliage;
  let cx = 0;
  let ch = 0;
  let cy = 0;
  let phase = 0;
  if (crown) {
    qRotate(q, crown.at[0] * scale, crown.at[1] * scale, crown.at[2] * scale, v3);
    cx = x + v3[0];
    ch = h + v3[1];
    cy = y - v3[2];
    phase = r.next() * TAU;
  }
  const first = out.n;
  for (const b of boxes) {
    const lit = typeof b.color === 'object';
    let color = typeof b.color === 'number' ? b.color : b.color === 'paint' ? paint : b.color.lit;
    if (lit && out.nLit === litBefore) lensColor = color;
    const leaf = !!b.leaf && !!crown && !lit;
    const up = leaf && crown ? clamp((b.at[1] - (crown.at[1] - crown.ry)) / (2 * crown.ry), 0, 1) : 0;
    if (leaf) color = lotColor(color, r, up);
    qRotate(q, b.at[0] * scale, b.at[1] * scale, b.at[2] * scale, v3);
    const size: V3 = [b.size[0] * scale, b.size[1] * scale, b.size[2] * scale * wearLen];
    const finish = b.finish ?? def.finish ?? (leaf ? 'leaf' : 'hard');
    pushBox(out, x + v3[0], h + v3[1], y - v3[2], size, boxQuat(q, b), wearDim !== 1 ? scaleHex(color, [wearDim, wearDim, wearDim]) : color, lit, b.round, finish, b);
    const i = out.n - 1;
    if (leaf && crown) {
      out.crownX[i] = cx;
      out.crownH[i] = ch;
      out.crownY[i] = cy;
      out.crownA[i] = crown.ry / crown.rx;
      out.leafK[i] = crown.blend ?? F.blend;
      out.leafPhase[i] = phase + (r.next() - 0.5) * 1.2;
      out.leafAmp[i] = F.sway * scale * clamp(b.at[1] / (crown.at[1] + crown.ry), 0, 1);
    }
    if (b.flap) {
      out.flap[i] = b.flap;
      out.phase[i] = r.next() * TAU;
    }
  }
  if (def.glow) {
    const g = def.glow;
    qRotate(q, g.at[0] * scale, g.at[1] * scale, g.at[2] * scale, v3);
    const gx = x + v3[0];
    const gh = h + v3[1];
    const gy = y - v3[2];
    qRotate(q, g.pool[0] * scale, g.pool[1] * scale, g.pool[2] * scale, v3);
    // the pool lands honestly under the head: the perspective camera draws
    // the post leaning up to it, which says the head is high
    pushGlow(
      out, gx, gy, gh, x + v3[0], y - v3[2], yaw,
      g.poolRadius, g.poolStretch ?? 1, g.haloRadius, g.color,
      flicker ? GLOW_FLICKER : g.mode === 'fire' ? GLOW_FIRE : g.mode === 'blink' ? GLOW_BLINK : GLOW_STEADY,
      light, out.nLit > litBefore ? litBefore : -1, lensColor,
    );
  }
  const pc = out.pieces;
  if ((def.react || mark.side >= 0 || mark.hz >= 0) && pc.n < PIECE_CAP) {
    const k = pc.n++;
    pc.kind[k] = kind;
    pc.from[k] = first;
    pc.to[k] = out.n;
    pc.x[k] = x;
    pc.y[k] = y;
    pc.h[k] = h - lift;
    pc.yaw[k] = yaw;
    pc.glow[k] = def.glow ? out.gn - 1 : -1;
    pc.side[k] = mark.side;
    pc.span[k] = def.span ?? 0;
    pc.hz[k] = mark.hz;
  }
  // markings and roof props take no footprint and cast no shadow
  if (hOverride >= 0 || def.noFoot || def.flat) return;
  const { ex, ey } = propBounds(boxes, q, true, scale);
  if (foot) addFoot(x, y, ex, ey);
  const st = out.stand;
  if (st.n < STAND_CAP) {
    st.x[st.n] = x;
    st.y[st.n] = y;
    st.h[st.n] = h - lift;
    st.top[st.n] = top;
    st.ex[st.n] = ex;
    st.ey[st.n] = ey;
    st.n++;
  }
}

/** The barricade: pieces end to end along each edge, inner face on the lane's
 *  edge. A blocked piece falls back to the first kind, then the line steps
 *  past. Only pieces wider than the gutter take a footprint. */
function line(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'line' }>, r: Prng): void {
  const [from, to] = span(rule);
  for (const right of [false, true]) {
    const kinds = (right ? rule.right : rule.left) ?? rule.kinds;
    // across the board's gap only what has fallen there (`rule.fallen`), so
    // the wall is visibly down where the sim's is open
    const g = hazardGap && (hazardGap.wall === 'right') === right ? hazardGap : null;
    let toppled = false;
    let y = from;
    while (y < to - 0.5) {
      if (g && y + 3.2 > g.from && y < g.to) {
        if (!toppled) {
          toppled = true;
          const f = rule.fallen ?? { kind: 'jersey', roll: Math.PI / 2, x: -1.05 };
          const fx = f.x ?? -1.05;
          put(scene, out, r, f.kind, right ? W - fx : fx, (g.from + g.to) / 2, f.roll ? (r.next() - 0.5) * 0.5 : (right ? Math.PI : 0),
            -1, false, false, -1, false, 0, (right ? -1 : 1) * (f.roll ?? 0));
        }
        y = g.to + 0.2;
        continue;
      }
      // across the trip, the rule's low pieces instead of the wall
      const trip = g && hazardTrip && rule.trip && y + 0.5 > hazardTrip.from && y < hazardTrip.to - 0.5 ? rule.trip : kinds;
      let kind = r.pick(trip);
      let e = extent(kind);
      const blocked = (): boolean => {
        const len = PROPS[kind].span;
        if (len === undefined) throw new Error(`scene '${sceneName}': '${kind}' has no span and cannot be laid in a line`);
        return right ? rectBlocked(W, W + 2 * e.hx, y, y + len) : rectBlocked(-2 * e.hx, 0, y, y + len);
      };
      if (blocked()) {
        kind = trip[0];
        e = extent(kind);
        if (blocked()) { y += 0.5; continue; }
      }
      const len = PROPS[kind].span as number;
      if (y + len > to + 0.6) break;
      const def = PROPS[kind];
      const flip = def.along && !def.flee && r.next() < 0.5;
      mark.side = right ? 1 : 0;
      put(scene, out, r, kind, right ? W + e.hx : -e.hx, y + len / 2, def.flee ? 0 : (right ? Math.PI : 0) + (flip ? Math.PI : 0),
        -1, false, false, -1, 2 * e.hx > scene.ground.gutter);
      mark.side = -1;
      y += len + r.range(rule.gap[0], rule.gap[1]);
    }
  }
}

/** parked things line up with the lane, fled ones point out of it, dropped
 *  ones lie any way and some on their side */
function loosePose(def: PropDef, r: Prng): { yaw: number; roll: number } {
  const yaw = def.along ? (def.flee || r.next() < 0.5 ? 0 : Math.PI) + (r.next() - 0.5) * 0.5 : r.next() * TAU;
  const roll = def.topple && r.next() < def.topple ? (r.next() < 0.5 ? -1 : 1) * Math.PI / 2 : 0;
  return { yaw, roll };
}

function tryStand(scene: SceneDef, out: Dressing, r: Prng, kind: PropKind, band: [number, number], from: number, to: number, paint: number, attempts: number, side?: 'left' | 'right', scale = 1): { x: number; y: number; yaw: number } | null {
  const G = scene.ground;
  const def = PROPS[kind];
  for (let attempt = 0; attempt < attempts; attempt++) {
    const { yaw, roll } = loosePose(def, r);
    const { ex, ey } = propBounds(def.boxes, pose(yaw, 0, roll), true, scale);
    const lo = Math.max(band[0], ex + 0.05);
    const hi = Math.min(band[1], G.pavementWidth - ex);
    if (hi <= lo) return null;
    const d = G.gutter + r.range(lo, hi);
    const left = side ? side === 'left' : r.next() < 0.5;
    const x = left ? -d : W + d;
    const y = r.range(from + ey, to - ey);
    if (rectBlocked(x - ex, x + ex, y - ey, y + ey)) continue;
    put(scene, out, r, kind, x, y, yaw, paint, false, false, -1, true, 0, roll, scale);
    return { x, y, yaw };
  }
  return null;
}

/** furniture on the pavement bands; `band` is distance out from the
 *  pavement's inner edge */
function scatter(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'scatter' }>, r: Prng): void {
  const [from, to] = span(rule);
  for (let k = 0; k < rule.count; k++) {
    const kind = r.pick(rule.kinds);
    const paint = rule.paints ? r.pick(rule.paints) : -1;
    const scale = rule.scale ? r.range(rule.scale[0], rule.scale[1]) : 1;
    tryStand(scene, out, r, kind, rule.band, from, to, paint, 20, rule.side, scale);
  }
}

/** an anchor placed like a scatter, then its satellites in the anchor's frame,
 *  each only if it fits on the pavement */
function cluster(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'cluster' }>, r: Prng): void {
  const G = scene.ground;
  const [from, to] = span(rule);
  for (let k = 0; k < rule.count; k++) {
    const at = tryStand(scene, out, r, rule.anchor, rule.band, from, to, -1, 20, rule.side);
    if (!at) continue;
    const c = Math.cos(at.yaw);
    const sn = Math.sin(at.yaw);
    for (const sat of rule.around) {
      if (sat.chance !== undefined && r.next() >= sat.chance) continue;
      const def = PROPS[sat.kind];
      const ox = sat.at[0] + r.range(-0.15, 0.15);
      const oz = sat.at[1] + r.range(-0.15, 0.15);
      const x = at.x + ox * c + oz * sn;
      const y = at.y + ox * sn - oz * c;
      const { roll } = loosePose(def, r);
      const yaw = at.yaw + (sat.yaw ?? 0) + r.range(-0.35, 0.35);
      const { ex, ey } = propBounds(def.boxes, pose(yaw, 0, roll), true);
      const outFrom = Math.abs(x < W / 2 ? -x : x - W) - G.gutter;
      if (outFrom - ex < 0.05 || outFrom + ex > G.pavementWidth) continue;
      if (rectBlocked(x - ex, x + ex, y - ey, y + ey)) continue;
      put(scene, out, r, sat.kind, x, y, yaw, -1, false, false, -1, true, 0, roll);
    }
  }
}

/** A building's top: a coping round its edge, standing proud of a roof sunk
 *  inside it, so from this camera each roof is a lit frame round a dark field
 *  and two roofs never run together. `sx` across the lane, `sy` along it. */
function roof(out: Dressing, cx: number, cy: number, sx: number, sy: number, hgt: number, paint: number, roofPaint: number): void {
  const edge = mixHex(paint, 0xffffff, 0.12);
  const rim = 0.3;
  const up = 0.3;
  const ox = (sx + 0.12) / 2;
  const oy = (sy + 0.04) / 2;
  pushBox(out, cx, hgt + 0.03, cy, [sx, 0.06, sy], UPRIGHT, roofPaint, false, false, 'flat');
  for (const s of [-1, 1]) {
    pushBox(out, cx + s * (ox - rim / 2), hgt + up / 2, cy, [rim, up, sy + 0.04], UPRIGHT, edge, false, false, 'stone');
    pushBox(out, cx, hgt + up / 2, cy + s * (oy - rim / 2), [sx + 0.12 - 2 * rim, up, rim], UPRIGHT, edge, false, false, 'stone');
  }
}

/** Fronts behind the pavement. Only a roof and the face toward the paddle can
 *  be seen, that face only above the segment in front, so windows go there
 *  and nowhere else. */
function facade(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'facade' }>, r: Prng): void {
  const [from, to] = span(rule);
  // where the fronts stand: the road, or a street below a deck (`rule.base`)
  const base = rule.base ?? 0;
  for (const right of [false, true]) {
    const front = right ? W + rule.setback : -rule.setback;
    const cx = right ? front + rule.depth / 2 : front - rule.depth / 2;
    let y = from;
    let prevH = base;
    while (y < to - 0.5) {
      let w = r.range(rule.width[0], rule.width[1]);
      if (to - (y + w) < rule.width[0]) w = to - y;
      const hgt = base + r.range(rule.height[0], rule.height[1]);
      const paint = r.pick(rule.paints);
      pushBox(out, cx, (base + hgt) / 2, y + w / 2, [rule.depth, hgt - base, w], UPRIGHT, paint, false, false, 'stone');
      roof(out, cx, y + w / 2, rule.depth, w, hgt, paint, r.pick(rule.roofPaints));
      const x0 = right ? front + 0.7 : front - 0.7;
      const step = right ? 1.15 : -1.15;
      for (let row = base + 1.6; row + 0.45 < hgt; row += 1.35) {
        if (row - 0.4 < prevH - 0.1) continue;
        for (let col = 0; col < 6; col++) {
          const wx = x0 + col * step;
          if (Math.abs(wx - front) > rule.depth - 0.6) break;
          const lit = r.next() < rule.litChance;
          pushBox(out, wx, row, y - 0.03, [0.55, 0.75, 0.05], UPRIGHT, lit ? 0x8a5a24 : 0x0e1216, lit);
        }
      }
      const pieces = Math.round(w * rule.depth * rule.roofDensity * r.range(0.6, 1.4));
      const up: [number, number][] = [];
      for (let k = 0; k < pieces; k++) {
        const kind = r.pick(rule.roof);
        const px = cx + r.range(-rule.depth / 2 + 1.2, rule.depth / 2 - 1.2);
        const py = y + r.range(1.1, w - 1.1);
        if (up.some(([ux, uy]) => Math.hypot(ux - px, uy - py) < 1.9)) continue;
        up.push([px, py]);
        put(scene, out, r, kind, px, py, r.next() < 0.7 ? Math.round(r.next() * 4) * (Math.PI / 2) : r.next() * TAU, -1, false, false, hgt + 0.06);
      }
      prevH = hgt;
      y += w;
    }
  }
}

/** The junction: fronts across the corridor's end, so the road's far edge is
 *  under a building and the set is never seen ending. A roofline in the deep
 *  haze (`fog.hazeMax` keeps its silhouette). */
function crossing(out: Dressing, rule: Extract<DressRule, { rule: 'crossing' }>, r: Prng): void {
  const from = -rule.reach;
  const to = W + rule.reach;
  const cy = rule.at + rule.depth / 2;
  let x = from;
  while (x < to - 0.5) {
    let w = r.range(rule.width[0], rule.width[1]);
    if (to - (x + w) < rule.width[0]) w = to - x;
    const hgt = r.range(rule.height[0], rule.height[1]);
    const paint = r.pick(rule.paints);
    const cx = x + w / 2;
    pushBox(out, cx, hgt / 2, cy, [w, hgt, rule.depth], UPRIGHT, paint, false, false, 'stone');
    roof(out, cx, cy, w, rule.depth, hgt, paint, r.pick(rule.roofPaints));
    for (let row = 1.6; row + 0.45 < hgt; row += 1.35) {
      for (let col = 0; col < 8; col++) {
        const wx = x + 0.7 + col * 1.15;
        if (wx > x + w - 0.6) break;
        const lit = r.next() < rule.litChance;
        pushBox(out, wx, row, rule.at - 0.03, [0.55, 0.75, 0.05], UPRIGHT, lit ? 0x8a5a24 : 0x0e1216, lit);
      }
    }
    x += w;
  }
}

function treeline(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'treeline' }>, r: Prng): void {
  let x = -rule.reach;
  while (x < W + rule.reach) {
    const y = rule.at + r.range(-rule.depth, rule.depth);
    const scale = rule.scale ? r.range(rule.scale[0], rule.scale[1]) : 1;
    put(scene, out, r, r.pick(rule.kinds), x, y, r.next() * TAU, -1, false, false, -1, false, 0, 0, scale);
    x += r.range(rule.every[0], rule.every[1]);
  }
}

function stains(scene: SceneDef, out: Dressing, r: Prng): void {
  const { count, size, opacity, tracks } = scene.stains;
  const G = scene.ground;
  if (tracks > 0) {
    for (const x of [W * 0.25 - 0.8, W * 0.25 + 0.8, W * 0.75 - 0.8, W * 0.75 + 0.8]) {
      pushDecal(out, x, (NEAR + FAR) / 2, 0.003, (FAR - NEAR) / 2 + 2, 0.42, Math.PI / 2, tracks);
    }
  }
  for (let i = 0; i < count; i++) {
    const inLane = r.next() < 0.6;
    const out0 = G.gutter + 0.4;
    const out1 = G.gutter + G.pavementWidth - 0.6;
    const x = inLane ? r.range(0.4, W - 0.4) : r.next() < 0.5 ? -r.range(out0, out1) : W + r.range(out0, out1);
    const s = r.range(size[0], size[1]);
    pushDecal(out, x, r.range(NEAR + 1, FAR - 1), groundHeightAt(scene, x) + 0.003, s * r.range(1, 1.9), s, r.next() * Math.PI, opacity * r.range(0.6, 1));
  }
}

export function dress(scene: SceneDef, seed: number, out: Dressing, hazard?: BoardHazard): void {
  const r = new Prng((Math.imul(seed, 0x85ebca6b) ^ 0x2545f491) >>> 0);
  out.n = out.nLit = out.nRound = out.nBark = out.dn = out.gn = 0;
  out.stand.n = 0;
  out.pieces.n = 0;
  mark.side = mark.hz = -1;
  feet.n = 0;
  lightsUsed = 0;
  sceneName = scene.name;
  hazardGap = hazard?.gap ?? null;
  hazardTrip = hazard?.trip ?? null;
  for (const rule of scene.dress) {
    switch (rule.rule) {
      case 'place':
        put(scene, out, r, rule.kind, rule.x, rule.y, rule.face ? facing(rule.x, rule.y, rule.face) : rule.yaw ?? 0,
          rule.paint ?? -1, !!rule.light, !!rule.flicker, -1, true, ...tiltOf(rule, r));
        break;
      case 'repeat': {
        const [from, to] = span(rule);
        let i = 0;
        for (let y = from; y <= to + 1e-6; y += rule.every, i++) {
          const right = !!rule.mirror && (i & 1) === 1;
          const scale = rule.scale ? r.range(rule.scale[0], rule.scale[1]) : 1;
          put(scene, out, r, rule.kind, right ? W - rule.x : rule.x, y, (rule.yaw ?? 0) + (right ? Math.PI : 0), -1,
            rule.lights?.includes(i) ?? false, rule.flicker?.includes(i) ?? false, -1, true, ...tiltOf(rule, r), scale);
        }
        break;
      }
      case 'cluster':
        cluster(scene, out, rule, r);
        break;
      case 'crossing':
        crossing(out, rule, r);
        break;
      case 'treeline':
        treeline(scene, out, rule, r);
        break;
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
  // the board's hazards, before the light pass so they shadow and take lamp
  // light; a block with no prop is a long prop's extra circle
  out.hazardFrom = out.n;
  const hazardDecals: [number, number, number, number, number, number][] = [];
  if (hazard) {
    const blocks = hazard.blocks ?? [];
    for (let bi = 0; bi < blocks.length; bi++) {
      const hb = blocks[bi];
      if (!hb.prop) continue;
      const def = PROPS[hb.prop];
      const yaw = def.flee ? (r.next() - 0.5) * 0.5 : (r.next() < 0.5 ? 0 : Math.PI) + (r.next() - 0.5) * 0.7;
      mark.hz = bi;
      // a lamp stood in the lane is a real light (`PropDef.light`)
      put(scene, out, r, hb.prop, hb.x, hb.y, yaw, def.flee ? 0x38362f : -1, !!def.light);
      mark.hz = -1;
      // skids behind a wreck, a stain under a heap, nothing under a lamp.
      // Collected, not pushed: the shadow pass below resets `dn` and would
      // overwrite them
      if (def.light) continue;
      if (def.flee) {
        for (const side of [-0.42, 0.42]) {
          hazardDecals.push([hb.x + side + (r.next() - 0.5) * 0.1, hb.y + 2.6, 1.4, 0.13, Math.PI / 2 + yaw, 0.4]);
        }
      } else {
        hazardDecals.push([hb.x, hb.y, 1.5, 1.2, r.next() * Math.PI, 0.3]);
      }
    }
    const bars = hazard.bars ?? [];
    for (let bi = 0; bi < bars.length; bi++) {
      const bar = bars[bi];
      // jerseys across the lane; the last pulls in to end where the sim's box does
      const len = PROPS.jersey.span as number;
      const pieces = Math.max(1, Math.ceil((bar.x1 - bar.x0) / len));
      mark.hz = blocks.length + bi;
      for (let i = 0; i < pieces; i++) {
        const cx = Math.min(bar.x0 + (i + 0.5) * len, bar.x1 - len / 2);
        put(scene, out, r, 'jersey', cx, bar.y, Math.PI / 2, -1, false, false, -1, false);
      }
      mark.hz = -1;
      // a blinking lamp at the open end: a dark barrier is hit unannounced
      for (const end of [bar.x0, bar.x1]) {
        if (end < 0.5 || end > W - 0.5) continue;
        const ex = end + (end === bar.x0 ? -0.35 : 0.35);
        pushGlow(out, ex, bar.y, 0.35, ex, bar.y, 0, 0.55, 1, 0.6, HAZARD_WARN, GLOW_BLINK, false, -1, 0);
      }
    }
    if (hazard.gap) {
      const g = hazard.gap;
      const gx = g.wall === 'left' ? -0.3 : W + 0.3;
      for (const gy of [g.from + 0.2, g.to - 0.2]) {
        pushGlow(out, gx, gy, 0.35, gx, gy, 0, 0.55, 1, 0.6, HAZARD_WARN, GLOW_BLINK, false, -1, 0);
      }
    }
  }

  // something burning past the street's end: painted, no real light
  const b = scene.backlight;
  if (b) pushGlow(out, W / 2, b.y, b.height, W / 2, b.pool.y, 0, b.pool.radius, 1, b.halo, b.color, GLOW_FIRE, false, -1, 0);

  // every lamp is up: reserve the shadows' decal slots, sample each box's lamp light
  out.dn = out.stand.n;
  casters(out, FLICKERS, cast);
  for (let i = 0; i < out.n; i++) {
    lampAt(cast, out.x[i], out.y[i], lamp);
    out.lampS[i] = lamp.steady;
    out.lampF[i] = lamp.flicker;
    out.lampDx[i] = lamp.dx;
    out.lampDy[i] = lamp.dy;
    out.lampDh[i] = lamp.dh;
  }
  stains(scene, out, r);
  for (const [dx2, dy2, sx2, sz2, a2, al2] of hazardDecals) pushDecal(out, dx2, dy2, 0.004, sx2, sz2, a2, al2);
  out.fxSeed = (r.next() * 4294967296) >>> 0;
  throwShadows(out, 1);
}
