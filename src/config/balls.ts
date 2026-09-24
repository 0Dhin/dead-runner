import type { Earned } from './earned.ts';
import type { ZombieType } from './zombies.ts';
import { DEG } from './units.ts';
import type { WakeKind } from './vfx.ts';

/** Ball variants. Ten rows; a new ball is a new row, not a code path. */
export type BallKind = 'standard' | 'ember' | 'frost' | 'bowling' | 'lantern' | 'wildfire' | 'arc' | 'void' | 'comet' | 'rift';

/**
 * A BALL is a row, the same shape of table as `paddles` (2026-09-16): the
 * sim copies its numbers onto `Sim.ball` at a board's opening and never
 * reads the row by name again; the renderer reads its look; the meta reads
 * how it is earned. EVERY ROW IS A SIDEGRADE, the paddles' law: a row
 * changes the skill being tested — pace, control, momentum — and never the
 * player's strength, which stays in the perks. The Standard is the ball the
 * game shipped with, number for number.
 *
 * A row's VERBS are the seven below and its numbers; an eighth verb is a
 * decision, not a row. BURN WAS THE FIRST SUCH DECISION (2026-09-20): chill
 * and plough are instant and single-body, and burn is the first verb that
 * acts OVER TIME and BETWEEN bodies — a fire on one walker catches on the
 * one beside it. THE NEXT FOUR WERE TAKEN TOGETHER (2026-09-21), one for
 * each cell the grid still had open: `arc` is instant and between bodies
 * (a hit jumps), `pull` acts over time on POSITION rather than hp (the
 * horde is drawn to the ball), and `charge` and `rift` are the first verbs
 * on the BALL itself rather than on the horde — one over time (damage
 * grows with clean flight), one instant (the side walls are a door). Every
 * one carries its cost inside the verb, the way panic is burn's: a jolted
 * body scatters the clump the chain fed on, a drawn crowd follows the ball
 * home, a charge is worth nothing in a crowd, and a rift returns the ball
 * from the side you did not send it to. None of it changes a collision —
 * `CONFIG.ball.r` is the hit shape for every row, and the stretch, squash
 * and roll are presentation only (plan §2).
 *
 * THE LOOK is one material for the whole set (`render/ball.ts`): a row
 * brings its two colours, how far its light reaches, whether it is cut or
 * smooth and how strong its seam is — never a different kind of effect. A
 * STATE (pierce, blast) tints the glow and never the core, so an upgraded
 * ball still reads as itself.
 */
/** THE BOARDS A BALL IS THE RIGHT ONE FOR (2026-09-24, `BallDef.good`) —
 *  a small vocabulary of what the board's preview SAYS, each one a claim
 *  `npm run counters` holds on the reference that can miss: `brutes` a
 *  Brutes board, `runners` a Nest, `crowd` a big or streaming crowd or a
 *  plain Horde, `sparse` a board of under thirty, `dark` the Blackout or the
 *  murk, `hazard` a wreck or a barrier standing in the lane. `goodOn` in
 *  `meta/board.ts` reads it against a board. */
export type BallGood = 'brutes' | 'runners' | 'crowd' | 'sparse' | 'dark' | 'hazard';

