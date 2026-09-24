// Pose generators for the prim body — the character of the dead kit's biped
// driver (its gait cycle, idle, flinch and limp tables), cut down to what a
// horde seen from above needs: no IK, no moves, no aim. Every function
// writes local YXZ eulers into a flat Float32Array(3 · BONE_COUNT); the
// puppet eases toward the result. Render domain — Math.sin is fine here.
//
// Sign conventions (body.ts): on a hanging limb +x swings it forward; on an
// upright bone +x tips it back, so a forward lean is negative x. +z rolls a
// hanging limb toward the body's right.
//
// ── THE ONE RULE HERE, AND IT COST A BUG ──────────────────────────────────
//
// A BASE generator (`gaitPose`, `idlePose`, `corpsePose`) writes a COMPLETE
// pose: it clears the array first, so every bone it does not mention is
// exactly zero. An OVERLAY (`posturePose`, `lookPose`, `flinchPose`, …) adds
// into whatever is there.
//
// `gaitPose` and `idlePose` used to write only the fifteen bones they had an
// opinion about, and the puppet reuses ONE scratch array for every body. The
// hands, fingers and thumbs — written by no base generator and added to by
// `posturePose` every frame — therefore accumulated: x ← x·moving + 0.3, per
// body, per frame, without bound. That is what "the hands are shaking" was.
// Clearing here is the fix, and it is why the rule is stated rather than
// assumed.

import { smoothstep } from '../math.ts';
import { CONFIG, type ZombieType } from '../config.ts';
import { B, BONE_COUNT, PARENT } from './body.ts';

// ── the biped's numbers ───────────────────────────────────────────────────
export const STRIDE_WALK = 1.45; // metres per full gait cycle — MEASURED off the kit's zombieWalk
export const SWING_MAX = 0.95; // thigh swing amplitude at full run
const KNEE_SWING = 1.05; // knee bend while the leg swings through
const KNEE_PHASE = 0.55; // knee bend leads the thigh swing
const FOOT_LEVEL = 0.75; // feet counter thigh+shin to stay level
const TOE_OFF = 0.5;
const HEEL_UP = 0.35;
const ARM_SWING = 0.75; // upper-arm swing vs leg swing, counter-phased
const ARM_SPLAY = 0.1;
const ELBOW_BASE = 0.3;
const PELVIS_YAW = 0.1;
const PELVIS_ROLL = 0.07;
const TORSO_COUNTER = 1.1;
const HEAD_STABLE = 0.6;
const STRAFE_LEAN = 0.13;
const BOB = 0.045; // pelvis bob at full swing (metres at scale 1)
const LIMP_DEPTH = 0.45;
const STANCE_HOLD = 6.5;
const STANCE_EASE = 1.1;
const STANCE_ROLL = 0.055;
const STANCE_SHIFT = 0.055;
const FLINCH_CHEST = 0.16;
const FLINCH_LEAN = 0.12;
const FLINCH_TWIST = 0.14;
const FLINCH_HEAD = 0.1;
const FLINCH_HEAD_TURN = 0.25;

const N = BONE_COUNT;
export type Pose = Float32Array;
export const makePose = (): Pose => new Float32Array(N * 3);

// THE POSE WRITERS, shared by the horde (here) and the bearer
// (`bearer.ts`). No default parameters and no array literals, on purpose
// (2026-09-22, the allocation audit): a writer with defaults is too big for
// V8 to inline into a pose this long, and every call past its budget boxes
// its numbers; and a `for (const b of [l, r])` in a pose that runs every
// frame builds its array every frame. So x alone is `setX`, a pair is
// `addXPair`, the two finger blocks are `addFingersX`/`setFingersX`.
export const set = (p: Pose, i: number, x: number, y: number, z: number): void => { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; };
export const setX = (p: Pose, i: number, x: number): void => { p[i * 3] = x; p[i * 3 + 1] = 0; p[i * 3 + 2] = 0; };
export const addX = (p: Pose, i: number, v: number): void => { p[i * 3] += v; };
export const addY = (p: Pose, i: number, v: number): void => { p[i * 3 + 1] += v; };
export const addZ = (p: Pose, i: number, v: number): void => { p[i * 3 + 2] += v; };
export const addXPair = (p: Pose, l: number, r: number, v: number): void => { p[l * 3] += v; p[r * 3] += v; };
export const setFingersX = (p: Pose, x: number): void => {
  setX(p, B.fingersL, x); setX(p, B.fingersR, x);
};
export const addFingersX = (p: Pose, v: number): void => {
  addX(p, B.fingersL, v); addX(p, B.fingersR, v);
};

/**
 * THE CLOTH (2026-09-23, the character pass): the strap and the tail —
 * a tie, an apron, a coat's tail, a gown's back, a ponytail, an antenna —
 * are the body's only bones that are not driven: each swings on a damped
 * spring toward where gravity and the body's motion put it
 * (`render.cloth`), so a stop rocks it past and back, a hit throws it, and
 * a crowd's ties are not in step. BotW moves everything that hangs; at
 * forty pixels it is the tie and the coat that say a body is a body and not
 * a figure being slid.
 *
 * A spring's state is four numbers — its swing about x and z and how fast
 * each is moving — held by the rig (`Puppets.cloth`, the bearer's own in
 * `paddle.ts`). Presentation only, and integrated on render dt, which is
 * legal here and nowhere in the sim.
 */
const CL = CONFIG.render.cloth;
/** the numbers a body's two hanging pieces hold, four each */
export const CLOTH_STATE = 8;

