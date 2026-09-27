// The prop table: everything the set can stand up, as lists of boxes, each
// an instance of one unit cube (or cylinder), so a dressed street is a few
// draw calls. Written once per scene by the dresser.
//
// Prop space: origin on the ground under the prop, +x to the right of the
// lane (sim +x), +y up, +z toward the camera (sim −y). A prop is authored
// for the left side; a mirrored rule turns it 180° for the right, so
// anything reaching into the lane is authored reaching +x.
//
// The camera looks up the lane, so a face toward the lane is edge-on: what
// reads is a prop's top and its +z face. The lane's walls are a barricade
// line of pieces laid flush to it (`span` is a piece's length), and no box
// may reach over the lane (`test/dress.test.ts`). See docs/systems/render-set.md.

import type { DebrisKind, FinishKind, PropKind, SoundKey } from '../../config.ts';
import type { Quat } from '../../math.ts';
import type { V3 } from '../body.ts';
import { type GrownTree, growTree } from './grow.ts';

/** fixed, the instance's paint slot, or lit (unlit and glowing, second mesh) */
export type PropColor = number | 'paint' | { lit: number };

export interface PropBox {
  size: V3;
  at: V3;
  color: PropColor;
  /** yaw about the prop's own up axis, radians */
  yaw?: number;
  /** a roll about the prop's z, after the yaw: a sloped panel */
  roll?: number;
  /** a turn about its own +y after the roll: which way a limb's faces look,
   *  carried from its parent's so a chain of limbs has no twist */
  spin?: number;
  /** swings about its top edge on the wind by up to this many radians; the
   *  scenery poses it every frame */
  flap?: number;
  /** drawn as a cylinder from a second mesh: `size` is the diameter across
   *  x and z and the height in y. Bounded by its own box, so footprint and
   *  lane tests read it conservatively. */
  round?: boolean;
  /** lit by the prop's crown, not its own faces (`PropDef.crown`), and swayed
   *  in the vertex shader, so a crown reads and moves as one volume */
  leaf?: boolean;
  /** its edges and how its faces shade (`set.finish`); else its prop's, else a
   *  leaf's `leaf` and anything else's `hard` */
  finish?: FinishKind;
  /** narrowed toward its +y end by these fractions of x and z, or widened where
   *  negative: a cone, a bowl, a shaft, a limb running thin */
  taper?: [number, number];
  /** a tree's limb, drawn in the welded bark mesh: the turn each end takes to
   *  meet its neighbour's on one plane, in the box's own frame (`grow.ts`),
   *  square where there is none */
  bark?: { up?: Quat; down?: Quat };
}

/** the ellipsoid a prop's leaf boxes take their normal from, in prop space;
 *  `blend` overrides `set.foliage.blend` (a clipped hedge keeps its faces) */
export interface CrownDef {
  at: V3;
  rx: number;
  ry: number;
  blend?: number;
}

/** Light a prop gives off: a pool on the ground and a halo at the source. A
 *  real one (`repeat.lights`, `place.light`) is baked into the ground and
 *  lights what stands in it (`set/light.ts`); otherwise it is painted. */
export interface PropGlow {
  at: V3;
  pool: V3;
  /** reach from the pool's centre: the hood's edge, or a sprite's half-size */
  poolRadius: number;
  /** pool length along the prop's z over its width */
  poolStretch?: number;
  haloRadius: number;
  color: number;
  /** blink: a slow on/off. fire: wanders rather than stutters, never goes out
   *  at dawn, and a real one spawns flames (`SET.torch`) */
  mode: 'steady' | 'blink' | 'fire';
}

/** How a prop answers the ball, read by `react.ts`. Presentation only: the
 *  wreck's alarm is the sim's (`board.hazard.alarm`), and the contact's own
 *  sound is the planner's (`PROP_VOICES`); `say` is only what neither plays. */
export interface PropReact {
  /** the ball on it (`hit`), striking the wall within `reach` (`wall`), or
   *  passing within `reach` (`near`) */
  on: 'hit' | 'wall' | 'near';
  reach?: number;
  /** tips away from the blow by up to `tip` rad and hops `hop`, ringing at
   *  `hz` and dying at `decay`/s; scaled by the ball's speed */
  shake?: { tip: number; hop: number; hz: number; decay: number };
  /** its crown shakes: the leaves' sway times this, dying over `rest` */
  rustle?: number;
  /** what it throws (`vfx.debris`); `hard` is the speed over cap a throw needs */
  throws?: { row: DebrisKind; n: number; h: number; hard?: number };
  flush?: { rats?: number; crows?: number };
  /** its own light answers: a lamp stutters, a fire flares, warning lamps race */
  light?: 'stutter' | 'flare' | 'race';
  /** the `INDICATOR` lenses and amber under each corner blink for `chirp` s
   *  on a blow and while an alarm wails; `head` is where the headlights land */
  blink?: { hz: number; chirp: number; corners: [number, number][]; head?: [number, number] };
  pulse?: { color: number; radius: number; seconds: number; gain: number };
  say?: SoundKey;
  /** seconds before the light, flush and voice answer again (the spring and
   *  the throw answer every blow) */
  rest: number;
}

export interface PropDef {
  boxes: PropBox[];
  react?: PropReact;
  /** its boxes' edges where a box says nothing (`PropBox.finish`) */
  finish?: FinishKind;
  /** archetypes, one stood at random per placement; `boxes` is the first and
   *  is what the line rule and footprint tests read */
  variants?: PropBox[][];
  crown?: CrownDef;
  glow?: PropGlow;
  paints?: number[];
  /** lies flat and may be placed inside the lane: markings only */
  flat?: boolean;
  /** leaves no footprint for the scatter rule to avoid (the kerb) */
  noFoot?: boolean;
  /** scattered along the lane rather than at any angle */
  along?: boolean;
  /** a barricade piece: its length along the lane, for the `line` rule */
  span?: number;
  /** a fleeing vehicle: always nosed toward the player */
  flee?: boolean;
  topple?: number;
  /** a worn marking, rolled per placement: `skip` the chance it is gone,
   *  `len` and `fade` the ranges it is shortened and dimmed within */
  wear?: { skip: number; len: [number, number]; fade: [number, number] };
  /** its glow is a real light wherever it stands — a lamp the board's own
   *  hazard rows put in the lane (`SceneDef.lane.blocks`) */
  light?: boolean;
}

const box = (size: V3, at: V3, color: PropColor, yaw?: number): PropBox => (yaw === undefined ? { size, at, color } : { size, at, color, yaw });

const IRON = 0x2c2e33;
const IRON_LIT = 0x3a3d44;
const GLASS = 0x0e1216;
const RUBBER = 0x0f1012;
const ARCH = 0x16171b;
const CHROME = 0x2a2b2f;
const PAINT_WORN = 0x7a7460;
const TARP = 0x2a4c7c;
const ORANGE = 0xc2582a;
const CHALK = 0xbdb7a8;
const STONE = 0x5a5750;
const STONE_PALE = 0x6b685f;
const STONE_DARK = 0x4a473f;
/** paler, so treads below the path read as steps and not a hole */
const TREAD = 0x8a8578;
const BARK = 0x3a3028;
const BARK_LIGHT = 0x4a3d30;
const LEAF = [0x34432a, 0x3c4d2c, 0x47482a];
const CANVAS = [0x7a745a, 0x6e6a52, 0x8f8d80];
const PAINT_GREEN = 0x2e4a3a;
const CAR_PAINTS = [0x3b4250, 0x5a3a3a, 0x4a5340, 0x2e2e33, 0x6a5a3a, 0x7a7a7e, 0x2a3a5a];
/** an indicator lens: `react.ts` finds the lenses it blinks by this colour,
 *  so no other box may share it */
export const INDICATOR = 0x4a3008;

