// THE PROP TABLE — everything the set can stand up, as lists of boxes. The
// same idea as body.ts: every box of every prop is one instance of one unit
// cube, so a fully dressed street is one draw call (two, counting the boxes
// that glow) however much is in it. Static after a scene swap — the dresser
// writes these once, not per frame.
//
// Prop space: origin on the ground under the prop, +x to the RIGHT of the
// lane (sim +x), +y up, +z toward the CAMERA — which is sim −y, down the
// arena toward the paddle. A prop is authored for the left side of the lane;
// a mirrored rule turns it 180° for the right, so anything that reaches into
// the lane (a lamp's arm) is authored reaching +x.
//
// WHAT THE CAMERA CAN SEE decides how a prop is built. Under the pitched
// orthographic view a face toward the lane (±x) is edge-on and invisible;
// what reads is a prop's TOP and its face toward the paddle (+z), and a
// thing at height h draws h·tan(pitch) further up the screen. So the walls
// of the lane are not walls — they are a BARRICADE LINE of pieces with a
// wide top and a profiled end (`span` is their length along the lane), laid
// flush to the lane so the ball visibly meets concrete, burlap, plywood and
// steel. And no box beside the lane may reach over it: the ball is not
// allowed to vanish behind a lamp head for a frame. `test/dress.test.ts`
// holds every placed box to that.
//
// The same projection rules out a far anchor ACROSS the corridor: tall, it
// projects off the top; low enough to see, it hides the strip the horde
// walks in on. An overpass was tried and could not be seen. The far end is
// LIGHT — the last lamp stutters, a dead signal on the corner blinks.

import type { DebrisKind, PropKind, SoundKey } from '../../config.ts';
import type { V3 } from '../body.ts';
import { type GrownTree, growTree } from './grow.ts';

/** A box's colour: fixed, the instance's paint slot, or lit (drawn unlit and
 *  glowing, from the second mesh). */
export type PropColor = number | 'paint' | { lit: number };

export interface PropBox {
  size: V3;
  /** box centre, prop-local */
  at: V3;
  color: PropColor;
  /** yaw about the prop's own up axis, radians */
  yaw?: number;
  /** …and a ROLL about the prop's z, after the yaw (2026-09-18): a sloped
   *  panel — a tent's roof, a flight of steps' stringer. Nothing else in
   *  the table needed a box that was not level. */
  roll?: number;
  /** ON THE WIND: swings the box about its top edge (its local z axis) by
   *  up to this many radians — a hanging sheet. Makes the box a mover the
   *  scenery poses every frame. */
  flap?: number;
  /** DRAWN AS A CYLINDER (2026-09-18), in a second mesh of its own: `size`
   *  is the diameter across x and z and the height in y, so an uneven size
   *  is an elliptical column. A round thing wants to BE round — a bandstand
   *  floor, a fountain basin — and no arrangement of boxes is a circle
   *  (see the `disc` this replaced, and the star before it). The whole set's round things are one extra draw call, because
   *  they are one more instanced geometry and nothing else about them
   *  differs: same cel material, same lamp light, same shadow. A cylinder
   *  is bounded by its own box, so every footprint and lane test reads it
   *  conservatively and no rule had to learn about it. */
  round?: boolean;
  /** A LEAF (2026-09-18): lit by the prop's CROWN rather than by its own
   *  six faces (`PropDef.crown`, `cel.ts`), its colour drawn a lot light or
   *  dark and warm or cool at dress time, and swaying on the wind in the
   *  vertex shader — a crown of these reads as one volume and moves as one
   *  thing, for no matrix write and no draw. */
  leaf?: boolean;
}

/** THE CROWN a prop's leaf boxes are lit by: its centre in prop space and
 *  its radii, across and up. The cel material shades a leaf box with the
 *  ellipsoid's normal where the box sits, not the box's own, and the two
 *  radii are what keep a poplar's column from being lit like a ball.
 *  `blend` overrides `set.foliage.blend` for a prop whose facets should
 *  keep a little of themselves (a clipped hedge). */
export interface CrownDef {
  at: V3;
  rx: number;
  ry: number;
  blend?: number;
}

/**
 * Light a prop gives off. Always two things, because that is what reads as a
 * source rather than a painted patch: a POOL where it lands on the ground,
 * and a HALO in the air at the source itself. If the dresser makes it REAL
 * (`repeat.lights`, `place.light`) the pool is baked into the ground, lands
 * on whatever stands in it and throws shadows (`set/light.ts`); otherwise
 * it is a painted sprite and lights nothing.
 */
export interface PropGlow {
  at: V3;
  pool: V3;
  /** how far the light reaches from the pool's centre — the hood's edge for
   *  a real lamp, the sprite's half-size for a painted one */
  poolRadius: number;
  /** how much longer the pool is along the lane (the prop's local z) than
   *  across it. The street lamp is round since 2026-09-16 — a stretched
   *  pool read as a smear down the road, not as a head throwing along it */
  poolStretch?: number;
  /** how far the halo at the source reaches; 0 for none */
  haloRadius: number;
  color: number;
  /** blink: a slow on/off, a dead signal on flash */
  /** …or a FIRE (2026-09-22): it wanders rather than stutters, never goes
   *  out at dawn, and with a real light behind it BURNS — the set spawns
   *  flames at it (`SET.torch`) */
  mode: 'steady' | 'blink' | 'fire';
}

/**
 * HOW A PROP ANSWERS THE BALL (2026-09-22) — the set's interactivity, and
 * all of it PRESENTATION: nothing here reaches back into play, the one
 * thing that does being the wreck's alarm, which is the sim's
 * (`board.hazard.alarm`). `render/set/react.ts` reads these; the sound of
 * the contact itself is the planner's, off `PROP_VOICES` — what a prop
 * SAYS here is only what the sim does not already sound.
 */
export interface PropReact {
  /** what sets it off: the ball ON it (`hit` — a hazard, or a barricade
   *  piece the wall's contact lands on), the ball striking the wall within
   *  `reach` of it (`wall`), or a ball passing within `reach` (`near`) */
  on: 'hit' | 'wall' | 'near';
  reach?: number;
  /** THE SPRING: it tips away from the blow by up to `tip` radians and
   *  hops `hop` units, ringing at `hz` and dying at `decay` a second — a
   *  faster ball, more of both */
  shake?: { tip: number; hop: number; hz: number; decay: number };
  /** its crown shakes: the leaves' sway times this, dying over `rest` */
  rustle?: number;
  /** what it throws (`vfx.debris`), how many, from how high; `hard` is the
   *  ball's speed over its cap a throw needs (a window only breaks hard) */
  throws?: { row: DebrisKind; n: number; h: number; hard?: number };
  /** what bolts out of it: rats along the road, crows up out of it */
  flush?: { rats?: number; crows?: number };
  /** its own light answers: a lamp STUTTERS, a fire FLARES, and the
   *  warning lamps near a barrier RACE */
  light?: 'stutter' | 'flare' | 'race';
  /** its indicators BLINK — the lenses of this colour (`INDICATOR`) and a
   *  pool of amber on the road under each corner — for `chirp` seconds on a
   *  blow, and for as long as an alarm wails; `head` is where the
   *  headlights throw white onto the road while it wails */
  blink?: { hz: number; chirp: number; corners: [number, number][]; head?: [number, number] };
  /** A LIGHT ON THE FLOOR where the ball struck, growing as it fades (the
   *  temple's marble) */
  pulse?: { color: number; radius: number; seconds: number; gain: number };
  /** what it says through the ear, spatially, at the prop */
  say?: SoundKey;
  /** seconds before the light, the flush and the voice answer again; the
   *  spring and the throw answer every blow */
  rest: number;
}