/** step one hanging piece's spring (four numbers at `st[o]`: x, its rate,
 *  z, its rate) toward (tx, tz) — semi-implicit, so it holds at any
 *  frame rate the loop can hand it */
export function clothSpring(st: Float32Array, o: number, tx: number, tz: number, dt: number): void {
  const h = Math.min(dt, CL.maxDt);
  if (h <= 0) return;
  const w2 = CL.omega * CL.omega;
  const d = 2 * CL.zeta * CL.omega;
  st[o + 1] += (w2 * (tx - st[o]) - d * st[o + 1]) * h;
  st[o] += st[o + 1] * h;
  st[o + 3] += (w2 * (tz - st[o + 2]) - d * st[o + 3]) * h;
  st[o + 2] += st[o + 3] * h;
}

/** the angle a hanging bone needs to hang PLUMB: the NEGATIVE of the summed
 *  X of every upright bone above it. Rotations about one axis add down the
 *  chain, so a chest folded forward by θ carries what hangs off it forward
 *  by θ too, and the child must turn back by θ to hang straight — the rule
 *  `posturePose` already keeps for the arms (the spine takes −fold, the arm
 *  +fold). The first cut ADDED the sum, and every tie swung twice as far
 *  into the belly as the chest had folded; the Keeper's ponytail stood up
 *  over her head when she went down (found in review, 2026-09-23). */
export function plumbOf(a: Pose, bone: number): number {
  let x = 0;
  for (let p = PARENT[bone]; p >= 0; p = PARENT[p]) x -= a[p * 3];
  return x;
}

/** ONE HANGING PIECE, both rigs': its spring (four numbers at `st[o]`)
 *  toward where it rests — plumb if it HANGS, its parent's own line if it
 *  stands on its base (an antenna) — plus the body's drive, and its angle
 *  written `swing` of the way from that rest to the spring. A piece with
 *  swing 0 and no hang rides its parent like a box of it (a vest's band);
 *  one with swing 0.5 hangs plumb and swings half as far (an apron). */
export function swingPiece(
  a: Pose, st: Float32Array, o: number, bone: number, swing: number, hang: boolean,
  driveX: number, driveZ: number, dt: number,
): void {
  const rest = hang ? plumbOf(a, bone) : 0;
  clothSpring(st, o, rest + driveX, driveZ, dt);
  a[bone * 3] = rest + (st[o] - rest) * swing;
  a[bone * 3 + 2] = st[o + 2] * swing;
}
const fr = (n: number): number => n - Math.floor(n);

/** Seconds between idle breaks — the look-around a standing body does so a
 *  paused crowd is not a row of statues breathing in step. */
const IDLE_BREAK_EVERY = 8.5;
const IDLE_BREAK_DUR = 2.4;

/** Every body walks differently, off its id alone: a phase offset, a stride
 *  scale, a hitch for a minority, how high it carries each arm, how hunched
 *  it is, and where it sits in the idle-break cycle. The strongest "these are
 *  copies" tell a horde has is doing one thing in unison; this is what
 *  removes it, at no cost in state and nothing authored per body. */
export interface GaitSig {
  phase: number;
  stride: number;
  limp: number;
  /** the head lolls this far to one side */
  tilt: number;
  droop: number;
  /** how high each arm is carried, 0 = hanging and swinging, 1 = reaching.
   *  Cubed off a uniform draw so most bodies sit near one end and the crowd
   *  has a real mix of shufflers and reachers rather than everybody at 50 %. */
  armL: number;
  armR: number;
  /** how hunched this body is, as a multiplier on its type's posture */
  hunch: number;
  /** seconds of offset into the idle-break clock */
  breakOff: number;
  /** 0..1 — which way this body comes to rest when it dies (`SPRAWLS`) */
  sprawl: number;
}
export const gaitSigOf = (id: number): GaitSig => ({
  phase: fr(id * 0.618033988749895) * Math.PI * 2,
  stride: 0.88 + 0.24 * fr(id * 0.754877666246693),
  limp: (fr(id * 0.569840290998053) * 2 - 1) ** 3 * 0.5,
  tilt: (fr(id * 0.318309886) * 2 - 1) * 0.22,
  droop: fr(id * 0.4142135623) * 0.4,
  armL: fr(id * 0.7548776662 + 0.31) ** 1.6,
  armR: fr(id * 0.5698402909 + 0.77) ** 1.6,
  hunch: 0.75 + 0.5 * fr(id * 0.2360679775),
  breakOff: fr(id * 0.8660254038) * IDLE_BREAK_EVERY,
  sprawl: fr(id * 0.9092974268),
});

/** How a body comes APART, the way `sprawl` is how it comes to rest: pure
 *  rolls off (id, gen), so a seed's board breaks the same way every run and
 *  the shots harness photographs the same picture twice. `gen` is the corpse
 *  slot's generation — the same walker slot killed twice in a night does not
 *  lose the same part the same way. The thresholds the rolls are compared to
 *  are `CONFIG.render.dismember`'s; nothing here reads config. */
export interface BreakSig {
  /** which forearm the living gives up first */
  leftFirst: boolean;
  /** roll vs `dismember.headChance` — a kill takes the head under it */
  head: number;
  /** roll vs `dismember.extra` — a second forearm rides along under it */
  extra: number;
  /** 0..1 spreads on the throw, so a volley is not parts in lockstep */
  toss: number;
  spin: number;
}
export const breakSigOf = (id: number, gen: number): BreakSig => ({
  leftFirst: fr(id * 0.754877666246693 + 0.29) < 0.5,
  head: fr(id * 0.618033988749895 + gen * 0.381966011250105 + 0.11),
  extra: fr(id * 0.909297426825682 + gen * 0.236067977499790 + 0.53),
  toss: fr(id * 0.569840290998053 + gen * 0.618033988749895 + 0.37),
  spin: fr(id * 0.318309886183791 + gen * 0.754877666246693 + 0.71),
});