/** a vehicle's wheels under their arches, bumpers and lights, for a body `w` × `l` */
function running(w: number, l: number, ax: number, wheel: number): PropBox[] {
  const hx = w / 2 - 0.08;
  return [
    box([0.24, wheel, wheel], [-hx, wheel / 2, ax], RUBBER),
    box([0.24, wheel, wheel], [hx, wheel / 2, ax], RUBBER),
    box([0.24, wheel, wheel], [-hx, wheel / 2, -ax], RUBBER),
    box([0.24, wheel, wheel], [hx, wheel / 2, -ax], RUBBER),
    // the arches, flared proud of the body over each wheel's top
    ...[[-1, ax], [1, ax], [-1, -ax], [1, -ax]].map(([sx, z]) => box([0.08, 0.09, wheel * 1.35], [sx * (w / 2 + 0.02), wheel + 0.02, z], ARCH)),
    box([w + 0.04, 0.16, 0.14], [0, 0.36, l / 2 + 0.05], CHROME),
    box([w + 0.04, 0.16, 0.14], [0, 0.36, -l / 2 - 0.05], CHROME),
    box([0.32, 0.12, 0.05], [-w / 3, 0.72, l / 2 + 0.02], CHALK),
    box([0.32, 0.12, 0.05], [w / 3, 0.72, l / 2 + 0.02], CHALK),
    box([0.34, 0.12, 0.05], [-w / 3, 0.72, -l / 2 - 0.02], { lit: 0x6a1a12 }),
    box([0.34, 0.12, 0.05], [w / 3, 0.72, -l / 2 - 0.02], { lit: 0x6a1a12 }),
    // indicators, dead until blinked; on the tops too, which is what the camera sees
    box([0.12, 0.1, 0.05], [-w / 2 + 0.07, 0.72, l / 2 + 0.02], { lit: INDICATOR }),
    box([0.12, 0.1, 0.05], [w / 2 - 0.07, 0.72, l / 2 + 0.02], { lit: INDICATOR }),
    box([0.12, 0.1, 0.05], [-w / 2 + 0.07, 0.72, -l / 2 - 0.02], { lit: INDICATOR }),
    box([0.12, 0.1, 0.05], [w / 2 - 0.07, 0.72, -l / 2 - 0.02], { lit: INDICATOR }),
    box([0.14, 0.03, 0.2], [-w / 2 + 0.1, 0.68, l / 2 - 0.12], { lit: INDICATOR }),
    box([0.14, 0.03, 0.2], [w / 2 - 0.1, 0.68, l / 2 - 0.12], { lit: INDICATOR }),
  ];
}

// ── how things answer the ball (`PropReact`) ──────────────────────────────
const CAR_REACT: PropReact = {
  on: 'hit', shake: { tip: 0.055, hop: 0.035, hz: 3.2, decay: 2.2 },
  throws: { row: 'glass', n: 7, h: 1.1, hard: 0.72 },
  blink: { hz: 2.6, chirp: 0.7, corners: [[-0.85, 2.1], [0.85, 2.1], [-0.85, -2.1], [0.85, -2.1]], head: [0, 3.4] },
  rest: 0.5,
};
const VAN_REACT: PropReact = { ...CAR_REACT, shake: { tip: 0.035, hop: 0.02, hz: 2.6, decay: 2.4 }, blink: { ...CAR_REACT.blink!, corners: [[-0.9, 2.3], [0.9, 2.3], [-0.9, -2.3], [0.9, -2.3]] } };
const LAMP_REACT: PropReact = { on: 'wall', reach: 1.4, light: 'stutter', throws: { row: 'sparks', n: 5, h: 4.2 }, say: 'spark', rest: 7 };
const TREE_REACT: PropReact = { on: 'wall', reach: 5.5, rustle: 2.6, throws: { row: 'leaf', n: 5, h: 3.4 }, flush: { crows: 2 }, rest: 6 };
const BARE_REACT: PropReact = { on: 'wall', reach: 5.5, rustle: 2.6, flush: { crows: 2 }, rest: 6 };
const BUSH_REACT: PropReact = { on: 'wall', reach: 3.2, rustle: 2.6, throws: { row: 'leaf', n: 3, h: 0.8 }, rest: 6 };

function sandbags(): PropBox[] {
  const out: PropBox[] = [];
  const L = 0.67;
  const H = 0.17;
  for (let course = 0; course < 4; course++) {
    const odd = course & 1;
    const n = odd ? 2 : 3;
    const z0 = odd ? -L / 2 : -L;
    for (let k = 0; k < n; k++) {
      for (const side of [-0.13, 0.13]) {
        const j = ((course * 7 + k * 3 + (side > 0 ? 1 : 0)) % 5) - 2;
        out.push(box([0.25, H, L - 0.02], [side, H / 2 + course * H, z0 + k * L], 'paint', j * 0.025));
      }
    }
  }
  return out;
}

/** the park's railing on a plinth; the plinth stands past 0.4 so the
 *  continuity test reads it as a wall */
function railing(): PropBox[] {
  const out: PropBox[] = [{ ...box([0.5, 0.42, 2.98], [0, 0.21, 0], STONE), finish: 'stone' }];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const z = -1.3 + (2.6 * i) / (n - 1);
    out.push(box([0.05, 1.2, 0.05], [0, 1.02, z], IRON));
    out.push(box([0.09, 0.14, 0.09], [0, 1.72, z], IRON));
  }
  out.push(box([0.06, 0.06, 2.98], [0, 1.62, 0], IRON));
  out.push(box([0.05, 0.05, 2.98], [0, 0.62, 0], IRON));
  return out;
}

function balustrade(): PropBox[] {
  const out: PropBox[] = [box([0.5, 0.2, 2.98], [0, 0.1, 0], STONE_DARK)];
  for (let i = 0; i < 7; i++) out.push({ ...box([0.16, 0.5, 0.16], [0, 0.45, -1.32 + i * 0.44], STONE), taper: [0.3, 0.3] });
  out.push(box([0.5, 0.14, 2.98], [0, 0.77, 0], STONE_PALE));
  return out;
}

function edging(): PropBox[] {
  const out: PropBox[] = [box([0.5, 0.16, 2.98], [0, 0.08, 0], STONE_DARK), box([0.05, 0.05, 2.98], [0, 0.4, 0], IRON)];
  for (let i = 0; i < 7; i++) out.push(box([0.05, 0.3, 0.05], [0, 0.27, -1.35 + i * 0.45], IRON));
  return out;
}

/** the steps down to the sunken garden, authored at the path's height, so
 *  the treads are below zero */
function steps(depth: number): PropBox[] {
  const out: PropBox[] = [];
  const n = 4;
  const rise = depth / (n + 1);
  const run = 0.36;
  for (let k = 0; k < n; k++) {
    const top = -rise * (k + 1);
    const h = top + depth;
    out.push(box([run, h, 2.9], [0.2 - run * k, top - h / 2, 0], TREAD));
  }
  for (const side of [-1, 1]) out.push(box([1.7, depth + 0.3, 0.18], [-0.45, 0.15 - depth / 2, side * 1.5], STONE_DARK));
  out.push({ size: [0.16, 0.16, 0.5], at: [0.15, -rise + 0.08, -0.6], color: STONE, yaw: 0.4 });
  out.push({ size: [0.16, 0.16, 0.34], at: [0.05, -rise + 0.08, 0.9], color: STONE, yaw: -0.9 });
  return out;
}

/** a cylinder; `taper` narrows its top (a cone, a shaft) or widens it where
 *  negative (a bowl, a capital) */
const round = (size: number, h: number, y: number, color: PropColor, x = 0, z = 0, taper = 0): PropBox =>
  ({ size: [size, h, size], at: [x, y, z], color, round: true, ...(taper ? { taper: [taper, taper] as [number, number] } : {}) });

function bandstand(): PropBox[] {
  const out: PropBox[] = [
    round(3.7, 0.22, 0.11, STONE_DARK),
    round(3.4, 0.16, 0.3, STONE),
    box([1.2, 0.18, 0.5], [0, 0.09, 1.95], STONE_PALE),
    round(3.9, 0.2, 2.9, 0x2e3a3a, 0, 0, 0.08),
    round(2.9, 0.4, 3.15, 0x35423f, 0, 0, 0.5),
    round(1.5, 0.38, 3.5, 0x3a4844, 0, 0, 0.62),
    round(0.16, 0.5, 3.85, IRON),
    round(0.3, 0.26, 4.12, IRON, 0, 0, 0.7),
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    out.push(round(0.16, 2.5, 1.6, PAINT_GREEN, Math.cos(a) * 1.45, Math.sin(a) * 1.45));
    const b = a + Math.PI / 8;
    if (k !== 2) out.push({ size: [1.1, 0.06, 0.06], at: [Math.cos(b) * 1.45, 0.95, Math.sin(b) * 1.45], color: PAINT_GREEN, yaw: -(b + Math.PI / 2) });
    out.push(box([0.11, 0.11, 0.11], [Math.cos(b) * 1.75, 2.68, Math.sin(b) * 1.75], { lit: 0xffd9a0 }));
  }
  return out;
}

function fountain(): PropBox[] {
  return [
    round(2.8, 0.55, 0.275, STONE),
    round(2.9, 0.08, 0.59, STONE_PALE),
    round(2.2, 0.5, 0.25, 0x2a2c26),
    round(0.5, 0.9, 0.95, STONE_PALE, 0, 0, 0.3),
    round(1.3, 0.18, 1.45, STONE_PALE, 0, 0, -0.3),
    round(1.0, 0.1, 1.5, 0x2a2c26),
    round(0.28, 0.6, 1.85, STONE, 0, 0, 0.25),
    round(0.44, 0.4, 2.3, STONE_PALE, 0, 0, -0.35),
    round(0.3, 0.2, 2.6, STONE),
  ];
}