export interface BallDef extends Earned {
  name: string;
  /** what boards this row is the right ball for — only what is MEASURED
   *  (`npm run counters`), and empty for a row that is not clearly better
   *  anywhere. The per-board picker marks it "Good here". */
  good: BallGood[];
  /** THE HOOK: five words or fewer, the trade at a glance — what a tile,
   *  a slot and a list say under the name (2026-09-21). A `line` was doing
   *  both jobs and truncated mid-word on every shelf. */
  hook: string;
  /** …and the line: at most two sentences, what it does for you, on the
   *  row's own page. Never why it was built. */
  line: string;
  // ── the sim's numbers, copied onto `Sim.ball` at the opening ──
  /** damage one contact does to a body */
  damage: number;
  /** …AND BY THE BODY'S KIND, where the row says otherwise (2026-09-24, the
   *  counters pass): the Ember's four is a brute's four and nobody else's.
   *  A kind not named here takes `damage`. The one verb that pass added,
   *  because a ball that is the right tool for a kind of board has to be
   *  able to tell the bodies on it apart. */
  vs?: Partial<Record<ZombieType, number>>;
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
  chill?: { seconds: number; pace: number;
    /** THE SHATTER (2026-09-24): a body the ball puts down chills every
     *  body within this much of it, hull to hull — 0 or absent, none */
    burst?: number };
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
  /** ARC: a KILL JUMPS. From a body the ball puts down the charge leaps to
   *  the nearest body within `reach` of its hull, and on from there, `hops`
   *  times, each landing `damage` — never twice on one body in a chain. A
   *  body it lands on is JOLTED away from the one it caught from, at
   *  `jolt` × its own knock, a shove and never a stop: the clump that fed
   *  the chain is scattered by it, so the next arc finds fewer neighbours.
   *  That is the verb's cost; the row's own shove is light, so it thins a
   *  crowd and never buys distance. A body only HURT holds the charge —
   *  MEASURED on every touch first (2026-09-21): a chain per contact in a
   *  crowd is a multi-kill per contact, and the reference lost one life
   *  over both places at every difficulty against the Standard's
   *  thirty-five; with the stagger taken off the hops, nine — four times
   *  the Standard however short the reach. Released by a kill, the skill
   *  is where the killing blow lands. Nearest, not random: a chain reads,
   *  and no stream is spent. */
  arc?: { hops: number; reach: number; damage: number; jolt: number;
    /** a hop's hit BY KIND (2026-09-24), where it differs from `damage`:
     *  the chain that only throws a walker aside is enough to put a runner
     *  down, one point being all a runner has */
    vs?: Partial<Record<ZombieType, number>> };
  /** PULL: while a ball is in flight every body within `reach` of its
   *  hull is DRAWN toward it, at up to `rate` units a second at the hull
   *  and nothing at the edge of reach — position and MIND both, the bar's
   *  rule: its drift target goes to the ball's line. The cost is that the
   *  ball comes home: everything it gathers follows it down the lane, and
   *  a rally dropped is a wave at the line. A body it puts down is UNMADE
   *  (`Corpse.taken`): no fan, no stain, the road takes it at once. */
  pull?: { reach: number; rate: number };
  /** CHARGE: the hit grows with the distance flown since the last BODY —
   *  one more point per `per` units, up to `max` over the row's damage. A
   *  wall rebound and a catch keep the charge; a body spends it. So a
   *  crowd, being contacts, gets the row's base hit and nothing more, and
   *  a clean flight up the lane into a brute is the whole trick. */
  charge?: { per: number; max: number };
  /** RIFT: it does not rebound off a SIDE wall — it leaves through one and
   *  comes back in through the other at the same height and heading. The
   *  boarded stretch of a gap is still a wall (planks are a thing in the
   *  wall, not the wall), an open one still loses the ball, and the
   *  ceiling still returns it. The cost is the geometry: the catch comes
   *  from the side you did not send it to. */
  rift?: boolean;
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
 *    Ember     hits a brute for a whole brute, so one drops in one
 *              (`vs`), and is the Standard on everything else — for what it
 *              leaves behind (a quarter of the drops). It was paid in PACE
 *              until 2026-09-24, and for a reference that can miss pace is
 *              strength, not a price. The sheet's trade was a shorter glow;
 *              sight is the brief's guardrail, so that was never taken.
 *    Frost     chills what it hits: three seconds at a third of its pace
 *              with a longer stagger, and what it puts down SHATTERS and
 *              chills the pack round it (`chill.burst`, 2026-09-24) — for
 *              being slow itself, capped low, and dim in the dark. Control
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
 *    Arc       chain lightning (2026-09-21): a body it puts down RELEASES
 *              the charge, which JUMPS to the nearest body within reach,
 *              and on — a RUNNER it lands on goes down (`arc.vs`), anything
 *              heavier is only flung — for a light shove of its own
 *              and a JOLT on every body it lands on, away from the one it
 *              came from, so the clump that fed the chain is thrown apart
 *              by it. Thins a crowd round a kill, never buys distance.
 *              White with a lilac glow that crackles.
 *    The Void  the third hidden one, off the nights that ENDED: while it
 *              flies every body within reach is drawn toward it — and
 *              follows it home, which is the cost. What it puts down is
 *              unmade: no fan, no stain, the road takes it through a
 *              sigil. A near-black core with a hot magenta rim, the one
 *              dark ball in the set, and it passes the ball test on its
 *              rim and its sigil or it does not ship.
 *    Comet     the hit grows with distance flown since the last body, a
 *              point per twenty units, one over (2026-09-24) — for nothing in a
 *              crowd, where every flight is a contact, and a lighter
 *              shove. Patience against a rush. Green: the one hue no row
 *              held, and green comets are real. The tail is the readout.
 *    Rift      it leaves through one side wall and returns through the
 *              other at the same height — for the catch coming from the
 *              side you did not send it to. Rose glass, cut like the
 *              Frost. Off the boards survived, in the open.
 *
 *  Not taken: the sheet's Scatter (splits into three after a saved breach)
 *  — a split is a state the multi drop already owns, "a saved breach" is
 *  an event the game does not have, and three balls is strength, not
 *  skill. Nor, on 2026-09-21: a Lodestone that curves toward the nearest
 *  body (auto-aim is strength in a costume, and the guardrail is that the
 *  ball always answers "where is it going"); a Swarm and a Blight (burn
 *  with legs, burn without the spread); a Quake whose wall hits shook the
 *  road (it fires on every wall hit, and a crack that is gameplay is
 *  signage on a road that has to stay surface); an Eclipse that darkened
 *  the street round it (against the one guardrail); an Echo and a Tether
 *  (a second ball and a ball that cannot be lost are strength). */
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
  ember: {
    name: 'Ember',
    hook: 'Drops a brute in one.',
    line: 'Hits a brute for four, so it goes down in one. It leaves little behind, and a plain horde wears it down.',
    // THE BRUTE KILLER (2026-09-24, the second counters pass): four for a
    // brute and one for anything else, since the four for everything was
    // 65 % strong. Its price is what a kill LEAVES — a quarter of the drops
    // — which is the cost a long board of walkers feels: on the reference
    // that can miss, Brutes −42 %, a plain Horde +25 %, +7 % overall
    good: ['brutes'],
    damage: 1, vs: { brute: 4 }, speed: 10, cap: 15, knock: 0.7, gain: 1.1, drops: 0.25,
    core: 0xffb24a, glow: 0xffa020, halo: 2.6, glowOpacity: 0.5,
    facets: 3, seam: 0.35, trail: 18, spin: 1.8, light: 1.1,
    cost: 500,
  },
  frost: {
    name: 'Frost',
    hook: 'Slows the pack.',
    line: 'What it hits walks at a third of its pace for three seconds, and what it puts down shatters and chills the pack around it. It throws little light.',
    // THE SHATTER (`chill.burst`, 2026-09-24): a chill that only lands on
    // what survives the hit never touched a runner, which has one point to
    // lose, so a cold ball could not meet a Nest. Its kill chills every
    // body within three of it now. Measured on the reference that can miss:
    // the Nest −23 %, mid-size boards −21 %, the dark +26 % (its light is
    // 0.55 — a cold, dim ball), −10 % overall
    good: ['runners'],
    damage: 1, speed: 9, cap: 13, knock: 0.8, gain: 1, drops: 1,
    chill: { seconds: 3, pace: 0.35, burst: 3 },
    core: 0xe4f7ff, glow: 0x7fd4ff, halo: 2.4, glowOpacity: 0.45,
    facets: 1, cut: true, seam: 0, trail: 12, spin: 1.0, light: 0.55,
    wake: 'frost',
    find: true,
  },
  bowling: {
    name: 'Bowling',
    hook: 'Bowls through a crowd.',
    line: 'Puts a walker down in one hit and carries on through it. Slow, and no use against the quick or the heavy.',
    // THROUGH A CROWD (2026-09-24): two for a walker, so the plough has
    // something to plough through, paid for in pace (6, never past 8) and
    // in drops. On the reference that can miss: walkers −52 %, a streaming
    // board −34 %, a Horde −27 %; the Nest +33 %, the dark +28 %, −8 %
    // overall. At 7 and 9 it was 26 % strong
    good: ['crowd'],
    damage: 1, vs: { walker: 2 }, speed: 6, cap: 8, knock: 1.8, gain: 1, drops: 0.5,
    plough: true,
    core: 0xc9ced8, glow: 0xa9bfff, halo: 2.0, glowOpacity: 0.32,
    facets: 3, seam: 0.55, trail: 10, spin: 0.8, light: 0.6,
    cost: 1000,
  },
  lantern: {
    name: 'Lantern',
    hook: 'Lights the dark.',
    line: 'Lights the road and everything on it, so a board with the lamps out reads like one with them on. What it puts down drops more.',
    // THE DARK'S BALL (2026-09-24): 3.6 of light. Measured, the reference
    // that can miss gains at most 19 % in the dark from ANY light — a
    // Standard with unlimited light is −19 % there — so the Lantern sits at
    // its ceiling on the one kind of board light changes; a person reading
    // a blacked-out street feels more than the reference does
    good: ['dark'],
    damage: 1, speed: 10, cap: 15, knock: 1, gain: 0.5, drops: 1.5,
    core: 0xfffbe8, glow: 0xffe07a, halo: 3.4, glowOpacity: 0.6,
    facets: 3, seam: 0.2, trail: 16, spin: 1.2, light: 3.6,
    unlock: { stat: 'dawns', n: 3, line: 'Reach dawn three times' },
    hidden: true,
  },
  wildfire: {
    name: 'Wildfire',
    hook: 'Sets the horde alight.',
    line: 'What it hits burns, and the fire spreads to the body beside it. What burns runs at you, and leaves nothing behind.',
    // A FIRE FOR WHAT TAKES MORE THAN ONE HIT (2026-09-24): a brute burns
    // down its four, and a runner — one point — dies before it can catch.
    // On the reference that can miss it was 18 % strong; `drops` 0.6 and a
    // panic of 1.6 price it (the front rank alight runs harder at you) to
    // Brutes −45 %, −11 % overall. It is worse nowhere a preview can say —
    // slowed to where a runner board costs it, the brutes' edge goes too
    good: ['brutes'],
    // the Standard's hit with a lighter shove: a body it lights is meant to
    // keep walking, alight, into the crowd. The cap is a step under the
    // Standard's — a fire ball is not also a fast one.
    damage: 1, speed: 10, cap: 15, knock: 0.7, gain: 1, drops: 0.6,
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
    burn: { seconds: 2.5, dps: 0.5, reach: 0.35, every: 0.4, chance: 0.55, decay: 0.6, min: 0.5, cap: 16, panic: 1.6 },
    core: 0xfff1b8, glow: 0xff4a12, halo: 2.8, glowOpacity: 0.55,
    facets: 3, seam: 0.45, trail: 20, spin: 1.6, light: 1.5,
    wake: 'fire', flicker: 1,
    unlock: { stat: 'kills', n: 400, line: 'Put down 400' },
    hidden: true,
  },
  arc: {
    name: 'Arc',
    hook: 'The chain puts runners down.',
    line: 'A body it puts down throws the charge to the next, and the next. A runner it lands on goes down; anything heavier is flung aside.',
    // THE CHAIN SCATTERS, IT DOES NOT KILL (2026-09-21, the second pass).
    // This row went through more of the instrument than any other (`npm
    // run levels --ball arc`, totals against the Standard's 35 lives and
    // 180 through): at the Standard's pace with three hops on every touch
    // it was 1 and 35; with the stagger off the hops, 9 and 72; released
    // by a kill instead of a touch, 2 and 43; with the jolt turned across
    // the lane, 3 and 44; with no jolt at all, 1 and 36 — so the DAMAGE of
    // the chain is the strength, and nothing done to the shove touches it.
    // Two hops within 0.9 with the drops taken away is 22 and 128, and the
    // same at the Frost's pace was 32 and 175: parity, and the row shipped
    // there.
    //
    // AND AT THAT PRICE IT COULD HARDLY EVER FIRE. Measured over all 57
    // levels: a kill's charge found a neighbour 41 % of the time and
    // landed 0.74 hops — the row's one verb, absent from three kills in
    // five. Widening it is not affordable WHILE THE HOPS HURT, and that is
    // the same finding as above read forwards: reach 1.6 alone is 13 and
    // 99, and the row has nothing left to pay with, its pace and its drops
    // being spent already. A bigger `jolt` cannot pay either — it is a
    // cost, scattering the ranks a later chain would have used, but a weak
    // and non-monotonic one (3.0 is 9 and 77, 5.0 is 18 and 109).
    //
    // So the hops stop hurting and the row bought its pace and its economy
    // BACK (2026-09-21): 1.8 of reach, three hops, `arc.damage` 0, at the
    // Standard's speed and cap with `drops` restored to 1 — 32 and 171,
    // which is where it already stood, for 81 % of kills chaining and 2.12
    // hops landing. (The row below has moved since, on the counters pass.) Three times the lightning at the same strength. A hop still
    // throws its body across the lane and still marks it shocked; what it
    // no longer does is take a point of hp. The alternative, kept here
    // because it is one line away: reach 1.3 with the hops still hurting,
    // paid at speed 8 and cap 11, is 32 and 183 — and buys 41 % → 45 %,
    // which is a number nobody feels
    // THE CHAIN PUTS A RUNNER DOWN (`arc.vs`, 2026-09-24): a hop that
    // hurts nothing but a runner, which has one point to lose — so a pack
    // of them is a chain, and a crowd of walkers is only scattered. Paid
    // for in pace and drops, and in the shove. On the reference that can
    // miss: the Nest −29 %, Brutes +41 %, walkers +29 %, +6 % overall
    good: ['runners'],
    damage: 1, speed: 9, cap: 13, knock: 0.4, gain: 1, drops: 0.35,
    // THREE hops within 1.8 of hull: a rank is a chain now, where 0.9 took
    // a clump. The jolt is 1.6× a body's own knock, ACROSS the lane —
    // measured to open a gap a ball's width in a rank — and with `damage`
    // at 0 the shove IS the verb
    arc: { hops: 3, reach: 2.1, damage: 0, jolt: 2.6, vs: { runner: 1 } },
    // white with a LILAC glow: the Frost is sky-blue, ichor is indigo, and
    // lilac-white reads apart from both across a fogged lane
    core: 0xffffff, glow: 0xb49cff, halo: 2.6, glowOpacity: 0.5,
    facets: 3, seam: 0.25, trail: 16, spin: 1.5, light: 1.2,
    wake: 'arc', flicker: 1,
    cost: 2000,
  },
  void: {
    name: 'The Void',
    hook: 'Gathers a thin crowd.',
    line: 'Pulls every body near it toward it in flight, and what it puts down is unmade. It throws almost no light.',
    // A THIN CROWD'S BALL (2026-09-24): gathering a board of a dozen is
    // worth most — sparse boards −33 % on the reference that can miss —
    // and a black ball throws little light (0.4), so the dark costs it
    // (+32 %); −2 % overall
    good: ['sparse'],
    // it swallows rather than shoves: the smallest knock in the table, and
    // a step under the Standard's cap — a ball that gathers the crowd is
    // not also a fast one
    // `drops` is the pull's PRICE (2026-09-21). The rate tripled and the
    // row had to give something back that does not refund itself — and
    // what it gives back is written in the verb already: the Void UNMAKES
    // what it puts down (`Corpse.taken`), so fewer pickups come off it,
    // which is the burn verb's lever exactly (a fire kill drops nothing,
    // the body having been consumed) — and `gain`, because a ball that
    // GATHERS is not one that winds up: at 0.4 the rally barely quickens,
    // which pays despite a slower ball dwelling longer in its own reach,
    // the contact RATE outweighing the longer dwell (measured both ways).
    // `drops` went 0.4 → 0 and `gain` 1 → 0.4 when the reach widened
    damage: 1, speed: 10, cap: 15, knock: 0.35, gain: 0.4, drops: 0,
    // …AND THE RATE CAME DOWN TO 2.5 (2026-09-24). Everything below was
    // measured on the reference that never misses, which pays nothing for
    // a crowd gathered onto the ball — and the reference that CAN miss
    // measured the row at 4.0 a quarter under the Standard's cost a board
    // (`npm run counters`), the strongest row on the table after the Ember.
    // At 2.5 it is 9 % under: a pass still moves a walker most of a body's
    // width, which is what the row is for
    // full at the hull and nothing at the edge of reach. MEASURED against
    // the reference over every level of both places (`npm run levels
    // --ball void`, the totals against the Standard's 35 lives and 180
    // through): 2.2 at 1.6 was 28 and 147, 2.0 at 1.2 was 24 and 136 and
    // failed three bands, 1.8 at 1.0 was 34 and 185 — parity, and the
    // instrument's noise is about eight lives either way (the same
    // numbers re-run land a different edge board).
    //
    // AND PARITY WAS THE PROBLEM: the row measured right and read as
    // nothing, because `rate` is PER SECOND and a 10 u/s ball is within
    // reach of any one body for about 0.4 s. A flyby at 1.0 therefore
    // moved a walker 0.11–0.18 units — a THIRD of its own 0.42 radius,
    // less than it walks on its own in that time (probed: one parked
    // body, one ball, nothing else acting). Tripled, a pass moves it
    // about half a unit, a body's width clear of the rank, and that is
    // the whole point of the row. Every number here is AFTER the surface
    // clamp in `Sim.pull` — the sweeps before it read a third light, the
    // ball passing through what it had gathered: at reach 1.8, rate 2.0
    // was 23 and 130, 2.5 was 29 and 147, 3.0 was 33 and 176.
    //
    // A WIDER REACH PULLS EACH BODY HARDER, EVERYWHERE (2026-09-21, and
    // it was written here backwards for a day). The weight is
    // `1 - gap/reach`, so widening RAISES it at every gap inside the old
    // radius and lengthens the dwell on top — probed at 1 u of offset,
    // a pass moves a walker 0.469 at reach 1.8 and 0.761 at 3.2, same
    // rate. It is the strongest lever the verb has and not the weakest:
    // reach alone to 2.6 took the row to 17 and 106, and 3.0 at rate 4.5
    // to 7 and 44. At 2.6 and rate 4 it needs BOTH prices above to come
    // back to 34 and 177. What still cannot pay for a pull is `speed` or
    // `cap`: a slower ball dwells longer in its own reach and pulls
    // harder per pass, so cutting pace refunds the cost — `gain` pays
    // only because it thins the CONTACTS, not because it slows the ball.
    // The ring under a drawn body says which; the light the ball lays
    // reaches further than the pull does
    pull: { reach: 2.6, rate: 2.5 },
    // A HOLE. The near-black core is Malice's black, the rim its magenta;
    // nothing else in the set is either. The one dark ball since the
    // Bowling went pewter, and it lives or dies by the ball test: the rim,
    // the halo and the sigil under it are what carry the brightest pixel
    core: 0x14061f, glow: 0xd24bff, halo: 2.8, glowOpacity: 0.6,
    facets: 3, seam: 0, trail: 16, spin: 0.9, light: 0.4,
    wake: 'void',
    unlock: { stat: 'overruns', n: 10, line: 'Be overrun ten times' },
    hidden: true,
  },
  comet: {
    name: 'Comet',
    hook: 'A long flight hits harder.',
    line: 'A clean flight the length of the lane lands an extra blow on whatever it meets. Best on a board with room in it; it throws little light.',
    // A BOARD WITH ROOM IN IT (2026-09-24): sparse boards −29 % on the
    // reference that can miss, the dark +30 % at a light of 0.5, −3 %
    // overall
    good: ['sparse'],
    // a lighter shove and a slower gather: the charge is the pace here
    // …AND THE CHARGE IS ONE BLOW, EARNED (2026-09-24). On the reference
    // that can miss (`npm run counters`) the charge alone was worth a
    // fifth of the Standard's cost a board — without it the row measured
    // 4 % under, with it 21–29 % — because one extra point is a walker
    // down in one hit, and a walker is most of every crowd. So it is one
    // point for a whole flight of 20 (from the shield to the back of the
    // crowd), paid for with a quarter of the drops: 9 % under
    damage: 1, speed: 10, cap: 16, knock: 0.8, gain: 0.85, drops: 0.75,
    // a flight from the shield to the ceiling is ~22 units, so only a
    // straight shot to the back of the crowd — or one that came off the
    // sill — arrives charged, and a flight into the front rank arrives at
    // nothing. It was a point per 10 up to 3 until 2026-09-24, measured at
    // parity on the reference that never misses (`npm run levels --ball
    // comet`: 29 and 152 against the Standard's 35 and 180) and at a fifth
    // too strong on the one that can (above)
    charge: { per: 20, max: 1 },
    // GREEN, the one hue no row held: pale green-white over emerald
    core: 0xeaffe4, glow: 0x4dff88, halo: 2.5, glowOpacity: 0.45,
    // the longest tail in the table, and it is the readout: it is drawn
    // at a third of this with no charge and all of it at full
    facets: 3, seam: 0.3, trail: 28, spin: 1.6, light: 0.5,
    wake: 'comet',
    find: true,
  },
  rift: {
    name: 'Rift',
    hook: 'Through the walls.',
    line: 'It does not rebound off the side walls. Out through one, back in through the other.',
    // THE HAZARD LANE is where it is right (measured 2026-09-24 by the
    // board pass: −35 % against the Standard over 35 wreck-lane boards,
    // beyond two standard errors) — a wall it goes through is a wreck it
    // goes round. Within a few percent of the Standard everywhere else
    good: ['hazard'],
    damage: 1, speed: 10, cap: 15, knock: 1, gain: 1, drops: 1,
    rift: true,
    // ROSE GLASS: cut like the Frost so it reads as a crystal, at two
    // subdivisions so the facets are a gem's rather than a shard's
    core: 0xfff0f7, glow: 0xff7ad2, halo: 2.5, glowOpacity: 0.48,
    facets: 2, cut: true, seam: 0, trail: 14, spin: 1.2, light: 1,
    wake: 'rift',
    unlock: { stat: 'boards', n: 40, line: 'Survive 40 boards' },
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
