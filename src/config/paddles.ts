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
import type { FinishKind } from './scenes.ts';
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
  /** a waiting ball shows where a tap throws it (`BALL_FX.guide`): a row
   *  whose hold hides the offset the throw is decided by. Drawn, never felt */
  guide?: boolean;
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
  /** a piece of a run (a rope's length, a mattress's slab): as wide as its
   *  place, so the run stays closed as the width grows */
  tile?: boolean;
  colour: PartColour;
  /** turned about its own centre, radians about x, y, z */
  rot?: [number, number, number];
  /** drawn unlit and glowing, kept under the ball's brightness */
  lit?: boolean;
  /** its edges and how it shades (`set.finish`, a share of its thinnest side);
   *  else the build's */
  finish?: FinishKind;
  /** narrowed toward its top across x and z, widened where negative */
  taper?: [number, number];
  /** how much of the build's `react` it takes: 0 a post or a frame that holds
   *  still, 1 what gives (the default) */
  flex?: number;
  /** a scissor link across its bay (`size[0]` the bay, `size[1]` its rise),
   *  rising this way: its slope and length follow the live width, so a gate's
   *  lattice flattens as it opens */
  cross?: 1 | -1;
  /** how it WEARS as the pips go, a share of them lost: gone from `whole`,
   *  there only from `worn` — a crack, a strand torn, a panel split */
  whole?: number;
  worn?: number;
}

/** How an object answers a catch, at the catch's place and pace, drawn and
 *  never felt (the sim's box does not move): a RING shivers its face at
 *  `hz`; a BULGE gives back `depth` units in a hollow `reach` wide round
 *  where the ball landed and springs out at `hz`; a SQUASH sinks and flattens
 *  there and comes back over `recover` s; a RATTLE shakes each part on its
 *  own; a FLICKER stutters its lit parts. Each dies at `decay`/s. Bare hands
 *  are STILL: there is no object. */
export type ShieldReact =
  | { kind: 'ring'; hz: number; amp: number; decay: number }
  | { kind: 'bulge'; depth: number; reach: number; hz: number; decay: number }
  | { kind: 'squash'; depth: number; reach: number; recover: number }
  | { kind: 'rattle'; amp: number; hz: number; decay: number }
  | { kind: 'flicker'; hz: number; decay: number; amp: number }
  | { kind: 'still' };

/** What a row is made of. The caps are the dark end frames, lit for an active's
 *  charges; a row without one stands on its own ends. */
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
  /** its parts' finish where a part names none */
  finish: FinishKind;
  /** how it answers a catch */
  react: ShieldReact;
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

/** a part and its mirror across the middle */
const both = (p: ShieldPart): ShieldPart[] => [
  p,
  { ...p, at: [-p.at[0], p.at[1], p.at[2]], ...(p.rot ? { rot: [p.rot[0], -p.rot[1], -p.rot[2]] as [number, number, number] } : {}) },
];

/** a run of pieces between the `xs`, each as wide as its place (`tile`), so a
 *  rope or a mattress gives at one place and not another; `over` widens each
 *  into its neighbours, so rounded pieces close their seams */
const run = (xs: readonly number[], y: number, z: number, h: number, d: number, colour: PartColour, extra: Partial<ShieldPart> = {}, over = 1): ShieldPart[] =>
  xs.slice(1).map((x1, i): ShieldPart => ({ at: [(xs[i] + x1) / 2, y, z], size: [(x1 - xs[i]) * over, h, d], colour, tile: true, ...extra }));

/** a scissor gate's X in each bay between the `xs` */
const scissors = (xs: readonly number[], y: number, z: number, rise: number): ShieldPart[] =>
  xs.slice(1).flatMap((x1, i): ShieldPart[] => [1, -1].map((c): ShieldPart => ({ at: [(xs[i] + x1) / 2, y, z], size: [x1 - xs[i], rise, 0.02], colour: 'frame', cross: c as 1 | -1 })));

