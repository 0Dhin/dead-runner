// Pose generators for the prim body, cut down from the dead kit's biped driver:
// each writes local YXZ eulers into a flat Float32Array(3 · BONE_COUNT), and the
// puppet eases toward it. Signs (body.ts): on a hanging limb +x swings it forward
// and +z rolls it to the body's right; on an upright bone +x tips it back. A BASE
// generator (`gaitPose`, `idlePose`, `corpsePose`) clears the array; an OVERLAY
// adds — one scratch array serves every body, so an unwritten bone accumulates.

import { smoothstep } from '../math.ts';
import { CONFIG, type ZombieType } from '../config.ts';
import { B, BONE_COUNT, PARENT } from './body.ts';

// ── the biped's numbers ──
export const STRIDE_WALK = 1.45; // metres per full gait cycle, measured off the kit's zombie walk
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

// The pose writers, shared by the horde and the bearer. No default parameters
// (too big for V8 to inline, so its numbers box) and no array literals (built
// every frame): hence `setX`, `addXPair`, `setFingersX`.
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

/** The cloth: the hanging bones (a tie, an apron, a coat's tail, a ponytail) are
 *  the only ones not driven — each swings on a damped spring (`render.cloth`), so a
 *  stop rocks it past and back. Four numbers a spring, held by the rig, on render dt. */
const CL = CONFIG.render.cloth;
export const CLOTH_STATE = 8;

/** step one spring (`st[o]`: x, its rate, z, its rate) toward (tx, tz), semi-implicit */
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

/** the angle a hanging bone needs to hang plumb: the NEGATIVE of the summed X of the
 *  upright bones above it, since rotations about one axis add down the chain */
export function plumbOf(a: Pose, bone: number): number {
  let x = 0;
  for (let p = PARENT[bone]; p >= 0; p = PARENT[p]) x -= a[p * 3];
  return x;
}

/** one hanging piece, both rigs': its spring toward rest (plumb if it hangs, its
 *  parent's line if it stands) plus the drive, written `swing` of the way from rest */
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

/** seconds between idle breaks, so a paused crowd is not statues breathing in step */
const IDLE_BREAK_EVERY = 8.5;
const IDLE_BREAK_DUR = 2.4;

/** every body walks differently off its id alone, so a horde never moves in unison */
export interface GaitSig {
  phase: number;
  stride: number;
  limp: number;
  tilt: number;
  droop: number;
  /** how high each arm is carried, 0 hanging to 1 reaching; skewed so the crowd mixes
   *  shufflers and reachers */
  armL: number;
  armR: number;
  hunch: number;
  breakOff: number;
  /** 0..1: which sprawl this body comes to rest in */
  sprawl: number;
  /** −1..1: how mismatched its eyes are, the left the bigger when positive */
  eyes: number;
  /** −1..1: a brow cocked, one end up */
  brow: number;
  /** the side it slumps to, +1 its right; and a roll (0..1) against its kind's
   *  `deadArm`, under which that arm hangs dead */
  side: number;
  lop: number;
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
  eyes: fr(id * 0.1415926535 + 0.37) * 2 - 1,
  brow: fr(id * 0.7071067812 + 0.13) * 2 - 1,
  side: fr(id * 0.2718281828 + 0.59) < 0.5 ? -1 : 1,
  lop: fr(id * 0.5772156649 + 0.83),
});

/** how a body comes apart: pure rolls off (id, gen), so a seed breaks the same way;
 *  thresholds in `render.dismember` */
export interface BreakSig {
  /** which arm the living gives up first */
  leftFirst: boolean;
  /** roll vs `dismember.headChance`: a kill takes the head under it */
  head: number;
  /** roll vs `dismember.extra`: a second arm rides along under it */
  extra: number;
  /** spreads on the throw, so a volley is not in lockstep */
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
  /** 0..1: how much of a full stride this is */
  swingN: number;
  fwdFrac: number;
  latFrac: number;
  kneeBase: number;
  /** the leg swing, offset forward: a zombie's thigh never goes behind its hip
   *  (measured off the kit's walk), so a shamble has no push-off */
  thighBias: number;
  lean: number;
  limp: number;
}

