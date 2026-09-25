// The shield-bearer's poses on the horde's own bone table, and a two-bone arm
// solve so both hands stay on the shield. The row's numbers come in
// (`SurvivorDef.motion`). As in `gait.ts`, a base generator clears and an overlay
// adds. Signs: on a hanging limb +x swings it forward, +z rolls it to the body's
// right; on an upright bone +x tips it back, +z tips its top left, +y turns it left.
// See docs/systems/render-bearer.md.

import { Euler, Matrix4, Vector3 } from 'three';
import type { SurvivorMotion } from '../config.ts';
import { clamp } from '../math.ts';
import { B, type Skeleton } from './body.ts';
import { type Pose, addX, addXPair, addY, addZ, set, setFingersX, setX } from './gait.ts';

/** the table's leg lengths, for how far a bent stance drops the hips */
const THIGH = 0.43;
const SHIN = 0.4;
const LEG = 0.83;
const FOOT_LEVEL = 0.75;

/** how far the pelvis drops for a leg bent thigh `t`, knee `k`, splayed `w` (metres at scale 1) */
const dropOf = (t: number, k: number, w: number): number =>
  THIGH * (1 - Math.cos(t)) + SHIN * (1 - Math.cos(k - t)) + LEG * (1 - Math.cos(w));

function legs(t: Pose, thigh: number, knee: number, wide: number): void {
  set(t, B.thighL, thigh, 0, -wide);
  set(t, B.thighR, thigh, 0, wide);
  setX(t, B.shinL, -knee);
  setX(t, B.shinR, -knee);
  setX(t, B.footL, (knee - thigh) * FOOT_LEVEL);
  setX(t, B.footR, (knee - thigh) * FOOT_LEVEL);
}

function grip(t: Pose, curl: number): void {
  setX(t, B.handL, 0.3 * curl);
  setX(t, B.handR, 0.3 * curl);
  setFingersX(t, 0.2 + 0.75 * curl);
  setX(t, B.thumbL, 0.15 + 0.3 * curl);
  setX(t, B.thumbR, 0.15 + 0.3 * curl);
}

/** The brace: the riot-line stance, low and wide, the head up over the shield.
 *  `worn` (0 full pips, 1 none) sags it, the one readout on the body. A base
 *  generator; returns the pelvis drop (metres at scale 1). */
export function bracePose(t: Pose, worn: number, clock: number, m: SurvivorMotion): number {
  t.fill(0);
  const { thigh, knee, wide } = m.stance;
  legs(t, thigh, knee, wide);
  const breathe = Math.sin(clock * 1.35) * m.breathe;
  setX(t, B.pelvis, -0.06);
  setX(t, B.belly, -0.16 - 0.1 * worn + 0.008 * breathe);
  setX(t, B.chest, -0.2 - 0.12 * worn + 0.014 * breathe);
  setX(t, B.neck, 0.16);
  setX(t, B.head, 0.24 - 0.1 * worn);
  // the arms' FK fallback, near where the solve puts them, so the blend passes nowhere silly
  set(t, B.armL, 0.95, 0, -0.3);
  set(t, B.armR, 0.95, 0, 0.3);
  setX(t, B.foreArmL, 0.25);
  setX(t, B.foreArmR, 0.25);
  grip(t, 1);
  return dropOf(thigh, knee, wide);
}

/** at rest (cleared): standing, the shield grounded with a hand on its rim. A base
 *  generator; returns the pelvis drop. */
export function restPose(t: Pose, clock: number, m: SurvivorMotion): number {
  t.fill(0);
  const thigh = 0.05;
  const knee = 0.12;
  const wide = 0.14;
  legs(t, thigh, knee, wide);
  const breathe = Math.sin(clock * 1.1) * m.breathe;
  const sway = Math.sin(clock * 0.35) * m.sway;
  set(t, B.pelvis, 0, 0, 0.045 * sway);
  set(t, B.belly, -0.06 + 0.008 * breathe, 0, 0.01 * sway);
  set(t, B.chest, -0.1 + 0.014 * breathe, 0, -0.02 * sway);
  setX(t, B.neck, 0.04);
  set(t, B.head, 0.06, 0, 0.012 * sway);
  set(t, B.armL, 0.06, 0, -0.16);
  set(t, B.armR, 0.3, 0, 0.12);
  setX(t, B.foreArmL, 0.3);
  setX(t, B.foreArmR, 0.35);
  grip(t, 0.25);
  return dropOf(thigh, knee, wide);
}

/** The display pose (the live hero, the portraits): standing easy for the lens,
 *  the weight on the right leg and the left knee soft, the arms loose until a
 *  hand has something to hold. A base generator; returns the pelvis drop, the
 *  weight leg's, so the free foot rests light. */