export interface PropDef {
  boxes: PropBox[];
  /** how it answers the ball (`PropReact`) */
  react?: PropReact;
  /** ARCHETYPES (2026-09-18): the grown trees come four to a kind, and the
   *  dresser stands one at random per placement — `boxes` is the first of
   *  them, and what the line rule and the footprint tests read */
  variants?: PropBox[][];
  /** the crown its leaf boxes are lit by (`PropBox.leaf`) */
  crown?: CrownDef;
  glow?: PropGlow;
  /** the palette its paint slot is drawn from when a rule gives none */
  paints?: number[];
  /** Lies flat on the road and may be placed INSIDE the lane — a painted
   *  marking, and nothing else: anything with a rim reads as a zig-zag ring
   *  at this size (a drain cover was tried). Everything else stands clear. */
  flat?: boolean;
  /** leaves no footprint for the scatter rule to avoid — the kerb, which is
   *  everywhere and which pavement furniture is allowed right up against */
  noFoot?: boolean;
  /** scattered along the lane rather than at any angle: things that were
   *  parked, not dropped */
  along?: boolean;
  /** a barricade piece: its length along the lane, for the `line` rule */
  span?: number;
  /** a vehicle that was FLEEING: always nosed toward the player, whichever
   *  rule placed it, because that is the way out and the way everyone ran */
  flee?: boolean;
  /** chance, when scattered, of lying on its side — knocked over in the
   *  rush: a bin, a cone, a sawhorse */
  topple?: number;
  /** WORN (2026-09-17): a marking that has been driven over for years.
   *  Each placement rolls its own — `skip` gone entirely, length scaled
   *  within `len`, paint dimmed within `fade` — off the dresser's stream,
   *  so a board's wear is its seed's. Factory-fresh paint on a ruined
   *  street was the tell. */
  wear?: { skip: number; len: [number, number]; fade: [number, number] };
}

const box = (size: V3, at: V3, color: PropColor, yaw?: number): PropBox => (yaw === undefined ? { size, at, color } : { size, at, color, yaw });

// the street's furniture palette — municipal greys, rust, dead glass
const IRON = 0x2c2e33;
const IRON_LIT = 0x3a3d44;
const GLASS = 0x0e1216;
const RUBBER = 0x0f1012;
const CHROME = 0x2a2b2f;
const PAINT_WORN = 0x7a7460;
const TARP = 0x2a4c7c;
const ORANGE = 0xc2582a;
const CHALK = 0xbdb7a8;
// the park's palette: stone, bark, and three leaf colours for an autumn
// that has not finished — dark olive, a greener olive, a rust
const STONE = 0x5a5750;
const STONE_PALE = 0x6b685f;
const STONE_DARK = 0x4a473f;
/** the steps' treads, paler still: they lie below the path in its shadow
 *  and have to read as a flight going down, not a hole */
const TREAD = 0x8a8578;
const BARK = 0x3a3028;
const BARK_LIGHT = 0x4a3d30;
// …ONE leaf colour a tree, since 2026-09-18: the light side and the shade
// side are the crown normal's (`cel.ts`), and the per-box lots are the
// dresser's (`set.foliage.lot`); the deep-shade and lit-top layers this
// used to carry were lighting baked into paint, and read as different boxes
const LEAF = [0x34432a, 0x3c4d2c, 0x47482a];
const CANVAS = [0x7a745a, 0x6e6a52, 0x8f8d80];
// the park's municipal paint: a bandstand green
const PAINT_GREEN = 0x2e4a3a;
const CAR_PAINTS = [0x3b4250, 0x5a3a3a, 0x4a5340, 0x2e2e33, 0x6a5a3a, 0x7a7a7e, 0x2a3a5a];
/** AN INDICATOR's lens, unlit amber glass: `react.ts` finds the lenses it
 *  blinks by this colour, so it is one no other lens may share */
export const INDICATOR = 0x4a3008;

/** the wheels, bumpers and lights every vehicle shares, for a body `w` wide
 *  and `l` long with its axles `ax` from centre */
function running(w: number, l: number, ax: number, wheel: number): PropBox[] {
  const hx = w / 2 - 0.08;
  return [
    box([0.24, wheel, wheel], [-hx, wheel / 2, ax], RUBBER),
    box([0.24, wheel, wheel], [hx, wheel / 2, ax], RUBBER),
    box([0.24, wheel, wheel], [-hx, wheel / 2, -ax], RUBBER),
    box([0.24, wheel, wheel], [hx, wheel / 2, -ax], RUBBER),
    box([w + 0.04, 0.16, 0.14], [0, 0.36, l / 2 + 0.05], CHROME),
    box([w + 0.04, 0.16, 0.14], [0, 0.36, -l / 2 - 0.05], CHROME),
    box([0.32, 0.12, 0.05], [-w / 3, 0.72, l / 2 + 0.02], CHALK),
    box([0.32, 0.12, 0.05], [w / 3, 0.72, l / 2 + 0.02], CHALK),
    // tail lights stay faintly lit: a dead car still reads as a car at night
    box([0.34, 0.12, 0.05], [-w / 3, 0.72, -l / 2 - 0.02], { lit: 0x6a1a12 }),
    box([0.34, 0.12, 0.05], [w / 3, 0.72, -l / 2 - 0.02], { lit: 0x6a1a12 }),
    // THE INDICATORS (2026-09-22): four corners of dark amber glass, dead
    // until a blow or an alarm blinks them (`PropReact.blink`) — on the
    // corners' tops too, because from this camera a car is its top
    box([0.12, 0.1, 0.05], [-w / 2 + 0.07, 0.72, l / 2 + 0.02], { lit: INDICATOR }),
    box([0.12, 0.1, 0.05], [w / 2 - 0.07, 0.72, l / 2 + 0.02], { lit: INDICATOR }),
    box([0.12, 0.1, 0.05], [-w / 2 + 0.07, 0.72, -l / 2 - 0.02], { lit: INDICATOR }),
    box([0.12, 0.1, 0.05], [w / 2 - 0.07, 0.72, -l / 2 - 0.02], { lit: INDICATOR }),
    box([0.14, 0.03, 0.2], [-w / 2 + 0.1, 0.68, l / 2 - 0.12], { lit: INDICATOR }),
    box([0.14, 0.03, 0.2], [w / 2 - 0.1, 0.68, l / 2 - 0.12], { lit: INDICATOR }),
  ];
}

// ── HOW THINGS ANSWER THE BALL (`PropReact`, 2026-09-22) ─────────────────
/** a car, any car: it rocks on its springs, its indicators blink twice,
 *  and a hard enough ball takes a window out. The wreck mid-lane wails
 *  too (`board.hazard.alarm`), which blinks the same lights for as long */
const CAR_REACT: PropReact = {
  on: 'hit', shake: { tip: 0.055, hop: 0.035, hz: 3.2, decay: 2.2 },
  throws: { row: 'glass', n: 7, h: 1.1, hard: 0.72 },
  blink: { hz: 2.6, chirp: 0.7, corners: [[-0.85, 2.1], [0.85, 2.1], [-0.85, -2.1], [0.85, -2.1]], head: [0, 3.4] },
  rest: 0.5,
};
const VAN_REACT: PropReact = { ...CAR_REACT, shake: { tip: 0.035, hop: 0.02, hz: 2.6, decay: 2.4 }, blink: { ...CAR_REACT.blink!, corners: [[-0.9, 2.3], [0.9, 2.3], [-0.9, -2.3], [0.9, -2.3]] } };
/** a lamp beside the wall the ball struck: the head stutters and spits */
const LAMP_REACT: PropReact = { on: 'wall', reach: 1.4, light: 'stutter', throws: { row: 'sparks', n: 5, h: 4.2 }, say: 'spark', rest: 7 };
/** a tree along the lawn beside the wall the ball struck: the crown
 *  shakes, leaves come down, and the crows in it go */