function flowerbed(): PropBox[] {
  const plants: [number, number, number, number, number, number, number][] = [
    [-0.8, 0.1, 0.5, 0.36, 0.45, 0x2c3a22, 0.4], [-0.3, -0.2, 0.44, 0.3, 0.4, 0x5a3a2e, -0.5],
    [0.2, 0.15, 0.5, 0.4, 0.42, 0x2c3a22, 1.1], [0.7, -0.15, 0.4, 0.28, 0.36, 0x6b5a2a, 0.8],
    [-0.55, -0.35, 0.3, 0.22, 0.3, 0x3b4a2a, 2.0], [0.45, 0.3, 0.34, 0.26, 0.3, 0x4a3a1e, -1.2],
    [0.95, 0.1, 0.3, 0.32, 0.28, 0x2c3a22, 0.3], [-0.05, 0.3, 0.26, 0.18, 0.24, 0x5a5a30, 1.6],
  ];
  return [
    box([2.5, 0.2, 0.16], [0, 0.1, 0.72], STONE_DARK),
    box([2.5, 0.2, 0.16], [0, 0.1, -0.72], STONE_DARK),
    box([0.16, 0.2, 1.3], [1.17, 0.1, 0], STONE_DARK),
    box([0.16, 0.2, 1.3], [-1.17, 0.1, 0], STONE_DARK),
    box([2.2, 0.16, 1.3], [0, 0.1, 0], 0x241d16),
    ...plants.map(([x, z, w, h, d, c, yaw]): PropBox => ({ size: [w, h, d], at: [x, 0.18 + h / 2, z], color: c, yaw, finish: 'soft' })),
  ];
}

const OAKS = [11, 12, 13, 14].map((seed) => growTree('oak', seed, BARK, BARK_LIGHT));
const BARES = [21, 22, 23, 24].map((seed) => growTree('bare', seed, BARK, BARK_LIGHT));
const BUSHES = [31, 32, 33, 34].map((seed) => growTree('bush', seed, BARK, BARK_LIGHT));
const grown = (list: GrownTree[], paints?: number[]): PropDef => ({
  ...(paints ? { paints } : {}),
  boxes: list[0].boxes,
  variants: list.map((g) => g.boxes),
  crown: list[0].crown,
});

/** a hand-built tree's trunk, in the bark mesh, running thin */
const trunk = (w: number, h: number, taper: number): PropBox => ({ ...box([w, h, w], [0, h / 2, 0], BARK), finish: 'bark', taper: [taper, taper], bark: {} });

function poplar(): PropBox[] {
  return [
    trunk(0.34, 2.2, 0.35),
    { size: [1.2, 2.2, 1.2], at: [0, 3.0, 0], color: 'paint', yaw: 0.2, leaf: true },
    { size: [1.15, 2.2, 1.15], at: [0.05, 4.6, 0], color: 'paint', yaw: 0.7, leaf: true },
    { size: [0.95, 1.8, 0.95], at: [-0.05, 6.3, 0.05], color: 'paint', yaw: 1.2, leaf: true },
    { size: [0.6, 1.2, 0.6], at: [0, 7.6, 0], color: 'paint', yaw: 0.4, leaf: true },
    { size: [0.3, 0.6, 0.3], at: [0, 8.4, 0], color: 'paint', yaw: 0.9, leaf: true },
  ];
}

function farTree(): PropBox[] {
  return [
    trunk(0.46, 2.6, 0.4),
    { size: [2.6, 1.6, 2.4], at: [0, 3.6, 0], color: 'paint', yaw: 0.3, leaf: true },
    { size: [2.2, 1.6, 2.2], at: [0.2, 4.6, -0.1], color: 'paint', yaw: 0.9, leaf: true },
    { size: [1.6, 1.2, 1.6], at: [-0.1, 5.6, 0.1], color: 'paint', yaw: 0.2, leaf: true },
    { size: [1.0, 0.8, 1.0], at: [0.1, 6.3, 0], color: 'paint', yaw: 1.1, leaf: true },
  ];
}

function gate(): PropBox[] {
  const out: PropBox[] = [];
  for (const side of [-1, 1]) {
    const x = side * 5.6;
    out.push(
      box([0.9, 3.0, 0.9], [x, 1.5, 0], STONE),
      box([1.1, 0.25, 1.1], [x, 3.12, 0], STONE_PALE),
      box([0.5, 0.6, 0.5], [x, 3.55, 0], STONE),
      box([0.34, 0.2, 0.34], [x, 3.95, 0], STONE_PALE),
      { size: [0.06, 2.3, 2.4], at: [side * 5.0, 1.25, 1.3], color: 0x1e2024, yaw: side * 1.25 },
    );
  }
  out.push(box([10.4, 0.16, 0.16], [0, 4.4, 0], IRON), box([10.4, 0.1, 0.1], [0, 4.02, 0], IRON));
  for (let k = 0; k < 12; k++) out.push(box([0.05, 0.35, 0.05], [-4.7 + k * 0.855, 4.21, 0], IRON));
  out.push(box([1.0, 0.55, 0.12], [0, 4.78, 0], IRON), box([0.3, 0.3, 0.12], [0, 5.15, 0], IRON));
  return out;
}

/** the saloon every car is built on */
const CAR_BODY: PropBox[] = [
  box([1.8, 0.42, 4.2], [0, 0.45, 0], 'paint'),
  box([1.72, 0.22, 4.0], [0, 0.77, 0], 'paint'),
  box([1.6, 0.1, 1.3], [0, 0.93, 1.35], 'paint'),
  box([1.6, 0.1, 1.0], [0, 0.93, -1.5], 'paint'),
  box([1.5, 0.46, 2.3], [0, 1.11, -0.15], GLASS),
  box([1.56, 0.07, 1.2], [0, 1.37, -0.2], 'paint'),
  box([0.08, 0.5, 0.08], [-0.72, 1.13, 0.75], 'paint'),
  box([0.08, 0.5, 0.08], [0.72, 1.13, 0.75], 'paint'),
  box([0.08, 0.5, 0.08], [-0.72, 1.13, -1.05], 'paint'),
  box([0.08, 0.5, 0.08], [0.72, 1.13, -1.05], 'paint'),
  box([0.18, 0.1, 0.22], [-0.97, 1.0, 0.7], 'paint'),
  box([0.18, 0.1, 0.22], [0.97, 1.0, 0.7], 'paint'),
  ...running(1.8, 4.2, 1.35, 0.62),
];

// ── the temple ────────────────────────────────────────────────────────────
// Nothing is inlaid in the lane's floor: a mark there is what the eye goes to.
const MARBLE = 0xb4ad9e;
const MARBLE_DARK = 0x807a6e;
const MARBLE_LINE = 0x5e5a52;
const BRONZE = 0x5a4a2c;
const GOLD = 0x9c7c34;
const INDIGO = 0x1c1f4a;

/** balusters are boxes: cylinders on both edges would overrun the round pool */
function templeRail(): PropBox[] {
  const out: PropBox[] = [box([0.5, 0.18, 2.98], [0, 0.09, 0], MARBLE_DARK)];
  for (let i = 0; i < 7; i++) {
    const z = -1.32 + i * 0.44;
    out.push({ ...box([0.1, 0.5, 0.1], [0, 0.43, z], MARBLE), taper: [0.25, 0.25] });
    out.push(box([0.2, 0.15, 0.2], [0, 0.31, z], MARBLE));
    out.push(box([0.16, 0.05, 0.16], [0, 0.205, z], MARBLE_DARK));
  }
  out.push(box([0.52, 0.12, 2.98], [0, 0.74, 0], MARBLE));
  return out;
}

/** a pillar and its lit globe; short on purpose, since height here is screen
 *  height and taller globes sat under the score on a phone */
function pillar(sun: boolean): PropBox[] {
  const globe = { lit: sun ? 0xffd08a : 0xdce6ff };
  const out: PropBox[] = [
    box([1.3, 0.26, 1.3], [0, 0.13, 0], MARBLE_DARK),
    box([1.14, 0.12, 1.14], [0, 0.32, 0], MARBLE),
    round(1.04, 0.22, 0.49, MARBLE, 0, 0, 0.14),
    round(0.72, 3.2, 2.2, MARBLE),
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    out.push(round(0.13, 3.1, 2.2, MARBLE, Math.cos(a) * 0.34, Math.sin(a) * 0.34));
  }
  out.push(round(1.0, 0.24, 3.92, MARBLE, 0, 0, -0.2));
  out.push(box([1.1, 0.2, 1.1], [0, 4.14, 0], MARBLE_DARK));
  // five drums for a sphere; three read as a lantern
  out.push(round(0.42, 0.12, 4.3, globe));
  out.push(round(0.72, 0.14, 4.43, globe));
  out.push(round(0.88, 0.34, 4.67, globe));
  out.push(round(0.72, 0.14, 4.91, globe));
  out.push(round(0.42, 0.12, 5.04, globe));
  out.push(round(0.98, 0.05, 4.67, GOLD));
  return out;
}

/** a column: a torus at its foot, a shaft narrowing as it rises, a ring
 *  below a flared capital, and the abacus */
