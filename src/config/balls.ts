import type { Earned } from './earned.ts';
import { DEG } from './units.ts';
import type { WakeKind } from './vfx.ts';

/** Ball variants. One today; upgrades add rows, not code paths. */
export type BallKind = 'standard' | 'ember' | 'frost' | 'bowling' | 'lantern' | 'wildfire';

/**
 * A BALL is a row, the same shape of table as `paddles` (2026-09-16): the
 * sim copies its numbers onto `Sim.ball` at a board's opening and never
 * reads the row by name again; the renderer reads its look; the meta reads
 * how it is earned. EVERY ROW IS A SIDEGRADE, the paddles' law: a row
 * changes the skill being tested — pace, control, momentum — and never the
 * player's strength, which stays in the perks. The Standard is the ball the
 * game shipped with, number for number.
 *
 * A row's VERBS are the three below (`chill`, `plough`, `burn`) and its
 * numbers; a fourth verb is a decision, not a row. BURN WAS THAT DECISION
 * (2026-09-20): chill and plough are instant and single-body, and burn is
 * the first verb that acts OVER TIME and BETWEEN bodies — a fire on one
 * walker catches on the one beside it. None of it changes a collision —
 * `CONFIG.ball.r` is the hit shape for every row, and the stretch, squash
 * and roll are presentation only (plan §2).
 *
 * THE LOOK is one material for the whole set (`render/ball.ts`): a row
 * brings its two colours, how far its light reaches, whether it is cut or
 * smooth and how strong its seam is — never a different kind of effect. A
 * STATE (pierce, blast) tints the glow and never the core, so an upgraded
 * ball still reads as itself.
 */
export interface BallDef extends Earned {
  name: string;
  /** one line of what it changes, in the player's words */
  line: string;
  // ── the sim's numbers, copied onto `Sim.ball` at the opening ──
  /** damage one contact does to a body */
  damage: number;
  /** launch speed, and the most the catches can take it to (units/s) */
  speed: number;
  cap: number;
  /** multiplier on the shove a hit gives a body (`ZombieDef.knock`) */
  knock: number;
  /** multiplier on the paddle's speed gain per catch — the row's pace */
  gain: number;
  /** multiplier on the chance a kill drops something */
  drops: number;
  /** CHILL: a body it hits walks at `pace` of its speed for `seconds` */
  chill?: { seconds: number; pace: number };
  /** PLOUGH: it does not rebound off a body it puts down — it carries on
   *  through the kill. A body it merely hurts still returns it. */
  plough?: boolean;
  /** BURN: a body it hits is ALIGHT for `seconds`, taking `dps` hp a second
   *  and passing the fire on. Every `every` seconds a burning body tries
   *  each neighbour within `reach` (the gap between their hulls) with
   *  `chance`; a body caught from another burns `decay` × as long as the
   *  one it caught from, and a generation that would burn shorter than
   *  `min` never catches — so a chain is two or three deep and dies. Never
   *  more than `cap` alight at once, past which the fire spreads no
   *  further. A burning body PANICS: it stops holding and walks at
   *  `panic` × its pace, which is this verb's honest cost — the front rank
   *  you set alight is now the front rank running at you. A body the fire
   *  puts down drops nothing: the fire consumed it. */
  burn?: { seconds: number; dps: number; reach: number; every: number; chance: number; decay: number; min: number; cap: number; panic: number };
  // ── how it looks ──
  /** the lit centre: the identity */
  core: number;
  /** the shade side, the rim, the trail and the light it throws: the energy */
  glow: number;
  /** how far the halo reaches, as a multiple of the ball's radius */
  halo: number;
  /** 0..1 — how strongly the halo shows */
  glowOpacity: number;
  /** icosahedron subdivisions: 0 is 20 hard facets, 3 is a sphere */
  facets: number;
  /** flat-shaded, so the facets read as cut faces (ice); else smooth */
  cut?: boolean;
  /** 0..1 — how strongly the seam band shows. The seam is what makes a
   *  rolling ball read as rolling: a smooth sphere spins invisibly */
  seam: number;
  /** trail samples kept behind it */
  trail: number;
  /** turns per second at cap speed, rolling about the axis across its path */
  spin: number;
  /** multiplier on how far its light reaches the road and the bodies it
   *  passes (`ballFx.light`) */
  light: number;
  /** THE WEATHER IT TRAILS (`CONFIG.vfx`, 2026-09-20): a fire ball leaves
   *  licks, sparks and smoke, a frost ball leaves crystals — sprites from
   *  the shared pools, never a different shader. None for a plain ball. */
  wake?: WakeKind;
  /** how much the halo breathes (0 is steady; `vfx.fire.flicker` is the
   *  shape) — a fire ball's glow is never still */
  flicker?: number;
}

