/**
 * The ball rows. The sim copies a row's numbers onto `Sim.ball` at a board's
 * opening and never reads it by name. Every row is a sidegrade of the
 * Standard (docs/measurements/balls.md); its verbs are the optional fields of
 * `BallDef`, and a new verb is a design decision, not a row. `BALL.r` is the
 * hit shape for every row.
 */
import type { Earned } from './earned.ts';
import type { ZombieType } from './zombies.ts';
import { DEG } from './units.ts';
import type { WakeKind } from './vfx.ts';

export type BallKind = 'standard' | 'ember' | 'frost' | 'bowling' | 'lantern' | 'wildfire' | 'arc' | 'void' | 'comet' | 'rift';

/** what a board's preview says it is (`goodOn` in `meta/board.ts`) */
export type BallGood = 'brutes' | 'runners' | 'crowd' | 'sparse' | 'dark' | 'hazard';

export interface BallDef extends Earned {
  name: string;
  /** the boards it is measured right for (`test/counters.test.ts`); "Good here" */
  good: BallGood[];
  /** five words or fewer, under the name */
  hook: string;
  /** at most two sentences, on its page */
  line: string;
  // ── the sim's numbers, copied onto `Sim.ball` at the opening ──
  /** damage one contact does to a body */
  damage: number;
  /** damage by kind, where it differs from `damage` */
  vs?: Partial<Record<ZombieType, number>>;
  /** launch speed, and the most the catches can take it to (units/s) */
  speed: number;
  cap: number;
  /** multiplier on the shove a hit gives a body (`ZombieDef.knock`) */
  knock: number;
  /** × the paddle's speed gain per catch */
  gain: number;
  /** × the chance a kill drops something */
  drops: number;
  /** CHILL: a body it hits walks at `pace` of its speed for `seconds` */
  chill?: { seconds: number; pace: number;
    /** a kill chills every body within this much, hull to hull */
    burst?: number };
  /** PLOUGH: it carries on through a body it puts down; a body it only
   *  hurts still returns it */
  plough?: boolean;
  /** BURN: alight `seconds` at `dps`; every `every` s it tries each neighbour
   *  within `reach` at `chance`, a catch burning `decay` × as long and none
   *  under `min`. At most `cap` alight. A burning body walks at `panic` ×
   *  pace, and a fire kill drops nothing. */
  burn?: { seconds: number; dps: number; reach: number; every: number; chance: number; decay: number; min: number; cap: number; panic: number };
  /** ARC: a kill jumps to the nearest body within `reach`, `hops` times, each
   *  landing `damage` and jolting it at `jolt` × its knock. Released by a
   *  kill, never a touch: a chain per contact is a multi-kill per contact. */
  arc?: { hops: number; reach: number; damage: number; jolt: number;
    /** a hop's hit by kind, where it differs from `damage` */
    vs?: Partial<Record<ZombieType, number>> };
  /** PULL: in flight, bodies within `reach` are drawn in at up to `rate`
   *  u/s. A wider reach pulls harder at every gap, not only further. */
  pull?: { reach: number; rate: number };
  /** CHARGE: a point more per `per` units since the last body, up to `max` */
  charge?: { per: number; max: number };
  /** RIFT: a side wall is a door to the other; a boarded gap is still a wall */
  rift?: boolean;
  // ── how it looks: one material for every row (`render/ball.ts`) ──
  /** the lit centre: the identity */
  core: number;
  /** the shade side, rim, trail and light */
  glow: number;
  /** how far the halo reaches, as a multiple of the ball's radius */
  halo: number;
  /** 0..1 — how strongly the halo shows */
  glowOpacity: number;
  /** icosahedron subdivisions: 0 is 20 hard facets, 3 is a sphere */
  facets: number;
  /** flat-shaded, so the facets read as cut faces */
  cut?: boolean;
  /** 0..1 — the seam band, which makes a rolling ball read as rolling */
  seam: number;
  trail: number;
  /** turns per second at cap speed, about the axis across its path */
  spin: number;
  /** × how far its light reaches (`BALL_FX.light`) */
  light: number;
  /** the sprites it trails (`CONFIG.vfx`) */
  wake?: WakeKind;
  /** how much the halo breathes (0 is steady) */
  flicker?: number;
}