/** the gait cycle; a base generator. Returns the pelvis bob (metres at scale 1). */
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
  // arms counter same-side legs, elbows carried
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

/** standing: breathing, a weight shift that holds on one hip, a wandering head and
 *  now and then a break; a base generator. Returns the lateral pelvis ride. */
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
  // the break: a slow scan of the horizon, on a clock offset per body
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

/** The undead carriage over a human gait, per type — measured by FK over the dead
 *  kit's clips. The read is the chest (an idle folds 84° against a human's 16°);
 *  the arms are not raised but carried forward by it, so `armHang` is in world
 *  terms; the elbow is a locked hinge. For this camera the folds are about half
 *  the measured ones — at full fold the horde read as faceless lumps from above. */
export interface Posture {
  /** forward fold of the trunk standing still (rad) */
  hunchIdle: number;
  /** …and walking, which is less folded */
  hunchMove: number;
  /** how much of the fold the head cranks back out (measured about half) */
  headUp: number;
  /** upper-arm elevation from world vertical when not reaching; negative hangs it behind */
  armHang: number;
  /** …and reaching (the kit's scratch passes 154°) */
  armReach: number;
  armOut: number;
  elbow: number;
  /** how far that elbow may move: near zero for a shambler, a runner's swings */
  forearmPlay: number;
  claw: number;
  kneeBase: number;
  thighBias: number;
  lean: number;
  // ── the kind's manner: cartoon, and every body its own ──
  /** × the body's head tilt: a lolling head */
  loll: number;
  /** how far the trunk rolls to the body's side (rad), a shoulder dropped */
  slump: number;
  /** the share of bodies whose slumped side's arm hangs dead, swinging loose */
  deadArm: number;
  /** knees in (rad; negative bows the legs), and toes out */
  knock: number;
  splay: number;
  /** the head wobbling on the stride (rad), a twitch's size (rad) and the
   *  shoulders' roll with the stride (rad) */
  bobble: number;
  twitch: number;
  roll: number;
  /** ±1 slumps every body to that side (+1 its right; the brute's big arm), whose arm it
   *  drags low and near straight, reaching and bending `heavyReach` of the way;
   *  0 slumps by the body */
  heavy: number;
  heavyReach: number;
  /** how firmly the arms hold a shield in front of the chest (`bracePose`):
   *  0 the arms are the carriage's, 1 both hands gripping it from behind,
   *  whatever the reach, the lunge or a blow does to the rest of the body */
  brace: number;
}