export interface GaitIn {
  phase: number;
  /** thigh swing amplitude (rad) */
  swing: number;
  /** 0..1 — how much of a full stride this is */
  swingN: number;
  fwdFrac: number;
  latFrac: number;
  kneeBase: number;
  /** the whole leg swing, offset forward. A zombie's thigh never travels
   *  behind its hip — measured over the kit's walk, the range is 14°…75°
   *  forward, against −13°…49° for the same skeleton walking normally. That
   *  is why there is no push-off in a shamble. */
  thighBias: number;
  lean: number;
  limp: number;
}

/** The gait cycle: one machine, the tuning decides how it moves. A BASE
 *  generator — clears first. Returns the pelvis bob (metres at scale 1). */
export function gaitPose(t: Pose, g: GaitIn): number {
  t.fill(0);
  const p = g.phase;
  const sL = Math.sin(p);
  const w = Math.abs(g.limp);
  const weakL = g.limp > 0 ? 1 - w * LIMP_DEPTH : 1;
  const weakR = g.limp < 0 ? 1 - w * LIMP_DEPTH : 1;
  const pitchAmp = g.swing * g.fwdFrac;
  const rollAmp = g.swing * g.latFrac * 0.55;
  const kneeL = g.kneeBase + KNEE_SWING * g.swing * weakL * Math.max(0, Math.sin(p + KNEE_PHASE));
  const kneeR = g.kneeBase + KNEE_SWING * g.swing * weakR * Math.max(0, Math.sin(p + Math.PI + KNEE_PHASE));
  const thighL = sL * pitchAmp * weakL + g.thighBias;
  const thighR = -sL * pitchAmp * weakR + g.thighBias;
  set(t, B.thighL, thighL, 0, sL * rollAmp);
  set(t, B.thighR, thighR, 0, -sL * rollAmp);
  setX(t, B.shinL, -kneeL);
  setX(t, B.shinR, -kneeR);
  setX(t, B.footL, -(thighL - kneeL) * FOOT_LEVEL
      - TOE_OFF * g.swingN * Math.max(0, -Math.sin(p + 0.5))
      + HEEL_UP * g.swingN * Math.max(0, Math.sin(p - 2.6)));
  setX(t, B.footR, -(thighR - kneeR) * FOOT_LEVEL
      - TOE_OFF * g.swingN * Math.max(0, -Math.sin(p + Math.PI + 0.5))
      + HEEL_UP * g.swingN * Math.max(0, Math.sin(p + Math.PI - 2.6)));
  // arms counter same-side legs; elbows carry; they cross a hair as they swing forward
  const armAmp = g.swing * ARM_SWING * Math.abs(g.fwdFrac);
  set(t, B.armL, -sL * armAmp, 0, -ARM_SPLAY + Math.max(0, -sL) * armAmp * 0.12);
  set(t, B.armR, sL * armAmp, 0, ARM_SPLAY - Math.max(0, sL) * armAmp * 0.12);
  setX(t, B.foreArmL, ELBOW_BASE + Math.max(0, -sL * armAmp) * 0.5);
  setX(t, B.foreArmR, ELBOW_BASE + Math.max(0, sL * armAmp) * 0.5);
  // pelvis leads, spine shares the lean, shoulders counter, head calm
  const pelvisYaw = -sL * PELVIS_YAW * g.swingN * g.fwdFrac;
  set(t, B.pelvis, 0, pelvisYaw, sL * PELVIS_ROLL * g.swingN);
  const lean = g.lean * g.fwdFrac;
  const strafeLean = STRAFE_LEAN * g.latFrac * g.swingN;
  set(t, B.belly, -lean * 0.45, -pelvisYaw * 0.4, -strafeLean * 0.4);
  set(t, B.chest, -lean * 0.55, -pelvisYaw * TORSO_COUNTER, -sL * 0.02 - strafeLean);
  set(t, B.head, lean * HEAD_STABLE, pelvisYaw * TORSO_COUNTER * HEAD_STABLE, 0);
  setX(t, B.neck, 0);
  // the pelvis bob: two dips per cycle, one per footfall
  return -BOB * g.swingN * (0.5 - 0.5 * Math.cos(2 * p));
}

/** Standing: breathing, a weight shift that HOLDS on one hip, a wandering
 *  head, and now and then a bigger break so a stopped body is not a loop. A
 *  BASE generator — clears first. Returns the lateral pelvis ride. */
