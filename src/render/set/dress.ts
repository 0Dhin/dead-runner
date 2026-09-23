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

import { CONFIG, type DressRule, type LaneBarDef, type LaneBlockDef, type PropKind, type SceneDef, type Tilt, type WallGapDef } from '../../config.ts';
import { type Quat, clamp, qAxisAngle, qMul, qRotate } from '../../math.ts';
import { Prng } from '../../sim/prng.ts';
import { PROPS, type PropBox, type PropDef, extent } from './props.ts';
import { type Casters, type Lamp, type Shadow, casters, createCasters, lampAt, shadowAt } from './light.ts';
import type { V3 } from '../body.ts';
import { scaleHex } from '../paint.ts';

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
/** the modes that join the lightmap's FLICKERING group: a dying lamp's
 *  stutter and a fire's breath — which of the two the group does is the
 *  scene's (`lamp.fire`) */
export const FLICKERS = (mode: number): boolean => mode === GLOW_FLICKER || mode === GLOW_FIRE;

// ── light ────────────────────────────────────────────────────────────────
// The maths is `light.ts`; this file only asks it. Shadows are a SECOND PASS
// after the rule loop, not stamped in `put` — a prop laid before the lamps
// would otherwise be lit by a street that did not exist yet — and the props
// that stand are kept (`Dressing.stand`) so the pass can be run again when
// the key moves, which the hour does.

const SH = CONFIG.set.shadow;

/** Everything a scene swap writes into the meshes. Positions are sim x /
 *  height / sim y; `scenery.ts` does the one conversion to world. */