export const POSTURES: Record<ZombieType, Posture> = {
  // the shambler: folded, head lolling, one shoulder dropped and often its arm
  // dead, knock-kneed on turned-out feet, the head wobbling on every step
  walker: {
    hunchIdle: 0.5, hunchMove: 0.34, headUp: 0.85, armHang: 0.45, armReach: 1.35,
    armOut: 0.33, elbow: 0.94, forearmPlay: 0.04, claw: 0.5, kneeBase: 0.5, thighBias: 0.3, lean: 0.1,
    loll: 2, slump: 0.14, deadArm: 0.4, knock: 0.12, splay: 0.35, bobble: 0.1, twitch: 0, roll: 0.03, heavy: 0, heavyReach: 1, brace: 0,
  },
  // the runner: pitched forward, arms trailing until it means it, bow-legged, the
  // head twitching
  runner: {
    hunchIdle: 0.34, hunchMove: 0.44, headUp: 0.8, armHang: -0.35, armReach: 1.0,
    armOut: 0.3, elbow: 1.3, forearmPlay: 0.18, claw: 0.8, kneeBase: 0.45, thighBias: 0.1, lean: 0.42,
    loll: 0.9, slump: 0.05, deadArm: 0.08, knock: -0.05, splay: 0.15, bobble: 0.03, twitch: 0.32, roll: 0.05, heavy: 0, heavyReach: 1, brace: 0,
  },
  // the brute: upright and wide, bow-legged, rolling its shoulders, slumped toward
  // the left arm that outweighs the other and hangs near straight
  brute: {
    hunchIdle: 0.3, hunchMove: 0.2, headUp: 0.8, armHang: 0.12, armReach: 1.05,
    armOut: 0.36, elbow: 0.7, forearmPlay: 0.06, claw: 0.35, kneeBase: 0.36, thighBias: 0.22, lean: 0.06,
    loll: 0.5, slump: 0.16, deadArm: 0, knock: -0.1, splay: 0.3, bobble: 0.02, twitch: 0, roll: 0.1, heavy: -1, heavyReach: 0.35, brace: 0,
  },
  // the warden: square behind its shield, leaning into the lane, both hands on
  // the shield's grips behind it, a short stiff stride, the head steady
  warden: {
    hunchIdle: 0.26, hunchMove: 0.2, headUp: 0.9, armHang: 0.2, armReach: 0.55,
    armOut: 0.2, elbow: 1.5, forearmPlay: 0.02, claw: 0.3, kneeBase: 0.4, thighBias: 0.2, lean: 0.16,
    loll: 0.2, slump: 0.04, deadArm: 0, knock: 0, splay: 0.2, bobble: 0.015, twitch: 0, roll: 0.06, heavy: 0, heavyReach: 1, brace: 1,
  },
};

/** The grip on a shield held in front (`Posture.brace`), laid over every arm
 *  overlay: the upper arms hang a little forward with the elbows tucked, the
 *  forearms level and forward so the hands sit behind the slab at the chest,
 *  the hands bent up onto it. A blend, so the reach, the lunge, a swing and a
 *  flinch still move the arms `1 − brace` of their way; the trunk they hang
 *  from is left to the rest. The grips shift a little on the stride. */
export function bracePose(t: Pose, w: number, phase: number, moving: number): void {
  if (w <= 0) return;
  const s = Math.sin(phase) * 0.04 * moving;
  blendBone(t, B.armL, 0.22 + s, 0, 0.12, w);
  blendBone(t, B.armR, 0.22 - s, 0, -0.12, w);
  blendBone(t, B.foreArmL, 1.15, 0, 0, w);
  blendBone(t, B.foreArmR, 1.15, 0, 0, w);
  blendBone(t, B.handL, -0.55, 0, 0, w);
  blendBone(t, B.handR, -0.55, 0, 0, w);
  blendBone(t, B.fingersL, 0.3, 0, 0, w);
  blendBone(t, B.fingersR, 0.3, 0, 0, w);
  blendBone(t, B.thumbL, 0.2, 0, 0, w);
  blendBone(t, B.thumbR, 0.2, 0, 0, w);
}

/** a bone's three angles moved `w` of the way to a pose of their own */
function blendBone(t: Pose, bone: number, x: number, y: number, z: number, w: number): void {
  const i = bone * 3;
  t[i] += (x - t[i]) * w;
  t[i + 1] += (y - t[i + 1]) * w;
  t[i + 2] += (z - t[i + 2]) * w;
}

/** Apply the carriage; an overlay. `reach` 0 milling to 1 coming for you moves the
 *  fold and the arms together, each arm by its own `sig`. Arm angles are world
 *  elevations with the fold added back, so a deeper fold never lifts the arms. */