const TREE_REACT: PropReact = { on: 'wall', reach: 5.5, rustle: 2.6, throws: { row: 'leaf', n: 5, h: 3.4 }, flush: { crows: 2 }, rest: 6 };
/** …a bare one has no leaves to lose, and a bush no crows to put up */
const BARE_REACT: PropReact = { on: 'wall', reach: 5.5, rustle: 2.6, flush: { crows: 2 }, rest: 6 };
const BUSH_REACT: PropReact = { on: 'wall', reach: 3.2, rustle: 2.6, throws: { row: 'leaf', n: 3, h: 0.8 }, rest: 6 };

/** a wall of sandbags: two bags deep, courses staggered, each bag its own
 *  slight yaw so the wall reads as stacked and not extruded */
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

/** THE RAILING — the park's boundary, on a stone plinth: uprights on a
 *  pitch, a top rail with spear tips, a mid rail. The plinth is what the
 *  ball meets, and it stands past 0.4 so the continuity test reads it as
 *  the wall it is. */
function railing(): PropBox[] {
  const out: PropBox[] = [box([0.5, 0.42, 2.98], [0, 0.21, 0], STONE)];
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

/** THE BALUSTRADE — the terrace's edge: a base course, balusters on a
 *  pitch, and a stone coping the ball rebounds off */
function balustrade(): PropBox[] {
  const out: PropBox[] = [box([0.5, 0.2, 2.98], [0, 0.1, 0], STONE_DARK)];
  for (let i = 0; i < 7; i++) out.push(box([0.16, 0.5, 0.16], [0, 0.45, -1.32 + i * 0.44], STONE));
  out.push(box([0.5, 0.14, 2.98], [0, 0.77, 0], STONE_PALE));
  return out;
}

/** the hooped edging: a stone kerb, a rail, and hoops on a pitch */
function edging(): PropBox[] {
  const out: PropBox[] = [box([0.5, 0.16, 2.98], [0, 0.08, 0], STONE_DARK), box([0.05, 0.05, 2.98], [0, 0.4, 0], IRON)];
  for (let i = 0; i < 7; i++) out.push(box([0.05, 0.3, 0.05], [0, 0.27, -1.35 + i * 0.45], IRON));
  return out;
}

/** THE STEPS down to the sunken garden, where the balustrade is not: four
 *  treads going over the edge toward −x, from the path's level to the
 *  lawn's (`ground.drop`), between two stringer walls that stand a little
 *  proud so the balustrade's ends have something to stop against; a few
 *  broken balusters lie on the top tread. Authored at the path's height —
 *  the treads are BELOW zero, which is the whole point of them. */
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

/** a round thing, as one cylinder instance: `size` is its diameter */
const round = (size: number, h: number, y: number, color: PropColor, x = 0, z = 0): PropBox => ({ size: [size, h, size], at: [x, y, z], color, round: true });

/** THE BANDSTAND in the garden: a round stone plinth with a step up to it,
 *  eight turned posts with a rail between them, a three-tier roof and a
 *  finial, and the festoon still lit under the eaves — the one warm light
 *  down there, and the garden's centrepiece. Round things are CYLINDERS
 *  since 2026-09-18: the floor and the roof were stacks of turned squares
 *  and wore sixteen teeth apiece from a camera that looks straight down
 *  on them. */
function bandstand(): PropBox[] {
  const out: PropBox[] = [
    // the plinth, the floor proud of it, and the step up at the entrance
    round(3.7, 0.22, 0.11, STONE_DARK),
    round(3.4, 0.16, 0.3, STONE),
    box([1.2, 0.18, 0.5], [0, 0.09, 1.95], STONE_PALE),
    // three roof tiers and the finial
    round(3.9, 0.2, 2.9, 0x2e3a3a),
    round(2.6, 0.35, 3.15, 0x35423f),
    round(1.3, 0.35, 3.45, 0x3a4844),
    round(0.16, 0.5, 3.85, IRON),
    round(0.3, 0.26, 4.12, IRON),
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    // a turned column, not a square post
    out.push(round(0.16, 2.5, 1.6, PAINT_GREEN, Math.cos(a) * 1.45, Math.sin(a) * 1.45));
    const b = a + Math.PI / 8;
    // the rail, all round but the entrance, and the festoon between the posts
    if (k !== 2) out.push({ size: [1.1, 0.06, 0.06], at: [Math.cos(b) * 1.45, 0.95, Math.sin(b) * 1.45], color: PAINT_GREEN, yaw: -(b + Math.PI / 2) });
    out.push(box([0.11, 0.11, 0.11], [Math.cos(b) * 1.75, 2.68, Math.sin(b) * 1.75], { lit: 0xffd9a0 }));
  }
  return out;
}

/** the dry fountain: a round basin with leaves gone to silt in it and a
 *  pale rim, a pedestal, two bowls and an urn — nine cylinders, where it
 *  was nineteen boxes pretending to be circles */
function fountain(): PropBox[] {
  return [
    round(2.8, 0.55, 0.275, STONE),
    round(2.9, 0.08, 0.59, STONE_PALE),
    round(2.2, 0.5, 0.25, 0x2a2c26),
    round(0.5, 0.9, 0.95, STONE_PALE),
    round(1.3, 0.18, 1.45, STONE_PALE),
    round(1.0, 0.1, 1.5, 0x2a2c26),
    round(0.28, 0.6, 1.85, STONE),
    round(0.44, 0.4, 2.3, STONE_PALE),
    round(0.3, 0.2, 2.6, STONE),
  ];
}

/** a bed: a stone rim, dark soil, and the planting gone to seed in four
 *  colours — box, a dead rose, ochre grass, a dark shrub */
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
    ...plants.map(([x, z, w, h, d, c, yaw]): PropBox => ({ size: [w, h, d], at: [x, 0.18 + h / 2, z], color: c, yaw })),
  ];
}

/** THE GROWN TREES (`grow.ts`, 2026-09-18): four archetypes a kind, grown
 *  at load and shared; the dresser stands one per placement at a scale of
 *  its own. The oak and the bare tree used to be one hand-placed table
 *  each — every oak the same oak, and a bare tree six limbs at fixed rolls
 *  that read as antennae from above. */
const OAKS = [11, 12, 13, 14].map((seed) => growTree('oak', seed, BARK, BARK_LIGHT));
const BARES = [21, 22, 23, 24].map((seed) => growTree('bare', seed, BARK, BARK_LIGHT));
const BUSHES = [31, 32, 33, 34].map((seed) => growTree('bush', seed, BARK, BARK_LIGHT));
const grown = (list: GrownTree[], paints?: number[]): PropDef => ({
  ...(paints ? { paints } : {}),
  boxes: list[0].boxes,
  variants: list.map((g) => g.boxes),
  crown: list[0].crown,
});

/** THE POPLAR: a column nine units tall. One leaf colour since the crown
 *  normal (2026-09-18) — the column's shade side and lit tip are the
 *  LIGHT's now, graded over a tall narrow ellipsoid, where they used to be
 *  three paints stacked (and read as three boxes stacked). */
function poplar(): PropBox[] {
  return [
    box([0.3, 2.2, 0.3], [0, 1.1, 0], BARK),
    { size: [1.2, 2.2, 1.2], at: [0, 3.0, 0], color: 'paint', yaw: 0.2, leaf: true },
    { size: [1.15, 2.2, 1.15], at: [0.05, 4.6, 0], color: 'paint', yaw: 0.7, leaf: true },
    { size: [0.95, 1.8, 0.95], at: [-0.05, 6.3, 0.05], color: 'paint', yaw: 1.2, leaf: true },
    { size: [0.6, 1.2, 0.6], at: [0, 7.6, 0], color: 'paint', yaw: 0.4, leaf: true },
    { size: [0.3, 0.6, 0.3], at: [0, 8.4, 0], color: 'paint', yaw: 0.9, leaf: true },
  ];
}