function column(): PropBox[] {
  return [
    box([0.9, 0.2, 0.9], [0, 0.1, 0], MARBLE_DARK),
    round(0.7, 0.16, 0.28, MARBLE, 0, 0, 0.16),
    round(0.5, 3.6, 2.16, MARBLE, 0, 0, 0.14),
    round(0.5, 0.06, 3.93, MARBLE_DARK),
    round(0.68, 0.18, 4.05, MARBLE, 0, 0, -0.3),
    box([0.76, 0.16, 0.76], [0, 4.22, 0], MARBLE_DARK),
  ];
}

/** a torchère; the flame is spawned weather (`SET.torch`), never a box */
function brazier(): PropBox[] {
  return [
    box([0.54, 0.1, 0.54], [0, 0.05, 0], MARBLE_DARK),
    box([0.44, 0.86, 0.44], [0, 0.53, 0], MARBLE),
    box([0.56, 0.08, 0.56], [0, 1.0, 0], MARBLE_DARK),
    round(0.22, 0.3, 1.19, BRONZE, 0, 0, 0.3),
    round(0.66, 0.28, 1.48, BRONZE, 0, 0, -0.35),
    round(0.52, 0.06, 1.65, { lit: 0xff8a32 }),
  ];
}

function templeDoor(): PropBox[] {
  const out: PropBox[] = [
    box([1.1, 6.2, 1.1], [-2.7, 3.1, 0], MARBLE_DARK),
    box([1.1, 6.2, 1.1], [2.7, 3.1, 0], MARBLE_DARK),
    box([6.8, 0.9, 1.2], [0, 6.55, 0], MARBLE_DARK),
    box([7.2, 0.3, 1.3], [0, 7.15, 0], MARBLE),
    box([4.3, 6.1, 0.2], [0, 3.05, -0.4], 0x030308),
  ];
  const steps: [number, number][] = [[5.8, 7.5], [4.4, 7.9], [3.0, 8.3], [1.6, 8.7]];
  for (const [w, y] of steps) out.push(box([w, 0.4, 0.5], [0, y, 0], MARBLE_LINE));
  out.push({ size: [3.7, 0.3, 0.7], at: [-1.65, 8.05, 0], color: MARBLE, roll: 0.42 });
  out.push({ size: [3.7, 0.3, 0.7], at: [1.65, 8.05, 0], color: MARBLE, roll: -0.42 });
  out.push({ size: [0.6, 3.2, 0.05], at: [-1.7, 4.4, 0.7], color: INDIGO, flap: 0.08 });
  out.push({ size: [0.6, 3.2, 0.05], at: [1.7, 4.4, 0.7], color: INDIGO, flap: 0.08 });
  return out;
}

// ── the car park: the top deck ────────────────────────────────────────────
// A bay piece is authored across the lane: +x toward the aisle, its bay lines
// and wheel stop running the piece's whole reach, so the line rule's inner
// face is the car's nose and the bay's paint runs back from it.
const DECK = 0x66676a;
const DECK_DARK = 0x4e4f53;
const BAY_PAINT = 0xa9a394;
const LED = 0xdfe8ff;
const EXIT_GREEN = 0x3fbf6a;
/** a car's box turned across the lane, nose to +x */
const across = (b: PropBox): PropBox => ({ ...b, at: [b.at[2], b.at[1], -b.at[0]], yaw: Math.PI / 2 });
/** a bay `w` wide along the lane: its two painted edges and the wheel stop at its far end */
const bay = (w: number): PropBox[] => [
  { ...box([4.4, 0.004, 0.1], [0, 0.002, -w / 2 + 0.05], BAY_PAINT), finish: 'flat' },
  { ...box([4.4, 0.004, 0.1], [0, 0.002, w / 2 - 0.05], BAY_PAINT), finish: 'flat' },
  box([0.28, 0.13, 1.5], [-1.6, 0.065, 0], DECK_DARK),
];
const PARKED_REACT: PropReact = {
  ...CAR_REACT,
  blink: { ...CAR_REACT.blink!, corners: CAR_REACT.blink!.corners.map(([x, z]) => [z, -x] as [number, number]), head: [3.4, 0] },
};
/** a mast in the lane takes the ball: the pole rings and the head stutters */
const MAST_REACT: PropReact = { on: 'hit', shake: { tip: 0.02, hop: 0, hz: 2.2, decay: 1.6 }, light: 'stutter', throws: { row: 'sparks', n: 4, h: 5.6 }, say: 'spark', rest: 4 };