export function posturePose(t: Pose, po: Posture, sig: GaitSig, reach: number): void {
  const r = reach < 0 ? 0 : reach > 1 ? 1 : reach;
  const fold = (po.hunchIdle + (po.hunchMove - po.hunchIdle) * r) * sig.hunch;
  addX(t, B.belly, -fold * 0.45);
  addX(t, B.chest, -fold * 0.55);
  // the head comes back up against the fold, so the face stays on what it walks at
  const up = fold * po.headUp;
  addX(t, B.neck, up * 0.4);
  addX(t, B.head, up * 0.6);
  addZ(t, B.head, sig.tilt * po.loll);
  // a shoulder dropped: an upright bone's +z rolls its top to the body's left
  const side = po.heavy !== 0 ? po.heavy : sig.side;
  addZ(t, B.belly, -side * po.slump * 0.4);
  addZ(t, B.chest, -side * po.slump * 0.6);
  addZ(t, B.head, side * po.slump * 0.5);
  // knees in over toes turned out; the shins take the knees back so the feet stay under
  addZ(t, B.thighL, po.knock);
  addZ(t, B.thighR, -po.knock);
  addZ(t, B.shinL, -po.knock * 1.6);
  addZ(t, B.shinR, po.knock * 1.6);
  addY(t, B.footL, po.splay);
  addY(t, B.footR, -po.splay);

  // a dead arm never reaches: it hangs near plumb, the elbow loose, the hand open
  const dead = sig.lop < po.deadArm ? side : 0;
  const rl = dead < 0 ? 0 : r * (0.45 + 0.55 * sig.armL) * (po.heavy < 0 ? po.heavyReach : 1);
  const rr = dead > 0 ? 0 : r * (0.45 + 0.55 * sig.armR) * (po.heavy > 0 ? po.heavyReach : 1);
  const elevL = dead < 0 ? po.armHang * 0.15 : po.armHang + (po.armReach - po.armHang) * rl;
  const elevR = dead > 0 ? po.armHang * 0.15 : po.armHang + (po.armReach - po.armHang) * rr;
  addX(t, B.armL, fold + elevL);
  addX(t, B.armR, fold + elevR);
  addZ(t, B.armL, -po.armOut * (dead < 0 ? 0.25 : 0.4 + 0.6 * rl));
  addZ(t, B.armR, po.armOut * (dead > 0 ? 0.25 : 0.4 + 0.6 * rr));
  addX(t, B.foreArmL, dead < 0 ? 0.12 : po.elbow * (po.heavy < 0 ? po.heavyReach : 1));
  addX(t, B.foreArmR, dead > 0 ? 0.12 : po.elbow * (po.heavy > 0 ? po.heavyReach : 1));
  addX(t, B.handL, 0.25 + 0.2 * rl);
  addX(t, B.handR, 0.25 + 0.2 * rr);
  const clawL = dead < 0 ? 0.1 : po.claw * (0.55 + 0.45 * rl);
  const clawR = dead > 0 ? 0.1 : po.claw * (0.55 + 0.45 * rr);
  addX(t, B.fingersL, clawL);
  addX(t, B.thumbL, clawL * 0.5);
  addX(t, B.fingersR, clawR);
  addX(t, B.thumbR, clawR * 0.5);
}

/** Secondary motion on the arms, scaled by how high each is carried (a hanging arm
 *  already swings with the gait); the elbow's share is `play`, near zero for a
 *  shambler on purpose. */
export function armDrift(t: Pose, sig: GaitSig, clock: number, step: number, play: number): void {
  const sl = Math.sin(clock * 1.7 + sig.phase) * 0.1 + Math.sin(step) * 0.05;
  const sr = Math.sin(clock * 1.31 + sig.phase * 2.3 + 1.1) * 0.1 + Math.sin(step + 2.4) * 0.05;
  addX(t, B.armL, sl * sig.armL);
  addX(t, B.armR, sr * sig.armR);
  addZ(t, B.armL, -Math.abs(sl) * 0.3 * sig.armL);
  addZ(t, B.armR, Math.abs(sr) * 0.3 * sig.armR);
  addX(t, B.foreArmL, (0.5 + 0.5 * Math.sin(clock * 0.9 + sig.phase)) * play);
  addX(t, B.foreArmR, (0.5 + 0.5 * Math.sin(clock * 0.77 + sig.phase * 1.7)) * play);
  // the fingers work slowly; a hand that never moves is a prop
  const cl = (0.5 + 0.5 * Math.sin(clock * 1.13 + sig.phase * 3.1)) * 0.22;
  addX(t, B.fingersL, cl * sig.armL);
  addX(t, B.fingersR, (0.5 + 0.5 * Math.sin(clock * 0.94 + sig.phase)) * 0.22 * sig.armR);
}

