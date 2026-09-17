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

import type { PropKind } from '../../config.ts';
import type { V3 } from '../body.ts';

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
  /** ON THE WIND: swings the box about its top edge (its local z axis) by
   *  up to this many radians — a hanging sheet. Makes the box a mover the
   *  scenery poses every frame. */
  flap?: number;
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
  mode: 'steady' | 'blink';
}

export interface PropDef {
  boxes: PropBox[];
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
const CAR_PAINTS = [0x3b4250, 0x5a3a3a, 0x4a5340, 0x2e2e33, 0x6a5a3a, 0x7a7a7e, 0x2a3a5a];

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
  ];
}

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
    boxes: [
      box([0.6, 0.12, 2.98], [0, 0.06, 0], 'paint'),
      box([0.44, 0.3, 2.98], [0, 0.27, 0], 'paint'),
      box([0.26, 0.42, 2.98], [0, 0.63, 0], 'paint'),
      // a grime line where the base meets the road
      box([0.62, 0.03, 2.98], [0, 0.015, 0], 0x2a2b2f),
    ],
  },
  sandbags: { span: 2, paints: [0x6a5f4a, 0x5f5541, 0x726650], boxes: sandbags() },
  // plywood on a concrete footing, two posts behind it
  hoarding: {
    span: 2.5,
    paints: [0x6b5a3e, 0x5e4f36, 0x74634a],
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
  },
  // A patrol car from the cordon, dead where it stopped: the light bar is
  // out, one lens still faintly on. The one white thing on the street; its
  // doors are the dark band.
  police: {
    along: true,
    flee: true,
    span: 4.5,
    paints: [0xd2d3d6],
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
  // THE DUMPSTER, BACK ON ITS SIDE (2026-09-16): upright it hid the ball —
  // 1.42 of steel failed the sight test at 0.11 — so the one that blocks a
  // lane is TIPPED: shoved over in the evacuation, lids fallen open, load
  // spilled, wheels in the air. 0.95 at the shoulder, and the sight case
  // measures it like everything else.
  dumpsterdown: {
    paints: [0x2f4a3a, 0x4a3a2f, 0x3b3f45],
    boxes: [
      // the body on its side: what was the front face is now the top
      box([1.7, 0.95, 1.1], [0, 0.475, -0.1], 'paint'),
      box([1.72, 0.06, 0.06], [0, 0.9, 0.35], 0x1e2224),
      box([1.72, 0.06, 0.06], [0, 0.06, 0.35], 0x1e2224),
      // the lids, fallen open onto the road in front of the opening
      { size: [0.84, 0.06, 0.9], at: [-0.45, 0.03, 0.75], color: 0x1e2224, yaw: 0.12 },
      { size: [0.84, 0.06, 0.9], at: [0.42, 0.03, 0.8], color: 0x1e2224, yaw: -0.2 },
      // wheels in the air along the top edge
      box([0.15, 0.14, 0.15], [-0.6, 1.0, -0.55], RUBBER),
      box([0.15, 0.14, 0.15], [0.6, 1.0, -0.55], RUBBER),
      // the load, spilled out of the mouth: bags and loose rubbish, low
      { size: [0.5, 0.22, 0.44], at: [-0.35, 0.11, 0.62], color: 0x23262b, yaw: 0.6 },
      { size: [0.42, 0.18, 0.36], at: [0.25, 0.09, 0.72], color: 0x2b2e26, yaw: -0.4 },
      box([0.9, 0.015, 0.7], [0.05, 0.007, 0.85], 0x1b1d20),
      // the tarp that was over it, half under the spill, lifting at its edge
      { size: [0.6, 0.03, 0.5], at: [0.5, 0.05, 0.55], color: TARP, yaw: -0.3, flap: 0.25 },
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
  bench: {
    along: true,
    boxes: [
      box([1.6, 0.08, 0.5], [0, 0.45, 0], 0x4a3a2a),
      box([1.6, 0.4, 0.06], [0, 0.75, -0.22], 0x4a3a2a),
      box([0.08, 0.45, 0.5], [-0.7, 0.225, 0], IRON),
      box([0.08, 0.45, 0.5], [0.7, 0.225, 0], IRON),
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