export function idlePose(t: Pose, idle: number, breakOff = 0, kneeBase = 0.05): number {
  t.fill(0);
  const breathe = Math.sin(idle * 1.1);
  const period = STANCE_HOLD + STANCE_EASE;
  const cycles = idle / period;
  const turn = cycles - Math.floor(cycles);
  const stance = Math.floor(cycles) % 2 === 0 ? 1 : -1;
  const settling = smoothstep((turn * period) / STANCE_EASE);
  const sway = stance * (2 * settling - 1);
  const fidget = Math.sin(idle * 0.171 + 2.1);
  set(t, B.pelvis, 0, 0, -STANCE_ROLL * sway);
  setX(t, B.thighL, kneeBase * 0.55);
  setX(t, B.thighR, kneeBase * 0.55);
  setX(t, B.shinL, -kneeBase);
  setX(t, B.shinR, -kneeBase);
  setX(t, B.footL, 0);
  setX(t, B.footR, 0);
  set(t, B.belly, 0.01 * breathe - 0.018, 0, 0.014 * sway);
  set(t, B.chest, 0.014 * breathe - 0.02, 0, 0.02 * sway);
  set(t, B.head, 0.015 * Math.sin(idle * 0.47 + 1), 0.06 * Math.sin(idle * 0.33) + 0.05 * fidget, 0.012 * sway);
  setX(t, B.neck, 0);
  set(t, B.armL, 0.02 * breathe, 0, -ARM_SPLAY - 0.02 * sway);
  set(t, B.armR, 0.02 * breathe, 0, ARM_SPLAY - 0.02 * sway);
  setX(t, B.foreArmL, ELBOW_BASE * 0.6 + 0.02 * fidget);
  setX(t, B.foreArmR, ELBOW_BASE * 0.6 - 0.02 * fidget);
  // THE BREAK: a slow scan of the horizon, then a shoulder settle. A 0→1→0
  // envelope on its own clock, offset per body — the kit's idea, and the
  // cheapest thing that stops a standing crowd reading as paused footage.
  const bt = (idle + breakOff) % IDLE_BREAK_EVERY;
  if (bt < IDLE_BREAK_DUR) {
    const u = bt / IDLE_BREAK_DUR;
    const env = Math.sin(u * Math.PI);
    const scan = Math.sin(u * Math.PI * 2);
    addY(t, B.head, 0.45 * scan);
    addY(t, B.neck, 0.2 * scan);
    addX(t, B.head, 0.1 * env);
    addX(t, B.chest, -0.05 * env);
    addX(t, B.armL, 0.1 * env);
    addX(t, B.armR, 0.12 * env);
  }
  return STANCE_SHIFT * sway;
}

/**
 * What the undead carriage adds on top of a human gait, per type.
 *
 * ── MEASURED, not invented ────────────────────────────────────────────────
 *
 * These numbers come from running forward kinematics over the dead kit's own
 * baked clips and measuring the joint angles they actually produce (the walks,
 * the zombie idle, the yell, the scratch, and the ordinary human walk and idle
 * on the same skeleton, for contrast). The clip data itself was not copied —
 * see `docs/log/lessons.md`. Three findings shape everything below, and the first
 * one is the whole thing:
 *
 * 1. **The zombie read is the CHEST, not the arms.** Its idle folds the chest
 *    84° forward against a human idle's 16°, and its walk about 66° against
 *    15°. That fold alone drops the head from 0.65 m above the hips to 0.41 m
 *    and pushes it 0.27 m in front. Everything people describe as "zombie
 *    posture" follows from that one joint.
 * 2. **The arms are not raised — the shoulders are carried forward.** In both
 *    idles the shoulder angles are nearly identical (elevation −8°/−37°
 *    zombie against −14°/−22° human). The zombie's hands still end up 0.31 m
 *    in front of its hips where a human's hang at its sides, purely because
 *    the folded chest took the shoulders there. So `armHang` below is stated
 *    in WORLD terms and the fold is compensated out of it.
 * 3. **The elbow is a locked hinge.** Across a whole zombie walk cycle it
 *    travels 1.3° on one side and 3.0° on the other, held at 54°. The human
 *    walk's swings, and the jog and sprint hold 87° and swing 17°. A frozen
 *    forearm at a fixed angle is most of what reads as "not alive".
 *
 * ── TRANSLATED FOR THIS CAMERA, and that is a deliberate departure ────────
 *
 * The measurements come from a game with a third-person camera. This one
 * looks down from 34° off vertical, and two of the measured facts do not
 * survive the trip:
 *
 * · A trunk folded 84° projects as a blob from above. The head lands ON the
 *   chest in plan and the silhouette loses its head entirely — tried at the
 *   measured value, and the whole horde read as hunched lumps with no faces.
 *   The folds below are roughly half the measured ones, which is the most
 *   that still puts the head clearly in FRONT of the shoulders in plan, which
 *   is what "hunched" actually looks like from up here.
 * · Arms hanging at −22° are invisible from directly above: they run along
 *   the view axis. So `armHang` is lifted to where a plan view can see it.
 *   The relative story the measurements tell — a milling body's arms are
 *   lower, a body coming for you reaches — is kept in full, because that is
 *   the part a player can actually read.
 *
 * Everything else is taken at face value: the locked elbow, the head cranking
 * back against the fold, the leg that never travels behind the hip, the
 * asymmetry between the two arms, the idle being folded further than the
 * walk, and the 1.45 m stride.
 */
export interface Posture {
  /** forward fold of the whole trunk while standing still (rad) */
  hunchIdle: number;
  /** …and while walking, which is LESS folded — measured 84° against 66° */
  hunchMove: number;
  /** how much of that fold the head cranks back out, to hold its gaze level.
   *  Measured at about half: an 84° fold with the head 43° back. */
  headUp: number;
  /** the upper arm's elevation FROM WORLD VERTICAL when the body is not
   *  reaching. Negative hangs it behind — where a shambling arm actually is. */
  armHang: number;
  /** …and when it is reaching, off the kit's scratch (its arm passes 154°) */
  armReach: number;
  /** how far the arms are held out from the body */
  armOut: number;
  /** the elbow's fixed angle */
  elbow: number;
  /** how much that elbow is allowed to move at all. Near zero for the
   *  shamblers; a runner's arms genuinely swing. */
  forearmPlay: number;
  /** finger curl */
  claw: number;
  /** the knee never straightens */
  kneeBase: number;
  /** the leg swing, offset forward (see `GaitIn.thighBias`) */
  thighBias: number;
  /** forward lean added by speed, on top of the fold */
  lean: number;
}