export interface Dressing {
  /** boxes: cel-lit and glowing together, `lit` and `round` say which mesh
   *  each one is drawn from, and each mesh has a pool of its own */
  n: number;
  nLit: number;
  nRound: number;
  /** boxes from this index on are the BOARD's hazards, not the scene's
   *  dressing — the one exception to "nothing dressed stands in the lane",
   *  and the test reads it (`test/dress.test.ts`, `test/hazard.test.ts`) */
  hazardFrom: number;
  x: Float32Array;
  h: Float32Array;
  y: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
  /** each box's orientation — a yaw, and since 2026-09-14 a tilt (a leaning
   *  post, a bin on its side), as a quaternion three can take as it is */
  qx: Float32Array;
  qy: Float32Array;
  qz: Float32Array;
  qw: Float32Array;
  /** on the wind (see `PropBox.flap`): the swing, and a phase of its own
   *  so no two pieces move together */
  flap: Float32Array;
  phase: Float32Array;
  color: Uint32Array;
  lit: Uint8Array;
  /** drawn as a CYLINDER rather than a box (`PropBox.round`) — a second
   *  mesh in `scenery.ts`, and the one extra draw the whole set pays for
   *  every round thing in it */
  round: Uint8Array;
  /** the lamp light on each box, by group, and where it comes from (see
   *  `light.ts`): sampled once, because neither the box nor the lamp ever
   *  moves */
  lampS: Float32Array;
  lampF: Float32Array;
  lampDx: Float32Array;
  lampDy: Float32Array;
  lampDh: Float32Array;
  /** THE FOLIAGE (`PropBox.leaf`, 2026-09-18): the crown a leaf box is lit
   *  by — its centre (sim x / height / sim y) and its vertical aspect — and
   *  the box's own blend, sway phase and sway reach. `leafK` is 0 on
   *  everything that is not a leaf, and `cel.ts` reads it as the switch. */
  crownX: Float32Array;
  crownH: Float32Array;
  crownY: Float32Array;
  crownA: Float32Array;
  leafK: Float32Array;
  leafPhase: Float32Array;
  leafAmp: Float32Array;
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
  /** light: where the source is, where its pool lands, its mode, and which
   *  real-lamp slot it was granted (−1: none — painted, a pool sprite only) */
  gn: number;
  gx: Float32Array;
  gy: Float32Array;
  gh: Float32Array;
  gpx: Float32Array;
  gpy: Float32Array;
  gr: Float32Array;
  /** …how much longer its pool is along the lane than across, and the
   *  lane's direction as the lamp's yaw */
  gstretch: Float32Array;
  gyaw: Float32Array;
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
  /** everything that stands and so throws: where, how high, and its
   *  footprint — kept so `throwShadows` can run again when the lamps dim. The
   *  shadows are the first `stand.n` decals, in this order. */
  stand: { n: number; x: Float32Array; y: Float32Array; h: Float32Array; top: Float32Array; ex: Float32Array; ey: Float32Array };
  /** THE PIECES THAT ANSWER (2026-09-22, `render/set/react.ts`): every
   *  placed prop that has a `react`, stands in the barricade line, or is
   *  one of the board's hazards — its kind, its boxes [from, to), where it
   *  stands (its ground height), how it faces, its glow (−1: none), which
   *  side of the lane's line it stands in (0 left, 1 right, −1 not the
   *  line) and the length of it, and which of the board's hazards it is
   *  (its index into the blocks then the bars; −1: the scene's own) */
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

/** how many answering pieces a board keeps: the street's line is some
 *  thirty pieces and its lamps a dozen, the park's line and trees a few
 *  more; past this a piece simply does not answer */
const PIECE_CAP = 192;

/** how many standing things a board keeps shadows for; the scatter past
 *  this simply throws none */
const STAND_CAP = 128;

export function createDressing(): Dressing {
  const nb = POOLS.props + POOLS.lit + POOLS.round;
  const f = (n: number): Float32Array => new Float32Array(n);
  return {
    n: 0, nLit: 0, nRound: 0, hazardFrom: 0,
    x: f(nb), h: f(nb), y: f(nb), sx: f(nb), sy: f(nb), sz: f(nb), qx: f(nb), qy: f(nb), qz: f(nb), qw: f(nb), flap: f(nb), phase: f(nb),
    color: new Uint32Array(nb), lit: new Uint8Array(nb), round: new Uint8Array(nb), lampS: f(nb), lampF: f(nb), lampDx: f(nb), lampDy: f(nb), lampDh: f(nb),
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

/** what the prop being put IS, beyond its kind — set by the caller around
 *  one `put`: a piece of the lane's line (its side), or a board hazard */
const mark = { side: -1, hz: -1 };

// ── footprints, so the scatter and line rules keep things apart ──────────
// Only things that STAND take one: a marking on the road is not in anyone's
// way, and the kerb (`noFoot`) is everywhere and is what furniture stands on.
// A foot is a RECTANGLE (the prop's turned extent), not a disc: a car is
// four times longer than it is wide, and a disc round it fenced off half a
// pavement — no car ever found room to park until 2026-09-14.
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

/** a rectangle against the placed feet, with a hand's clearance — the test
 *  both the scatter and the line rule make */
function rectBlocked(x0: number, x1: number, y0: number, y1: number): boolean {
  for (let i = 0; i < feet.n; i++) {
    if (x0 < feet.x[i] + feet.ex[i] + 0.1 && x1 > feet.x[i] - feet.ex[i] - 0.1 && y0 < feet.y[i] + feet.ey[i] + 0.1 && y1 > feet.y[i] - feet.ey[i] - 0.1) return true;
  }
  return false;
}

let lightsUsed = 0;
let sceneName = '';
/** the board's gap while `dress` runs, read by `line` — and its trip, the
 *  stretch on the same side a body goes over (`EncounterDef.trip`) */
let hazardGap: WallGapDef | null = null;
let hazardTrip: { from: number; to: number } | null = null;

/** the cordon's warning amber — the knocked-over lamps that mark a bar's
 *  open end and a gap's lips, blinking like the dead signal does */
const HAZARD_WARN = 0xffa53c;

/** WHAT THE BOARD STANDS IN THE LANE (`EncounterDef.blocks/bars/gap`): the
 *  sim collides with these rows and the dresser draws them, one source, so
 *  the picture and the physics cannot drift. The only things allowed to
 *  stand where the ball flies. */
export interface BoardHazard {
  blocks?: readonly LaneBlockDef[] | undefined;
  bars?: readonly LaneBarDef[] | undefined;
  gap?: WallGapDef | undefined;
  trip?: { from: number; to: number } | undefined;
}

const scratch: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };
const lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
const cast: Casters = createCasters();

const lift = (c: number, k: number): number => {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return (Math.round(r + (255 - r) * k) << 16) | (Math.round(g + (255 - g) * k) << 8) | Math.round(b + (255 - b) * k);
};

const pick = <T>(list: readonly T[], r: Prng): T => list[Math.floor(r.next() * list.length)];

/** a rule's tilt: what it says, plus a random lean along the lane */
const tiltOf = (rule: Tilt, r: Prng): [number, number] => [(rule.pitch ?? 0) + (rule.lean ? r.range(-rule.lean, rule.lean) : 0), rule.roll ?? 0];

/** THE YAW THAT POINTS A PROP AT A PLACE (`DressRule.face`, 2026-09-18).
 *  A prop's front is its +z, and prop +z lands on sim (sin yaw, −cos yaw),
 *  so this is that solved backwards. It exists so a bench can say it is
 *  looking at the bandstand: the benches were scattered at any angle and
 *  half of them sat with their backs to the thing worth sitting for. */
const facing = (x: number, y: number, at: [number, number]): number => Math.atan2(at[0] - x, -(at[1] - y));

/** a rule's stretch of lane: what it says, or the whole set */
const span = (rule: { from?: number; to?: number }): [number, number] => [rule.from ?? NEAR, rule.to ?? FAR];

/** HOW HIGH THE GROUND IS at an x: the road and its gutters at 0, the
 *  flanks at the pavement's height — except a LEFT flank that DROPS
 *  (`ground.drop`, the Park's sunken garden), which sits below the road.
 *  The one question everything that stands, scurries or blows across the
 *  flanks asks, so a place with a terrace is a number and not a branch. */
export function groundHeightAt(scene: SceneDef, x: number): number {
  const G = scene.ground;
  if (x < -G.gutter) return G.drop ? -G.drop.depth : G.pavementHeight;
  // …and the RIGHT flank drops too where the place says (the temple's void)
  if (x > W + G.gutter) return G.drop?.sides === 'both' ? -G.drop.depth : G.pavementHeight;
  return 0;
}

// ── a posed prop's bounds ────────────────────────────────────────────────
// The corners of every box, turned by the prop's orientation, boxed. Half-
// extents are about the prop's ORIGIN (what the scatter and line rules keep
// apart), heights are absolute (what a tilted thing is dropped by, and how
// tall it stands for its shadow). `ground` counts only boxes near the
// ground, so a lamp's footprint is its plinth and not its arm.

const X_AXIS = [1, 0, 0] as const;
const Y_AXIS = [0, 1, 0] as const;
const Z_AXIS = [0, 0, 1] as const;
/** no yaw, no tilt: the fronts stand square to the lane */
const UPRIGHT: Quat = [0, 0, 0, 1];
const v3: [number, number, number] = [0, 0, 0];
const bounds = { ex: 0, ey: 0, minY: 0, maxY: 0 };

function propBounds(boxes: readonly PropBox[], q: Quat, ground: boolean, scale = 1): typeof bounds {
  let ex = 0;
  let ey = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    // A CROWN IS A FOOTPRINT (2026-09-18). `ground` exists so a lamp's arm
    // does not fence off the pavement behind it — only what is low enough
    // to stand in the way counts. A LEAF box is the exception and counts
    // however high it sits, because a canopy is exactly how much room a
    // tree takes on a lawn: a bush whose footprint was its three stems
    // stood its whole canopy over the thing it was placed beside (the
    // garden's playground roundabout, since removed), and the rules that
    // keep things apart never saw it.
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

/** a box's own orientation inside its prop: the prop's, then the box's yaw
 *  about up, then its roll about z (`PropBox.roll`, a sloped panel) */
function boxQuat(q: Quat, b: { yaw?: number; roll?: number }): Quat {
  let out = q;
  if (b.yaw) out = qMul(out, qAxisAngle(Y_AXIS, b.yaw));
  if (b.roll) out = qMul(out, qAxisAngle(Z_AXIS, b.roll));
  return out;
}

/** a prop's orientation from its yaw and tilt */
function pose(yaw: number, pitch: number, roll: number): Quat {
  const q = qAxisAngle(Y_AXIS, yaw);
  return pitch || roll ? qMul(q, qMul(qAxisAngle(X_AXIS, pitch), qAxisAngle(Z_AXIS, roll))) : q;
}

/** One dressed box's footprint and height, for the tests that hold the set
 *  to the lane: half-extents about the box's centre, and its top and bottom. */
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

/** a colour dimmed to `k` of itself — worn paint, per channel */
function dimColor(c: number, k: number): number {
  const r = Math.round(((c >> 16) & 255) * k);
  const g = Math.round(((c >> 8) & 255) * k);
  const b = Math.round((c & 255) * k);
  return (r << 16) | (g << 8) | b;
}

/** A LEAF'S LOT (2026-09-18): the leaf colour swung a little light or dark
 *  and a little warm or cool, per box, off the dresser's stream — the dead
 *  kit's card lots, so a crown is a hundred greens rather than one. `up`
 *  is where in the crown the box sits, and lifts it toward the top, where
 *  the sky gets at the leaves. Paint, not light: the light is the crown
 *  normal's, and this is what keeps the lit side from being one flat green. */
function lotColor(c: number, r: Prng, up: number): number {
  const F = CONFIG.set.foliage;
  const v = (1 + F.lot * (r.next() * 2 - 1)) * (0.92 + 0.16 * up);
  const h = F.hue * (r.next() * 2 - 1);
  return scaleHex(c, [v * (1 + h), v, v * (1 - h)]);
}

function pushBox(out: Dressing, x: number, h: number, y: number, size: V3, q: Quat, color: number, lit: boolean, round = false): void {
  if (lit) {
    if (out.nLit >= POOLS.lit) throw new Error(`scene '${sceneName}' needs more than ${POOLS.lit} lit boxes (pools.lit)`);
    out.nLit++;
  } else if (round) {
    if (out.nRound >= POOLS.round) throw new Error(`scene '${sceneName}' needs more than ${POOLS.round} round boxes (pools.round)`);
    out.nRound++;
  } else if (out.n - out.nLit - out.nRound >= POOLS.props) {
    throw new Error(`scene '${sceneName}' needs more than ${POOLS.props} prop boxes (pools.props)`);
  }
  const i = out.n++;
  out.x[i] = x;
  out.h[i] = h;
  out.y[i] = y;
  out.sx[i] = size[0];
  out.sy[i] = size[1];
  out.sz[i] = size[2];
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
}

/** Record a light: where it is, where it lands, how it behaves. The one
 *  place a glow enters a dressing, so a prop's and the backlight's are the
 *  same kind of thing downstream. */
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

/**
 * Lay one shadow on the ground: a quad anchored at the caster's feet and
 * stretched away along the light. Its long axis is the decal's local +x, so
 * the angle is just the direction's — sim +y is world −z, which the renderer
 * undoes once when it writes the matrix.
 */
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

/**
 * Throw the shadow of everything standing, with the lamps `gain` far on.
 *
 * The dresser runs it once at full so a dressing is whole on its own; the
 * scenery runs it again whenever the hour has moved the lamps far enough to
 * see (`shadow.rethrow`). It used to be re-run when the KEY moved, which is
 * the trigger that stopped meaning anything when the key got a depth map —
 * a prop's sprite is the lamps' shadow now, so the lamps are what it has to
 * follow, and dawn switching them off is the moment it matters. The lamps
 * are read out of the dressing each time rather than kept, so two boards
 * dressed in turn cannot lend each other their lights.
 */
export function throwShadows(d: Dressing, gain: number): void {
  casters(d, FLICKERS, cast);
  const st = d.stand;
  for (let i = 0; i < st.n; i++) {
    shadowAt(cast, st.x[i], st.y[i], st.top[i], gain, scratch);
    layShadow(d, i, st.x[i], st.y[i], st.h[i] + 0.003, st.ex[i], st.ey[i], scratch);
  }
}

/**
 * Stand one prop at (x, y) with a yaw, and perhaps a tilt. Boxes rotate
 * about the prop's origin with three's own conventions, so the set can hand
 * the same quaternion straight to an instance. Prop +z is world +z is sim
 * −y, hence the sign on y. A TILTED thing is dropped until its lowest
 * corner touches the ground, so a bin on its side lies on the pavement and
 * a leaning post keeps its plinth down.
 *
 * Everything that stands is remembered so `throwShadows` can throw its
 * shadow once every light in the scene is placed — which is why that is a
 * second pass and not done here: a prop laid before the lamps would
 * otherwise be lit by a street that did not exist yet.
 */
function put(
  scene: SceneDef, out: Dressing, r: Prng, kind: PropKind, x: number, y: number, yaw: number,
  paint = -1, light = false, flicker = false, hOverride = -1, foot = true, pitch = 0, roll = 0, scale = 1,
): void {
  const def = PROPS[kind];
  // an ARCHETYPE, where the table grew several (the trees) — drawn only for
  // a prop that has them, so the street's stream is the stream it was
  const boxes = def.variants ? def.variants[Math.floor(r.next() * def.variants.length)] : def.boxes;
  if (paint < 0) paint = def.paints ? pick(def.paints, r) : 0x808080;
  // worn paint (`PropDef.wear`): maybe gone, else shortened and dimmed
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
  // THE CROWN its leaf boxes are lit by, in sim space, and the prop's own
  // sway phase — one a prop, so a crown moves as one thing and the boxes
  // inside it lag it a little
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
    // where in the crown a leaf sits, 0 at its bottom to 1 at its top
    const up = leaf && crown ? clamp((b.at[1] - (crown.at[1] - crown.ry)) / (2 * crown.ry), 0, 1) : 0;
    if (leaf) color = lotColor(color, r, up);
    qRotate(q, b.at[0] * scale, b.at[1] * scale, b.at[2] * scale, v3);
    const size: V3 = [b.size[0] * scale, b.size[1] * scale, b.size[2] * scale * wearLen];
    pushBox(out, x + v3[0], h + v3[1], y - v3[2], size, boxQuat(q, b), wearDim !== 1 ? dimColor(color, wearDim) : color, lit, b.round);
    const i = out.n - 1;
    if (leaf && crown) {
      out.crownX[i] = cx;
      out.crownH[i] = ch;
      out.crownY[i] = cy;
      out.crownA[i] = crown.ry / crown.rx;
      out.leafK[i] = crown.blend ?? F.blend;
      out.leafPhase[i] = phase + (r.next() - 0.5) * 1.2;
      // the higher it sits the further it goes: the full sway at the crown's top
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
    // The pool lands where the prop says, under the head. It used to be
    // slid up the lane to where the head was DRAWN (`PropGlow.hang`, one
    // day old): under the orthographic camera a head 4.2 up drew 2.8 units
    // up the screen of the ground beneath it with nothing to say which of
    // the two it was, and the pool read as the lamp lighting the wrong
    // patch of road. The perspective camera draws the post LEANING out
    // from its foot to its head, which is the cue ortho lacked — the same
    // rule under it put a far lamp's pool fourteen units up the lane from
    // its post, and the honest pool reads right (measured, 2026-09-16).
    pushGlow(
      out, gx, gy, gh, x + v3[0], y - v3[2], yaw,
      g.poolRadius, g.poolStretch ?? 1, g.haloRadius, g.color,
      flicker ? GLOW_FLICKER : g.mode === 'fire' ? GLOW_FIRE : g.mode === 'blink' ? GLOW_BLINK : GLOW_STEADY,
      light, out.nLit > litBefore ? litBefore : -1, lensColor,
    );
  }
  // a piece that answers the ball — by its own row, or by where it stands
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
  // a marking has no footprint and casts no shadow; nor does a roof prop,
  // which is not on the ground the camera can see under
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
    const kinds = (right ? rule.right : rule.left) ?? rule.kinds;
    // THE BROKEN CORDON: across the board's gap this side lays nothing but
    // what the rule says has FALLEN there — the street's one toppled jersey
    // in the gutter, the park's flight of steps over the edge — so the
    // wall is visibly down where the sim's is open, because a hole the ball
    // dies through has to be seen before it is learned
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
      // across the trip, the rule's own low pieces — the edging a body
      // goes over — instead of the wall
      const trip = g && hazardTrip && rule.trip && y + 0.5 > hazardTrip.from && y < hazardTrip.to - 0.5 ? rule.trip : kinds;
      let kind = pick(trip, r);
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

/** where a loose thing lands: parked things line up with the lane and
 *  what fled points out of it; dropped things lie any way, and some of
 *  them on their side */
function loosePose(def: PropDef, r: Prng): { yaw: number; roll: number } {
  const yaw = def.along ? (def.flee || r.next() < 0.5 ? 0 : Math.PI) + (r.next() - 0.5) * 0.5 : r.next() * TAU;
  const roll = def.topple && r.next() < def.topple ? (r.next() < 0.5 ? -1 : 1) * Math.PI / 2 : 0;
  return { yaw, roll };
}

/** try to stand `kind` on a pavement band, `attempts` times; true if it stood */
function tryStand(scene: SceneDef, out: Dressing, r: Prng, kind: PropKind, band: [number, number], from: number, to: number, paint: number, attempts: number, side?: 'left' | 'right', scale = 1): { x: number; y: number; yaw: number } | null {
  const G = scene.ground;
  const def = PROPS[kind];
  for (let attempt = 0; attempt < attempts; attempt++) {
    const { yaw, roll } = loosePose(def, r);
    const { ex, ey } = propBounds(def.boxes, pose(yaw, 0, roll), true, scale);
    // the prop's own reach back toward the kerb is the floor on the band,
    // the building fronts the ceiling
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

/** Furniture on the pavement bands either side: `band` is distance out from
 *  the pavement's inner edge, and a piece is rejected where it would stand
 *  through something already placed. */
function scatter(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'scatter' }>, r: Prng): void {
  const [from, to] = span(rule);
  for (let k = 0; k < rule.count; k++) {
    const kind = pick(rule.kinds, r);
    const paint = rule.paints ? pick(rule.paints, r) : -1;
    // a SCALE of its own where the rule gives a range (the trees): a stand
    // is not one tree stamped, and a matrix scale costs nothing
    const scale = rule.scale ? r.range(rule.scale[0], rule.scale[1]) : 1;
    tryStand(scene, out, r, kind, rule.band, from, to, paint, 20, rule.side, scale);
  }
}

/** An anchor placed like a scatter, then its satellites at offsets in the
 *  anchor's own frame, jittered, each only if there is room and it is on
 *  the pavement. A satellite that does not fit is simply not there. */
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
      pushBox(out, cx, hgt / 2, y + w / 2, [rule.depth, hgt, w], UPRIGHT, paint, false);
      // the parapet, and inside it the roof's own surface — tar and gravel,
      // not the wall's paint
      pushBox(out, cx, hgt + 0.11, y + w / 2, [rule.depth + 0.12, 0.22, w + 0.04], UPRIGHT, lift(paint, 0.12), false);
      pushBox(out, cx, hgt + 0.03, y + w / 2, [rule.depth - 0.4, 0.06, w - 0.4], UPRIGHT, pick(rule.roofPaints, r), false);
      const x0 = right ? front + 0.7 : front - 0.7;
      const step = right ? 1.15 : -1.15;
      for (let row = 1.6; row + 0.45 < hgt; row += 1.35) {
        if (row - 0.4 < prevH - 0.1) continue;
        for (let col = 0; col < 6; col++) {
          const wx = x0 + col * step;
          if (Math.abs(wx - front) > rule.depth - 0.6) break;
          const lit = r.next() < rule.litChance;
          pushBox(out, wx, row, y - 0.03, [0.55, 0.75, 0.05], UPRIGHT, lit ? 0x8a5a24 : 0x0e1216, lit);
        }
      }
      // the clutter: so many pieces per square unit of roof, kept off the
      // parapet and off each other by a short list of what is already up
      const pieces = Math.round(w * rule.depth * rule.roofDensity * r.range(0.6, 1.4));
      const up: [number, number][] = [];
      for (let k = 0; k < pieces; k++) {
        const kind = pick(rule.roof, r);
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

/**
 * THE JUNCTION: fronts across the lane at the corridor's end, facing the
 * player. The same building as `facade`, turned to face down the street, and
 * without the roof clutter: it stands in the deep haze and is seen as a
 * roofline against the backlight (`fog.hazeMax` is what keeps it a
 * silhouette rather than nothing). It is what the road ENDS at — the road's
 * far edge is under it, the side facades run into it — so the set is never
 * seen ending. Windows on the face toward the player only.
 */
function crossing(out: Dressing, rule: Extract<DressRule, { rule: 'crossing' }>, r: Prng): void {
  const from = -rule.reach;
  const to = W + rule.reach;
  const cy = rule.at + rule.depth / 2;
  let x = from;
  while (x < to - 0.5) {
    let w = r.range(rule.width[0], rule.width[1]);
    if (to - (x + w) < rule.width[0]) w = to - x;
    const hgt = r.range(rule.height[0], rule.height[1]);
    const paint = pick(rule.paints, r);
    const cx = x + w / 2;
    pushBox(out, cx, hgt / 2, cy, [w, hgt, rule.depth], UPRIGHT, paint, false);
    pushBox(out, cx, hgt + 0.11, cy, [w + 0.04, 0.22, rule.depth + 0.12], UPRIGHT, lift(paint, 0.12), false);
    pushBox(out, cx, hgt + 0.03, cy, [w - 0.4, 0.06, rule.depth - 0.4], UPRIGHT, pick(rule.roofPaints, r), false);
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

/**
 * THE TREELINE: the Park's junction. Trees across the lane's end from
 * `reach` beyond either kerb, one every `every` units, wandering `depth`
 * either way so the row has a depth to it, at whatever height the ground
 * is there (the garden is lower). They stand in the deep haze and are seen
 * as canopies against the fire, which is what the street's roofline is.
 */
function treeline(scene: SceneDef, out: Dressing, rule: Extract<DressRule, { rule: 'treeline' }>, r: Prng): void {
  let x = -rule.reach;
  while (x < W + rule.reach) {
    const y = rule.at + r.range(-rule.depth, rule.depth);
    const scale = rule.scale ? r.range(rule.scale[0], rule.scale[1]) : 1;
    put(scene, out, r, pick(rule.kinds, r), x, y, r.next() * TAU, -1, false, false, -1, false, 0, 0, scale);
    x += r.range(rule.every[0], rule.every[1]);
  }
}

/** dark blotches, most of them in the lane where the traffic was — and the
 *  traffic's own tracks: four faint worn lines down the lane, a wheel's
 *  width either side of each half's centre, the way a road actually wears */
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
  // decorrelated from the sim's own (run seed + encounter seed) stream out of
  // tidiness, not necessity: it is a different generator either way
  const r = new Prng((Math.imul(seed, 0x85ebca6b) ^ 0x2545f491) >>> 0);
  out.n = out.nLit = out.nRound = out.dn = out.gn = 0;
  out.stand.n = 0;
  out.pieces.n = 0;
  mark.side = mark.hz = -1;
  feet.n = 0;
  lightsUsed = 0;
  sceneName = scene.name;
  // the board's broken cordon, if it has one: `line` reads this and leaves
  // the barricade visibly down across the span the sim's wall is open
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
  // Something burning past the end of the street, if the scene has one. It
  // gets no REAL light and casts nothing: the fog already has the bodies up
  // there at black, so what it buys is the silhouette, not the lighting, and
  // the lamp at the top of the corridor is the warm source that close.
  // ── the board's hazards, drawn. The sim's rows stood up as real props —
  // one source, so the picture and the physics cannot drift — placed after
  // the scene's rules and before the light pass, so a wreck shadows and
  // takes lamp light like everything else on the street. A block that
  // names no prop is a long prop's extra circle and draws nothing.
  out.hazardFrom = out.n;
  const hazardDecals: [number, number, number, number, number, number][] = [];
  if (hazard) {
    const blocks = hazard.blocks ?? [];
    for (let bi = 0; bi < blocks.length; bi++) {
      const hb = blocks[bi];
      if (!hb.prop) continue;
      const def = PROPS[hb.prop];
      // what fled noses at the player (`flee`); anything else lands askew —
      // and a car that DIED mid-lane is burnt out, never showroom paint
      const yaw = def.flee ? (r.next() - 0.5) * 0.5 : (r.next() < 0.5 ? 0 : Math.PI) + (r.next() - 0.5) * 0.7;
      mark.hz = bi;
      put(scene, out, r, hb.prop, hb.x, hb.y, yaw, def.flee ? 0x38362f : -1);
      mark.hz = -1;
      // …and the mark of how it got there: skids up-lane of a thing that
      // fled (it braked hard to stop here), a grime stain under a heap.
      // COLLECTED, not pushed: the shadow pass below resets `dn` to
      // reserve its slots, and a decal pushed before it is silently
      // overwritten — the scene's own stains go after it for the same
      // reason. Flat, so the lane rule never sees them.
      if (def.flee) {
        for (const side of [-0.42, 0.42]) {
          // the tracks' own convention: long axis in sx, angle π/2 to run
          // down the lane, skewed by the wreck's yaw
          hazardDecals.push([hb.x + side + (r.next() - 0.5) * 0.1, hb.y + 2.6, 1.4, 0.13, Math.PI / 2 + yaw, 0.4]);
        }
      } else {
        hazardDecals.push([hb.x, hb.y, 1.5, 1.2, r.next() * Math.PI, 0.3]);
      }
    }
    const bars = hazard.bars ?? [];
    for (let bi = 0; bi < bars.length; bi++) {
      const bar = bars[bi];
      // jerseys laid ACROSS the lane from the closed end, the cordon's own
      // piece turned side-on; the last piece pulls in so the span ends
      // where the sim's box does
      const len = PROPS.jersey.span as number;
      const pieces = Math.max(1, Math.ceil((bar.x1 - bar.x0) / len));
      mark.hz = blocks.length + bi;
      for (let i = 0; i < pieces; i++) {
        const cx = Math.min(bar.x0 + (i + 0.5) * len, bar.x1 - len / 2);
        put(scene, out, r, 'jersey', cx, bar.y, Math.PI / 2, -1, false, false, -1, false);
      }
      mark.hz = -1;
      // …and the cordon marks its own open end: a knocked-over warning
      // lamp, amber, still blinking. A dark barrier at night is a wall the
      // ball hits unannounced, and you must see what you are hitting.
      for (const end of [bar.x0, bar.x1]) {
        if (end < 0.5 || end > W - 0.5) continue;
        const ex = end + (end === bar.x0 ? -0.35 : 0.35);
        pushGlow(out, ex, bar.y, 0.35, ex, bar.y, 0, 0.55, 1, 0.6, HAZARD_WARN, GLOW_BLINK, false, -1, 0);
      }
    }
    // the broken cordon's own lips get the same lamps: the one stretch of
    // wall the ball dies through has to say so before it is learned
    if (hazard.gap) {
      const g = hazard.gap;
      const gx = g.wall === 'left' ? -0.3 : W + 0.3;
      for (const gy of [g.from + 0.2, g.to - 0.2]) {
        pushGlow(out, gx, gy, 0.35, gx, gy, 0, 0.55, 1, 0.6, HAZARD_WARN, GLOW_BLINK, false, -1, 0);
      }
    }
  }

  const b = scene.backlight;
  if (b) pushGlow(out, W / 2, b.y, b.height, W / 2, b.pool.y, 0, b.pool.radius, 1, b.halo, b.color, GLOW_FIRE, false, -1, 0);

  // Now that every lamp is up: the shadow of everything standing takes the
  // first `stand.n` decal slots — reserved here, thrown below and again
  // whenever the key moves — and every box learns how much lamp light it
  // stands in. The props never move and neither do the lamps, so the lamp
  // light is the whole cost of them: sampled once a board, a float per box
  // thereafter.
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
  // at full lamps, so a dressing is whole on its own; the scenery re-throws
  // it for the hour the board actually opens at
  throwShadows(out, 1);
}
