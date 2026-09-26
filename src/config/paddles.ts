/**
 * The shield rows. "Paddle" is the code's word, "shield" the player's: every
 * string on screen says shield. The sim copies a row's numbers at a board's
 * opening and never names it. Every shield is a sidegrade of the Cordon, and
 * `hands` the floor under them all. A row's `build` is drawn for a camera
 * that sees its back and top; the sim's box is untouched by it. Every row
 * keeps `slide` above zero, and `w` × the widest perk stack leaves a brute an
 * end to get round (`test/paddles.test.ts`). See docs/systems/shields.md.
 */
import type { SoundKey } from './audio.ts';
import type { Earned } from './earned.ts';
import { DEG } from './units.ts';

export type PaddleKind = 'cordon' | 'barrier' | 'blade' | 'net' | 'ram' | 'gate' | 'frame' | 'beacon' | 'door' | 'mattress' | 'hands';

export interface PaddleDef extends Earned {
  name: string;
  /** five words or fewer, under the name on a tile or a slot */
  hook: string;
  /** at most two sentences, on the row's own page */
  line: string;
  w: number;
  h: number;
  /** outgoing angle from vertical at the paddle's edge — the offset rule's reach */
  maxAngle: number;
  /** speed added per catch (units/s), capped by the ball row's `cap` */
  gain: number;
  /** units/s a body held on it works its way off; at zero a board can deadlock */
  slide: number;
  /** damage/s to a body leaning on it, spent a whole point at a time, never per tick */
  contact: number;
  /** a catch holds the ball; a tap serves it at the speed it arrived with */
  sticky: boolean;
  /** the most pips the row carries; absent, `breach.shield` */
  pips?: number;
  /** how the bar answers the thumb; 1 is the Cordon. Heavy: a lower cap and
   *  `PADDLE.lag` × (weight − 1) s to full pace on a reversal. Light: no lag,
   *  a higher cap, the touch drag carrying further. At most `PADDLE.heaviest`. */
  weight: number;
  /** the shield's colour, and the bearer's one accent (gear coloured `'row'`). Cel-lit, never emissive. */
  body: number;
  /** the rim, the one emissive strip: no two rows share one (`test/paddles.test.ts`) */
  edge: number;
  /** what it is made of (`render/paddle.ts`) */
  build: ShieldBuild;
  /** the audio rows for a catch, and a held catch on a sticky row */
  voice: { catch: SoundKey; hold?: SoundKey };
  /** what a catch throws (`render/fx.ts`), over the ring every row draws */
  fx: { catch: CatchFx };
  /** an active: a tap in flight spends a charge on a pulse shoving every body
   *  within `radius` back at `force`. `charges` is the opening and the most
   *  held; one returns every `recharge` s. Drawn as the side frames. */
  active?: { charges: number; recharge: number; radius: number; force: number; stagger: number };
  /** the width follows the rally (`Sim.streak`): `from` of `w`, full at `at`
   *  catches, moving at `rate` u/s so a fold is never a snap */
  unfold?: { from: number; at: number; rate: number };
  /** the middle `hole` units are open to the ball, never to bodies */
  hole?: number;
  /** added to every body's `track` (`Sim.decide`): the horde is drawn to the shield */
  lure?: number;
  /** the row's own english, in place of `PADDLE.english`: `per` rad of bend
   *  per u/s of swing over `PADDLE.swing.still`, to `max` */
  english?: { per: number; max: number };
  /** the ball never leaves it faster than this share of the ball row's cap. A
   *  ceiling, not a damper: a ball that loses pace cannot be priced. */
  ceiling?: number;
  /** a shield that is a light, in its rim colour (`SceneLight.glows`); kept
   *  under the ball's brightness */
  glow?: { reach: number; height: number; gain: number; pool: number; poolGain: number };
}

export type CatchFx = 'ring' | 'sparks' | 'dust' | 'splinters';

export type PartColour = 'body' | 'edge' | 'frame' | number;

/** One box of a build, in arena units at the row's own `w`: x across from
 *  the middle, y up, z back from the face (the sim's front edge — nothing
 *  stands before it). Every x rides the live width, so a perk keeps proportions. */