export const POSTURES: Record<ZombieType, Posture> = {
  // The shambler, straight off `zombieWalk` and `zombieIdleLoop`: deeply
  // folded, head up, arms dangling behind with the elbow welded at 54°.
  walker: {
    hunchIdle: 0.5, hunchMove: 0.34, headUp: 0.85, armHang: 0.45, armReach: 1.35,
    armOut: 0.33, elbow: 0.94, forearmPlay: 0.04, claw: 0.5, kneeBase: 0.5, thighBias: 0.3, lean: 0.1,
  },
  // The runner is the kit's jog and sprint, not its zombie walk: far less
  // folded (46° of total lean against 66°), a real 87° elbow that swings, and
  // a leg that does travel behind the hip.
  runner: {
    hunchIdle: 0.34, hunchMove: 0.44, headUp: 0.7, armHang: 0.3, armReach: 1.0,
    armOut: 0.26, elbow: 1.5, forearmPlay: 0.18, claw: 0.7, kneeBase: 0.4, thighBias: 0.1, lean: 0.28,
  },
  // The brute barely folds — its mass reads through an upright, wide carriage,
  // and it is the one body whose arms hang clear of a broad chest.
  brute: {
    hunchIdle: 0.3, hunchMove: 0.2, headUp: 0.8, armHang: 0.4, armReach: 1.05,
    armOut: 0.5, elbow: 0.7, forearmPlay: 0.06, claw: 0.35, kneeBase: 0.36, thighBias: 0.22, lean: 0.06,
  },
};

/**
 * Apply the carriage. An OVERLAY — it adds.
 *
 * `reach` is 0 for a body milling in the crowd and 1 for one coming for you;
 * it moves the fold from `hunchIdle` toward `hunchMove` and the arms from
 * hanging to reaching together, because on the real clips those two are the
 * same gesture. The two arms take it independently (`sig.armL` / `sig.armR`),
 * which is most of what makes a crowd read as a crowd: some bodies reach with
 * both, some shuffle with both dangling, and a good number do one of each.
 *
 * The arm angles are stated relative to WORLD vertical and the trunk's fold is
 * added back out of them, so folding the chest further carries the shoulders
 * forward without swinging the arms up with it — finding 2 in the note above.
 */
export function posturePose(t: Pose, po: Posture, sig: GaitSig, reach: number): void {
  const r = reach < 0 ? 0 : reach > 1 ? 1 : reach;
  const fold = (po.hunchIdle + (po.hunchMove - po.hunchIdle) * r) * sig.hunch;
  addX(t, B.belly, -fold * 0.45);
  addX(t, B.chest, -fold * 0.55);
  // the head comes back up against the fold, which is what keeps a folded
  // body's face — and its eyes — pointed at the thing it is walking toward
  const up = fold * po.headUp;
  addX(t, B.neck, up * 0.4);
  addX(t, B.head, up * 0.6);
  addZ(t, B.head, sig.tilt);

  // arms: world elevation, with the fold added back so it does not carry them
  const rl = r * (0.45 + 0.55 * sig.armL);
  const rr = r * (0.45 + 0.55 * sig.armR);
  const elevL = po.armHang + (po.armReach - po.armHang) * rl;
  const elevR = po.armHang + (po.armReach - po.armHang) * rr;
  addX(t, B.armL, fold + elevL);
  addX(t, B.armR, fold + elevR);
  addZ(t, B.armL, -po.armOut * (0.4 + 0.6 * rl));
  addZ(t, B.armR, po.armOut * (0.4 + 0.6 * rr));
  // …and the elbow, which barely moves at all on a shambler
  addX(t, B.foreArmL, po.elbow);
  addX(t, B.foreArmR, po.elbow);
  addX(t, B.handL, 0.25 + 0.2 * rl);
  addX(t, B.handR, 0.25 + 0.2 * rr);
  const clawL = po.claw * (0.55 + 0.45 * rl);
  const clawR = po.claw * (0.55 + 0.45 * rr);
  addX(t, B.fingersL, clawL);
  addX(t, B.thumbL, clawL * 0.5);
  addX(t, B.fingersR, clawR);
  addX(t, B.thumbR, clawR * 0.5);
}

/**
 * SECONDARY MOTION on the arms, so a held-out arm is not a stick welded to a
 * shoulder. The elbow's share is `play`, which is near zero for a shambler on
 * purpose: a frozen forearm is a feature, not an oversight. Two uncorrelated slow sines per side (its own frequencies, off
 * the body's own phase) plus a bob on the step, scaled by how high that arm
 * is carried — an arm hanging at its side already swings with the gait and
 * must not get the motion twice.
 *
 * This is the single biggest difference between a crowd that reads as
 * animated and one that reads as a pose being translated across the floor.
 */
export function armDrift(t: Pose, sig: GaitSig, clock: number, step: number, play: number): void {
  const sl = Math.sin(clock * 1.7 + sig.phase) * 0.1 + Math.sin(step) * 0.05;
  const sr = Math.sin(clock * 1.31 + sig.phase * 2.3 + 1.1) * 0.1 + Math.sin(step + 2.4) * 0.05;
  addX(t, B.armL, sl * sig.armL);
  addX(t, B.armR, sr * sig.armR);
  addZ(t, B.armL, -Math.abs(sl) * 0.3 * sig.armL);
  addZ(t, B.armR, Math.abs(sr) * 0.3 * sig.armR);
  // the elbow gets only what its type allows it — see finding 3
  addX(t, B.foreArmL, (0.5 + 0.5 * Math.sin(clock * 0.9 + sig.phase)) * play);
  addX(t, B.foreArmR, (0.5 + 0.5 * Math.sin(clock * 0.77 + sig.phase * 1.7)) * play);
  // the fingers work, slowly — a hand that never moves is a prop
  const cl = (0.5 + 0.5 * Math.sin(clock * 1.13 + sig.phase * 3.1)) * 0.22;
  addX(t, B.fingersL, cl * sig.armL);
  addX(t, B.fingersR, (0.5 + 0.5 * Math.sin(clock * 0.94 + sig.phase)) * 0.22 * sig.armR);
}