export function showPose(t: Pose, clock: number, m: SurvivorMotion): number {
  t.fill(0);
  const breathe = Math.sin(clock * 1.1) * m.breathe;
  const sway = Math.sin(clock * 0.35) * m.sway;
  set(t, B.thighR, 0.02, 0, 0.07);
  setX(t, B.shinR, -0.04);
  setX(t, B.footR, 0.02);
  set(t, B.thighL, 0.12, 0, -0.15);
  setX(t, B.shinL, -0.24);
  setX(t, B.footL, 0.1);
  // the hips drop to the free side, the shoulders answer
  set(t, B.pelvis, 0, 0, -0.05 + 0.015 * sway);
  set(t, B.belly, -0.03 + 0.008 * breathe, 0, 0.03);
  set(t, B.chest, -0.05 + 0.014 * breathe, 0, 0.04);
  setX(t, B.neck, 0.02);
  set(t, B.head, 0.03, 0, -0.03);
  set(t, B.armL, 0.1, 0, -0.14);
  set(t, B.armR, 0.1, 0, 0.14);
  setX(t, B.foreArmL, 0.28);
  setX(t, B.foreArmR, 0.28);
  grip(t, 0.35);
  return dropOf(0.02, 0.04, 0.07);
}

/** overrun: sunk on its knees, head hanging. A base generator; returns the pelvis drop. */
export function downPose(t: Pose, clock: number, m: SurvivorMotion): number {
  t.fill(0);
  const thigh = 0.75;
  const knee = 1.7;
  const wide = 0.3;
  legs(t, thigh, knee, wide);
  const breathe = Math.sin(clock * 1.6) * m.breathe;
  setX(t, B.pelvis, -0.1);
  setX(t, B.belly, -0.35 + 0.01 * breathe);
  setX(t, B.chest, -0.4 + 0.02 * breathe);
  setX(t, B.neck, -0.12);
  setX(t, B.head, -0.35);
  set(t, B.armL, 0.55, 0, -0.28);
  set(t, B.armR, 0.5, 0, 0.26);
  setX(t, B.foreArmL, 0.45);
  setX(t, B.foreArmR, 0.5);
  grip(t, 0.1);
  return dropOf(thigh, knee, wide);
}

/** The side-step: a shield wall never crosses its feet — the lead steps out, the
 *  trail closes. `amp` the step's width (metres at scale 1), `dir` ±1, `w` 0..1 how
 *  much. The phase rides distance, so a planted foot never slides. An overlay;
 *  returns the hip bob. */
export function sideStep(t: Pose, phase: number, amp: number, dir: number, w: number): number {
  if (w <= 0) return 0;
  const sp = Math.sin(phase);
  // each foot's offset from the hips is (amp/4)·(1 − cos p), an angle over the leg's length
  const spread = (amp * (1 - Math.cos(phase)) * 0.25) / LEG * w;
  addZ(t, B.thighL, -spread);
  addZ(t, B.thighR, spread);
  // the lead foot lifts while the stance spreads, the trail while it closes
  const liftR = (dir > 0 ? Math.max(0, sp) : Math.max(0, -sp)) * w;
  const liftL = (dir > 0 ? Math.max(0, -sp) : Math.max(0, sp)) * w;
  addX(t, B.thighR, 0.4 * liftR);
  addX(t, B.shinR, -0.75 * liftR);
  addX(t, B.footR, 0.26 * liftR);
  addX(t, B.thighL, 0.4 * liftL);
  addX(t, B.shinL, -0.75 * liftL);
  addX(t, B.footL, 0.26 * liftL);
  addZ(t, B.pelvis, 0.05 * sp * dir * w);
  addZ(t, B.chest, -0.03 * sp * dir * w);
  return -0.015 * Math.abs(sp) * w;
}

/** momentum: the trunk leans into the travel on the rig's sprung lean, the head
 *  counters; `lean` in radians, + toward its right. An overlay. */
export function leanPose(t: Pose, lean: number): void {
  addZ(t, B.pelvis, -0.1 * lean);
  addZ(t, B.belly, -0.4 * lean);
  addZ(t, B.chest, -0.6 * lean);
  addZ(t, B.head, 0.55 * lean);
}

/** the skid, past `motion.stride.cadenceMax`: the trailing leg straight and pushing,
 *  the body sinking; `leanN` −1..1. An overlay; returns an extra drop. */