/** …and a lag: an arm swings out on a turn and drags on setting off */
export function armLag(t: Pose, turn: number, accel: number): void {
  addZ(t, B.armL, turn * 0.55);
  addZ(t, B.armR, turn * 0.55);
  addX(t, B.armL, -accel * 0.3);
  addX(t, B.armR, -accel * 0.3);
  addX(t, B.foreArmL, -accel * 0.15);
  addX(t, B.foreArmR, -accel * 0.15);
}

/** The kind's manner, an overlay after the carriage: the jaw hangs and chomps as
 *  it comes on and gapes on the lunge, a brow is cocked, the head wobbles on the
 *  stride or twitches, the shoulders roll, and a dead arm swings loose.
 *  `clock` is seconds, `phase` the stride's, `reach` as `posturePose` takes it. */
export function mannerPose(t: Pose, po: Posture, sig: GaitSig, clock: number, phase: number, moving: number, reach: number, lunge: number): void {
  const F = CONFIG.render.character.face;
  const r = reach < 0 ? 0 : reach > 1 ? 1 : reach;
  const chew = 0.5 + 0.5 * Math.sin(clock * F.hz * Math.PI * 2 + sig.phase);
  // the jaw's front drops on −x
  addX(t, B.jaw, -(F.gape + F.chomp * (chew * r + lunge)));
  addZ(t, B.brow, sig.brow * 0.3);
  const s1 = Math.sin(phase);
  addZ(t, B.head, s1 * po.bobble * moving);
  addX(t, B.head, Math.sin(2 * phase + 0.7) * po.bobble * 0.5 * moving);
  if (po.twitch > 0) {
    // a held jerk now and then, on its own clock: the ease turns each step into a snap
    const k = Math.floor(clock * 2.3 + sig.phase);
    const roll = fr(k * 0.6180339887 + sig.phase);
    if (roll > 0.62) {
      addY(t, B.head, (fr(k * 0.7548776662) * 2 - 1) * po.twitch);
      addZ(t, B.head, (fr(k * 0.5698402909) * 2 - 1) * po.twitch * 0.7);
    }
  }
  addZ(t, B.chest, s1 * po.roll * moving);
  addY(t, B.chest, s1 * po.roll * 0.6 * moving);
  const side = po.heavy !== 0 ? po.heavy : sig.side;
  if (sig.lop < po.deadArm) {
    const arm = side < 0 ? B.armL : B.armR;
    const fore = side < 0 ? B.foreArmL : B.foreArmR;
    addX(t, arm, Math.sin(phase + 0.9) * 0.3 * moving + Math.sin(clock * 1.3 + sig.phase) * 0.05);
    addX(t, fore, Math.max(0, Math.sin(phase + 1.6)) * 0.25 * moving);
  }
}

export function addLean(t: Pose, a: number): void {
  addX(t, B.belly, -a * 0.45);
  addX(t, B.chest, -a * 0.55);
  addX(t, B.head, a * 0.6);
}

/** look somewhere: the neck leads, the head finishes, splitting the total angle */
export function lookPose(t: Pose, yaw: number, pitch: number): void {
  addY(t, B.neck, yaw * 0.42);
  addY(t, B.head, yaw * 0.58);
  addX(t, B.neck, pitch * 0.4);
  addX(t, B.head, pitch * 0.6);
}

/** the commit's first beat: it gathers, and the head comes up */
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
  // one arm swings over the top (the kit's scratch), asymmetric on purpose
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

/** a hit reaction: the body jerks away from where it came from (`fwd`/`right`, body
 *  frame) and glances at it; `k` the decaying weight */