/** …and a LAG: the shoulder trails the body it is attached to. Fed the body's
 *  own turn rate and forward acceleration, so an arm swings out when its owner
 *  turns and drags when it sets off. */
export function armLag(t: Pose, turn: number, accel: number): void {
  addZ(t, B.armL, turn * 0.55);
  addZ(t, B.armR, turn * 0.55);
  addX(t, B.armL, -accel * 0.3);
  addX(t, B.armR, -accel * 0.3);
  addX(t, B.foreArmL, -accel * 0.15);
  addX(t, B.foreArmR, -accel * 0.15);
}

/** A forward lean through the whole trunk, head held level against it. */
export function addLean(t: Pose, a: number): void {
  addX(t, B.belly, -a * 0.45);
  addX(t, B.chest, -a * 0.55);
  addX(t, B.head, a * 0.6);
}

/** Look somewhere: the neck leads, the head finishes. Both angles are the
 *  TOTAL wanted, split across the two joints so neither hits a silly angle. */
export function lookPose(t: Pose, yaw: number, pitch: number): void {
  addY(t, B.neck, yaw * 0.42);
  addY(t, B.head, yaw * 0.58);
  addX(t, B.neck, pitch * 0.4);
  addX(t, B.head, pitch * 0.6);
}

/** The commit's first beat: it gathers. Knees coil, arms pull back, the head
 *  comes UP off its hanging drop — this one has decided. */
export function coilPose(t: Pose, w: number): void {
  if (w <= 0) return;
  addX(t, B.shinL, -0.42 * w);
  addX(t, B.shinR, -0.42 * w);
  addX(t, B.thighL, 0.22 * w);
  addX(t, B.thighR, 0.22 * w);
  addX(t, B.belly, -0.14 * w);
  addX(t, B.chest, -0.12 * w);
  addX(t, B.neck, 0.2 * w);
  addX(t, B.head, 0.26 * w);
  addX(t, B.armL, -0.5 * w);
  addX(t, B.armR, -0.5 * w);
  addX(t, B.foreArmL, 0.35 * w);
  addX(t, B.foreArmR, 0.35 * w);
}

/** …and its second: everything thrown forward as it goes for the line. */
export function lungePose(t: Pose, l: number): void {
  if (l <= 0) return;
  // the kit's scratch swings one arm right over the top (its elevation passes
  // 154°) while the chest folds past 80° — so this is asymmetric on purpose
  addX(t, B.armL, 0.95 * l);
  addX(t, B.armR, 1.35 * l);
  addZ(t, B.armL, -0.18 * l);
  addZ(t, B.armR, 0.18 * l);
  addX(t, B.foreArmL, 0.25 * l);
  addX(t, B.foreArmR, 0.25 * l);
  addX(t, B.belly, -0.24 * l);
  addX(t, B.chest, -0.26 * l);
  addX(t, B.neck, 0.16 * l);
  addX(t, B.head, 0.18 * l);
  addFingersX(t, 0.4 * l);
}

/** Directional hit reaction: the body jerks AWAY from where the hit came
 *  from (`fwd`/`right` are where it came from, in the body frame), the
 *  hit-side shoulder twists back, the head rides the jerk and glances toward
 *  the source. `k` is the decaying weight. */
export function flinchPose(t: Pose, fwd: number, right: number, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, FLINCH_CHEST * 0.5 * fwd * k);
  addX(t, B.chest, FLINCH_CHEST * fwd * k);
  addZ(t, B.chest, FLINCH_LEAN * right * k);
  addY(t, B.chest, -FLINCH_TWIST * right * k);
  addX(t, B.head, FLINCH_HEAD * fwd * k);
  addZ(t, B.head, FLINCH_LEAN * 0.6 * right * k);
  addY(t, B.head, -FLINCH_HEAD_TURN * right * k);
  // the arms fly up on a hard hit — the ball has real momentum
  addX(t, B.armL, 0.5 * k);
  addX(t, B.armR, 0.5 * k);
  addZ(t, B.armL, -0.3 * k);
  addZ(t, B.armR, 0.3 * k);
}

/** The flinch envelope: a sharp jerk, then a linear recover. */
export const flinchEnv = (u: number): number => (u < 0 ? 0 : u < 0.15 ? u / 0.15 : u < 1 ? 1 - (u - 0.15) / 0.85 : 0);