export const BALL = {
  r: 0.17,
  /** after any rebound |vy| is at least this fraction of speed, so the ball
   *  never crawls sideways forever */
  minVertical: 0.22,
  /** launch direction spread either side of straight up */
  launchSpread: 25 * DEG,
  /** the ball is lost once its centre drops below this */
  loseY: -0.6,
  maxBalls: 6,
  /** seconds before a fresh ball is served */
  respawn: 0.7,
};

export const BALLS: Record<BallKind, BallDef> = {
  standard: {
    name: 'Standard',
    hook: 'The baseline.',
    line: 'No tricks. Everything else is measured against it.',
    good: [],
    damage: 1, speed: 10, cap: 16, knock: 1, gain: 1, drops: 1,
    core: 0xfff4d6, glow: 0xffd9a0, halo: 2.4, glowOpacity: 0.42,
    facets: 3, seam: 0.3, trail: 14, spin: 1.4, light: 1,
  },
  // the brute killer, paid for in what a kill leaves behind
  ember: {
    name: 'Ember',
    hook: 'Drops a brute in one.',
    line: 'Hits a brute for four, so it goes down in one, and breaks a warden’s shield the same way. It leaves little behind, and a plain horde wears it down.',
    good: ['brutes'],
    damage: 1, vs: { brute: 4, warden: 4 }, speed: 10, cap: 15, knock: 0.7, gain: 1.1, drops: 0.25,
    core: 0xffb24a, glow: 0xffa020, halo: 2.6, glowOpacity: 0.5,
    facets: 3, seam: 0.35, trail: 18, spin: 1.8, light: 1.1,
    cost: 500,
  },
  // control against pace: it chills, and is slow and dim
  frost: {
    name: 'Frost',
    hook: 'Slows the horde.',
    line: 'What it hits walks at a third of its pace for three seconds, and what it puts down shatters and chills the pack around it. It throws little light.',
    good: ['runners'],
    damage: 1, speed: 9, cap: 13, knock: 0.8, gain: 1, drops: 1,
    chill: { seconds: 3, pace: 0.35, burst: 3 },
    core: 0xe4f7ff, glow: 0x7fd4ff, halo: 2.4, glowOpacity: 0.45,
    facets: 1, cut: true, seam: 0, trail: 12, spin: 1.0, light: 0.55,
    wake: 'frost',
    find: true,
  },
  // momentum against speed: two for a walker, and it ploughs on
  bowling: {
    name: 'Bowling',
    hook: 'Bowls through a crowd.',
    line: 'Puts a walker down in one hit and carries on through it. Slow, and no use against the quick or the heavy.',
    good: ['crowd'],
    damage: 1, vs: { walker: 2 }, speed: 6, cap: 8, knock: 1.8, gain: 1, drops: 0.5,
    plough: true,
    // pewter, not dark: a dark ball on a dark road fails the ball test
    core: 0xc9ced8, glow: 0xa9bfff, halo: 2.0, glowOpacity: 0.32,
    facets: 3, seam: 0.55, trail: 10, spin: 0.8, light: 0.6,
    cost: 1000,
  },
  // the dark's ball, slow to gather pace
  lantern: {
    name: 'Lantern',
    hook: 'Lights the dark.',
    line: 'Lights the road and everything on it, so a board with the lamps out reads like one with them on. What it puts down drops more.',
    good: ['dark'],
    damage: 1, speed: 10, cap: 15, knock: 1, gain: 0.5, drops: 1.5,
    core: 0xfffbe8, glow: 0xffe07a, halo: 3.4, glowOpacity: 0.6,
    facets: 3, seam: 0.2, trail: 16, spin: 1.2, light: 3.6,
    unlock: { stat: 'dawns', n: 3, line: 'Reach dawn three times' },
    hidden: true,
  },
  // fire that spreads, for a horde that panics
  wildfire: {
    name: 'Wildfire',
    hook: 'Sets the horde alight.',
    line: 'What it hits burns, and the fire spreads to the body beside it. What burns runs at you, and leaves nothing behind.',
    good: ['brutes'],
    damage: 1, speed: 10, cap: 15, knock: 0.7, gain: 1, drops: 0.6,
    // a chain is three deep. The trail sets nothing alight: live fire on the
    // road would wall off the lane
    burn: { seconds: 2.5, dps: 0.5, reach: 0.35, every: 0.4, chance: 0.55, decay: 0.6, min: 0.5, cap: 16, panic: 1.6 },
    core: 0xfff1b8, glow: 0xff4a12, halo: 2.8, glowOpacity: 0.55,
    facets: 3, seam: 0.45, trail: 20, spin: 1.6, light: 1.5,
    wake: 'fire', flicker: 1,
    unlock: { stat: 'kills', n: 400, line: 'Put down 400' },
    hidden: true,
  },
  // chain lightning: the chain kills runners and only flings the rest
  arc: {
    name: 'Arc',
    hook: 'The chain puts runners down.',
    line: 'A body it puts down throws the charge to the next, and the next. A runner it lands on goes down; anything heavier is flung aside.',
    good: ['runners'],
    damage: 1, speed: 9, cap: 13, knock: 0.4, gain: 1, drops: 0.35,
    // `damage` 0 on purpose: a chain that hurts everything is too strong at any reach
    arc: { hops: 3, reach: 2.1, damage: 0, jolt: 2.6, vs: { runner: 1 } },
    core: 0xffffff, glow: 0xb49cff, halo: 2.6, glowOpacity: 0.5,
    facets: 3, seam: 0.25, trail: 16, spin: 1.5, light: 1.2,
    wake: 'arc', flicker: 1,
    cost: 2000,
  },
  // it gathers the crowd, and the crowd follows it home
  void: {
    name: 'The Void',
    hook: 'Gathers a thin crowd.',
    line: 'Pulls every body near it toward it in flight, and what it puts down is unmade. It throws almost no light.',
    good: ['sparse'],
    // the pull is paid in `drops` and `gain`, never pace: a slower ball pulls harder
    damage: 1, speed: 10, cap: 15, knock: 0.35, gain: 0.4, drops: 0,
    // a pass must move a walker most of a body's width, or the verb cannot be seen
    pull: { reach: 2.6, rate: 2.5 },
    // the one dark ball: the rim, halo and sigil must carry the ball test
    core: 0x14061f, glow: 0xd24bff, halo: 2.8, glowOpacity: 0.6,
    facets: 3, seam: 0, trail: 16, spin: 0.9, light: 0.4,
    wake: 'void',
    unlock: { stat: 'overruns', n: 10, line: 'Be overrun ten times' },
    hidden: true,
  },
  // a long clean flight lands one extra blow; nothing in a crowd
  comet: {
    name: 'Comet',
    hook: 'A long flight hits harder.',
    line: 'A clean flight the length of the lane lands an extra blow on whatever it meets. Best on a board with room in it; it throws little light.',
    good: ['sparse'],
    damage: 1, speed: 10, cap: 16, knock: 0.8, gain: 0.85, drops: 0.75,
    // shield to ceiling is ~22 units: only a straight shot to the back arrives charged
    charge: { per: 20, max: 1 },
    core: 0xeaffe4, glow: 0x4dff88, halo: 2.5, glowOpacity: 0.45,
    // the tail is the charge's readout
    facets: 3, seam: 0.3, trail: 28, spin: 1.6, light: 0.5,
    wake: 'comet',
    find: true,
  },
  // through the side walls: a wreck in the lane is one it goes round
  rift: {
    name: 'Rift',
    hook: 'Through the walls.',
    line: 'It does not rebound off the side walls. Out through one, back in through the other.',
    good: ['hazard'],
    damage: 1, speed: 10, cap: 15, knock: 1, gain: 1, drops: 1,
    rift: true,
    core: 0xfff0f7, glow: 0xff7ad2, halo: 2.5, glowOpacity: 0.48,
    facets: 2, cut: true, seam: 0, trail: 14, spin: 1.2, light: 1,
    wake: 'rift',
    unlock: { stat: 'boards', n: 40, line: 'Survive 40 boards' },
  },
};