export const BALL = {
  r: 0.17,
  /** after any wall/zombie rebound |vy| is at least this fraction of speed —
   *  the classic anti-stall so the ball never crawls sideways forever.
   *  Launch speed and the cap are the ROW's (`balls[].speed`, `.cap`). */
  minVertical: 0.22,
  /** launch direction spread either side of straight up */
  launchSpread: 25 * DEG,
  /** the ball is lost once its centre drops below this */
  loseY: -0.6,
  maxBalls: 6,
  /** seconds after the last ball is lost before a fresh one is served */
  respawn: 0.7,
};

/** THE BALLS, one row each, every one a SIDEGRADE (`BallDef`). Each was
 *  drawn against the Figma's ball sheet (W4) and given one trade:
 *
 *    Standard  the baseline. Everything is tuned against it.
 *    Ember     hits for a whole brute, so one drops in one — for PACE: it
 *              launches faster and caps higher, the harder ball to track.
 *              The sheet's trade was a shorter glow; sight is the brief's
 *              guardrail and the ball test exists so the ball is never
 *              the thing you cannot see, so pace is the honest cost.
 *    Frost     chills what it hits: two seconds at half pace with a longer
 *              stagger — for being slow itself, capped low. Control
 *              against pace. Cut ice, flat-shaded.
 *    Bowling   heavy: ploughs through a body it puts down instead of
 *              rebounding, and shoves hard — for a low launch and a low
 *              cap. Momentum against speed. Pewter, not dark: a dark ball
 *              on a dark road fails the ball test before it fails taste.
 *    Lantern   the hidden one, off the `dawns` counter: lights the road
 *              and the bodies it passes furthest, and what it puts down
 *              drops more — for half the gain a catch gives, so it is
 *              slow to gather pace.
 *    Wildfire  the second hidden one (2026-09-20), off the `kills`
 *              counter: sets what it hits alight, and the fire SPREADS —
 *              a walker catches from the walker beside it, two or three
 *              deep before the chain dies — for a horde that PANICS: a
 *              burning body stops holding and runs at 1.3× pace, and what
 *              the fire puts down drops nothing. Its own hit is the
 *              Standard's with a lighter shove, so a body it lights keeps
 *              walking. Area over time against a rush; the trail is
 *              picture only and sets nothing alight, because a ball's path
 *              leaving live fire on the road is a wall across the lane in
 *              ten seconds and nobody can read the board through it.
 *
 *  Not taken: the sheet's Scatter (splits into three after a saved breach)
 *  — a split is a state the multi drop already owns, "a saved breach" is
 *  an event the game does not have, and three balls is strength, not
 *  skill. */
export const BALLS: Record<BallKind, BallDef> = {
  standard: {
    name: 'Standard',
    line: 'The baseline. Longest sight, no tricks.',
    damage: 1, speed: 10, cap: 16, knock: 1, gain: 1, drops: 1,
    core: 0xfff4d6, glow: 0xffd9a0, halo: 2.4, glowOpacity: 0.42,
    facets: 3, seam: 0.3, trail: 14, spin: 1.4, light: 1,
  },
  ember: {
    name: 'Ember',
    line: 'Drops a brute in one. Fast off the shield, and faster with every catch.',
    // 3 until the brute took four hits (2026-09-19). One-shotting a brute
    // IS this row's trade — the line, the shelf and the brute's own page
    // all say so — so the number follows the promise rather than the
    // other way round. It is still one hit per body, which is what keeps
    // it a sidegrade: what it buys is pace, and pace is what it pays.
    damage: 4, speed: 12, cap: 18, knock: 1, gain: 1, drops: 1,
    // the glow went from orange-red toward GOLD on 2026-09-20, when the
    // Wildfire took open flame: a hot coal against a fire, so the two warm
    // rows read apart across a fogged lane
    core: 0xffb24a, glow: 0xffa020, halo: 2.6, glowOpacity: 0.5,
    facets: 3, seam: 0.35, trail: 18, spin: 1.8, light: 1.1,
    cost: 400,
  },
  frost: {
    name: 'Frost',
    line: 'What it hits walks at half pace for two seconds. Slow, and it stays slow.',
    damage: 1, speed: 9, cap: 13, knock: 0.8, gain: 1, drops: 1,
    chill: { seconds: 2, pace: 0.5 },
    core: 0xe4f7ff, glow: 0x7fd4ff, halo: 2.4, glowOpacity: 0.45,
    facets: 1, cut: true, seam: 0, trail: 12, spin: 1.0, light: 0.9,
    wake: 'frost',
    find: true,
  },
  bowling: {
    name: 'Bowling',
    line: 'Heavy. Ploughs through what it puts down and shoves what it does not. It never gets fast.',
    damage: 1, speed: 8, cap: 12, knock: 1.8, gain: 1, drops: 1,
    plough: true,
    core: 0xc9ced8, glow: 0xa9bfff, halo: 2.0, glowOpacity: 0.32,
    facets: 3, seam: 0.55, trail: 10, spin: 0.8, light: 0.6,
    cost: 600,
  },
  lantern: {
    name: 'Lantern',
    line: 'Lights the road and everything on it, and what it puts down drops more. Slow to gather pace.',
    damage: 1, speed: 10, cap: 15, knock: 1, gain: 0.5, drops: 1.5,
    core: 0xfffbe8, glow: 0xffe07a, halo: 3.4, glowOpacity: 0.6,
    facets: 3, seam: 0.2, trail: 16, spin: 1.2, light: 2.4,
    unlock: { stat: 'dawns', n: 3, line: 'Reach dawn three times to reveal' },
    hidden: true,
  },
  wildfire: {
    name: 'Wildfire',
    line: 'Sets what it hits alight, and the fire spreads. What burns runs at you, and leaves nothing behind.',
    // the Standard's hit with a lighter shove: a body it lights is meant to
    // keep walking, alight, into the crowd. The cap is a step under the
    // Standard's — a fire ball is not also a fast one.
    damage: 1, speed: 10, cap: 15, knock: 0.7, gain: 1, drops: 1,
    // 2.5 s at 0.5 hp/s finishes the walker the ball already hit (2 hp)
    // at two seconds and leaves a brute (4) standing on two; a neighbour
    // caught burns 0.6× as long — long enough to panic, not to die of it
    // unless it was wounded — its neighbour 0.36×, and the fourth
    // generation is under the half-second floor, so a chain is three deep.
    // MEASURED against the reference over every level of both places
    // (`npm run levels --ball wildfire`, the totals against the
    // Standard's): 3 s at 0.7 with panic 1.3 was a third stronger than the
    // Standard (22 lives to 35, 131 through to 180); this is parity (33 to
    // 35, 183 to 180). Panic 1.5 tipped the Park's Easy Nest to two lives
    // and 1.25 flipped a different edge board the other way — the bands
    // flip one board on any change, the totals are the instrument.
    burn: { seconds: 2.5, dps: 0.5, reach: 0.35, every: 0.4, chance: 0.55, decay: 0.6, min: 0.5, cap: 16, panic: 1.3 },
    core: 0xfff1b8, glow: 0xff4a12, halo: 2.8, glowOpacity: 0.55,
    facets: 3, seam: 0.45, trail: 20, spin: 1.6, light: 1.5,
    wake: 'fire', flicker: 1,
    unlock: { stat: 'kills', n: 400, line: 'Put down four hundred to reveal' },
    hidden: true,
  },
};