/**
 * HOW A BODY COMES TO REST — a row per sprawl, because one generator with a
 * few scalars on it is one silhouette with a few scalars on it, and a board
 * of those is a board of starfish. A family of things is a table.
 *
 * WHAT A ROW CAN ACTUALLY SAY, which is not obvious and is the whole reason
 * these are authored rather than dialled. A sprawl is written in the body's
 * STANDING frame and then pressed flat (`flattenCorpse`), and that press
 * turns the X euler into the VERTICAL one. So:
 *
 * · Z is the silhouette. Sideways splay stays in the ground plane once the
 *   body is down, so an arm's Z is how far out it lies and a thigh's Z is
 *   how wide the legs are. Nearly everything a player reads is here.
 * · X lifts a limb off the road or digs it in, and is clamped hard both ways
 *   (`CORPSE_RISE`, `CORPSE_DIG`). Which means A BENT ELBOW OR KNEE CANNOT BE
 *   SEEN FROM ABOVE: both are X-only hinges, so bending one points the
 *   forearm or the shin at the sky, not across the road. Anything that should
 *   read as "drawn in" has to be said with Z.
 * · Y ALSO LEAVES THE GROUND, and nothing clamps it. It is rotation about the
 *   body's long axis, which is horizontal once the body is down — so a Y on
 *   the pelvis or the chest does not turn the hips against the shoulders in
 *   plan, it rolls everything above it off the road. The first draft of this
 *   table used Y freely for exactly that "twisted" read and stood two rows
 *   of corpses up on one shoulder; `npm run shots` failed the board for it.
 *   Keep it small, and say torsion with an asymmetric Z splay instead.
 *
 * Which leaves Z as the one axis that is honestly in the ground plane, and
 * the reason these rows look like lists of splay angles.
 *
 * `roll` is how far off its back the body comes to rest, which the puppet
 * applies about the direction it fell. It is per row and not per body
 * because a row with its limbs drawn IN can take a lot of it and a starfish
 * can take none: roll a splayed arm and it goes through the road.
 */
type Joint = [bone: number, x: number, y: number, z: number];

interface SprawlDef {
  roll: number;
  joints: Joint[];
}

const SPRAWLS: SprawlDef[] = [
  // THROWN BACK, wide — the one everything else was measured against.
  {
    roll: 0,
    joints: [
      [B.neck, -0.25, 0, 0], [B.head, 0, 0, 0],
      [B.armL, 0.9, 0, -0.9], [B.armR, 0.2, 0, 1.1],
      [B.foreArmL, 0.3, 0, 0], [B.foreArmR, 0.3, 0, 0],
      [B.thighL, 0.35, 0, -0.25], [B.thighR, -0.15, 0, 0.35],
      [B.shinL, -0.6, 0, 0], [B.shinR, -0.25, 0, 0],
      [B.footL, -0.4, 0, 0], [B.footR, -0.4, 0, 0],
    ],
  },
  // CRUMPLED — went down on itself rather than over backwards: arms across
  // the chest, legs gathered. The narrowest silhouette in the table, and the
  // one that makes a pile read as a pile.
  {
    roll: 0.13,
    joints: [
      [B.neck, -0.15, 0.18, 0], [B.head, 0.05, 0.22, 0],
      [B.armL, 0.4, 0, 0.6], [B.armR, 0.3, 0, -0.3],
      [B.foreArmL, 0.45, 0, 0], [B.foreArmR, 0.4, 0, 0],
      [B.thighL, 0.3, 0.12, 0.42], [B.thighR, 0.22, -0.1, 0.12],
      [B.shinL, -0.5, 0, 0], [B.shinR, -0.6, 0, 0],
      [B.footL, -0.2, 0, 0], [B.footR, -0.25, 0, 0],
      [B.belly, 0.15, 0.1, 0], [B.chest, 0.12, 0.12, 0], [B.pelvis, 0, -0.1, 0],
    ],
  },
  // TWISTED — the hips went one way and the shoulders the other, one arm
  // flung wide and the other trapped across the body. The most alive of
  // them, because nothing about it is symmetrical.
  {
    roll: 0.08,
    joints: [
      [B.neck, -0.3, -0.2, 0], [B.head, 0.12, -0.22, 0],
      [B.armL, 0.45, 0, -1.5], [B.armR, 0.3, 0, 0.55],
      [B.foreArmL, 0.2, 0, 0], [B.foreArmR, 0.5, 0, 0],
      [B.thighL, 0.2, 0.12, 0.5], [B.thighR, -0.1, 0.1, 0.05],
      [B.shinL, -0.35, 0, 0], [B.shinR, -0.7, 0, 0],
      [B.footL, -0.3, 0, 0], [B.footR, -0.45, 0, 0],
      [B.belly, 0.05, -0.14, 0], [B.chest, 0.08, -0.16, 0], [B.pelvis, 0, 0.16, 0],
    ],
  },
  // BOWLED OVER — both arms carried back past the head, legs straight. Reads
  // as speed: this one was hit hard and did not fold.
  {
    roll: 0,
    joints: [
      [B.neck, -0.35, 0, 0], [B.head, 0.15, 0.15, 0],
      [B.armL, 0.4, 0, -2.3], [B.armR, 0.35, 0, 2.15],
      [B.foreArmL, 0.45, 0, 0], [B.foreArmR, 0.6, 0, 0],
      [B.thighL, 0.25, 0, -0.35], [B.thighR, 0.1, 0, 0.2],
      [B.shinL, -0.3, 0, 0], [B.shinR, -0.55, 0, 0],
      [B.footL, -0.45, 0, 0], [B.footR, -0.35, 0, 0],
      [B.chest, 0.1, 0, 0],
    ],
  },
  // ON ITS SIDE — one knee drawn up, one arm under the head, face turned
  // away. The most rolled, which its gathered limbs can afford.
  {
    roll: 0.15,
    joints: [
      [B.neck, -0.1, 0.24, 0], [B.head, 0, 0.26, 0],
      [B.armL, 0.5, 0, -0.5], [B.armR, 0.2, 0, 0.7],
      [B.foreArmL, 0.45, 0, 0], [B.foreArmR, 0.3, 0, 0],
      [B.thighL, 0.32, 0.12, 0.55], [B.thighR, 0, -0.08, 0.05],
      [B.shinL, -0.5, 0, 0], [B.shinR, -0.15, 0, 0],
      [B.footL, -0.2, 0, 0], [B.footR, -0.4, 0, 0],
      [B.belly, 0.1, 0.12, 0], [B.chest, 0.08, 0.14, 0], [B.pelvis, 0, 0.08, 0],
    ],
  },
];