/** Presentation only. A state (pierce, blast) tints the glow, never the core. */
export const BALL_FX = {
  /** speed at which the stretch along its travel is full */
  stretchAt: 16,
  /** …and its length over its width, volume preserved: a fast ball must say where it is going */
  stretch: 1.3,
  /** a contact's squash along the normal, and its ease back */
  squash: 0.45,
  squashEase: 9,
  /** seconds between trail samples: time-based, so any frame rate draws the same tail */
  trailStep: 0.012,
  /** a contact also flares the glow this much, decaying at `flashEase`; a
   *  catch flares the halo (never the sphere) `caught` times over, since the
   *  shield hides the ball and its light spilling over the rim is the catch
   *  this camera sees */
  flash: 1.5,
  flashEase: 6,
  caught: 1.8,
  /** its light on bodies (`reach`, `gain`) and a `pool` on the road, × the
   *  row's `light`, faded with the hour's `lamps` */
  light: { reach: 2.1, gain: 0.55, pool: 1.5, poolGain: 0.5 },
  /** the shade side's floor (it is its own light), the rim, the specular dot, the seam's half-width */
  shade: 0.5,
  rim: 0.6,
  highlight: 0.9,
  seamWidth: 0.14,
  /** a serve blends the ball from the hand onto the sim's over `serveBlend`;
   *  the lift ramps in over `liftIn` */
  liftIn: 0.2,
  serveBlend: 0.16,
  /** a cut's sidespin: `spin` turns a second about the upright at a full
   *  swing, bleeding off at `ease` 1/s — the seam says which way it went */
  cut: { spin: 5, ease: 1.1 },
  /** the throw's guide (`render/aim.ts`): while a ball the hands CAUGHT waits
   *  on a row that draws it (`PaddleDef.guide`), beads of the ball's light
   *  along the sim's own path (`sim/aim.ts`) — up to `turns` rebounds inside
   *  `reach` units up the lane and `tail` units past the last, ending on the
   *  first body in it. A fresh serve draws none: its angle is the stream's.
   *  - A bead every `gap` u, drifting out at `march` u/s; none in the first
   *    `lead` u (the ball's own halo, and the thumb under the hands), in over
   *    `rampIn` u past it. `size` × the ball's radius and `bright` at the
   *    start, trailing off to `shrink` and `far` of each over `reach` +
   *    `tail`. The glow lifted `core` of the way to white, over a soft dark
   *    rim `shade` deep, so a bead holds on a sunlit floor.
   *  - A turn's corner (a rebound, a door's mouths) is a GLINT: a soft light
   *    `size` × a bead and `bright`, a pinpoint `pin` × a bead, flaring by
   *    `ping` as a bead drifts through it; the beads within `clear` u of it
   *    dip to `dip`, so the corner is a point of light and not a hard V.
   *  - Each ball's path fades in over `fadeIn` s from its catch and unrolls
   *    from the hands at `unroll` u/s: whole by (`reach` + `tail`) / `unroll`
   *    s. A path that grows grows at that pace; one cut short is cut at once.
   *  - The bar swung at `calm.fast` u/s dims it to `calm.dim` and thins it
   *    to `calm.thin` (none under `PADDLE.swing.still`), easing in at
   *    `calm.drop` 1/s and back at `calm.settle` 1/s.
   *  `beads` is the pool, every waiting ball's path together. */
  guide: {
    reach: 11, turns: 1, tail: 2.4,
    gap: 0.62, march: 0.5, lead: 0.7, rampIn: 0.9,
    size: 0.95, shrink: 0.55, bright: 1.1, far: 0.18, core: 0.5, shade: 0.5,
    glint: { size: 3.2, bright: 0.32, pin: 1.3, ping: 0.7, clear: 0.7, dip: 0.2 },
    fadeIn: 0.16, unroll: 64,
    calm: { fast: 14, dim: 0.6, thin: 0.85, drop: 18, settle: 10 },
    beads: 96,
  },
};