/** the treeline's tree: a trunk and a rounded crown, five boxes — a
 *  silhouette in the haze needs no more */
function farTree(): PropBox[] {
  return [
    box([0.4, 2.6, 0.4], [0, 1.3, 0], BARK),
    { size: [2.6, 1.6, 2.4], at: [0, 3.6, 0], color: 'paint', yaw: 0.3, leaf: true },
    { size: [2.2, 1.6, 2.2], at: [0.2, 4.6, -0.1], color: 'paint', yaw: 0.9, leaf: true },
    { size: [1.6, 1.2, 1.6], at: [-0.1, 5.6, 0.1], color: 'paint', yaw: 0.2, leaf: true },
    { size: [1.0, 0.8, 1.0], at: [0.1, 6.3, 0], color: 'paint', yaw: 1.1, leaf: true },
  ];
}

/** THE PARK GATE (see `gate`): piers, urns, the leaves swung open, the arch */
function gate(): PropBox[] {
  const out: PropBox[] = [];
  for (const side of [-1, 1]) {
    const x = side * 5.6;
    out.push(
      box([0.9, 3.0, 0.9], [x, 1.5, 0], STONE),
      box([1.1, 0.25, 1.1], [x, 3.12, 0], STONE_PALE),
      box([0.5, 0.6, 0.5], [x, 3.55, 0], STONE),
      box([0.34, 0.2, 0.34], [x, 3.95, 0], STONE_PALE),
      // the leaf, swung open against the wall
      { size: [0.06, 2.3, 2.4], at: [side * 5.0, 1.25, 1.3], color: 0x1e2024, yaw: side * 1.25 },
    );
  }
  out.push(box([10.4, 0.16, 0.16], [0, 4.4, 0], IRON), box([10.4, 0.1, 0.1], [0, 4.02, 0], IRON));
  for (let k = 0; k < 12; k++) out.push(box([0.05, 0.35, 0.05], [-4.7 + k * 0.855, 4.21, 0], IRON));
  out.push(box([1.0, 0.55, 0.12], [0, 4.78, 0], IRON), box([0.3, 0.3, 0.12], [0, 5.15, 0], IRON));
  return out;
}

/** the saloon every car on the street is built on; `police` recolours its belt */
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

// ── THE TEMPLE (2026-09-22, rebuilt the same evening) ─────────────────────
// Marble, dark marble, bronze and a dim gold. Every model is built for THIS
// camera as the park's are: a pillar is its globe from above and its fluted
// shaft from behind, a balustrade is its coping over a row of turned
// balusters, a torchère is its flame over its pedestal, and the floor is a
// plain margin round the checker. NO INLAY ON THE FLOOR: an eye on the
// apron and a hexagram mid-lane were laid and taken up the same day — a
// mark in the lane is the one thing the eye goes to, and the lane is the
// picture.
const MARBLE = 0xb4ad9e;
const MARBLE_DARK = 0x807a6e;
const MARBLE_LINE = 0x5e5a52;
const BRONZE = 0x5a4a2c;
const GOLD = 0x9c7c34;
const INDIGO = 0x1c1f4a;

/** the balustrade: a base course, TURNED balusters on a pitch — a shaft,
 *  a bulb and a collar, three boxes each, since a round one on every three
 *  units of both edges would spend the round pool four times over — and a
 *  coping the ball rebounds off, tall enough that the continuity test
 *  reads it as the wall it is */
function templeRail(): PropBox[] {
  const out: PropBox[] = [box([0.5, 0.18, 2.98], [0, 0.09, 0], MARBLE_DARK)];
  for (let i = 0; i < 7; i++) {
    const z = -1.32 + i * 0.44;
    out.push(box([0.1, 0.5, 0.1], [0, 0.43, z], MARBLE));
    out.push(box([0.2, 0.15, 0.2], [0, 0.31, z], MARBLE));
    out.push(box([0.16, 0.05, 0.16], [0, 0.205, z], MARBLE_DARK));
  }
  out.push(box([0.52, 0.12, 2.98], [0, 0.74, 0], MARBLE));
  return out;
}

/** BOAZ AND JACHIN: a square plinth, a torus base, a FLUTED shaft (eight
 *  rods proud of the drum, in the drum's own marble, so the key shades
 *  each as a flute), an echinus and an abacus, and the globe on top —
 *  five drums for a sphere, in a gold meridian — the sun's on the left
 *  and the moon's on the right, both lit and both real lights. From this
 *  camera a pillar is its globe; the shaft is what leans up to it. DORIC,
 *  at four and a half diameters: height on this camera is nearly all
 *  screen height, and at six units the globes sat under the margin's
 *  score on every phone (measured on the still — the sun behind "60"). */
function pillar(sun: boolean): PropBox[] {
  const globe = { lit: sun ? 0xffd08a : 0xdce6ff };
  const out: PropBox[] = [
    box([1.3, 0.26, 1.3], [0, 0.13, 0], MARBLE_DARK),
    box([1.14, 0.12, 1.14], [0, 0.32, 0], MARBLE),
    round(1.04, 0.22, 0.49, MARBLE),
    round(0.72, 3.2, 2.2, MARBLE),
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    out.push(round(0.13, 3.1, 2.2, MARBLE, Math.cos(a) * 0.34, Math.sin(a) * 0.34));
  }
  out.push(round(1.0, 0.24, 3.92, MARBLE));
  out.push(box([1.1, 0.2, 1.1], [0, 4.14, 0], MARBLE_DARK));
  // five drums for a sphere: three read as a lantern (measured on the still)
  out.push(round(0.42, 0.12, 4.3, globe));
  out.push(round(0.72, 0.14, 4.43, globe));
  out.push(round(0.88, 0.34, 4.67, globe));
  out.push(round(0.72, 0.14, 4.91, globe));
  out.push(round(0.42, 0.12, 5.04, globe));
  out.push(round(0.98, 0.05, 4.67, GOLD));
  return out;
}

/** a column of the colonnade the corridor runs through: plinth, base,
 *  shaft, capital — the pillars' shape at two thirds, unlit, a silhouette
 *  in the murk with the door's light on its far side */
function column(): PropBox[] {
  return [
    box([0.9, 0.2, 0.9], [0, 0.1, 0], MARBLE_DARK),
    round(0.7, 0.16, 0.28, MARBLE),
    round(0.5, 3.6, 2.16, MARBLE),
    round(0.68, 0.18, 4.05, MARBLE),
    box([0.76, 0.16, 0.76], [0, 4.22, 0], MARBLE_DARK),
  ];
}

/** A TORCHÈRE: a marble pedestal on the lip, a bronze bowl on its stem
 *  and the coals lit in it — the flame is the set's weather (`SET.torch`),
 *  spawned over the coals, never a box. The temple's lamp, every one a
 *  real light. It stood on an iron tripod first, and a tripod on a marble
 *  terrace is a barbecue. */
function brazier(): PropBox[] {
  return [
    box([0.54, 0.1, 0.54], [0, 0.05, 0], MARBLE_DARK),
    box([0.44, 0.86, 0.44], [0, 0.53, 0], MARBLE),
    box([0.56, 0.08, 0.56], [0, 1.0, 0], MARBLE_DARK),
    round(0.22, 0.3, 1.19, BRONZE),
    round(0.66, 0.28, 1.48, BRONZE),
    round(0.52, 0.06, 1.65, { lit: 0xff8a32 }),
  ];
}

/** THE DOOR the horde comes through: two jambs and a lintel across the
 *  lane, a PEDIMENT over it (a stepped tympanum behind two raking
 *  cornices meeting at the apex), the black beyond a slab, two indigo
 *  standards hanging either side of the opening and moving on the air,
 *  and a cold light behind */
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