/** scratch: how far off the floor each bone's CHAIN has risen by the time the
 *  walk reaches it. Module-level because this runs once per corpse as it
 *  drops and allocates nothing, like everything else in here. */
const chainRise = new Float32Array(BONE_COUNT);

export function flattenCorpse(t: Pose, away: number): void {
  for (let i = 0; i < BONE_COUNT; i++) {
    const k = i * 3;
    const x = t[k] * away; // now + is up off the floor, − is into it
    let lift = x < 0 ? x * CORPSE_DIG : Math.min(x, CORPSE_RISE);
    // …AND THEN THE CHAIN'S TOTAL, because X ACCUMULATES down a limb and
    // clamping each joint alone never saw that: an upper arm at 0.35, a
    // forearm at 0.8 and a finger at 0.35 are each comfortably inside
    // `CORPSE_RISE` and sum to 1.5 radians of raised arm.
    //
    // WHAT THE MEASUREMENT ACTUALLY SAID, because the first guess was wrong
    // and the numbers are the only reason this value is what it is. Over 87
    // settled corpses on ten boards the worst arm reached 56 % of its body's
    // standing height — propped on one elbow — and nine of the 87 were over
    // the 47 % `scripts/shots.mjs` had recorded as the maximum, so that
    // figure was a sample and never a bound. Capping the chain at
    // `CORPSE_RISE` itself barely moved the worst case (56.1 %), which is
    // what proves the elevation is NOT mostly these eulers: each bone has a
    // base rotation premultiplied at its pivot, so a local X is not world-up
    // and the arm's height comes as much from its Z splay and the row's
    // roll. The cap earns its place lower down — 0.45 takes the worst case
    // to 47.9 % and the median to 32.2 %, back inside the band the harness
    // was written for. Below about 0.25 bodies start to read as planks,
    // which is the failure `CORPSE_DIG` exists to avoid at the other end.
    const p = PARENT[i];
    const base = p < 0 ? 0 : chainRise[p];
    if (lift > 0 && base + lift > CORPSE_RISE_CHAIN) lift = Math.max(0, CORPSE_RISE_CHAIN - base);
    // a joint bent back DOWN lowers what hangs off it, so digging subtracts
    chainRise[i] = Math.max(0, base + lift);
    t[k] = away * lift;
  }
}

/** How much of a limb's swing INTO the floor survives the flatten. Not 0: a
 *  limb that sags a little reads as limp, and one pressed perfectly flat reads
 *  as a plank. Measured over a board, 0.3 costs nothing — the median corpse
 *  still settles within a body's thickness of the ground. */
const CORPSE_DIG = 0.3;
/** …and how far one may rise off it, radians. `corpsePose` can ask for 2.1 on
 *  an arm, which on a body lying on its back is 120° — over the top, past the
 *  head, and back down. 0.9 keeps it a raised arm. */
const CORPSE_RISE = 0.9;
/** …and how far a whole CHAIN may, which is the one that actually decides
 *  whether a corpse reads as lying down: an arm may be raised, or a forearm
 *  may be, but not both stacked on each other. Half of `CORPSE_RISE`, which
 *  makes THIS the binding limit and that one a per-joint sanity bound above
 *  it. Measured, not guessed — see the note in `flattenCorpse`. */
const CORPSE_RISE_CHAIN = 0.45;

/**
 * Lay a body out in the sprawl its signature drew, then vary it within that
 * sprawl so two bodies in the same one are still two bodies. Returns the
 * ROLL off its back, signed by which way the head lolled — the puppet is
 * the only thing that knows which way it fell, so it applies it.
 *
 * A BASE generator — clears first. Absolute: a corpse eases to this.
 */
export function corpsePose(t: Pose, sig: GaitSig): number {
  const d = SPRAWLS[Math.min(SPRAWLS.length - 1, Math.floor(sig.sprawl * SPRAWLS.length))];
  t.fill(0);
  for (const [bone, x, y, z] of d.joints) set(t, bone, x, y, z);
  // the kit's RAGDOLL_LIMP on top of whichever row it was: a slack neck, one
  // elbow deader than the other, a splay that differs per body — so a pile is
  // a pile and not a stack of copies even where two fell the same way
  const s = sig.limp * 2; // −1..1-ish
  addZ(t, B.neck, sig.tilt * 1.5);
  addY(t, B.head, sig.tilt);
  addX(t, B.head, 0.1 * s);
  addZ(t, B.armL, -sig.droop * 0.4);
  addZ(t, B.armR, sig.droop * 0.4);
  addX(t, B.foreArmL, sig.droop * 0.5);
  addX(t, B.foreArmR, (0.4 - sig.droop) * 0.5);
  addZ(t, B.thighL, -0.18 * s);
  addZ(t, B.thighR, 0.18 * s);
  addY(t, B.belly, 0.07 * s);
  addY(t, B.chest, 0.05 * s);
  // Curled fingers, and only just. It was 0.35, and a finger is the LAST
  // joint of the longest chain in the body — whatever the arm is doing, the
  // fingers are on top of it, and they were the highest box on every corpse
  // the shots ever complained about. The same argument the header makes
  // about elbows and knees applies here and harder: from this camera a
  // curled hand cannot be read at all, so the angle buys nothing and costs
  // the one measurement that decides whether a body reads as lying down.
  setFingersX(t, 0.12);
  return d.roll * (sig.tilt < 0 ? -1 : 1);
}