/** How a ball's STATE shows, on top of whatever variant it is. These tint
 *  the glow and never the core, so an upgraded ball still reads as itself.
 *  Presentation only. */
export const BALL_FX = {
  /** speed at which the stretch along the direction of travel is full */
  stretchAt: 16,
  /** …and how long it gets, as a multiple of its width. The classic
   *  readability aid: at cap speed the ball is a 6 mm dot on a phone, and
   *  the brief's guardrail is that it must always answer "where is it
   *  going?" Volume is preserved, so it thins as it lengthens. */
  stretch: 1.3,
  /** how far a contact squashes it along the normal, and how fast that eases
   *  back. Impact deformation is most of what reads as "weight". */
  squash: 0.45,
  squashEase: 9,
  /** Seconds between trail samples. Time-based, not per-frame, so the tail
   *  is the same LENGTH OF HISTORY at 30 fps as at 120 — a per-frame ring
   *  would make the trail shorter on a slower phone, which is the opposite
   *  of what you want. `trail` samples at this spacing is how far back it
   *  reaches: 16 × 12 ms ≈ 0.2 s of flight. */
  trailStep: 0.012,
  /** a contact also flares the glow this much, decaying at `flashEase` */
  flash: 1.5,
  flashEase: 6,
  /** THE LIGHT IT THROWS INTO THE WORLD (2026-09-16). The energy used to
   *  be a halo three radii wide in the air, in front of everything, and it
   *  flattened the ball into a smear; now the halo hugs the ball and the
   *  energy lands where light lands — a pool on the road under it, and lamp
   *  light on the bodies it passes, through the same per-instance float
   *  the street lamps use. `reach` is in units; the row's `light` scales
   *  both; and all of it fades with the hour's `lamps`, because light on a
   *  noon road is nothing and ought to cost nothing. */
  light: { reach: 2.1, gain: 0.55, pool: 1.5, poolGain: 0.5 },
  /** the sphere's shading: how far below the lit side the shade side sits
   *  (a floor, so the ball never goes dark — it is its own light), the
   *  fresnel rim in the glow colour, the one hot specular dot toward the
   *  key, and the seam band's half-width in normal space */
  shade: 0.5,
  rim: 0.6,
  highlight: 0.9,
  seamWidth: 0.14,
  /** A WAITING BALL IS DRAWN IN THE BEARER'S HAND at its true depth — no
   *  lift — and a serve blends it from the hand onto the sim's own ball
   *  over `serveBlend`, which reads as the throw; the lift ramps in over
   *  `liftIn` after that, by which time the ball is a unit up the lane.
   *  (`render.paddle.shield.hold` has why it is in the hand at all.) */
  liftIn: 0.2,
  serveBlend: 0.16,
};