export function flinchPose(t: Pose, fwd: number, right: number, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, FLINCH_CHEST * 0.5 * fwd * k);
  addX(t, B.chest, FLINCH_CHEST * fwd * k);
  addZ(t, B.chest, FLINCH_LEAN * right * k);
  addY(t, B.chest, -FLINCH_TWIST * right * k);
  addX(t, B.head, FLINCH_HEAD * fwd * k);
  addZ(t, B.head, FLINCH_LEAN * 0.6 * right * k);
  addY(t, B.head, -FLINCH_HEAD_TURN * right * k);
  addX(t, B.armL, 0.5 * k);
  addX(t, B.armR, 0.5 * k);
  addZ(t, B.armL, -0.3 * k);
  addZ(t, B.armR, 0.3 * k);
}

/** The flinch envelope: a sharp jerk, then a linear recover. */
export const flinchEnv = (u: number): number => (u < 0 ? 0 : u < 0.15 ? u / 0.15 : u < 1 ? 1 - (u - 0.15) / 0.85 : 0);

/** How a body comes to rest: a row per sprawl. A sprawl is written standing and
 *  pressed flat (`flattenCorpse`), which turns X vertical: Z is the silhouette; X
 *  is clamped, so a bent elbow or knee cannot be seen from above (say "drawn in"
 *  with Z); Y rolls everything above it off the road and nothing clamps it, so keep
 *  it small. `roll` is how far off its back it lies; a starfish can take none. */
type Joint = [bone: number, x: number, y: number, z: number];

interface SprawlDef {
  roll: number;
  joints: Joint[];
}

const SPRAWLS: SprawlDef[] = [
  // thrown back, wide — the reference row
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
  // crumpled: arms across the chest, legs gathered, the narrowest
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
  // twisted: hips one way, shoulders the other, one arm flung and one trapped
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
  // bowled over: both arms past the head, legs straight — hit hard, did not fold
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
  // on its side: a knee drawn up, an arm under the head, the most rolled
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

/** scratch: how far each bone's chain has risen by the time the walk reaches it */
const chainRise = new Float32Array(BONE_COUNT);

export function flattenCorpse(t: Pose, away: number): void {
  for (let i = 0; i < BONE_COUNT; i++) {
    const k = i * 3;
    const x = t[k] * away; // now + is up off the floor, − is into it
    let lift = x < 0 ? x * CORPSE_DIG : Math.min(x, CORPSE_RISE);
    // …then the chain's total, since X accumulates down a limb (three joints each
    // inside `CORPSE_RISE` prop a body on an elbow). Measured: the chain cap, not the
    // joint cap, keeps the worst corpse under the shots' height check.
    const p = PARENT[i];
    const base = p < 0 ? 0 : chainRise[p];
    if (lift > 0 && base + lift > CORPSE_RISE_CHAIN) lift = Math.max(0, CORPSE_RISE_CHAIN - base);
    // a joint bent back down lowers what hangs off it
    chainRise[i] = Math.max(0, base + lift);
    t[k] = away * lift;
  }
}

/** how much of a limb's swing into the floor survives: 0 reads as a plank, 0.3 as limp */
const CORPSE_DIG = 0.3;
/** …and how far one joint may rise off it (rad); `corpsePose` can ask 2.1 of an arm */
const CORPSE_RISE = 0.9;
/** …and a whole chain: the binding limit, measured (see `flattenCorpse`) */
const CORPSE_RISE_CHAIN = 0.45;

/** lay a body out in its sprawl, varied; a base generator. Returns the roll off its
 *  back, signed by the head's loll, for the puppet to apply. */
export function corpsePose(t: Pose, sig: GaitSig): number {
  const d = SPRAWLS[Math.min(SPRAWLS.length - 1, Math.floor(sig.sprawl * SPRAWLS.length))];
  t.fill(0);
  for (const [bone, x, y, z] of d.joints) set(t, bone, x, y, z);
  // the kit's ragdoll limp over the row, per body, so two that fell alike are still two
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
  // fingers barely curled: the highest box on a corpse, and unreadable from this camera
  setFingersX(t, 0.12);
  // the jaw slack
  addX(t, B.jaw, -CONFIG.render.character.face.gape * 2);
  return d.roll * (sig.tilt < 0 ? -1 : 1);
}