export interface ShieldPart {
  at: [number, number, number];
  size: [number, number, number];
  /** runs the shield's width, `span` short of it, whatever `size[0]` says */
  span?: number;
  colour: PartColour;
  /** turned about its own centre, radians about x, y, z */
  rot?: [number, number, number];
  /** drawn unlit and glowing, kept under the ball's brightness */
  lit?: boolean;
}

/** What a row is made of. The caps are the dark end frames, lit for an active's charges. */
export interface ShieldBuild {
  /** where the rim sits */
  height: number;
  /** where both hands are solved to (`solveArm`): half their spread, and height */
  handles: { spread: number; height: number };
  /** a lit strip, or a row of lamps */
  rim: 'strip' | 'lamps';
  /** the dark structure's colour, if not the rig's (`render.paddle.shield.frame`) */
  frame?: number;
  caps: boolean;
  parts: ShieldPart[];
  /** a multiplier on a catch's absorb, the kick into the bearer: 1 is the riot shield */
  give?: number;
  /** yaws about a hinge at x `hinge` with the lean, by up to `max` rad. The
   *  sim's box does not turn, so keep the free end within a ball of the face. */
  swing?: { hinge: number; max: number };
}

/** What every paddle shares; its size, rebound and look are the row's. */
export const PADDLE = {
  /** leaves floor under the paddle for a body past it before the breach line */
  y: 2.2,
  /** units/s toward a pointer target, bounded so it never passes through a ball */
  maxSpeed: 40,
  /** seconds to full pace per unit of weight over 1 (`PaddleDef.weight`) */
  lag: 0.2,
  /** the most weight a row may carry: 80 ms of lag */
  heaviest: 1.4,
  /** units/s under keyboard control */
  keySpeed: 13,
  /** the most a return may be bent from vertical, angle and english together;
   *  inside the anti-stall floor (`ball.minVertical` 0.22 is 77.3°) */
  maxReturn: 77 * DEG,
  /** what a catch reads of the thumb: the bar's travel over `ticks`, never
   *  one tick's pace. A 60 Hz screen moves the target every other tick, so a
   *  tick's pace flickers between double and nothing on a steady drag; 8 is
   *  a whole number of frames at 60, 90 and 120 Hz (4, 6, 8), which reads it
   *  steady. Under `still` u/s the bar is correcting, not swinging. */
  swing: { ticks: 8, still: 3 },
  /** every row's english, unless the row has its own: a catch on the move
   *  bends the return the way the bar was going, `per` rad per u/s of swing
   *  over `swing.still`, to `max`. A sticky row's held serve takes none. */
  english: { per: 0.5 * DEG, max: 12 * DEG },
};

/** a diagonal hazard stripe, painted on a plank's face */
const stripe = (x: number, y: number, z: number, h: number): ShieldPart =>
  ({ at: [x, y, z], size: [0.07, h, 0.012], colour: 'frame', rot: [0, 0, 0.6] });