export function skidPose(t: Pose, leanN: number): number {
  const k = Math.abs(leanN);
  const ks = k < 0.45 ? 0 : (k - 0.45) / 0.55;
  if (ks <= 0) return 0;
  const w = ks * ks * (3 - 2 * ks);
  const trail = leanN > 0 ? 'L' : 'R';
  const lead = leanN > 0 ? 'R' : 'L';
  const tT = trail === 'L' ? B.thighL : B.thighR, tS = trail === 'L' ? B.shinL : B.shinR, tF = trail === 'L' ? B.footL : B.footR;
  const lT = lead === 'L' ? B.thighL : B.thighR, lS = lead === 'L' ? B.shinL : B.shinR, lF = lead === 'L' ? B.footL : B.footR;
  const out = leanN > 0 ? -1 : 1; // the trailing leg splays away from the travel
  addZ(t, tT, 0.28 * out * w);
  addX(t, tT, -0.25 * w);
  addX(t, tS, 0.55 * w);
  addX(t, tF, -0.2 * w);
  addZ(t, lT, 0.08 * out * w);
  addX(t, lS, -0.2 * w);
  addX(t, lF, 0.15 * w);
  return 0.05 * w;
}

/** the absorb of a catch, the weight onto the hit end (`side` ±1). An overlay. */
export function catchPose(t: Pose, k: number, side: number): void {
  if (k <= 0) return;
  addX(t, B.belly, -0.1 * k);
  addX(t, B.chest, -0.16 * k);
  addX(t, B.neck, -0.04 * k);
  addX(t, B.head, -0.06 * k);
  addXPair(t, B.thighL, B.thighR, 0.12 * k);
  addXPair(t, B.shinL, B.shinR, -0.22 * k);
  addXPair(t, B.footL, B.footR, 0.075 * k);
  addZ(t, B.pelvis, -0.06 * side * k);
  addY(t, B.chest, 0.1 * side * k);
}

/** the bash (the Ram's active), off the back foot. An overlay. */
export function bashPose(t: Pose, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, -0.15 * k);
  addX(t, B.chest, -0.22 * k);
  addX(t, B.head, 0.12 * k);
  addXPair(t, B.thighL, B.thighR, 0.25 * k);
  addXPair(t, B.shinL, B.shinR, -0.35 * k);
  addXPair(t, B.footL, B.footR, 0.075 * k);
}

/** a breach behind: a look over that shoulder (`side` ±1). An overlay. */
export function glancePose(t: Pose, side: number, k: number): void {
  if (k <= 0) return;
  addY(t, B.neck, -0.45 * side * k);
  addY(t, B.head, -0.65 * side * k);
  addY(t, B.chest, -0.3 * side * k);
  addZ(t, B.head, 0.08 * side * k);
  addX(t, B.chest, 0.08 * k);
  addX(t, B.head, 0.05 * k);
}

/** a ball or a life lost: shoulders drop, head down. An overlay. */
export function slumpPose(t: Pose, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, -0.08 * k);
  addX(t, B.chest, -0.12 * k);
  addX(t, B.neck, -0.15 * k);
  addX(t, B.head, -0.3 * k);
  addXPair(t, B.thighL, B.thighR, 0.05 * k);
  addXPair(t, B.shinL, B.shinR, -0.1 * k);
}

/** the idle re-grip (the rig lifts the shield). An overlay. */
export function regripPose(t: Pose, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, 0.03 * k);
  addX(t, B.chest, 0.06 * k);
  addX(t, B.head, 0.07 * k);
}

/** the ready bounce, a keeper's set: `phase` the bob's clock, `amp` its height, `w`
 *  how much. An overlay; returns the pelvis rise. */
export function bouncePose(t: Pose, phase: number, amp: number, w: number): number {
  if (w <= 0 || amp <= 0) return 0;
  const k = (0.5 - 0.5 * Math.cos(phase)) * w;
  // the heels lift, so the foot pitches toe-down (−x on a foot)
  addXPair(t, B.footL, B.footR, -0.35 * k);
  addXPair(t, B.shinL, B.shinR, 0.12 * k);
  addXPair(t, B.thighL, B.thighR, -0.06 * k);
  addX(t, B.chest, 0.02 * k);
  return -amp * k;
}

/** The dive, the body's half of the Keeper's save (the rig moves the root and the
 *  near arm). `side` ±1 the end the ball went past, `out` 0..1 the stretch, `down`
 *  0..1 to the ground. An overlay. */