export const PROPS: Record<PropKind, PropDef> = {
  kerb: { finish: 'stone', noFoot: true, boxes: [box([0.5, 0.16, 0.98], [0, 0.08, 0], 0x44454b)] },

  // ── the car park's line and deck ────────────────────────────────────────
  // a car nosed in to the aisle (or backed in: the line rule flips it)
  parked: { finish: 'soft', along: true, span: 2.4, paints: CAR_PAINTS, react: PARKED_REACT, boxes: [...bay(2.4), ...CAR_BODY.map(across)] },
  // an empty bay with the trolley cage in it
  trolleybay: {
    finish: 'metal',
    span: 2.4,
    react: { on: 'hit', shake: { tip: 0.03, hop: 0.01, hz: 6, decay: 4 }, rest: 0.4 },
    boxes: [
      ...bay(2.4),
      box([1.8, 0.06, 1.6], [-0.9, 1.12, 0], CHROME),
      box([0.06, 1.12, 0.06], [-1.75, 0.56, -0.75], CHROME),
      box([0.06, 1.12, 0.06], [-1.75, 0.56, 0.75], CHROME),
      box([0.06, 1.12, 0.06], [-0.05, 0.56, -0.75], CHROME),
      box([0.06, 1.12, 0.06], [-0.05, 0.56, 0.75], CHROME),
      box([0.6, 0.5, 0.9], [-1.35, 0.6, 0], 0x8a8c90),
      box([0.6, 0.5, 0.9], [-0.75, 0.62, 0.05], 0x7e8084),
      box([0.6, 0.5, 0.9], [-0.35, 0.58, -0.04], 0x84868a),
    ],
  },
  // an empty bay with a planter and its dead shrub
  planter: {
    finish: 'stone',
    span: 2.4,
    react: { on: 'hit', throws: { row: 'grit', n: 3, h: 0.6 }, rest: 0.4 },
    boxes: [
      ...bay(2.4),
      box([1.4, 0.55, 1.1], [-1.0, 0.275, 0], DECK_DARK),
      { ...box([1.1, 0.5, 0.8], [-1.0, 0.8, 0], 0x3a3a2c), finish: 'soft' },
    ],
  },
  // a lamp mast: a concrete collar (the sim's circle where it stands in the
  // lane), a tapered pole, and a flat LED head lighting straight down
  mast: {
    finish: 'metal',
    light: true,
    react: MAST_REACT,
    boxes: [
      { ...round(1.0, 0.5, 0.25, DECK_DARK), finish: 'stone' },
      round(0.16, 5.4, 3.2, IRON, 0, 0, 0.25),
      box([0.9, 0.12, 0.5], [0, 5.95, 0], IRON_LIT),
      box([0.72, 0.05, 0.38], [0, 5.87, 0], { lit: LED }),
    ],
    glow: { at: [0, 5.85, 0], pool: [0, 0, 0], poolRadius: 3.4, haloRadius: 1.5, color: 0xcfdcff, mode: 'steady' },
  },
  // the deck's edge: a concrete parapet with its coping
  parapet: { finish: 'stone', boxes: [box([0.3, 1.1, 1.98], [0, 0.55, 0], DECK), box([0.36, 0.08, 1.98], [0, 1.14, 0], DECK_DARK)] },
  // the ramp's wall, along the lane, flanking the mouth the horde comes up through
  rampwall: { finish: 'stone', boxes: [box([0.5, 1.6, 10], [0, 0.8, 0], DECK), box([0.56, 0.08, 10], [0, 1.64, 0], DECK_DARK)] },
  exitsign: { noFoot: true, boxes: [box([0.1, 0.06, 0.94], [0, 2.5, 0], IRON), box([0.06, 0.32, 0.9], [0, 2.3, 0], { lit: EXIT_GREEN })] },
  // the stair core: a drum with its door, past the ramp
  stairdrum: {
    finish: 'stone',
    boxes: [
      round(6.4, 4.6, 2.3, DECK),
      box([1.2, 2.2, 0.2], [0, 1.1, 3.15], 0x2b2e34),
      box([0.5, 0.3, 0.06], [0, 2.6, 3.25], { lit: EXIT_GREEN }),
    ],
  },
  // the pay station, its screen still lit
  paystation: {
    boxes: [box([0.6, 1.5, 0.4], [0, 0.75, 0], 0x3a4048), box([0.36, 0.28, 0.03], [0, 1.1, 0.21], { lit: 0x86a8d8 })],
    glow: { at: [0, 1.1, 0.3], pool: [0, 0, 0.6], poolRadius: 0.9, haloRadius: 0.4, color: 0x7ea2d4, mode: 'steady' },
  },
  // the barrier's housing, its arm left up
  boomhouse: {
    finish: 'metal',
    boxes: [
      box([0.4, 1.0, 0.3], [0, 0.5, 0], 0x3a3f46),
      box([0.1, 3.0, 0.1], [0.22, 2.5, 0], 0xd9d3c3),
      box([0.11, 0.4, 0.11], [0.22, 1.6, 0], ORANGE),
      box([0.11, 0.4, 0.11], [0.22, 2.6, 0], ORANGE),
      box([0.11, 0.4, 0.11], [0.22, 3.6, 0], ORANGE),
    ],
  },
  // a shopping trolley, loose
  trolley: {
    finish: 'metal',
    topple: 0.25,
    react: { on: 'wall', reach: 1.2, shake: { tip: 0.06, hop: 0.02, hz: 5, decay: 3 }, rest: 0.6 },
    boxes: [
      box([0.6, 0.5, 0.9], [0, 0.6, 0], CHROME),
      box([0.62, 0.05, 0.05], [0, 0.95, 0.5], CHROME),
      box([0.08, 0.1, 0.08], [-0.24, 0.05, -0.38], RUBBER),
      box([0.08, 0.1, 0.08], [0.24, 0.05, -0.38], RUBBER),
      box([0.08, 0.1, 0.08], [-0.24, 0.05, 0.38], RUBBER),
      box([0.08, 0.1, 0.08], [0.24, 0.05, 0.38], RUBBER),
    ],
  },

  // ── the barricade line: what the ball hits ───────────────────────────────
  // centred on x = 0; the line rule puts the inner face on the lane's edge
  jersey: {
    finish: 'stone',
    span: 3,
    paints: [0x4d4e54, 0x53545b, 0x48494f],
    react: { on: 'hit', shake: { tip: 0.01, hop: 0, hz: 11, decay: 7 }, light: 'race', throws: { row: 'chips', n: 3, h: 0.6 }, rest: 1.5 },
    boxes: [
      box([0.6, 0.12, 2.98], [0, 0.06, 0], 'paint'),
      box([0.44, 0.3, 2.98], [0, 0.27, 0], 'paint'),
      box([0.26, 0.42, 2.98], [0, 0.63, 0], 'paint'),
      box([0.62, 0.03, 2.98], [0, 0.015, 0], 0x2a2b2f),
    ],
  },
  sandbags: { finish: 'soft', span: 2, paints: [0x6a5f4a, 0x5f5541, 0x726650], boxes: sandbags(), react: { on: 'hit', throws: { row: 'grit', n: 4, h: 0.6 }, rest: 0.3 } },
  hoarding: {
    span: 2.5,
    paints: [0x6b5a3e, 0x5e4f36, 0x74634a],
    react: { on: 'hit', shake: { tip: 0.035, hop: 0, hz: 7.5, decay: 4.5 }, throws: { row: 'chips', n: 3, h: 1.2 }, rest: 0.3 },
    boxes: [
      box([0.5, 0.25, 2.48], [0, 0.125, 0], 0x45464b),
      box([0.08, 1.55, 2.44], [0.1, 1.0, 0], 'paint'),
      box([0.12, 1.7, 0.12], [-0.02, 1.0, 1.1], IRON),
      box([0.12, 1.7, 0.12], [-0.02, 1.0, -1.1], IRON),
      box([0.1, 0.06, 2.44], [0.1, 1.79, 0], 0x3a3a3e),
    ],
  },
  // a car is its top from here: the glass cabin runs longer than the roof
  // so both windows show from above
  car: {
    finish: 'soft',
    along: true,
    flee: true,
    span: 4.5,
    paints: CAR_PAINTS,
    boxes: CAR_BODY,
    react: CAR_REACT,
  },
  police: {
    finish: 'soft',
    along: true,
    flee: true,
    span: 4.5,
    paints: [0xd2d3d6],
    react: CAR_REACT,
    boxes: [
      ...CAR_BODY.map((b) => (b.at[1] === 0.77 ? { ...b, color: 0x1c1e24 } : b)),
      box([1.1, 0.12, 0.3], [0, 1.46, -0.2], IRON),
      box([0.42, 0.1, 0.22], [-0.3, 1.48, -0.2], { lit: 0x6a1212 }),
      box([0.42, 0.1, 0.22], [0.3, 1.48, -0.2], 0x101a3a),
    ],
  },
  van: {
    finish: 'soft',
    along: true,
    flee: true,
    span: 4.9,
    react: VAN_REACT,
    paints: [0x7a7a7e, 0x4a5a6a, 0x5a4a3a, 0x8a8a80],
    boxes: [
      box([1.9, 1.0, 4.6], [0, 0.78, 0], 'paint'),
      box([1.86, 0.5, 3.5], [0, 1.5, -0.5], 'paint'),
      box([1.7, 0.5, 0.9], [0, 1.5, 1.7], GLASS),
      box([1.82, 0.06, 3.5], [0, 1.78, -0.5], 'paint'),
      box([0.1, 0.5, 0.1], [-0.9, 1.5, 1.25], 'paint'),
      box([0.1, 0.5, 0.1], [0.9, 1.5, 1.25], 'paint'),
      box([0.2, 0.12, 0.24], [-1.02, 1.3, 1.1], 'paint'),
      box([0.2, 0.12, 0.24], [1.02, 1.3, 1.1], 'paint'),
      ...running(1.9, 4.6, 1.5, 0.66),
    ],
  },

  // ── on the road ────────────────────────────────────────────────────────
  // flat things stay under 0.007, below the hit rings at 0.012
  dash: { finish: 'flat', flat: true, boxes: [box([0.12, 0.004, 1.5], [0, 0.002, 0], PAINT_WORN)], wear: { skip: 0.15, len: [0.5, 1], fade: [0.45, 1] } },
  // a TV-lit window; placed with `flicker` it rides the stutter
  window: {
    noFoot: true,
    boxes: [
      box([0.1, 0.62, 0.86], [0.02, 2.32, 0], 0x14171c),
      box([0.08, 0.5, 0.72], [0.05, 2.32, 0], { lit: 0x86a8d8 }),
      box([0.1, 0.05, 0.86], [0.03, 2.02, 0], 0x33363d),
    ],
    glow: { at: [0.1, 2.32, 0], pool: [0.9, 0, 0], poolRadius: 1.5, haloRadius: 0.55, color: 0x7ea2d4, mode: 'steady' },
  },
  windowwarm: {
    noFoot: true,
    boxes: [
      box([0.1, 0.52, 0.7], [0.02, 2.62, 0], 0x14171c),
      box([0.08, 0.4, 0.56], [0.05, 2.62, 0], { lit: 0xffd9a0 }),
      box([0.1, 0.05, 0.7], [0.03, 2.36, 0], 0x33363d),
    ],
    glow: { at: [0.1, 2.62, 0], pool: [0.8, 0, 0], poolRadius: 1.3, haloRadius: 0.5, color: 0xffc98a, mode: 'steady' },
  },
  // ── the lamps ─────────────────────────────────────────────────────────
  // the arm reaches to the lane's edge and never over it; the pool sits
  // honestly under the head
  lamp: {
    finish: 'metal',
    boxes: [
      box([0.34, 0.5, 0.34], [0, 0.25, 0], IRON),
      { ...box([0.16, 2.2, 0.16], [0, 1.6, 0], IRON), taper: [0.2, 0.2] },
      { ...box([0.12, 1.7, 0.12], [0, 3.55, 0], IRON), taper: [0.2, 0.2] },
      box([0.8, 0.07, 0.09], [0.4, 4.36, 0], IRON),
      box([0.36, 0.05, 0.05], [0.18, 4.22, 0], IRON),
      box([0.32, 0.12, 0.28], [0.7, 4.28, 0], IRON_LIT),
      box([0.24, 0.05, 0.2], [0.7, 4.2, 0], { lit: 0xffc37a }),
    ],
    glow: { at: [0.7, 4.18, 0], pool: [1.5, 0, 0], poolRadius: 2.2, haloRadius: 1.5, color: 0xffa14a, mode: 'steady' },
    react: LAMP_REACT,
  },
  floodlight: {
    finish: 'metal',
    boxes: [
      box([0.7, 0.5, 0.5], [0.55, 0.25, 0.25], IRON),
      box([0.08, 1.9, 0.08], [0, 0.95, 0], IRON),
      box([0.06, 1.2, 0.06], [0.3, 0.6, 0.22], IRON),
      box([0.06, 1.2, 0.06], [-0.3, 0.6, 0.22], IRON),
      box([0.06, 1.2, 0.06], [0, 0.6, -0.34], IRON),
      box([0.52, 0.38, 0.3], [0, 1.95, -0.15], IRON_LIT),
      box([0.44, 0.3, 0.04], [0, 1.95, -0.32], { lit: 0xdde8ff }),
    ],
    glow: { at: [0, 1.95, -0.34], pool: [0, 0, -1.6], poolRadius: 1.9, haloRadius: 0.7, color: 0x6a7a9a, mode: 'steady' },
  },
  signal: {
    finish: 'metal',
    boxes: [
      box([0.3, 0.12, 0.3], [0, 0.06, 0], IRON),
      box([0.1, 3.9, 0.1], [0, 1.95, 0], IRON),
      box([0.75, 0.08, 0.1], [0.375, 3.85, 0], IRON),
      box([0.3, 0.9, 0.28], [0.62, 3.35, 0], 0x1c1e22),
      box([0.34, 0.08, 0.34], [0.62, 3.84, 0], 0x1c1e22),
      box([0.18, 0.18, 0.05], [0.62, 3.62, 0.16], 0x3a1212),
      box([0.18, 0.18, 0.05], [0.62, 3.35, 0.16], { lit: 0xffa030 }),
      box([0.18, 0.18, 0.05], [0.62, 3.08, 0.16], 0x0f2618),
    ],
    glow: { at: [0.62, 3.3, 0.2], pool: [1.7, 0, 0.3], poolRadius: 2.4, haloRadius: 0.7, color: 0xff9a2a, mode: 'blink' },
    react: { ...LAMP_REACT, throws: { row: 'sparks', n: 7, h: 3.4 } },
  },

  // ── pavement furniture ────────────────────────────────────────────────
  bin: {
    finish: 'metal',
    topple: 0.25,
    paints: [0x2d3a30, 0x3a3a3e, 0x2a4a3a],
    boxes: [
      box([0.36, 0.04, 0.36], [0, 0.02, 0], IRON),
      box([0.42, 0.85, 0.42], [0, 0.445, 0], 'paint'),
      box([0.44, 0.06, 0.44], [0, 0.5, 0], 0x22282a),
      box([0.46, 0.06, 0.46], [0, 0.9, 0], 0x22282a),
      box([0.3, 0.06, 0.3], [0, 0.96, 0], 0x22282a),
    ],
  },
  // ── the board's own hazards ────────────────────────────────────────────
  // mid-lane props keep their tops under ~0.7 or they hide the ball; the
  // `hazard-sight` shots case measures it

  cases: {
    paints: [0x6a5a4a, 0x565d52, 0x745c50],
    react: { on: 'hit', shake: { tip: 0.09, hop: 0.07, hz: 6, decay: 4.2 }, throws: { row: 'cloth', n: 4, h: 0.6 }, rest: 0.3 },
    boxes: [
      box([1.0, 0.4, 0.66], [-0.22, 0.2, 0.1], 'paint'),
      box([1.02, 0.04, 0.1], [-0.22, 0.32, -0.12], 0x2a2b2f),
      box([1.02, 0.04, 0.1], [-0.22, 0.32, 0.3], 0x2a2b2f),
      { size: [0.7, 0.3, 0.52], at: [0.42, 0.16, -0.22], color: 0x3d4350, yaw: 0.5 },
      { size: [0.2, 0.05, 0.08], at: [0.44, 0.34, -0.24], color: 0x23252a, yaw: 0.5 },
      { size: [0.62, 0.26, 0.46], at: [-0.08, 0.53, 0.06], color: 0x59493c, yaw: -0.35 },
      { size: [0.14, 0.015, 0.12], at: [-0.2, 0.665, 0.12], color: CHALK, yaw: -0.35 },
      { size: [0.56, 0.22, 0.36], at: [-0.3, 0.11, -0.52], color: TARP, yaw: 0.25 },
      box([0.36, 0.05, 0.1], [-0.3, 0.24, -0.52], 0x1e3050),
      { size: [0.44, 0.1, 0.34], at: [0.55, 0.05, 0.42], color: 0x424a44, yaw: 0.9 },
      { size: [0.44, 0.03, 0.34], at: [0.83, 0.015, 0.58], color: 0x424a44, yaw: 1.5 },
      box([0.5, 0.012, 0.44], [0.72, 0.006, 0.44], 0x8d8878),
      box([0.3, 0.014, 0.26], [0.5, 0.007, 0.66], 0x6d6455),
      { size: [0.64, 0.02, 0.08], at: [-0.08, 0.665, 0.02], color: 0x2a2b2f, yaw: -0.35 },
    ],
  },
  binspill: {
    finish: 'soft',
    paints: [0x3d5147, 0x51473d, 0x474b52],
    react: { on: 'hit', shake: { tip: 0.08, hop: 0.05, hz: 5.5, decay: 4 }, throws: { row: 'paper', n: 4, h: 0.5 }, flush: { rats: 1 }, rest: 6 },
    boxes: [
      { size: [0.52, 0.5, 0.72], at: [-0.3, 0.25, 0.05], color: 'paint', yaw: 0.35 },
      { size: [0.5, 0.48, 0.7], at: [0.42, 0.24, -0.18], color: 'paint', yaw: -0.75 },
      { size: [0.5, 0.04, 0.5], at: [-0.42, 0.02, 0.62], color: 0x24272b, yaw: 0.5 },
      { size: [0.48, 0.04, 0.48], at: [0.95, 0.02, -0.4], color: 0x24272b, yaw: -0.4 },
      { size: [0.42, 0.2, 0.36], at: [0.05, 0.1, 0.5], color: 0x23262b, yaw: 0.9 },
      { size: [0.34, 0.16, 0.3], at: [0.72, 0.08, 0.3], color: 0x2b2e26, yaw: -0.3 },
      box([0.8, 0.012, 0.6], [0.3, 0.006, 0.55], 0x1b1d20),
    ],
  },
  // the mid-lane dumpster, upright and low (0.69 at the highest bag): tipped
  // over, from above it read as upside down
  dumpsterlow: {
    finish: 'metal',
    paints: [0x2f4a3a, 0x4a3a2f, 0x3b3f45],
    react: { on: 'hit', shake: { tip: 0.045, hop: 0.06, hz: 4.5, decay: 3.2 }, throws: { row: 'paper', n: 5, h: 0.75 }, flush: { rats: 2 }, rest: 7 },
    boxes: [
      box([0.15, 0.14, 0.15], [-0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [-0.7, 0.07, -0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, -0.35], RUBBER),
      box([1.7, 0.5, 0.95], [0, 0.39, 0], 'paint'),
      box([1.72, 0.06, 0.06], [0, 0.5, 0.5], 0x1e2224),
      box([1.72, 0.06, 0.06], [0, 0.5, -0.5], 0x1e2224),
      box([0.28, 0.16, 0.99], [-0.5, 0.3, 0], 0x1e2224),
      box([0.28, 0.16, 0.99], [0.5, 0.3, 0], 0x1e2224),
      box([1.74, 0.04, 0.99], [0, 0.66, 0], 0x1e2224),
      box([1.5, 0.03, 0.8], [0, 0.665, 0], 0x23262b),
      { size: [0.6, 0.06, 0.5], at: [-0.35, 0.66, 0.05], color: 0x2b2e26, yaw: 0.5 },
      { size: [0.52, 0.05, 0.44], at: [0.4, 0.655, -0.1], color: 0x23262b, yaw: -0.7 },
      { size: [0.84, 0.05, 0.9], at: [-0.44, 0.025, -0.98], color: 0x1e2224, yaw: 0.1 },
      { size: [0.84, 0.05, 0.9], at: [0.44, 0.025, -0.96], color: 0x1e2224, yaw: -0.14 },
      { size: [0.5, 0.2, 0.44], at: [-0.5, 0.1, 0.72], color: 0x23262b, yaw: 0.6 },
      { size: [0.42, 0.18, 0.36], at: [0.3, 0.09, 0.78], color: 0x2b2e26, yaw: -0.4 },
      box([0.9, 0.015, 0.7], [0.05, 0.007, 0.9], 0x1b1d20),
      { size: [0.6, 0.03, 0.5], at: [0.55, 0.05, 0.6], color: TARP, yaw: -0.3, flap: 0.25 },
    ],
  },

  dumpster: {
    finish: 'metal',
    paints: [0x2f4a3a, 0x4a3a2f, 0x3b3f45],
    boxes: [
      box([1.7, 1.1, 0.95], [0, 0.69, 0], 'paint'),
      box([1.72, 0.06, 0.06], [0, 0.6, 0.5], 0x1e2224),
      box([1.72, 0.06, 0.06], [0, 0.6, -0.5], 0x1e2224),
      box([0.84, 0.08, 0.97], [-0.43, 1.28, 0], 0x1e2224),
      box([0.84, 0.08, 0.97], [0.43, 1.36, 0], 0x1e2224),
      box([0.7, 0.03, 0.8], [0.5, 1.42, 0.05], TARP),
      { size: [0.03, 0.5, 0.8], at: [0.87, 1.16, 0.05], color: TARP, flap: 0.3 },
      box([0.15, 0.14, 0.15], [-0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [-0.7, 0.07, -0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, -0.35], RUBBER),
    ],
  },
  barricade: {
    topple: 0.35,
    boxes: [
      box([1.4, 0.22, 0.08], [0, 0.85, 0], ORANGE),
      box([1.4, 0.1, 0.08], [0, 0.62, 0], CHALK),
      box([0.08, 0.92, 0.5], [-0.6, 0.46, 0], IRON),
      box([0.08, 0.92, 0.5], [0.6, 0.46, 0], IRON),
    ],
  },
  cone: {
    finish: 'soft',
    topple: 0.3,
    boxes: [
      box([0.36, 0.04, 0.36], [0, 0.02, 0], 0x1a1a1c),
      box([0.22, 0.5, 0.22], [0, 0.29, 0], 0xd35a28),
      box([0.24, 0.08, 0.24], [0, 0.4, 0], 0xd9d3c3),
    ],
  },
  hydrant: {
    finish: 'soft',
    boxes: [
      box([0.26, 0.6, 0.26], [0, 0.3, 0], 0x8a2a22),
      box([0.3, 0.1, 0.3], [0, 0.66, 0], 0x9a3a30),
      box([0.5, 0.12, 0.12], [0, 0.42, 0], 0x8a2a22),
      box([0.12, 0.12, 0.3], [0, 0.42, 0.1], 0x8a2a22),
    ],
  },
  bench: {
    along: true,
    boxes: [
      box([0.08, 0.46, 0.5], [-0.78, 0.23, 0], IRON),
      box([0.08, 0.46, 0.5], [0.78, 0.23, 0], IRON),
      box([0.08, 0.5, 0.08], [-0.78, 0.7, -0.22], IRON),
      box([0.08, 0.5, 0.08], [0.78, 0.7, -0.22], IRON),
      box([0.06, 0.04, 0.42], [-0.78, 0.72, 0.02], IRON),
      box([0.06, 0.04, 0.42], [0.78, 0.72, 0.02], IRON),
      box([1.64, 0.04, 0.1], [0, 0.47, -0.16], 0x5a4530),
      box([1.64, 0.04, 0.1], [0, 0.47, -0.04], 0x5a4530),
      box([1.64, 0.04, 0.1], [0, 0.47, 0.08], 0x5a4530),
      box([1.64, 0.04, 0.1], [0, 0.47, 0.2], 0x5a4530),
      box([1.64, 0.1, 0.04], [0, 0.6, -0.24], 0x5a4530),
      box([1.64, 0.1, 0.04], [0, 0.75, -0.24], 0x5a4530),
      box([1.64, 0.1, 0.04], [0, 0.9, -0.24], 0x5a4530),
    ],
  },
  newsbox: {
    finish: 'metal',
    topple: 0.15,
    paints: [0x2a4a8a, 0x8a2a2a, 0x3a3a3a],
    boxes: [
      box([0.5, 0.95, 0.45], [0, 0.475, 0], 'paint'),
      box([0.4, 0.35, 0.02], [0, 0.65, 0.23], GLASS),
      box([0.16, 0.1, 0.06], [0.1, 0.35, 0.24], IRON),
    ],
  },
  // ── roof clutter, read from its top ─────────────────────────────────────
  rooftop: {
    finish: 'metal',
    boxes: [
      box([0.9, 0.6, 0.9], [0, 0.3, 0], IRON_LIT),
      box([0.6, 0.04, 0.6], [0, 0.62, 0], 0x1e2024),
      box([0.3, 0.5, 0.3], [0.75, 0.25, 0.45], IRON),
    ],
  },
  vent: {
    finish: 'metal',
    boxes: [
      box([0.22, 0.9, 0.22], [0, 0.45, 0], IRON),
      box([0.4, 0.12, 0.4], [0, 0.96, 0], IRON_LIT),
      box([0.3, 0.06, 0.3], [0, 1.05, 0], 0x1e2024),
    ],
  },
  tank: {
    finish: 'metal',
    boxes: [
      box([0.1, 0.6, 0.1], [-0.5, 0.3, -0.5], IRON),
      box([0.1, 0.6, 0.1], [0.5, 0.3, -0.5], IRON),
      box([0.1, 0.6, 0.1], [-0.5, 0.3, 0.5], IRON),
      box([0.1, 0.6, 0.1], [0.5, 0.3, 0.5], IRON),
      box([1.3, 1.2, 1.3], [0, 1.2, 0], 0x3a3630),
      box([1.36, 0.1, 1.36], [0, 1.82, 0], 0x2c2a26),
    ],
  },
  hatch: {
    finish: 'metal',
    boxes: [
      box([1.0, 0.95, 1.2], [0, 0.475, 0], IRON_LIT),
      box([1.04, 0.08, 1.24], [0, 0.98, 0], 0x1e2024),
      box([0.6, 0.7, 0.06], [0, 0.4, 0.62], 0x1a1c20),
    ],
  },
  skylight: {
    finish: 'metal',
    boxes: [
      box([1.7, 0.25, 1.1], [0, 0.125, 0], IRON_LIT),
      box([1.5, 0.04, 0.9], [0, 0.26, 0], 0x1c2a34),
    ],
  },

  // ── the park ───────────────────────────────────────────────────────────
  railing: { finish: 'metal', span: 3, boxes: railing(), react: { on: 'hit', shake: { tip: 0.018, hop: 0, hz: 12, decay: 6 }, rest: 0.2 } },
  balustrade: { finish: 'stone', span: 3, boxes: balustrade(), react: { on: 'hit', throws: { row: 'grit', n: 3, h: 0.6 }, rest: 0.3 } },
  // a wall to the ball and a trip to a body (`EncounterDef.trip`)
  edging: { finish: 'stone', span: 3, boxes: edging() },
  // the terrace's lip, standing on the lower lawn, its cap a hand above the path
  retaining: {
    finish: 'stone',
    noFoot: true,
    boxes: [
      box([0.5, 0.95, 2.0], [0, 0.475, 0], STONE_DARK),
      box([0.62, 0.08, 2.0], [0, 0.99, 0], STONE),
    ],
  },
  steps: { finish: 'stone', boxes: steps(0.9) },
  rubble: {
    finish: 'stone',
    boxes: [
      { size: [0.32, 0.2, 0.26], at: [0, 0.1, 0], color: STONE, yaw: 0.3 },
      { size: [0.16, 0.16, 0.44], at: [0.3, 0.08, 0.2], color: STONE_PALE, yaw: -0.7 },
      { size: [0.22, 0.14, 0.2], at: [-0.28, 0.07, -0.2], color: STONE_DARK, yaw: 1.1 },
    ],
  },
  globelamp: {
    finish: 'metal',
    boxes: [
      box([0.44, 0.3, 0.44], [0, 0.15, 0], IRON),
      box([0.32, 0.12, 0.32], [0, 0.36, 0], IRON_LIT),
      { ...box([0.16, 2.3, 0.16], [0, 1.55, 0], IRON), taper: [0.25, 0.25] },
      box([0.24, 0.1, 0.24], [0, 2.75, 0], IRON_LIT),
      box([0.5, 0.06, 0.5], [0, 2.9, 0], IRON),
      box([0.42, 0.52, 0.42], [0, 3.2, 0], { lit: 0xd8f0d0 }),
      box([0.05, 0.56, 0.05], [0.24, 3.2, 0.24], IRON),
      box([0.05, 0.56, 0.05], [-0.24, 3.2, 0.24], IRON),
      box([0.05, 0.56, 0.05], [0.24, 3.2, -0.24], IRON),
      box([0.05, 0.56, 0.05], [-0.24, 3.2, -0.24], IRON),
      box([0.54, 0.06, 0.54], [0, 3.5, 0], IRON),
      box([0.4, 0.14, 0.4], [0, 3.6, 0], IRON_LIT),
      box([0.22, 0.12, 0.22], [0, 3.72, 0], IRON),
      box([0.06, 0.16, 0.06], [0, 3.85, 0], IRON),
    ],
    glow: { at: [0, 3.2, 0], pool: [1.2, 0, 0], poolRadius: 2.4, haloRadius: 1.3, color: 0xc8e8c0, mode: 'steady' },
    react: { ...LAMP_REACT, reach: 1.6, throws: { row: 'sparks', n: 5, h: 3.2 } },
  },
  tree: { ...grown(OAKS, LEAF), react: TREE_REACT },
  poplar: { paints: LEAF, boxes: poplar(), crown: { at: [0, 5.3, 0], rx: 0.6, ry: 3.6 }, react: TREE_REACT },
  treebare: { ...grown(BARES), react: BARE_REACT },
  treefar: { paints: LEAF, boxes: farTree(), crown: { at: [0, 4.8, 0], rx: 1.3, ry: 1.9 } },
  bush: { ...grown(BUSHES, LEAF), react: BUSH_REACT },
  hedge: {
    finish: 'soft',
    crown: { at: [0, 0.75, 0], rx: 0.7, ry: 0.65, blend: 0.6 },
    boxes: [
      { size: [0.9, 1.1, 3.9], at: [0, 0.55, 0], color: 0x28331c, leaf: true },
      { size: [0.95, 0.36, 1.6], at: [0, 1.24, -1.0], color: 0x2e3a22, leaf: true },
      { size: [0.9, 0.3, 1.4], at: [0, 1.2, 0.9], color: 0x2a3620, leaf: true },
      { size: [0.62, 0.26, 0.8], at: [0.02, 1.32, 0.1], color: 0x33402a, leaf: true },
    ],
  },
  bandstand: {
    finish: 'stone',
    boxes: bandstand(),
    glow: { at: [0, 2.7, 0], pool: [0, 0, 0], poolRadius: 2.6, haloRadius: 1.5, color: 0xffc98a, mode: 'steady' },
  },
  fountain: { finish: 'stone', boxes: fountain() },
  flowerbed: { finish: 'stone', boxes: flowerbed() },
  // the one thing that stands over the lane, well past where any body appears
  gate: { finish: 'stone', boxes: gate() },
  obelisk: {
    finish: 'stone',
    boxes: [
      box([1.8, 0.4, 1.8], [0, 0.2, 0], STONE_DARK),
      box([1.2, 1.1, 1.2], [0, 0.95, 0], STONE),
      box([1.32, 0.12, 1.32], [0, 1.56, 0], STONE_PALE),
      // the shaft in one line from its plinth to its point, the drums' joints kept
      { ...box([0.7, 2.4, 0.7], [0, 2.8, 0], STONE), taper: [0.11, 0.11] },
      { ...box([0.62, 2.2, 0.62], [0, 5.05, 0], STONE), taper: [0.16, 0.16] },
      { ...box([0.52, 1.4, 0.52], [0, 6.8, 0], STONE_PALE), taper: [0.24, 0.24] },
      { size: [0.4, 0.5, 0.4], at: [0, 7.75, 0], color: STONE_PALE, taper: [0.92, 0.92] },
    ],
  },
  // grass tufts, placed in clumps; a crown far below the ground gives every
  // face the lawn's up normal, so a tuft is lit as surface
  tuft: {
    noFoot: true,
    crown: { at: [0, -6, 0], rx: 1, ry: 1, blend: 0.8 },
    boxes: [
      { size: [0.1, 0.2, 0.06], at: [0, 0.1, 0], color: 0x4a5a30, yaw: 0.3, leaf: true },
      { size: [0.08, 0.16, 0.06], at: [0.07, 0.08, 0.02], color: 0x55632f, yaw: -0.8, leaf: true },
      { size: [0.09, 0.14, 0.05], at: [-0.06, 0.07, -0.03], color: 0x3f4d28, yaw: 1.4, leaf: true },
    ],
  },
  leaves: { finish: 'flat', flat: true, boxes: [box([0.9, 0.005, 0.7], [0, 0.0025, 0], 0x6a3f1e)], wear: { skip: 0.35, len: [0.5, 1], fade: [0.55, 1] } },
  tent: {
    finish: 'soft',
    along: true,
    paints: CANVAS,
    boxes: [
      { size: [1.5, 0.06, 2.2], at: [0.62, 0.72, 0], color: 'paint', roll: -0.62 },
      { size: [1.5, 0.06, 2.2], at: [-0.62, 0.72, 0], color: 'paint', roll: 0.62 },
      box([0.08, 0.3, 2.2], [1.24, 0.15, 0], 'paint'),
      box([0.08, 0.3, 2.2], [-1.24, 0.15, 0], 'paint'),
      box([0.1, 0.12, 2.3], [0, 1.12, 0], 0x4a4636),
      box([2.3, 0.9, 0.06], [0, 0.45, 1.1], 'paint'),
      box([2.3, 0.9, 0.06], [0, 0.45, -1.1], 'paint'),
      box([0.7, 0.85, 0.05], [0, 0.42, 1.14], 0x141412),
      { size: [0.03, 1.1, 0.03], at: [1.6, 0.5, 0.6], color: CHALK, roll: 1.1 },
      { size: [0.03, 1.1, 0.03], at: [-1.6, 0.5, -0.6], color: CHALK, roll: -1.1 },
    ],
  },
  cot: {
    finish: 'soft',
    topple: 0.2,
    boxes: [
      box([0.7, 0.06, 1.9], [0, 0.42, 0], IRON),
      box([0.64, 0.12, 1.84], [0, 0.5, 0], 0x5a5e58),
      box([0.05, 0.4, 0.05], [-0.3, 0.2, 0.85], IRON),
      box([0.05, 0.4, 0.05], [0.3, 0.2, 0.85], IRON),
      box([0.05, 0.4, 0.05], [-0.3, 0.2, -0.85], IRON),
      box([0.05, 0.4, 0.05], [0.3, 0.2, -0.85], IRON),
      { size: [0.62, 0.05, 0.9], at: [0.06, 0.585, 0.3], color: 0x4a3a30, yaw: 0.08 },
    ],
  },
  // ── the temple ─────────────────────────────────────────────────────────
  // a base under a coping that overhangs it: a stepped edge that holds a line of light
  ledge: {
    finish: 'stone', noFoot: true,
    boxes: [box([0.44, 0.19, 0.98], [0, 0.095, 0], MARBLE_DARK), box([0.52, 0.06, 0.98], [0, 0.22, 0], MARBLE), box([0.46, 0.012, 0.98], [0, 0.256, 0], MARBLE_LINE)],
  },
  // the margin inside the balustrade: the only thing that lies in the lane
  templeborder: { finish: 'flat', flat: true, noFoot: true, boxes: [box([0.4, 0.004, 0.98], [0, 0.002, 0], MARBLE_DARK), box([0.06, 0.004, 0.98], [0.23, 0.002, 0], MARBLE_LINE)] },
  templepaving: { finish: 'stone', noFoot: true, boxes: [box([0.62, 0.06, 0.98], [0, 0.03, 0], MARBLE_DARK), box([0.62, 0.012, 0.05], [0, 0.066, 0.465], MARBLE_LINE)] },
  templerail: {
    finish: 'stone',
    span: 3, boxes: templeRail(),
    react: { on: 'hit', throws: { row: 'chips', n: 2, h: 0.7 }, pulse: { color: 0xd8ccff, radius: 2.3, seconds: 0.6, gain: 0.8 }, rest: 0 },
  },
  pillarsun: {
    finish: 'stone',
    boxes: pillar(true),
    glow: { at: [0, 4.67, 0], pool: [1.7, 0, 0], poolRadius: 2.8, haloRadius: 1.4, color: 0xffc080, mode: 'steady' },
  },
  pillarmoon: {
    finish: 'stone',
    boxes: pillar(false),
    glow: { at: [0, 4.67, 0], pool: [1.7, 0, 0], poolRadius: 2.8, haloRadius: 1.4, color: 0xc4d2ff, mode: 'steady' },
  },
  column: { finish: 'stone', boxes: column() },
  brazier: {
    finish: 'stone',
    boxes: brazier(),
    react: { on: 'near', reach: 1.7, light: 'flare', say: 'flare', rest: 1.8 },
    glow: { at: [0, 1.72, 0], pool: [1.3, 0, 0], poolRadius: 2.3, haloRadius: 0.8, color: 0xffa040, mode: 'fire' },
  },
  templedoor: {
    finish: 'stone',
    boxes: templeDoor(),
    glow: { at: [0, 3.4, -0.2], pool: [0, 0, 1.6], poolRadius: 3.2, haloRadius: 2.6, color: 0x7f8fc8, mode: 'steady' },
  },
  noticeboard: {
    boxes: [
      box([0.1, 1.9, 0.1], [-0.6, 0.95, 0], 0x3a3428),
      box([0.1, 1.9, 0.1], [0.6, 0.95, 0], 0x3a3428),
      box([1.4, 0.9, 0.08], [0, 1.5, 0], 0x2e3a2e),
      box([1.1, 0.6, 0.02], [0, 1.5, 0.05], CHALK),
      box([0.36, 0.26, 0.015], [-0.3, 1.55, 0.065], 0xd8d0b0),
      box([0.3, 0.3, 0.015], [0.28, 1.48, 0.065], 0xc8c0a0),
      box([1.5, 0.06, 0.3], [0, 2.0, 0], 0x3a3428),
    ],
  },
};

/** half-extents on the ground plane before placement, for the line rule (a
 *  posed prop's footprint is `propBounds` in dress.ts) */
export function extent(kind: PropKind): { hx: number; hz: number } {
  let hx = 0;
  let hz = 0;
  for (const b of PROPS[kind].boxes) {
    const c = b.yaw === undefined ? 1 : Math.abs(Math.cos(b.yaw));
    const s = b.yaw === undefined ? 0 : Math.abs(Math.sin(b.yaw));
    hx = Math.max(hx, Math.abs(b.at[0]) + (b.size[0] * c + b.size[2] * s) / 2);
    hz = Math.max(hz, Math.abs(b.at[2]) + (b.size[0] * s + b.size[2] * c) / 2);
  }
  return { hx, hz };
}