export const PROPS: Record<PropKind, PropDef> = {
  // A kerbstone: one segment of the pavement's edge, laid end to end by a
  // repeat rule so the kerb has joints. 0.16 high on a 0.13 pavement.
  kerb: { noFoot: true, boxes: [box([0.5, 0.16, 0.98], [0, 0.08, 0], 0x44454b)] },

  // ── the barricade line: what the ball actually hits ───────────────────
  // Authored centred on x = 0; the line rule places each piece at −hx so
  // its inner face is exactly the lane's edge.
  jersey: {
    span: 3,
    paints: [0x4d4e54, 0x53545b, 0x48494f],
    // concrete barely moves; a barrier across the lane sets its warning
    // lamps racing
    react: { on: 'hit', shake: { tip: 0.01, hop: 0, hz: 11, decay: 7 }, light: 'race', throws: { row: 'chips', n: 3, h: 0.6 }, rest: 1.5 },
    boxes: [
      box([0.6, 0.12, 2.98], [0, 0.06, 0], 'paint'),
      box([0.44, 0.3, 2.98], [0, 0.27, 0], 'paint'),
      box([0.26, 0.42, 2.98], [0, 0.63, 0], 'paint'),
      // a grime line where the base meets the road
      box([0.62, 0.03, 2.98], [0, 0.015, 0], 0x2a2b2f),
    ],
  },
  sandbags: { span: 2, paints: [0x6a5f4a, 0x5f5541, 0x726650], boxes: sandbags(), react: { on: 'hit', throws: { row: 'grit', n: 4, h: 0.6 }, rest: 0.3 } },
  // plywood on a concrete footing, two posts behind it
  hoarding: {
    span: 2.5,
    paints: [0x6b5a3e, 0x5e4f36, 0x74634a],
    // plywood on two posts: it shivers
    react: { on: 'hit', shake: { tip: 0.035, hop: 0, hz: 7.5, decay: 4.5 }, throws: { row: 'chips', n: 3, h: 1.2 }, rest: 0.3 },
    boxes: [
      box([0.5, 0.25, 2.48], [0, 0.125, 0], 0x45464b),
      box([0.08, 1.55, 2.44], [0.1, 1.0, 0], 'paint'),
      box([0.12, 1.7, 0.12], [-0.02, 1.0, 1.1], IRON),
      box([0.12, 1.7, 0.12], [-0.02, 1.0, -1.1], IRON),
      box([0.1, 0.06, 2.44], [0.1, 1.79, 0], 0x3a3a3e),
    ],
  },
  // Abandoned where it was left. Long along z; `along` parks it with the
  // lane. The belt line, the pillars and the lights are what make it a car
  // and not a brick with a stripe — and from THIS camera a car is its top,
  // so the top is five values, not one: bonnet low, windscreen dark, roof,
  // rear window dark, boot. The glass cabin runs longer than the roof so
  // both windows show from above (2026-09-14; before that the roof covered
  // the cabin and every car read as a lid on a box).
  car: {
    along: true,
    flee: true,
    span: 4.5,
    paints: CAR_PAINTS,
    boxes: CAR_BODY,
    react: CAR_REACT,
  },
  // A patrol car from the cordon, dead where it stopped: the light bar is
  // out, one lens still faintly on. The one white thing on the street; its
  // doors are the dark band.
  police: {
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
    along: true,
    flee: true,
    span: 4.9,
    react: VAN_REACT,
    paints: [0x7a7a7e, 0x4a5a6a, 0x5a4a3a, 0x8a8a80],
    boxes: [
      box([1.9, 1.0, 4.6], [0, 0.78, 0], 'paint'),
      box([1.86, 0.5, 3.5], [0, 1.5, -0.5], 'paint'),
      box([1.7, 0.5, 0.9], [0, 1.5, 1.7], GLASS),
      // the roof stops at the cab, so the windscreen shows from above
      box([1.82, 0.06, 3.5], [0, 1.78, -0.5], 'paint'),
      box([0.1, 0.5, 0.1], [-0.9, 1.5, 1.25], 'paint'),
      box([0.1, 0.5, 0.1], [0.9, 1.5, 1.25], 'paint'),
      box([0.2, 0.12, 0.24], [-1.02, 1.3, 1.1], 'paint'),
      box([0.2, 0.12, 0.24], [1.02, 1.3, 1.1], 'paint'),
      ...running(1.9, 4.6, 1.5, 0.66),
    ],
  },

  // ── on the road ────────────────────────────────────────────────────────
  // Everything flat stays under 0.007 — the ball's shadow disc sits there,
  // the hit rings at 0.012, and a marking above them would eat the shadow.
  dash: { flat: true, boxes: [box([0.12, 0.004, 1.5], [0, 0.002, 0], PAINT_WORN)], wear: { skip: 0.15, len: [0.5, 1], fade: [0.45, 1] } },
  // A WINDOW STILL LIT on a facade — somebody left in a hurry and the TV is
  // still going. The lens is the blue of a screen in a dark room; placed
  // with `flicker` its glow rides the stutter, which is what a TV does to a
  // wall. Painted light only (never a real caster): it spills a soft pool
  // on the pavement below and lights nothing.
  window: {
    noFoot: true,
    boxes: [
      box([0.1, 0.62, 0.86], [0.02, 2.32, 0], 0x14171c),
      box([0.08, 0.5, 0.72], [0.05, 2.32, 0], { lit: 0x86a8d8 }),
      box([0.1, 0.05, 0.86], [0.03, 2.02, 0], 0x33363d),
    ],
    glow: { at: [0.1, 2.32, 0], pool: [0.9, 0, 0], poolRadius: 1.5, haloRadius: 0.55, color: 0x7ea2d4, mode: 'steady' },
  },
  // …and one left on WARM — a kitchen bulb, steady, against the TVs' blue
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
  // Stands on the kerb behind the barricade. The arm reaches over it to the
  // lane's edge and stops there (the dress test holds it to that: the ball
  // may not vanish behind a head); the light lands inside the lane, a unit
  // past the head. The pool is under the head, honestly: the camera draws
  // the post leaning from its foot up to the head, and that is what says
  // the head is HIGH rather than further up the lane (`dress.ts` has the
  // day the pool was slid to where the head was drawn, and why not now).
  lamp: {
    boxes: [
      box([0.34, 0.5, 0.34], [0, 0.25, 0], IRON),
      box([0.14, 2.2, 0.14], [0, 1.6, 0], IRON),
      box([0.1, 1.7, 0.1], [0, 3.55, 0], IRON),
      box([0.8, 0.07, 0.09], [0.4, 4.36, 0], IRON),
      box([0.36, 0.05, 0.05], [0.18, 4.22, 0], IRON),
      box([0.32, 0.12, 0.28], [0.7, 4.28, 0], IRON_LIT),
      box([0.24, 0.05, 0.2], [0.7, 4.2, 0], { lit: 0xffc37a }),
    ],
    // the pool reaches 2.2 on a 9-wide road, so the dark between lamps
    // stays dark — at 3 the street was spots — and the head's own halo is
    // the loudest thing, so the pool reads as the head's consequence
    glow: { at: [0.7, 4.18, 0], pool: [1.5, 0, 0], poolRadius: 2.2, haloRadius: 1.5, color: 0xffa14a, mode: 'steady' },
    react: LAMP_REACT,
  },
  // The checkpoint's floodlight: a head on a mast over a generator, aimed
  // up the street (−z). Painted, not real — its pool lands on the breach
  // line and lights nothing, which is the point: it is the cordon's light,
  // and the cordon is over.
  floodlight: {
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
  // A dead traffic signal on the corner, stuck on flashing amber, lenses
  // toward the camera — the one light at the top of the corridor.
  signal: {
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
  // What stands MID-LANE stays LOW — measured, not reasoned: the ball rides
  // `chromeLift` and a 1.42 dumpster hid it completely in the band just
  // up-lane of its circle (`__zb.sample` read 0.11 at the closest reachable
  // point, 2026-09-16). The car passes only because its circles stand proud
  // of its nose; anything new here keeps its top under ~0.7 and the
  // `hazard-sight` shots case holds the whole table to it.

  // what an evacuation drops: a heap of abandoned luggage — a big trunk
  // under it all, cases at angles, one burst open with its clothes out,
  // one duffel in the street's blue, straps and handles doing the talking
  cases: {
    paints: [0x6a5a4a, 0x565d52, 0x745c50],
    // the pile jumps and throws what was packed in it
    react: { on: 'hit', shake: { tip: 0.09, hop: 0.07, hz: 6, decay: 4.2 }, throws: { row: 'cloth', n: 4, h: 0.6 }, rest: 0.3 },
    boxes: [
      // the trunk everything else leans on, ribbed with two banding strips
      box([1.0, 0.4, 0.66], [-0.22, 0.2, 0.1], 'paint'),
      box([1.02, 0.04, 0.1], [-0.22, 0.32, -0.12], 0x2a2b2f),
      box([1.02, 0.04, 0.1], [-0.22, 0.32, 0.3], 0x2a2b2f),
      // a hard case propped against it at a lean, its handle proud
      { size: [0.7, 0.3, 0.52], at: [0.42, 0.16, -0.22], color: 0x3d4350, yaw: 0.5 },
      { size: [0.2, 0.05, 0.08], at: [0.44, 0.34, -0.24], color: 0x23252a, yaw: 0.5 },
      // one on top of the trunk, skewed the other way, stickered
      { size: [0.62, 0.26, 0.46], at: [-0.08, 0.53, 0.06], color: 0x59493c, yaw: -0.35 },
      { size: [0.14, 0.015, 0.12], at: [-0.2, 0.665, 0.12], color: CHALK, yaw: -0.35 },
      // the blue duffel slumped at the foot of the pile
      { size: [0.56, 0.22, 0.36], at: [-0.3, 0.11, -0.52], color: TARP, yaw: 0.25 },
      box([0.36, 0.05, 0.1], [-0.3, 0.24, -0.52], 0x1e3050),
      // a small case BURST OPEN: two halves and what spilled, flat
      { size: [0.44, 0.1, 0.34], at: [0.55, 0.05, 0.42], color: 0x424a44, yaw: 0.9 },
      { size: [0.44, 0.03, 0.34], at: [0.83, 0.015, 0.58], color: 0x424a44, yaw: 1.5 },
      box([0.5, 0.012, 0.44], [0.72, 0.006, 0.44], 0x8d8878),
      box([0.3, 0.014, 0.26], [0.5, 0.007, 0.66], 0x6d6455),
      // a strap over the top case
      { size: [0.64, 0.02, 0.08], at: [-0.08, 0.665, 0.02], color: 0x2a2b2f, yaw: -0.35 },
    ],
  },
  // bins knocked over in the rush, their load across the road — the tipped
  // dumpster's small cousin. This slot was a fallen MOTORBIKE twice: parts
  // at honest angles read as a box spill, wheels-as-octagons read as
  // throwing stars — at half a unit on a night road a bike does not
  // survive the box language, and a prop that needs explaining is a prop
  // removed. Bins read because the street already taught them.
  binspill: {
    paints: [0x3d5147, 0x51473d, 0x474b52],
    react: { on: 'hit', shake: { tip: 0.08, hop: 0.05, hz: 5.5, decay: 4 }, throws: { row: 'paper', n: 4, h: 0.5 }, flush: { rats: 1 }, rest: 6 },
    boxes: [
      // two bins on their sides at a tumble's angles
      { size: [0.52, 0.5, 0.72], at: [-0.3, 0.25, 0.05], color: 'paint', yaw: 0.35 },
      { size: [0.5, 0.48, 0.7], at: [0.42, 0.24, -0.18], color: 'paint', yaw: -0.75 },
      // their lids, fallen flat ahead of the mouths
      { size: [0.5, 0.04, 0.5], at: [-0.42, 0.02, 0.62], color: 0x24272b, yaw: 0.5 },
      { size: [0.48, 0.04, 0.48], at: [0.95, 0.02, -0.4], color: 0x24272b, yaw: -0.4 },
      // the load, low: bags and a sheet of litter
      { size: [0.42, 0.2, 0.36], at: [0.05, 0.1, 0.5], color: 0x23262b, yaw: 0.9 },
      { size: [0.34, 0.16, 0.3], at: [0.72, 0.08, 0.3], color: 0x2b2e26, yaw: -0.3 },
      box([0.8, 0.012, 0.6], [0.3, 0.006, 0.55], 0x1b1d20),
    ],
  },
  // THE DUMPSTER IN THE LANE, UPRIGHT AND LOW (2026-09-20). It was upright
  // and full height first (1.42 of steel hid the ball: the sight test read
  // 0.11), then TIPPED on its side with its wheels in the air — and from
  // this camera, which looks straight down on it, a box with its wheels up
  // read as a dumpster UPSIDE DOWN rather than one shoved over. So it stands
  // on its wheels again, at the height the lane allows: a low, wide skip of
  // a bin, its lids thrown back flat on the road behind it, its load heaped
  // level with the rim, the spill in front. 0.69 at the highest bag, under
  // the ~0.7 the mid-lane rule asks, and the `hazard-dumpster` sight case
  // measures it like everything else.
  dumpsterlow: {
    paints: [0x2f4a3a, 0x4a3a2f, 0x3b3f45],
    // a bong, a jump on its wheels, the rubbish thrown — and whatever was
    // living in it goes, now and then
    react: { on: 'hit', shake: { tip: 0.045, hop: 0.06, hz: 4.5, decay: 3.2 }, throws: { row: 'paper', n: 5, h: 0.75 }, flush: { rats: 2 }, rest: 7 },
    boxes: [
      // four wheels under the corners, and the body standing on them
      box([0.15, 0.14, 0.15], [-0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [-0.7, 0.07, -0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, -0.35], RUBBER),
      box([1.7, 0.5, 0.95], [0, 0.39, 0], 'paint'),
      // the lifting rails along both sides, and the fork pockets
      box([1.72, 0.06, 0.06], [0, 0.5, 0.5], 0x1e2224),
      box([1.72, 0.06, 0.06], [0, 0.5, -0.5], 0x1e2224),
      box([0.28, 0.16, 0.99], [-0.5, 0.3, 0], 0x1e2224),
      box([0.28, 0.16, 0.99], [0.5, 0.3, 0], 0x1e2224),
      // the rim, and the load level with it: bags, and loose rubbish
      box([1.74, 0.04, 0.99], [0, 0.66, 0], 0x1e2224),
      box([1.5, 0.03, 0.8], [0, 0.665, 0], 0x23262b),
      { size: [0.6, 0.06, 0.5], at: [-0.35, 0.66, 0.05], color: 0x2b2e26, yaw: 0.5 },
      { size: [0.52, 0.05, 0.44], at: [0.4, 0.655, -0.1], color: 0x23262b, yaw: -0.7 },
      // the two lid halves, thrown back off the hinge and lying flat on the
      // road behind — open is what says it was got into
      { size: [0.84, 0.05, 0.9], at: [-0.44, 0.025, -0.98], color: 0x1e2224, yaw: 0.1 },
      { size: [0.84, 0.05, 0.9], at: [0.44, 0.025, -0.96], color: 0x1e2224, yaw: -0.14 },
      // what spilled over the front: bags, a sheet of litter, the tarp
      { size: [0.5, 0.2, 0.44], at: [-0.5, 0.1, 0.72], color: 0x23262b, yaw: 0.6 },
      { size: [0.42, 0.18, 0.36], at: [0.3, 0.09, 0.78], color: 0x2b2e26, yaw: -0.4 },
      box([0.9, 0.015, 0.7], [0.05, 0.007, 0.9], 0x1b1d20),
      { size: [0.6, 0.03, 0.5], at: [0.55, 0.05, 0.6], color: TARP, yaw: -0.3, flap: 0.25 },
    ],
  },

  dumpster: {
    paints: [0x2f4a3a, 0x4a3a2f, 0x3b3f45],
    boxes: [
      box([1.7, 1.1, 0.95], [0, 0.69, 0], 'paint'),
      box([1.72, 0.06, 0.06], [0, 0.6, 0.5], 0x1e2224),
      box([1.72, 0.06, 0.06], [0, 0.6, -0.5], 0x1e2224),
      // two lid halves, one propped a little higher
      box([0.84, 0.08, 0.97], [-0.43, 1.28, 0], 0x1e2224),
      box([0.84, 0.08, 0.97], [0.43, 1.36, 0], 0x1e2224),
      // a tarp thrown over the propped half, its loose edge hanging down
      // the side and lifting on the wind — the street's one patch of blue
      box([0.7, 0.03, 0.8], [0.5, 1.42, 0.05], TARP),
      { size: [0.03, 0.5, 0.8], at: [0.87, 1.16, 0.05], color: TARP, flap: 0.3 },
      box([0.15, 0.14, 0.15], [-0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, 0.35], RUBBER),
      box([0.15, 0.14, 0.15], [-0.7, 0.07, -0.35], RUBBER),
      box([0.15, 0.14, 0.15], [0.7, 0.07, -0.35], RUBBER),
    ],
  },
  // a sawhorse: two bars, two splayed legs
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
    topple: 0.3,
    boxes: [
      box([0.36, 0.04, 0.36], [0, 0.02, 0], 0x1a1a1c),
      box([0.22, 0.5, 0.22], [0, 0.29, 0], 0xd35a28),
      box([0.24, 0.08, 0.24], [0, 0.4, 0], 0xd9d3c3),
    ],
  },
  hydrant: {
    boxes: [
      box([0.26, 0.6, 0.26], [0, 0.3, 0], 0x8a2a22),
      box([0.3, 0.1, 0.3], [0, 0.66, 0], 0x9a3a30),
      box([0.5, 0.12, 0.12], [0, 0.42, 0], 0x8a2a22),
      box([0.12, 0.12, 0.3], [0, 0.42, 0.1], 0x8a2a22),
    ],
  },
  // a park bench: slats on cast-iron ends, an armrest each end — from this
  // camera a bench is its slats, so it has five and three, not two planks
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
    topple: 0.15,
    paints: [0x2a4a8a, 0x8a2a2a, 0x3a3a3a],
    boxes: [
      box([0.5, 0.95, 0.45], [0, 0.475, 0], 'paint'),
      box([0.4, 0.35, 0.02], [0, 0.65, 0.23], GLASS),
      box([0.16, 0.1, 0.06], [0.1, 0.35, 0.24], IRON),
    ],
  },
  // ── roof clutter the camera looks straight down on ────────────────────
  // What a building IS from this camera. Each reads from its top: the AC
  // unit's fan ring, the vent's cap, the tank's legs and lid, the hatch's
  // door, the skylight's pane.
  rooftop: {
    boxes: [
      box([0.9, 0.6, 0.9], [0, 0.3, 0], IRON_LIT),
      box([0.6, 0.04, 0.6], [0, 0.62, 0], 0x1e2024),
      box([0.3, 0.5, 0.3], [0.75, 0.25, 0.45], IRON),
    ],
  },
  vent: {
    boxes: [
      box([0.22, 0.9, 0.22], [0, 0.45, 0], IRON),
      box([0.4, 0.12, 0.4], [0, 0.96, 0], IRON_LIT),
      box([0.3, 0.06, 0.3], [0, 1.05, 0], 0x1e2024),
    ],
  },
  tank: {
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
    boxes: [
      box([1.0, 0.95, 1.2], [0, 0.475, 0], IRON_LIT),
      box([1.04, 0.08, 1.24], [0, 0.98, 0], 0x1e2024),
      box([0.6, 0.7, 0.06], [0, 0.4, 0.62], 0x1a1c20),
    ],
  },
  skylight: {
    boxes: [
      box([1.7, 0.25, 1.1], [0, 0.125, 0], IRON_LIT),
      box([1.5, 0.04, 0.9], [0, 0.26, 0], 0x1c2a34),
    ],
  },

  // ── THE PARK (2026-09-18; the art pass the same day) ──────────────────
  // The terrace's two edges are line pieces like the street's barricade;
  // the garden below and the lawn beside are dressed from the rest. Every
  // model here is built for THIS camera: a tree is its crown from above and
  // its trunk from behind, a lamp is its lantern, a bench its slats.
  // iron shivers where it is struck; stone throws a little grit
  railing: { span: 3, boxes: railing(), react: { on: 'hit', shake: { tip: 0.018, hop: 0, hz: 12, decay: 6 }, rest: 0.2 } },
  balustrade: { span: 3, boxes: balustrade(), react: { on: 'hit', throws: { row: 'grit', n: 3, h: 0.6 }, rest: 0.3 } },
  // THE EDGING where the balustrade was torn out: a hooped iron rail at
  // the knee, on a stone kerb. A wall to a rolling ball; a trip to a body
  // shoved into it (`EncounterDef.trip`). Tall enough that the continuity
  // test reads it as the wall it is to the ball.
  edging: { span: 3, boxes: edging() },
  // the terrace's lip: a retaining wall standing on the lower lawn, its cap
  // a hand above the path. Everywhere, like the kerb, so no footprint.
  retaining: {
    noFoot: true,
    boxes: [
      box([0.5, 0.95, 2.0], [0, 0.475, 0], STONE_DARK),
      box([0.62, 0.08, 2.0], [0, 0.99, 0], STONE),
    ],
  },
  steps: { boxes: steps(0.9) },
  rubble: {
    boxes: [
      { size: [0.32, 0.2, 0.26], at: [0, 0.1, 0], color: STONE, yaw: 0.3 },
      { size: [0.16, 0.16, 0.44], at: [0.3, 0.08, 0.2], color: STONE_PALE, yaw: -0.7 },
      { size: [0.22, 0.14, 0.2], at: [-0.28, 0.07, -0.2], color: STONE_DARK, yaw: 1.1 },
    ],
  },
  // A PARK LANTERN on a fluted iron post: a square lantern of lit glass in
  // an iron frame with a pyramid cap and a finial, mercury green-white —
  // the park's one cold light against the street's sodium and the fire.
  // Its light lands a unit into the path; the lantern reaches over nothing.
  globelamp: {
    boxes: [
      box([0.44, 0.3, 0.44], [0, 0.15, 0], IRON),
      box([0.32, 0.12, 0.32], [0, 0.36, 0], IRON_LIT),
      box([0.14, 2.3, 0.14], [0, 1.55, 0], IRON),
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
  // THE TREES. An oak is a flared trunk, limbs leaning out of it, and a
  // crown in three layers — deep shade below, the row's leaf colour through
  // the middle, a lit top — so the moon and the lamps have something to
  // grade across, and its shadow lies across the lawn. A poplar is the
  // tall narrow one, a column of shade with a lit tip. A bare tree is
  // limbs and twigs. The treeline is the cheap silhouette.
  tree: { ...grown(OAKS, LEAF), react: TREE_REACT },
  poplar: { paints: LEAF, boxes: poplar(), crown: { at: [0, 5.3, 0], rx: 0.6, ry: 3.6 }, react: TREE_REACT },
  treebare: { ...grown(BARES), react: BARE_REACT },
  treefar: { paints: LEAF, boxes: farTree(), crown: { at: [0, 4.8, 0], rx: 1.3, ry: 1.9 } },
  // a bush at a stand's edge and loose in the garden: three stems into one
  // low crown, the kit's scatter rule that a stand has an edge
  bush: { ...grown(BUSHES, LEAF), react: BUSH_REACT },
  // a clipped hedge with an uneven top — a row of them is the lawn's back.
  // Leaves too, on a low blend: a hedge keeps its clipped faces
  hedge: {
    crown: { at: [0, 0.75, 0], rx: 0.7, ry: 0.65, blend: 0.6 },
    boxes: [
      { size: [0.9, 1.1, 3.9], at: [0, 0.55, 0], color: 0x28331c, leaf: true },
      { size: [0.95, 0.36, 1.6], at: [0, 1.24, -1.0], color: 0x2e3a22, leaf: true },
      { size: [0.9, 0.3, 1.4], at: [0, 1.2, 0.9], color: 0x2a3620, leaf: true },
      { size: [0.62, 0.26, 0.8], at: [0.02, 1.32, 0.1], color: 0x33402a, leaf: true },
    ],
  },
  bandstand: {
    boxes: bandstand(),
    // the festoon: painted only, a warm pool under the eaves and a halo in
    // the air — the garden's one light, and it lights nothing
    glow: { at: [0, 2.7, 0], pool: [0, 0, 0], poolRadius: 2.6, haloRadius: 1.5, color: 0xffc98a, mode: 'steady' },
  },
  fountain: { boxes: fountain() },
  flowerbed: { boxes: flowerbed() },
  // THE PARK GATE at the far end: two stone piers with urns, the iron
  // leaves swung open against them, and the arch across the path with its
  // crest — the horde comes in under it. In the deep haze, a silhouette
  // against the fire, and the one thing that stands over the lane, well
  // past where any body can appear.
  gate: { boxes: gate() },
  // the memorial on the lawn: a plinth and a tall shaft, a silhouette from
  // anywhere on the path
  obelisk: {
    boxes: [
      box([1.8, 0.4, 1.8], [0, 0.2, 0], STONE_DARK),
      box([1.2, 1.1, 1.2], [0, 0.95, 0], STONE),
      box([1.32, 0.12, 1.32], [0, 1.56, 0], STONE_PALE),
      box([0.7, 2.4, 0.7], [0, 2.8, 0], STONE),
      box([0.58, 2.2, 0.58], [0, 5.05, 0], STONE),
      box([0.46, 1.4, 0.46], [0, 6.8, 0], STONE_PALE),
      { size: [0.34, 0.5, 0.34], at: [0, 7.7, 0], color: STONE_PALE, yaw: Math.PI / 4 },
    ],
  },
  // grass: tufts standing out of the lawn's grain, so it is a lawn and
  // not a green floor. Three small boxes, no footprint, in CLUMPS (the
  // kit's grass lesson: a field is not random, it is clumpy). A crown far
  // below the ground gives every face the lawn's own up normal, so a tuft
  // is lit as surface, the way the kit lights a blade with the terrain's.
  tuft: {
    noFoot: true,
    crown: { at: [0, -6, 0], rx: 1, ry: 1, blend: 0.8 },
    boxes: [
      { size: [0.1, 0.2, 0.06], at: [0, 0.1, 0], color: 0x4a5a30, yaw: 0.3, leaf: true },
      { size: [0.08, 0.16, 0.06], at: [0.07, 0.08, 0.02], color: 0x55632f, yaw: -0.8, leaf: true },
      { size: [0.09, 0.14, 0.05], at: [-0.06, 0.07, -0.03], color: 0x3f4d28, yaw: 1.4, leaf: true },
    ],
  },
  // …and the leaves on the path: flat drifts, rust, worn like a marking —
  // some gone, some short — so a board's path is its own
  leaves: { flat: true, boxes: [box([0.9, 0.005, 0.7], [0, 0.0025, 0], 0x6a3f1e)], wear: { skip: 0.35, len: [0.5, 1], fade: [0.55, 1] } },
  // A RIDGE TENT from the muster point: two sloped panels off a ridge, a
  // low wall under each eave, an end wall with the doorway dark. Canvas
  // in three washes. The roll is what lets the roof be a roof.
  tent: {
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
      // guy ropes pegged out either side
      { size: [0.03, 1.1, 0.03], at: [1.6, 0.5, 0.6], color: CHALK, roll: 1.1 },
      { size: [0.03, 1.1, 0.03], at: [-1.6, 0.5, -0.6], color: CHALK, roll: -1.1 },
    ],
  },
  // a camp cot dragged out of a tent, its blanket half off
  cot: {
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
  // ── THE TEMPLE (2026-09-22) ───────────────────────────────────────────
  // the platform's lip, laid stone by stone like the kerb
  ledge: { noFoot: true, boxes: [box([0.5, 0.22, 0.98], [0, 0.11, 0], MARBLE_DARK), box([0.52, 0.03, 0.98], [0, 0.235, 0], MARBLE_LINE)] },
  // THE MARGIN: a plain band of dark marble inside the balustrade and the
  // line that frames the checker — flat, under the ball's shadow, and the
  // only thing that lies in the lane
  templeborder: { flat: true, noFoot: true, boxes: [box([0.4, 0.004, 0.98], [0, 0.002, 0], MARBLE_DARK), box([0.06, 0.004, 0.98], [0.23, 0.002, 0], MARBLE_LINE)] },
  // THE WALK outside the balustrade: a paved course over the gutter, a
  // joint at each stone's end, the torchères standing on it — the
  // checker is the floor INSIDE the rail and this is what stops it there
  templepaving: { noFoot: true, boxes: [box([0.62, 0.06, 0.98], [0, 0.03, 0], MARBLE_DARK), box([0.62, 0.012, 0.05], [0, 0.066, 0.465], MARBLE_LINE)] },
  // THE MARBLE ANSWERS IN LIGHT: a pale ring on the floor where the ball
  // struck the rail, growing as it fades — the temple's contact
  templerail: {
    span: 3, boxes: templeRail(),
    react: { on: 'hit', throws: { row: 'chips', n: 2, h: 0.7 }, pulse: { color: 0xd8ccff, radius: 2.3, seconds: 0.6, gain: 0.8 }, rest: 0 },
  },
  // the globes: the sun's a warm light and the moon's a cold one, each
  // landing a unit and a half into the lane — the two real lights that are
  // not a torchère
  pillarsun: {
    boxes: pillar(true),
    glow: { at: [0, 4.67, 0], pool: [1.7, 0, 0], poolRadius: 2.8, haloRadius: 1.4, color: 0xffc080, mode: 'steady' },
  },
  pillarmoon: {
    boxes: pillar(false),
    glow: { at: [0, 4.67, 0], pool: [1.7, 0, 0], poolRadius: 2.8, haloRadius: 1.4, color: 0xc4d2ff, mode: 'steady' },
  },
  column: { boxes: column() },
  brazier: {
    boxes: brazier(),
    // a ball past a torchère: the flame gutters in its wind and flares
    react: { on: 'near', reach: 1.7, light: 'flare', say: 'flare', rest: 1.8 },
    glow: { at: [0, 1.72, 0], pool: [1.3, 0, 0], poolRadius: 2.3, haloRadius: 0.8, color: 0xffa040, mode: 'fire' },
  },
  templedoor: {
    boxes: templeDoor(),
    glow: { at: [0, 3.4, -0.2], pool: [0, 0, 1.6], poolRadius: 3.2, haloRadius: 2.6, color: 0x7f8fc8, mode: 'steady' },
  },
  // the park's noticeboard by the gate, its notices still up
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

/** Half-extents of a prop on the ground plane, before yaw: what the line
 *  rule lays a piece flush to the lane by. (A posed prop's footprint, tilt
 *  and all, is `propBounds` in dress.ts.) */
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