export const PADDLES: Record<PaddleKind, PaddleDef> = {
  // the checkpoint's riot shield: the baseline, no trick
  cordon: {
    name: 'The Cordon',
    hook: 'Wide and even.',
    line: 'What was left of the checkpoint. No trick.',
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1,
    body: 0x5a6790, edge: 0xaebbe8,
    build: {
      height: 0.8, handles: { spread: 0.34, height: 0.6 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.4, 0.035], size: [0, 0.8, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.6, 0.085], size: [0, 0.06, 0.03], span: 0.26, colour: 'frame' },
        { at: [-0.34, 0.6, 0.105], size: [0.05, 0.13, 0.05], colour: 'frame' },
        { at: [0.34, 0.6, 0.105], size: [0.05, 0.13, 0.05], colour: 'frame' },
        { at: [-0.87, 0.4, 0.082], size: [0.045, 0.78, 0.025], colour: 'frame' },
        { at: [0.87, 0.4, 0.082], size: [0.045, 0.78, 0.025], colour: 'frame' },
        { at: [0, 0.03, 0.082], size: [0, 0.05, 0.025], span: 0.16, colour: 'frame' },
        // the face (the portrait's, never seen in play): the window and the band
        { at: [0, 0.6, -0.005], size: [0, 0.28, 0.014], span: 0.34, colour: 0x7787b0 },
        { at: [0, 0.3, -0.006], size: [0, 0.07, 0.016], span: 0.3, colour: 0xe4e8ee },
      ],
    },
    voice: { catch: 'shieldCatch' },
    fx: { catch: 'ring' },
    // a shelter hands it to a bare bearer — the Street's second board
    find: true,
  },
  // a road-works barrier, its pips the amber lamps: hurts what leans on it
  barrier: {
    name: 'The Barrier',
    hook: 'Hurts what leans on it.',
    line: 'A body leaning on it is hurt, and slides off slower. Narrower, with a flatter angle.',
    w: 1.9, h: 0.34, maxAngle: 54 * DEG, gain: 0.25, slide: 0.7, contact: 1.2, sticky: false, weight: 1.15,
    body: 0xe0a92c, edge: 0xffd97a,
    build: {
      height: 0.66, handles: { spread: 0.34, height: 0.5 }, rim: 'lamps', caps: true,
      parts: [
        { at: [0, 0.55, 0.035], size: [0, 0.22, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.2, 0.035], size: [0, 0.16, 0.07], span: 0.14, colour: 'body' },
        // stripes: the upper plank back and front, the lower on the back alone
        stripe(-0.6, 0.55, 0.077, 0.2), stripe(-0.3, 0.55, 0.077, 0.2), stripe(0, 0.55, 0.077, 0.2),
        stripe(0.3, 0.55, 0.077, 0.2), stripe(0.6, 0.55, 0.077, 0.2),
        stripe(-0.6, 0.55, -0.006, 0.2), stripe(-0.3, 0.55, -0.006, 0.2), stripe(0, 0.55, -0.006, 0.2),
        stripe(0.3, 0.55, -0.006, 0.2), stripe(0.6, 0.55, -0.006, 0.2),
        stripe(-0.45, 0.2, 0.077, 0.14), stripe(0, 0.2, 0.077, 0.14), stripe(0.45, 0.2, 0.077, 0.14),
        // the feet, back along the road
        { at: [-0.85, 0.03, 0.14], size: [0.08, 0.06, 0.28], colour: 'frame' },
        { at: [0.85, 0.03, 0.14], size: [0.08, 0.06, 0.28], colour: 'frame' },
      ],
      give: 0.8,
    },
    voice: { catch: 'catchPlank' },
    fx: { catch: 'dust' },
    unlock: { stat: 'kills', n: 150, line: 'Put down 150' },
  },
  // a guardrail, narrow and steep. Its teal rim is the one shield allowed
  // the state colour: the rim is its identity
  blade: {
    name: 'The Blade',
    hook: 'Narrow, steep and fast.',
    line: 'Narrow and steep, and the ball comes off it faster with every catch.',
    w: 1.6, h: 0.3, maxAngle: 72 * DEG, gain: 0.45, slide: 1.1, contact: 0, sticky: false, weight: 0.7,
    body: 0x4a525c, edge: 0x35e0c8,
    build: {
      height: 0.6, handles: { spread: 0.34, height: 0.36 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.53, 0.03], size: [0, 0.14, 0.06], span: 0.14, colour: 'body' },
        { at: [0, 0.36, 0.055], size: [0, 0.16, 0.035], span: 0.14, colour: 0x363c44 },
        { at: [0, 0.19, 0.03], size: [0, 0.14, 0.06], span: 0.14, colour: 'body' },
        { at: [-0.6, 0.3, 0.11], size: [0.08, 0.6, 0.08], colour: 'frame' },
        { at: [0.6, 0.3, 0.11], size: [0.08, 0.6, 0.08], colour: 'frame' },
        { at: [-0.6, 0.36, 0.085], size: [0.04, 0.04, 0.02], colour: 0x9aa0a8 },
        { at: [0.6, 0.36, 0.085], size: [0.04, 0.04, 0.02], colour: 0x9aa0a8 },
        // the reflectors along the top lip, the road's side
        { at: [-0.5, 0.53, -0.005], size: [0.08, 0.08, 0.014], colour: 0xffb040 },
        { at: [0, 0.53, -0.005], size: [0.08, 0.08, 0.014], colour: 0xe8ecf0 },
        { at: [0.5, 0.53, -0.005], size: [0.08, 0.08, 0.014], colour: 0xffb040 },
      ],
      give: 0.6,
    },
    voice: { catch: 'catchRail' },
    fx: { catch: 'sparks' },
    unlock: { stat: 'deepest', n: 5, line: 'Reach 03:00 in a night' },
  },
  // a cargo net: every catch holds the ball, and the cost is time
  net: {
    name: 'The Net',
    hook: 'Holds every catch.',
    line: 'Every catch holds the ball. Tap to serve it from where it sits, while the horde keeps walking.',
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: true, weight: 0.8,
    body: 0xd8d2c4, edge: 0xe8dcc0,
    build: {
      height: 0.8, handles: { spread: 0.34, height: 0.6 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.76, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [0, 0.03, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [-0.8, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [-0.6, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [-0.4, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [-0.2, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.2, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.4, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.6, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.8, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0, 0.22, 0.04], size: [0, 0.025, 0.025], span: 0.14, colour: 'body' },
        { at: [0, 0.4, 0.04], size: [0, 0.025, 0.025], span: 0.14, colour: 'body' },
        { at: [0, 0.58, 0.04], size: [0, 0.025, 0.025], span: 0.14, colour: 'body' },
      ],
      give: 1.5,
    },
    voice: { catch: 'catchNet', hold: 'holdNet' },
    fx: { catch: 'ring' },
    find: true,
  },
  // the dead cruiser's door: a tap shoves the crowd back
  ram: {
    name: 'The Ram',
    hook: 'Shoves the crowd back.',
    line: 'Tap while the ball is up to shove the crowd back, two charges and slow to return. Narrower, and flatter.',
    w: 1.9, h: 0.36, maxAngle: 56 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1.3,
    body: 0x2b58a8, edge: 0x3d7dff,
    build: {
      height: 1.0, handles: { spread: 0.34, height: 0.45 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.3, 0.035], size: [0, 0.6, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.975, 0.035], size: [0, 0.05, 0.05], span: 0.14, colour: 'body' },
        // the door card and the inner handle, the camera's side
        { at: [0, 0.22, 0.085], size: [0, 0.2, 0.03], span: 0.4, colour: 0x1a2438 },
        { at: [0.4, 0.42, 0.095], size: [0.16, 0.045, 0.05], colour: 0xc8ccd4 },
        // the outside: the livery band, the handle, the rubbing strip
        { at: [0, 0.45, -0.005], size: [0, 0.09, 0.016], span: 0.2, colour: 0xe4e8ee },
        { at: [0.55, 0.42, -0.006], size: [0.16, 0.035, 0.02], colour: 0xc8ccd4 },
        { at: [0, 0.16, -0.005], size: [0, 0.035, 0.016], span: 0.3, colour: 'frame' },
      ],
      give: 0.8,
    },
    voice: { catch: 'catchDoor' },
    fx: { catch: 'sparks' },
    active: { charges: 2, recharge: 12, radius: 2.4, force: 4.5, stagger: 0.5 },
    cost: 500,
  },
  // a shop's folding grille: it opens with the rally, its bars spreading with it
  gate: {
    name: 'The Gate',
    hook: 'Unfolds with the rally.',
    line: 'A folding gate. Narrow to start, it opens wider with every clean catch, and a lost ball folds it shut.',
    w: 2.6, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1.1,
    body: 0x8a949c, edge: 0xb4ffc0,
    unfold: { from: 0.5, at: 8, rate: 2.5 },
    build: {
      height: 0.86, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.815, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [0, 0.035, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [0, 0.42, 0.05], size: [0, 0.035, 0.03], span: 0.14, colour: 'frame' },
        { at: [-1.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-1.0, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.8, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.6, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.4, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.4, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.6, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.8, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [1.0, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [1.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
      ],
      give: 1.2,
    },
    voice: { catch: 'catchGate' },
    fx: { catch: 'sparks' },
    unlock: { stat: 'perfect', n: 5, line: '5 boards with none through' },
  },
  // a sash window, the middle pane gone and the ball through it. The cost is
  // structural and no number pays it back (docs/measurements/shields.md)
  frame: {
    name: 'The Frame',
    hook: 'Open in the middle.',
    line: 'A window frame with the glass gone from the middle. Wide, and a ball into the centre pane goes straight through.',
    w: 2.6, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1,
    body: 0x4a6b52, edge: 0xc9a0ff,
    // a pane wide, so the opening shows past the bearer standing over it
    hole: 0.85,
    build: {
      height: 0.86, handles: { spread: 0.5, height: 0.45 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.82, 0.035], size: [0, 0.07, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.04, 0.035], size: [0, 0.07, 0.07], span: 0.14, colour: 'body' },
        { at: [-0.455, 0.43, 0.035], size: [0.06, 0.78, 0.07], colour: 'body' },
        { at: [0.455, 0.43, 0.035], size: [0.06, 0.78, 0.07], colour: 'body' },
        { at: [-0.86, 0.43, 0.035], size: [0.74, 0.035, 0.05], colour: 'body' },
        { at: [0.86, 0.43, 0.035], size: [0.74, 0.035, 0.05], colour: 'body' },
        { at: [-0.86, 0.43, 0.03], size: [0.74, 0.71, 0.012], colour: 0x9fc4d8 },
        { at: [0.86, 0.43, 0.03], size: [0.74, 0.71, 0.012], colour: 0x9fc4d8 },
        { at: [0, 0.09, -0.008], size: [0, 0.05, 0.024], span: 0.06, colour: 'body' },
        // the broken pane, on the sill
        { at: [-0.2, 0.11, 0.03], size: [0.09, 0.06, 0.012], colour: 0x9fc4d8, rot: [0, 0, 0.4] },
        { at: [0.05, 0.1, 0.03], size: [0.07, 0.05, 0.012], colour: 0x9fc4d8, rot: [0, 0, -0.6] },
        { at: [0.28, 0.11, 0.03], size: [0.1, 0.07, 0.012], colour: 0x9fc4d8, rot: [0, 0, 0.9] },
      ],
    },
    voice: { catch: 'catchFrame' },
    fx: { catch: 'splinters' },
    cost: 1000,
  },
  // a bus shelter's lit panel: the horde is drawn to it
  beacon: {
    name: 'The Beacon',
    hook: 'Draws the horde.',
    line: 'A shelter panel, still lit. The horde comes to the light: it clumps for the ball, and it presses your line.',
    // the lure alone is strength; the smooth panel's quick `slide` prices it
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.8, contact: 0, sticky: false, weight: 0.9,
    // grey-blue, not white: a near-white panel lit by its own light fails the ball test
    body: 0xa9bccb, edge: 0xe8f4ff,
    lure: 0.5,
    glow: { reach: 3.5, height: 0.9, gain: 0.3, pool: 2.4, poolGain: 0.35 },
    build: {
      height: 0.9, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.47, 0.035], size: [0, 0.86, 0.05], span: 0.14, colour: 'body' },
        { at: [0, 0.03, 0.035], size: [0, 0.05, 0.06], span: 0.14, colour: 'frame' },
        // the tube, lit, under the rim
        { at: [0, 0.82, 0.055], size: [0, 0.04, 0.04], span: 0.3, colour: 'edge', lit: true },
        // the poster on the face, and the timetable on the back
        { at: [0, 0.45, -0.006], size: [0, 0.62, 0.014], span: 0.34, colour: 0x2f5a8a },
        { at: [0, 0.6, -0.008], size: [0, 0.12, 0.012], span: 0.5, colour: 0xf0f4f6 },
        { at: [0.5, 0.3, -0.008], size: [0.4, 0.2, 0.012], colour: 0xff9a3c },
        { at: [-0.55, 0.55, 0.07], size: [0.42, 0.3, 0.012], colour: 0xf4f6f8 },
        { at: [-0.55, 0.62, 0.078], size: [0.34, 0.03, 0.006], colour: 0x2f5a8a },
      ],
    },
    voice: { catch: 'catchPanel' },
    fx: { catch: 'ring' },
    find: true,
  },
  // a front door: twice everyone's english; heavy, so lag and english compound
  door: {
    name: 'The Door',
    hook: 'Twice the swing.',
    line: 'Somebody’s front door. A catch on the move bends the ball twice as far as any other shield; standing still, it is flatter than the Cordon.',
    w: 2.2, h: 0.34, maxAngle: 50 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1.3,
    body: 0x8a5a2b, edge: 0xffb070,
    english: { per: 1 * DEG, max: 24 * DEG },
    build: {
      height: 1.0, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: true,
      // it swings on its hinges, so the english is drawn as well as felt
      swing: { hinge: -0.93, max: 5 * DEG },
      parts: [
        { at: [0, 0.47, 0.035], size: [0, 0.94, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.965, 0.035], size: [0, 0.05, 0.06], span: 0.14, colour: 'body' },
        { at: [-0.42, 0.7, -0.005], size: [0.6, 0.26, 0.014], colour: 0x6e4520 },
        { at: [0.42, 0.7, -0.005], size: [0.6, 0.26, 0.014], colour: 0x6e4520 },
        { at: [-0.42, 0.28, -0.005], size: [0.6, 0.38, 0.014], colour: 0x6e4520 },
        { at: [0.42, 0.28, -0.005], size: [0.6, 0.38, 0.014], colour: 0x6e4520 },
        { at: [0, 0.5, -0.008], size: [0.3, 0.06, 0.02], colour: 0xd4a84a },
        { at: [0, 0.8, -0.008], size: [0.1, 0.12, 0.016], colour: 0xd4a84a },
        { at: [0.62, 0.5, 0.095], size: [0.05, 0.14, 0.06], colour: 0xd4a84a },
        { at: [-0.93, 0.25, 0.08], size: [0.04, 0.12, 0.03], colour: 'frame' },
        { at: [-0.93, 0.72, 0.08], size: [0.04, 0.12, 0.03], colour: 'frame' },
      ],
    },
    voice: { catch: 'catchOak' },
    fx: { catch: 'splinters' },
    unlock: { stat: 'hits', n: 500, line: 'Land 500 hits' },
  },
  // a mattress, the one object with no frame: the ball tops out slower on it
  mattress: {
    name: 'The Mattress',
    hook: 'Never gets frantic.',
    line: 'A mattress: the ball never comes off it at full pace, and bodies sink into it. Wide, and slower to kill with.',
    w: 2.4, h: 0.44, maxAngle: 62 * DEG, gain: 0.25, slide: 0.6, contact: 0, sticky: false, weight: 1.3,
    body: 0x8fa3c2, edge: 0xff9ad2,
    ceiling: 0.8,
    build: {
      height: 0.7, handles: { spread: 0.34, height: 0.4 }, rim: 'strip', caps: false,
      parts: [
        { at: [0, 0.35, 0.09], size: [0, 0.66, 0.18], span: 0, colour: 'body' },
        { at: [0, 0.68, 0.09], size: [0, 0.04, 0.19], span: 0, colour: 0x5f6f8a },
        { at: [0, 0.02, 0.09], size: [0, 0.04, 0.19], span: 0, colour: 0x5f6f8a },
        // the ticking, back and front
        { at: [-0.9, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.6, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.3, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.3, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.6, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.9, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.9, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.6, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.3, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.3, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.6, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.9, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        // the tufting, between the stripes on the back
        { at: [-0.75, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [-0.25, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.25, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.75, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [-0.75, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [-0.25, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.25, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.75, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
      ],
      give: 1.8,
    },
    voice: { catch: 'catchMattress' },
    fx: { catch: 'dust' },
    unlock: { stat: 'nights', n: 8, line: 'Walk 8 nights' },
  },
  // no shield: where every player begins. Never bought, never lost; the
  // empty build draws the bearer bare
  hands: {
    name: 'Bare hands',
    hook: 'Nothing but your hands.',
    line: 'No shield. A catch is two hands on the ball, held and thrown again, and every body through is a life.',
    // 1.1 wide clears the two bare-handed boards (docs/measurements/hands.md)
    w: 1.1, h: 0.34, maxAngle: 58 * DEG, gain: 0.2, slide: 1.6, contact: 0, sticky: true, weight: 0.8,
    pips: 0,
    body: 0xd9b58f, edge: 0xf2d9bd,
    build: { height: 0.5, handles: { spread: 0.2, height: 0.5 }, rim: 'strip', caps: false, parts: [] },
    voice: { catch: 'catchHands', hold: 'holdHands' },
    fx: { catch: 'dust' },
  },
};