export function divePose(t: Pose, side: number, out: number, down: number): void {
  if (out <= 0 && down <= 0) return;
  const far = side > 0 ? 'L' : 'R';
  const near = side > 0 ? 'R' : 'L';
  // the far leg drives, straight and back
  addX(t, B[`thigh${far}`], -0.45 * out);
  addX(t, B[`shin${far}`], 1.15 * out);
  addX(t, B[`foot${far}`], -0.3 * out);
  addZ(t, B[`thigh${far}`], -side * 0.28 * out);
  // the near leg tucks
  addX(t, B[`thigh${near}`], 0.55 * out);
  addX(t, B[`shin${near}`], -0.25 * out);
  addZ(t, B[`thigh${near}`], side * 0.1 * out);
  // the shoulders round to the ball
  addY(t, B.chest, -side * 0.55 * out);
  addZ(t, B.belly, -side * 0.22 * out);
  addZ(t, B.chest, -side * 0.18 * out);
  addX(t, B.belly, 0.1 * out);
  // on the ground the head lifts to watch it go
  addZ(t, B.neck, -side * 0.3 * down);
  addZ(t, B.head, -side * 0.35 * down);
  addX(t, B.neck, 0.12 * down);
  addX(t, B.head, 0.22 * down);
  addZ(t, B.pelvis, side * 0.12 * down);
}

/** a machine's breach: the head snaps round and holds (`side` ±1). An overlay. */
export function snapPose(t: Pose, side: number, k: number): void {
  if (k <= 0) return;
  addY(t, B.neck, -0.35 * side * k);
  addY(t, B.head, -0.8 * side * k);
  addX(t, B.head, -0.06 * k);
}

// ── the arm solve ──

const vD = new Vector3();
const vP = new Vector3();
const vU = new Vector3();
const vF = new Vector3();
const vB = new Vector3();
const vX = new Vector3();
const vY = new Vector3();
const vZ = new Vector3();
const mBasis = new Matrix4();
const eul = new Euler();

/** Put a hand on a point: closed-form two-bone IK in the chest's frame. `pole` is
 *  where the elbow goes, the caller's choice, since the elbow is most of what a hold
 *  says. The upper arm is a basis (−Y down the segment, −Z the bend) read back as
 *  YXZ eulers; the forearm is an X hinge. Blended in at weight `w`. */
export function solveArm(
  a: Pose, sk: Skeleton, arm: number, fore: number, hand: number,
  tx: number, ty: number, tz: number, px: number, py: number, pz: number, w: number,
): void {
  if (w <= 0) return;
  const sx = sk.pivot[arm * 3];
  const sy = sk.pivot[arm * 3 + 1];
  const sz = sk.pivot[arm * 3 + 2];
  const L1 = -sk.pivot[fore * 3 + 1];
  const L2 = -sk.pivot[hand * 3 + 1];
  vD.set(tx - sx, ty - sy, tz - sz);
  let d = vD.length();
  // never fully straight (ugly, and a singularity) and never on the shoulder
  const maxD = L1 + L2 - 0.012 * sk.scale;
  if (d > maxD) { vD.multiplyScalar(maxD / d); d = maxD; }
  if (d < 0.05) { vD.set(0, -0.05, 0); d = 0.05; }
  vD.divideScalar(d);
  const alpha = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  vP.set(px, py, pz);
  vP.addScaledVector(vD, -vP.dot(vD));
  if (vP.lengthSq() < 1e-6) vP.set(0, -1, 0).addScaledVector(vD, vD.y);
  if (vP.lengthSq() < 1e-6) vP.set(1, 0, 0).addScaledVector(vD, -vD.x);
  vP.normalize();
  vU.copy(vD).multiplyScalar(Math.cos(alpha)).addScaledVector(vP, Math.sin(alpha));
  vF.copy(vD).multiplyScalar(d).addScaledVector(vU, -L1).normalize();
  // …and the way the elbow bends: the forearm's part off the arm
  vB.copy(vF).addScaledVector(vU, -vF.dot(vU));
  if (vB.lengthSq() < 1e-8) vB.copy(vP).negate();
  vB.normalize();
  // the bone's basis: −Y down the segment, −Z the way it bends
  vY.copy(vU).negate();
  vZ.copy(vB).negate();
  vX.crossVectors(vY, vZ);
  mBasis.makeBasis(vX, vY, vZ);
  eul.setFromRotationMatrix(mBasis, 'YXZ');
  a[arm * 3] += (eul.x - a[arm * 3]) * w;
  a[arm * 3 + 1] += (eul.y - a[arm * 3 + 1]) * w;
  a[arm * 3 + 2] += (eul.z - a[arm * 3 + 2]) * w;
  a[fore * 3] += (bend - a[fore * 3]) * w;
  a[fore * 3 + 1] *= 1 - w;
  a[fore * 3 + 2] *= 1 - w;
}

// ── the kit ──
// What a canister is stays here, because the HUD is drawn against it.

/** a blast canister, one per charge, in the bone's frame at scale 1 (the pickup is it at 1:3) */
export const CANISTER: { size: [number, number, number] } = { size: [0.05, 0.15, 0.05] };