/** evenly from `a` to `b` in `n` steps, both ends in */
const steps = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** where the Net's ropes and the Mattress's slabs break, and the Gate's bars stand */
const NET_XS = [-1.1, -0.9, -0.675, -0.45, -0.225, 0, 0.225, 0.45, 0.675, 0.9, 1.1];
const MATTRESS_XS = steps(-1.2, 1.2, 8);
const GATE_XS = steps(-1.2, 1.2, 12);

export const PADDLES: Record<PaddleKind, PaddleDef> = {
  // the checkpoint's riot shield: the baseline, no trick
  cordon: {
    name: 'The Cordon',
    hook: 'Wide and even.',
    line: 'What was left of the checkpoint. No trick.',
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1,
    body: 0x5a6790, edge: 0xaebbe8,
    build: {
      height: 0.8, handles: { spread: 0.34, height: 0.6 }, rim: 'strip', caps: false, finish: 'hard',
      // a riot shield's thud, and a shiver through the polycarbonate
      react: { kind: 'ring', hz: 9, amp: 0.05, decay: 9 },
      parts: [
        // the body curved back round him: a flat middle and two wings swept to the rear
        { at: [0, 0.4, 0.035], size: [0, 0.8, 0.06], span: 1.0, colour: 'body' },
        ...both({ at: [-0.84, 0.4, 0.075], size: [0.56, 0.78, 0.06], colour: 'body', rot: [0, 0.28, 0] }),
        // the rubber edging down each wing's end
        ...both({ at: [-1.09, 0.4, 0.15], size: [0.05, 0.8, 0.08], colour: 0x1b1d22, rot: [0, 0.28, 0], finish: 'soft' }),
        // the grips and the arm strap, the camera's side
        ...both({ at: [-0.34, 0.6, 0.11], size: [0.05, 0.14, 0.05], colour: 'frame', finish: 'metal', flex: 0 }),
        { at: [0, 0.6, 0.085], size: [0, 0.05, 0.025], span: 1.4, colour: 'frame', finish: 'metal', flex: 0 },
        { at: [0, 0.42, 0.075], size: [0.62, 0.06, 0.02], colour: 0x2a2d33, finish: 'soft' },
        // the face (the portrait's, never seen in play): the viewport and the band
        { at: [0, 0.6, -0.004], size: [0, 0.26, 0.012], span: 1.4, colour: 0x7f93b8, finish: 'flat' },
        { at: [0, 0.28, -0.006], size: [0, 0.07, 0.014], span: 1.3, colour: 0xe4e8ee, finish: 'flat' },
        // it cracks as the pips go: the back first, where the camera is, then the viewport
        { at: [-0.3, 0.55, 0.068], size: [0.36, 0.012, 0.008], colour: 0xc8d2e4, rot: [0, 0, -0.5], finish: 'flat', worn: 0.34 },
        { at: [-0.18, 0.44, 0.068], size: [0.18, 0.01, 0.008], colour: 0xc8d2e4, rot: [0, 0, 0.4], finish: 'flat', worn: 0.34 },
        { at: [0.35, 0.3, 0.068], size: [0.34, 0.012, 0.008], colour: 0xc8d2e4, rot: [0, 0, 0.7], finish: 'flat', worn: 0.67 },
        { at: [0.25, 0.5, -0.008], size: [0.4, 0.012, 0.01], colour: 0xdfe6f2, rot: [0, 0, 0.6], finish: 'flat', worn: 0.34 },
        { at: [-0.1, 0.62, -0.01], size: [0.3, 0.01, 0.01], colour: 0xdfe6f2, rot: [0, 0, 0.3], finish: 'flat', worn: 0.67 },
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
      height: 0.66, handles: { spread: 0.34, height: 0.5 }, rim: 'lamps', caps: false, finish: 'hard',
      // the planks judder in their frame, and flash their lamps at what they hurt
      react: { kind: 'rattle', amp: 0.05, hz: 11, decay: 7 },
      parts: [
        { at: [0, 0.55, 0.035], size: [0, 0.2, 0.06], span: 0.1, colour: 'body' },
        { at: [0, 0.22, 0.035], size: [0, 0.14, 0.06], span: 0.3, colour: 'body' },
        // stripes: the upper plank back and front, the lower on the back alone
        stripe(-0.6, 0.55, 0.077, 0.2), stripe(-0.3, 0.55, 0.077, 0.2), stripe(0, 0.55, 0.077, 0.2),
        { ...stripe(0.3, 0.55, 0.077, 0.2), whole: 0.5 }, stripe(0.6, 0.55, 0.077, 0.2),
        stripe(-0.6, 0.55, -0.006, 0.2), stripe(-0.3, 0.55, -0.006, 0.2), stripe(0, 0.55, -0.006, 0.2),
        stripe(0.3, 0.55, -0.006, 0.2), stripe(0.6, 0.55, -0.006, 0.2),
        stripe(-0.45, 0.22, 0.077, 0.12), stripe(0, 0.22, 0.077, 0.12), stripe(0.45, 0.22, 0.077, 0.12),
        // an A-frame at each end: a post in the plane, a leg splayed back to a foot
        ...both({ at: [-0.9, 0.33, 0.035], size: [0.07, 0.66, 0.07], colour: 'frame', finish: 'metal', flex: 0 }),
        // (the right leg buckles once worn, below)
        ...both({ at: [-0.9, 0.36, 0.14], size: [0.06, 0.72, 0.06], colour: 'frame', rot: [-0.42, 0, 0], finish: 'metal', flex: 0 })
          .map((p, i): ShieldPart => (i === 1 ? { ...p, whole: 0.67 } : p)),
        ...both({ at: [-0.9, 0.03, 0.2], size: [0.1, 0.06, 0.36], colour: 'frame', finish: 'metal', flex: 0 }),
        // the plate on its face
        { at: [0, 0.38, -0.006], size: [0.5, 0.12, 0.012], colour: 0xf2f2ee, finish: 'flat' },
        // it cracks, then a leg buckles
        { at: [0.25, 0.55, 0.068], size: [0.3, 0.014, 0.008], colour: 0x3a2a10, rot: [0, 0, -0.35], finish: 'flat', worn: 0.34 },
        { at: [0.9, 0.3, 0.2], size: [0.06, 0.6, 0.06], colour: 'frame', rot: [-0.9, 0, 0.3], finish: 'metal', flex: 0, worn: 0.67 },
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
      height: 0.6, handles: { spread: 0.34, height: 0.36 }, rim: 'strip', caps: false, finish: 'metal',
      // steel rings long and high
      react: { kind: 'ring', hz: 16, amp: 0.04, decay: 3.5 },
      parts: [
        // the W-beam: two ribs proud, a trough between
        { at: [0, 0.5, 0.03], size: [0, 0.14, 0.06], span: 0.12, colour: 'body' },
        { at: [0, 0.36, 0.06], size: [0, 0.14, 0.03], span: 0.12, colour: 0x363c44 },
        { at: [0, 0.22, 0.03], size: [0, 0.14, 0.06], span: 0.12, colour: 'body' },
        // the ends curled back: a guardrail's fishtails
        ...both({ at: [-0.8, 0.36, 0.08], size: [0.05, 0.42, 0.14], colour: 'body', rot: [0, -0.6, 0] }),
        // I-beam posts standing proud of the rail, their blocks, their caps
        ...both({ at: [-0.6, 0.34, 0.13], size: [0.09, 0.7, 0.09], colour: 'frame', flex: 0 }),
        ...both({ at: [-0.6, 0.36, 0.075], size: [0.07, 0.2, 0.05], colour: 'frame', flex: 0 }),
        ...both({ at: [-0.6, 0.705, 0.13], size: [0.13, 0.03, 0.13], colour: 0x2b3036, flex: 0 }),
        // the bolts at the posts, and the reflectors, the road's side and the camera's
        ...both({ at: [-0.6, 0.5, 0.064], size: [0.04, 0.04, 0.01], colour: 0x9aa0a8 }),
        ...both({ at: [-0.6, 0.22, 0.064], size: [0.04, 0.04, 0.01], colour: 0x9aa0a8 }),
        { at: [-0.5, 0.5, -0.005], size: [0.08, 0.08, 0.014], colour: 0xffb040, finish: 'flat' },
        { at: [0, 0.5, -0.005], size: [0.08, 0.08, 0.014], colour: 0xe8ecf0, finish: 'flat' },
        { at: [0.5, 0.5, -0.005], size: [0.08, 0.08, 0.014], colour: 0xffb040, finish: 'flat' },
        ...both({ at: [-0.6, 0.6, 0.18], size: [0.05, 0.07, 0.01], colour: 0xffb040, finish: 'flat', flex: 0, whole: 0.67 }),
        // it dents: a crease, then another
        { at: [0.2, 0.5, 0.062], size: [0.28, 0.02, 0.008], colour: 0x1e2226, rot: [0, 0, 0.25], finish: 'flat', worn: 0.34 },
        { at: [-0.25, 0.22, 0.062], size: [0.22, 0.02, 0.008], colour: 0x1e2226, rot: [0, 0, -0.3], finish: 'flat', worn: 0.67 },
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
      height: 0.8, handles: { spread: 0.34, height: 0.6 }, rim: 'strip', caps: false, finish: 'soft',
      // it gives back round the ball and springs out past it
      react: { kind: 'bulge', depth: 0.14, reach: 0.35, hz: 2.2, decay: 3.2 },
      parts: [
        // two poles standing over it, their knobs
        ...both({ at: [-1.1, 0.5, 0.05], size: [0.07, 1.0, 0.07], colour: 0x5a4632, finish: 'hard', taper: [0.15, 0.15], flex: 0 }),
        ...both({ at: [-1.1, 1.02, 0.05], size: [0.1, 0.06, 0.1], colour: 0x4a3828, finish: 'hard', flex: 0 }),
        // the strands, and the ropes across in lengths between them
        ...[-0.9, -0.675, -0.45, -0.225, 0, 0.45, 0.675, 0.9].map((x): ShieldPart => ({ at: [x, 0.4, 0.04], size: [0.022, 0.74, 0.022], colour: 'body' })),
        { at: [0.225, 0.4, 0.04], size: [0.022, 0.74, 0.022], colour: 'body', whole: 0.34 },
        ...run(NET_XS, 0.04, 0.04, 0.05, 0.05, 'frame'),
        ...run(NET_XS, 0.27, 0.04, 0.025, 0.025, 'body'),
        ...run(NET_XS, 0.52, 0.04, 0.025, 0.025, 'body').map((p, i): ShieldPart => (i === 6 ? { ...p, whole: 0.5 } : p)),
        ...run(NET_XS, 0.77, 0.04, 0.045, 0.045, 'frame'),
        // torn: a strand hanging where it snapped, then another
        { at: [0.26, 0.36, 0.05], size: [0.022, 0.3, 0.022], colour: 'body', rot: [0, 0, 0.5], worn: 0.34 },
        { at: [0.36, 0.44, 0.05], size: [0.2, 0.022, 0.022], colour: 'body', rot: [0, 0, -0.9], worn: 0.5 },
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
      height: 1.0, handles: { spread: 0.34, height: 0.45 }, rim: 'strip', caps: true, finish: 'soft',
      // a car door's hollow thunk
      react: { kind: 'ring', hz: 6, amp: 0.055, decay: 7 },
      parts: [
        { at: [0, 0.3, 0.035], size: [0, 0.6, 0.07], span: 0.14, colour: 'body' },
        // the window's frame over it, the pillar raked at the front, and the glass
        { at: [0, 0.975, 0.03], size: [0, 0.05, 0.05], span: 0.3, colour: 'body', finish: 'metal' },
        { at: [0.8, 0.79, 0.03], size: [0.06, 0.4, 0.05], colour: 'body', finish: 'metal', flex: 0.5 },
        { at: [-0.72, 0.79, 0.03], size: [0.06, 0.44, 0.05], colour: 'body', rot: [0, 0, -0.35], finish: 'metal', flex: 0.5 },
        { at: [0.06, 0.79, 0.03], size: [1.36, 0.36, 0.012], colour: 0x1c2733, finish: 'flat', whole: 0.5 },
        // the wing mirror on its arm, standing back off the door's front end —
        // out past the end, the ball would pass through it
        { at: [-0.84, 0.66, 0.1], size: [0.04, 0.04, 0.12], colour: 'frame', finish: 'metal' },
        { at: [-0.86, 0.7, 0.18], size: [0.14, 0.1, 0.07], colour: 'body', whole: 0.67 },
        // the door card and the inner handle, the camera's side
        { at: [0, 0.22, 0.085], size: [0, 0.2, 0.03], span: 0.4, colour: 0x1a2438 },
        { at: [0.4, 0.42, 0.095], size: [0.16, 0.045, 0.05], colour: 0xc8ccd4, finish: 'metal' },
        // the outside: the livery band, the handle, the rubbing strip
        { at: [0, 0.45, -0.005], size: [0, 0.09, 0.016], span: 0.2, colour: 0xe4e8ee, finish: 'flat' },
        { at: [0.55, 0.42, -0.006], size: [0.16, 0.035, 0.02], colour: 0xc8ccd4, finish: 'metal' },
        { at: [0, 0.16, -0.005], size: [0, 0.035, 0.016], span: 0.3, colour: 'frame' },
        // the glass goes to a web of cracks, then the mirror hangs by its wire
        { at: [0.3, 0.8, 0.03], size: [0.5, 0.3, 0.012], colour: 0x3a4a5a, rot: [0, 0, 0.12], finish: 'flat', worn: 0.5 },
        { at: [-0.86, 0.55, 0.18], size: [0.14, 0.1, 0.07], colour: 'body', rot: [0.3, 0, 0.5], worn: 0.67 },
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
      height: 0.86, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: false, finish: 'metal',
      // bars rattling in their lattice
      react: { kind: 'rattle', amp: 0.05, hz: 13, decay: 5 },
      parts: [
        { at: [0, 0.815, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [0, 0.035, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        // the channel at each end it runs in
        ...both({ at: [-1.28, 0.43, 0.05], size: [0.06, 0.86, 0.08], colour: 'frame', flex: 0 }),
        // the bars, and the scissor lattice between them, which flattens as it opens
        // the ninth bar, at 0.4, is the one struck bent
        ...GATE_XS.map((x, i): ShieldPart => ({ at: [x, 0.42, 0.04], size: [0.04, 0.76, 0.04], colour: 'body', ...(i === 8 ? { whole: 0.34 } : {}) })),
        ...scissors(GATE_XS, 0.3, 0.065, 0.24),
        ...scissors(GATE_XS, 0.58, 0.065, 0.24),
        // the padlock on its hasp, the camera's side
        { at: [0, 0.3, 0.1], size: [0.07, 0.08, 0.04], colour: 0xb89a3a, whole: 0.67 },
        { at: [0, 0.36, 0.1], size: [0.05, 0.05, 0.014], colour: 0x9aa0a8, whole: 0.67 },
        // bent: a bar kinked where it was struck, then the lock gone
        { at: [0.38, 0.62, 0.05], size: [0.04, 0.38, 0.04], colour: 'body', rot: [0.3, 0, 0.18], worn: 0.34 },
        { at: [0.42, 0.24, 0.05], size: [0.04, 0.38, 0.04], colour: 'body', rot: [-0.3, 0, -0.12], worn: 0.34 },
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
      height: 0.86, handles: { spread: 0.5, height: 0.45 }, rim: 'strip', caps: false, finish: 'hard',
      // the glass rattles in the sash; the timber barely
      react: { kind: 'rattle', amp: 0.035, hz: 15, decay: 8 },
      parts: [
        { at: [0, 0.82, 0.035], size: [0, 0.07, 0.07], span: 0.14, colour: 'body', flex: 0.3 },
        // the sill, run back out of the wall
        { at: [0, 0.03, 0.08], size: [0, 0.06, 0.16], span: 0.04, colour: 'body', flex: 0.3 },
        // the stiles, their horns standing over the head at each end
        ...both({ at: [-1.265, 0.47, 0.035], size: [0.07, 0.94, 0.07], colour: 'body', flex: 0.3 }),
        ...both({ at: [-0.455, 0.43, 0.035], size: [0.06, 0.78, 0.07], colour: 'body', flex: 0.3 }),
        // each outer pane's glazing bars, a cross
        ...both({ at: [-0.86, 0.43, 0.035], size: [0.74, 0.035, 0.05], colour: 'body', flex: 0.3 }),
        ...both({ at: [-0.86, 0.43, 0.035], size: [0.035, 0.71, 0.05], colour: 'body', flex: 0.3 }),
        // the glass that is left, and the teeth of what is not round the opening
        { at: [-0.86, 0.43, 0.03], size: [0.74, 0.71, 0.012], colour: 0x9fc4d8, finish: 'flat', whole: 0.67 },
        { at: [0.86, 0.43, 0.03], size: [0.74, 0.71, 0.012], colour: 0x9fc4d8, finish: 'flat' },
        ...both({ at: [-0.39, 0.64, 0.03], size: [0.12, 0.05, 0.01], colour: 0x9fc4d8, rot: [0, 0, 0.7], finish: 'flat' }),
        ...both({ at: [-0.4, 0.24, 0.03], size: [0.1, 0.04, 0.01], colour: 0x9fc4d8, rot: [0, 0, -0.5], finish: 'flat' }),
        { at: [0, 0.09, -0.008], size: [0, 0.05, 0.024], span: 0.06, colour: 'body' },
        // the broken pane, on the sill
        { at: [-0.2, 0.11, 0.03], size: [0.09, 0.06, 0.012], colour: 0x9fc4d8, rot: [0, 0, 0.4], finish: 'flat' },
        { at: [0.05, 0.1, 0.03], size: [0.07, 0.05, 0.012], colour: 0x9fc4d8, rot: [0, 0, -0.6], finish: 'flat' },
        { at: [0.28, 0.11, 0.03], size: [0.1, 0.07, 0.012], colour: 0x9fc4d8, rot: [0, 0, 0.9], finish: 'flat' },
        // it cracks, and then a pane falls onto the sill
        { at: [0.8, 0.5, 0.038], size: [0.5, 0.01, 0.006], colour: 0xe8f4fa, rot: [0, 0, 0.5], finish: 'flat', worn: 0.34 },
        { at: [-0.7, 0.1, 0.1], size: [0.3, 0.02, 0.2], colour: 0x9fc4d8, rot: [0, 0.4, 0], finish: 'flat', worn: 0.67 },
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
      height: 0.9, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: false, finish: 'metal',
      // a hard catch stutters its tube and the light it throws
      react: { kind: 'flicker', hz: 14, decay: 4, amp: 0.7 },
      parts: [
        // the lightbox in its aluminium frame
        { at: [0, 0.47, 0.035], size: [0, 0.8, 0.05], span: 0.2, colour: 'body', finish: 'hard' },
        { at: [0, 0.86, 0.035], size: [0, 0.05, 0.07], span: 0.14, colour: 0x9aa4ad },
        { at: [0, 0.06, 0.035], size: [0, 0.06, 0.07], span: 0.14, colour: 0x9aa4ad },
        // the shelter's posts standing over it, the stop's flag on one
        ...both({ at: [-1.06, 0.56, 0.06], size: [0.08, 1.12, 0.08], colour: 0x6f7a84, flex: 0 }),
        ...both({ at: [-1.06, 1.13, 0.06], size: [0.1, 0.03, 0.1], colour: 0x4f5860, flex: 0 }),
        { at: [0.97, 1.0, 0.06], size: [0.26, 0.16, 0.02], colour: 0xeef2f4, flex: 0 },
        { at: [0.97, 1.0, 0.072], size: [0.2, 0.05, 0.008], colour: 'edge', finish: 'flat', flex: 0 },
        // the tube, lit, under the rim, dead once the pips run low
        { at: [0, 0.82, 0.055], size: [0, 0.04, 0.04], span: 0.3, colour: 'edge', lit: true, whole: 0.67 },
        { at: [0, 0.82, 0.055], size: [0, 0.04, 0.04], span: 0.3, colour: 0x3a4248, worn: 0.67 },
        // the poster on the face, and the timetable on the back
        { at: [0, 0.45, -0.006], size: [0, 0.62, 0.014], span: 0.34, colour: 0x2f5a8a, finish: 'flat' },
        { at: [0, 0.6, -0.008], size: [0, 0.12, 0.012], span: 0.5, colour: 0xf0f4f6, finish: 'flat' },
        { at: [0.5, 0.3, -0.008], size: [0.4, 0.2, 0.012], colour: 0xff9a3c, finish: 'flat' },
        { at: [-0.55, 0.55, 0.068], size: [0.42, 0.3, 0.012], colour: 0xf4f6f8, finish: 'flat', whole: 0.34 },
        { at: [-0.55, 0.62, 0.076], size: [0.34, 0.03, 0.006], colour: 0x2f5a8a, finish: 'flat', whole: 0.34 },
        // the timetable torn half away
        { at: [-0.62, 0.52, 0.07], size: [0.26, 0.22, 0.012], colour: 0xf4f6f8, rot: [0, 0, 0.35], finish: 'flat', worn: 0.34 },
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
      height: 1.0, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: false, finish: 'hard',
      // it swings on its hinges, so the english is drawn as well as felt, and rattles in its frame
      swing: { hinge: -0.93, max: 5 * DEG },
      react: { kind: 'rattle', amp: 0.033, hz: 9, decay: 7 },
      parts: [
        { at: [0, 0.47, 0.035], size: [0, 0.94, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.965, 0.035], size: [0, 0.05, 0.06], span: 0.14, colour: 'body' },
        // raised panels, the street's side and his
        ...both({ at: [-0.42, 0.7, -0.005], size: [0.6, 0.26, 0.014], colour: 0x6e4520 }),
        ...both({ at: [-0.42, 0.28, -0.005], size: [0.6, 0.38, 0.014], colour: 0x6e4520 }),
        { at: [-0.42, 0.7, 0.076], size: [0.6, 0.26, 0.014], colour: 0x7a4d24 },
        { at: [0.42, 0.7, 0.076], size: [0.6, 0.26, 0.014], colour: 0x7a4d24, whole: 0.67 },
        ...both({ at: [-0.42, 0.28, 0.076], size: [0.6, 0.38, 0.014], colour: 0x7a4d24 }),
        // the glass at its top end, through both faces
        { at: [0.92, 0.5, -0.006], size: [0.16, 0.5, 0.012], colour: 0x2a3440, finish: 'flat' },
        { at: [0.92, 0.5, 0.076], size: [0.16, 0.5, 0.012], colour: 0x2a3440, finish: 'flat' },
        // letterbox, knocker, number; the handle his side; the hinges
        { at: [0, 0.5, -0.008], size: [0.3, 0.06, 0.02], colour: 0xd4a84a, finish: 'metal' },
        { at: [0, 0.8, -0.008], size: [0.1, 0.12, 0.016], colour: 0xd4a84a, finish: 'metal' },
        { at: [-0.3, 0.82, -0.008], size: [0.1, 0.12, 0.012], colour: 0xb8943a, finish: 'metal' },
        { at: [0.62, 0.5, 0.095], size: [0.05, 0.14, 0.06], colour: 0xd4a84a, finish: 'metal' },
        { at: [-0.93, 0.25, 0.08], size: [0.04, 0.12, 0.03], colour: 'frame', finish: 'metal', flex: 0 },
        { at: [-0.93, 0.72, 0.08], size: [0.04, 0.12, 0.03], colour: 'frame', finish: 'metal', flex: 0 },
        // a panel splits, then is kicked through
        { at: [0.42, 0.28, 0.084], size: [0.5, 0.014, 0.006], colour: 0x2a1a0c, rot: [0, 0, 0.5], finish: 'flat', worn: 0.34 },
        { at: [0.42, 0.7, 0.074], size: [0.56, 0.22, 0.012], colour: 0x120c08, finish: 'flat', worn: 0.67 },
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
      height: 0.7, handles: { spread: 0.34, height: 0.4 }, rim: 'strip', caps: false, finish: 'soft',
      // it takes the ball in and comes back slowly
      react: { kind: 'squash', depth: 0.08, reach: 0.4, recover: 0.9 },
      parts: [
        // the body in slabs, so it gives where it is struck; the ends slumped
        ...run(MATTRESS_XS, 0.35, 0.09, 0.66, 0.18, 'body', { finish: 'leaf' }, 1.3).map((p, i, all): ShieldPart =>
          (i === 0 || i === all.length - 1 ? { ...p, at: [p.at[0], 0.32, 0.09], size: [p.size[0], 0.6, 0.18], taper: [0.12, 0] } : p)),
        ...run(MATTRESS_XS, 0.68, 0.09, 0.04, 0.19, 0x5f6f8a, {}, 1.3).map((p, i, all): ShieldPart =>
          (i === 0 || i === all.length - 1 ? { ...p, at: [p.at[0], 0.62, 0.09] } : p)),
        ...run(MATTRESS_XS, 0.02, 0.09, 0.04, 0.19, 0x5f6f8a, {}, 1.3),
        // the ticking on the face, down the middle of each slab; his side is plain
        // but for the buttons, or from above it reads as slats
        ...[-1.05, -0.75, -0.45, -0.15, 0.15, 0.45, 0.75, 1.05].map((x): ShieldPart =>
          ({ at: [x, 0.35, -0.005], size: [0.06, 0.58, 0.012], colour: 0xe8ecf0, finish: 'flat' })),
        // the tufting, between the stripes on the back
        ...[-0.75, -0.25, 0.25, 0.75].flatMap((x): ShieldPart[] => [
          { at: [x, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
          { at: [x, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        ]),
        // the stuffing out of a split seam, then more, and a spring through the corner
        { at: [-0.5, 0.45, 0.19], size: [0.22, 0.14, 0.07], colour: 0xe8e2d4, finish: 'leaf', worn: 0.34 },
        { at: [0.55, 0.25, 0.19], size: [0.26, 0.16, 0.08], colour: 0xe8e2d4, finish: 'leaf', worn: 0.67 },
        { at: [1.05, 0.66, 0.13], size: [0.016, 0.14, 0.016], colour: 0x9aa0a8, rot: [0.4, 0, -0.6], finish: 'metal', worn: 0.5 },
        { at: [1.1, 0.72, 0.15], size: [0.1, 0.016, 0.016], colour: 0x9aa0a8, rot: [0.2, 0.3, 0.4], finish: 'metal', worn: 0.5 },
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
    // the ball is held up over the head, so the catch's offset is not seen
    guide: true,
    body: 0xd9b58f, edge: 0xf2d9bd,
    build: { height: 0.5, handles: { spread: 0.2, height: 0.5 }, rim: 'strip', caps: false, finish: 'soft', react: { kind: 'still' }, parts: [] },
    voice: { catch: 'catchHands', hold: 'holdHands' },
    fx: { catch: 'dust' },
  },
};
