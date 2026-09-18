// THE SHIELD-BEARER'S POSES — a living human on the same 27-box table the
// horde walks on (`body.ts`), and the pose generators only a bearer needs:
// a braced stance behind a shield, a side-step that never crosses its feet,
// the absorb of a catch, the bash, the glance back at a breach, a keeper's
// bounce and her dive, a machine's snap — and a two-bone arm solve so both
// hands are ON the shield whatever the body is doing. Render domain —
// Math.sin is fine here.
//
// WHICH BODY is a row (`SurvivorDef.motion`, 2026-09-18): the base poses
// take the row's stance and breathing, the events pick their envelope off
// the row in `paddle.ts`. The generators here know nothing about who they
// are posing — a keeper's set and a machine's rigid base are the same
// `bracePose` with different numbers.
//
// The same rule as `gait.ts`: a BASE generator (`bracePose`, `restPose`,
// `downPose`) clears the array and writes a complete pose; an OVERLAY adds.
// Sign conventions are the table's: on a hanging limb +x swings it forward
// and +z rolls it toward the body's right; on an upright bone +x tips it
// BACK, +z tips its top to the body's left, +y turns it to the left.
//
// ── WHAT WAS LEARNED FROM THE DEAD KIT, and applied here ─────────────────
//
// Its weapon-hold notes (`docs/weapon-hold.md`) say the things a held object
// needs that a measurement cannot give: CONTACT (the hand on the thing, not
// near it — so the arms are solved to the shield every frame rather than
// posed and hoped), NO TWINNING (two elbows at the same height read as
// procedural — so each arm has its own pole and the hit side leads), and a
// SILHOUETTE that survives being reduced to rectangles (so the stance is
// low and WIDE, the one shape a box-person reads as braced from above). Its
// two-bone solve (`rig/ik.ts`) is the shape of `solveArm`: a closed-form
// elbow with a pole vector, because on a hold the elbow is most of what the
// pose says, and a solve that picks its own elbow says nothing.

import { Euler, Matrix4, Vector3 } from 'three';
import type { SurvivorMotion } from '../config.ts';
import { clamp } from '../math.ts';
import { B, type Skeleton } from './body.ts';
import type { Pose } from './gait.ts';

const set = (p: Pose, i: number, x: number, y = 0, z = 0): void => { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; };
const addX = (p: Pose, i: number, v: number): void => { p[i * 3] += v; };
const addY = (p: Pose, i: number, v: number): void => { p[i * 3 + 1] += v; };
const addZ = (p: Pose, i: number, v: number): void => { p[i * 3 + 2] += v; };

/** the table's leg, for working out how far a bent stance drops the hips */
const THIGH = 0.43;
const SHIN = 0.4;
const LEG = 0.83;
const FOOT_LEVEL = 0.75;

/** how far the pelvis sits below standing for a leg bent thigh-forward `t`
 *  and knee-back `k`, splayed `w` (metres at scale 1) */
const dropOf = (t: number, k: number, w: number): number =>
  THIGH * (1 - Math.cos(t)) + SHIN * (1 - Math.cos(k - t)) + LEG * (1 - Math.cos(w));

/** the legs, as one line: thighs forward and splayed, knees back, feet level */
function legs(t: Pose, thigh: number, knee: number, wide: number): void {
  set(t, B.thighL, thigh, 0, -wide);
  set(t, B.thighR, thigh, 0, wide);
  set(t, B.shinL, -knee);
  set(t, B.shinR, -knee);
  set(t, B.footL, (knee - thigh) * FOOT_LEVEL);
  set(t, B.footR, (knee - thigh) * FOOT_LEVEL);
}

/** a closed fist on a handle */
function grip(t: Pose, curl: number): void {
  set(t, B.handL, 0.3 * curl);
  set(t, B.handR, 0.3 * curl);
  for (const k of [B.indexL, B.indexR, B.fingersL, B.fingersR]) set(t, k, 0.2 + 0.75 * curl);
  set(t, B.thumbL, 0.15 + 0.3 * curl);
  set(t, B.thumbR, 0.15 + 0.3 * curl);
}

/**
 * THE BRACE — the riot-line stance. Low and wide, knees well bent, the
 * trunk folded a little over the shield with the head cranked up to see
 * over it. `worn` is how much of the shield is gone (0 at full pips, 1 at
 * none): a bearer with nothing left sags — folds further, holds its head
 * lower — which is the one readout drawn on the BODY rather than on the
 * kit. The stance is the ROW's (`motion.stance`): a keeper's set is wider
 * and less deep, a machine's base does not bend at all; and a machine
 * does not breathe. A BASE generator. Returns the pelvis drop (metres at
 * scale 1).
 */
export function bracePose(t: Pose, worn: number, clock: number, m: SurvivorMotion): number {
  t.fill(0);
  const { thigh, knee, wide } = m.stance;
  legs(t, thigh, knee, wide);
  const breathe = Math.sin(clock * 1.35) * m.breathe;
  set(t, B.pelvis, -0.06);
  set(t, B.belly, -0.16 - 0.1 * worn + 0.008 * breathe);
  set(t, B.chest, -0.2 - 0.12 * worn + 0.014 * breathe);
  set(t, B.neck, 0.16);
  set(t, B.head, 0.24 - 0.1 * worn);
  // the arms' FK fallback: forward and down, roughly where the solve puts
  // them, so the blend into the hold has nowhere silly to pass through
  set(t, B.armL, 0.95, 0, -0.3);
  set(t, B.armR, 0.95, 0, 0.3);
  set(t, B.foreArmL, 0.25);
  set(t, B.foreArmR, 0.25);
  grip(t, 1);
  return dropOf(thigh, knee, wide);
}

/**
 * AT REST — the board is cleared. Standing, weight shifting from hip to
 * hip on a slow clock, the shield grounded and leaned against the body
 * with one hand on its rim (the rig solves that hand; the other hangs).
 * A machine stands dead level (`motion.sway` 0) and does not breathe. A
 * BASE generator. Returns the pelvis drop.
 */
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
  set(t, B.neck, 0.04);
  set(t, B.head, 0.06, 0, 0.012 * sway);
  set(t, B.armL, 0.06, 0, -0.16);
  set(t, B.armR, 0.3, 0, 0.12);
  set(t, B.foreArmL, 0.3);
  set(t, B.foreArmR, 0.35);
  grip(t, 0.25);
  return dropOf(thigh, knee, wide);
}

/**
 * OVERRUN — the night's last board went. Sunk onto bent knees, the trunk
 * folded, the head hanging, the arms slack; the shield lies fallen in
 * front. A machine powers down the same way, and does not breathe doing
 * it. A BASE generator. Returns the pelvis drop.
 */
export function downPose(t: Pose, clock: number, m: SurvivorMotion): number {
  t.fill(0);
  const thigh = 0.75;
  const knee = 1.7;
  const wide = 0.3;
  legs(t, thigh, knee, wide);
  const breathe = Math.sin(clock * 1.6) * m.breathe;
  set(t, B.pelvis, -0.1);
  set(t, B.belly, -0.35 + 0.01 * breathe);
  set(t, B.chest, -0.4 + 0.02 * breathe);
  set(t, B.neck, -0.12);
  set(t, B.head, -0.35);
  set(t, B.armL, 0.55, 0, -0.28);
  set(t, B.armR, 0.5, 0, 0.26);
  set(t, B.foreArmL, 0.45);
  set(t, B.foreArmR, 0.5);
  grip(t, 0.1);
  return dropOf(thigh, knee, wide);
}

/**
 * THE SIDE-STEP. A shield wall never crosses its feet: the lead foot steps
 * OUT toward the travel and the trail foot CLOSES, so relative to the hips
 * both feet spread and gather together — what tells the two apart is which
 * one is in the air. `amp` is the step's width (metres at scale 1), `dir`
 * ±1 the travel, `w` how much of this is wanted (0 standing, 1 walking).
 * The phase rides distance, so a foot on the ground does not slide (the
 * rig caps the cadence; past that the bearer skids, and says so with the
 * lean). An OVERLAY. Returns the hip bob (metres at scale 1).
 */
export function sideStep(t: Pose, phase: number, amp: number, dir: number, w: number): number {
  if (w <= 0) return 0;
  const sp = Math.sin(phase);
  // each foot's offset from the hips is (amp/4)·(1 − cos p); as an angle at
  // the hip that is over the length of the leg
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
  // the hips rock over whichever foot is planted, the shoulders counter
  addZ(t, B.pelvis, 0.05 * sp * dir * w);
  addZ(t, B.chest, -0.03 * sp * dir * w);
  return -0.015 * Math.abs(sp) * w;
}

/** Momentum: the whole trunk leans INTO the travel and rocks back on a
 *  stop (the rig feeds a sprung lean, so the rock-back is in the number).
 *  The head counters to stay level. `lean` in radians, + toward its right.
 *  An OVERLAY. */
export function leanPose(t: Pose, lean: number): void {
  addZ(t, B.pelvis, -0.1 * lean);
  addZ(t, B.belly, -0.4 * lean);
  addZ(t, B.chest, -0.6 * lean);
  addZ(t, B.head, 0.55 * lean);
}

/**
 * THE SKID. Past what feet can do (`bearer.cadenceMax`) the bearer stops
 * pretending to step: the trailing leg goes out straight and pushes, the
 * leading one bends under the weight, and the body sinks — a hockey stop
 * with a shield. `leanN` is the sprung lean, −1..1, so it comes in with the
 * momentum and goes out with it. An OVERLAY. Returns an extra pelvis drop.
 */
export function skidPose(t: Pose, leanN: number): number {
  const k = Math.abs(leanN);
  const ks = k < 0.45 ? 0 : (k - 0.45) / 0.55;
  if (ks <= 0) return 0;
  const w = ks * ks * (3 - 2 * ks);
  const trail = leanN > 0 ? 'L' : 'R';
  const lead = leanN > 0 ? 'R' : 'L';
  const out = leanN > 0 ? -1 : 1; // the trailing leg splays away from the travel
  addZ(t, B[`thigh${trail}`], 0.28 * out * w);
  addX(t, B[`thigh${trail}`], -0.25 * w);
  addX(t, B[`shin${trail}`], 0.55 * w);
  addX(t, B[`foot${trail}`], -0.2 * w);
  addZ(t, B[`thigh${lead}`], 0.08 * out * w);
  addX(t, B[`shin${lead}`], -0.2 * w);
  addX(t, B[`foot${lead}`], 0.15 * w);
  return 0.05 * w;
}

/** The absorb of a catch: knees give, the trunk folds onto the shield, the
 *  head ducks a hair, the weight goes onto the foot under the hit end and
 *  that shoulder rides back. `side` is which end took it (±1). An OVERLAY. */
export function catchPose(t: Pose, k: number, side: number): void {
  if (k <= 0) return;
  addX(t, B.belly, -0.1 * k);
  addX(t, B.chest, -0.16 * k);
  addX(t, B.neck, -0.04 * k);
  addX(t, B.head, -0.06 * k);
  for (const b of [B.thighL, B.thighR]) addX(t, b, 0.12 * k);
  for (const b of [B.shinL, B.shinR]) addX(t, b, -0.22 * k);
  for (const b of [B.footL, B.footR]) addX(t, b, 0.075 * k);
  addZ(t, B.pelvis, -0.06 * side * k);
  addY(t, B.chest, 0.1 * side * k);
}

/** The bash (the Ram's active): a drive off the back foot, everything
 *  thrown into the shield, the head kept up on the crowd. An OVERLAY. */
export function bashPose(t: Pose, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, -0.15 * k);
  addX(t, B.chest, -0.22 * k);
  addX(t, B.head, 0.12 * k);
  for (const b of [B.thighL, B.thighR]) addX(t, b, 0.25 * k);
  for (const b of [B.shinL, B.shinR]) addX(t, b, -0.35 * k);
  for (const b of [B.footL, B.footR]) addX(t, b, 0.075 * k);
}

/** A breach: something got past, BEHIND the bearer. It jerks, and looks
 *  over the shoulder on that side — the "what was that" beat the dead kit's
 *  threat glance plays after a hit. `side` ±1 is which side it went by. An
 *  OVERLAY. */
export function glancePose(t: Pose, side: number, k: number): void {
  if (k <= 0) return;
  addY(t, B.neck, -0.45 * side * k);
  addY(t, B.head, -0.65 * side * k);
  addY(t, B.chest, -0.3 * side * k);
  addZ(t, B.head, 0.08 * side * k);
  addX(t, B.chest, 0.08 * k);
  addX(t, B.head, 0.05 * k);
}

/** A ball lost, a life lost: the shoulders drop and the head goes down for
 *  a moment. An OVERLAY. */
export function slumpPose(t: Pose, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, -0.08 * k);
  addX(t, B.chest, -0.12 * k);
  addX(t, B.neck, -0.15 * k);
  addX(t, B.head, -0.3 * k);
  for (const b of [B.thighL, B.thighR]) addX(t, b, 0.05 * k);
  for (const b of [B.shinL, B.shinR]) addX(t, b, -0.1 * k);
}

/** The idle break: a re-grip — the shoulders hitch, the shield is
 *  hoisted a hair and settled (the rig lifts it), the head comes up. An
 *  OVERLAY. */
export function regripPose(t: Pose, k: number): void {
  if (k <= 0) return;
  addX(t, B.belly, 0.03 * k);
  addX(t, B.chest, 0.06 * k);
  addX(t, B.head, 0.07 * k);
}

/**
 * THE READY BOUNCE — a keeper's set position is never still: up on the
 * toes and down, the heels off the ground on the up-beat, the knees giving
 * a hair. `phase` is the bob's clock, `amp` its height (metres at scale 1),
 * `w` how much is wanted. An OVERLAY. Returns the pelvis rise (negative
 * drop).
 */
export function bouncePose(t: Pose, phase: number, amp: number, w: number): number {
  if (w <= 0 || amp <= 0) return 0;
  const k = (0.5 - 0.5 * Math.cos(phase)) * w;
  // the heels lift: the toe stays down, so the foot pitches toe-down at
  // the ankle (−x on a foot), the knee straightens a little with it
  for (const b of [B.footL, B.footR]) addX(t, b, -0.35 * k);
  for (const b of [B.shinL, B.shinR]) addX(t, b, 0.12 * k);
  for (const b of [B.thighL, B.thighR]) addX(t, b, -0.06 * k);
  addX(t, B.chest, 0.02 * k);
  return -amp * k;
}

/**
 * THE DIVE — the body's half of the Keeper's save (the rig moves the root
 * and solves the near arm to the ball). `side` ±1 is which end of the
 * shield the ball went past; `out` is the stretch (0 braced, 1 fully
 * extended toward the ball); `down` is how far she has gone to the ground
 * (1 lying on her side). The far leg DRIVES: it goes straight and back and
 * trails away, toe pointed; the near leg tucks. The shoulders turn to the
 * ball and the trunk bends toward it. On the ground the head tips along
 * the body toward the ball and lifts to watch it go — the one thing a
 * keeper never stops doing. An OVERLAY.
 */
export function divePose(t: Pose, side: number, out: number, down: number): void {
  if (out <= 0 && down <= 0) return;
  const far = side > 0 ? 'L' : 'R';
  const near = side > 0 ? 'R' : 'L';
  // the far leg: driven straight and back, trailing away from the ball
  addX(t, B[`thigh${far}`], -0.45 * out);
  addX(t, B[`shin${far}`], 1.15 * out);
  addX(t, B[`foot${far}`], -0.3 * out);
  addZ(t, B[`thigh${far}`], -side * 0.28 * out);
  // the near leg: tucked, the knee drawn up
  addX(t, B[`thigh${near}`], 0.55 * out);
  addX(t, B[`shin${near}`], -0.25 * out);
  addZ(t, B[`thigh${near}`], side * 0.1 * out);
  // the trunk: shoulders round to the ball, a bend toward it
  addY(t, B.chest, -side * 0.55 * out);
  addZ(t, B.belly, -side * 0.22 * out);
  addZ(t, B.chest, -side * 0.18 * out);
  addX(t, B.belly, 0.1 * out);
  // on the ground: the head along the body toward the ball, lifted to
  // watch it, the near shoulder low
  addZ(t, B.neck, -side * 0.3 * down);
  addZ(t, B.head, -side * 0.35 * down);
  addX(t, B.neck, 0.12 * down);
  addX(t, B.head, 0.22 * down);
  addZ(t, B.pelvis, side * 0.12 * down);
}

/** A machine's breach: no flinch, no shoulder — the head SNAPS round to
 *  the side it went past and holds the fix. `side` ±1. An OVERLAY. */
export function snapPose(t: Pose, side: number, k: number): void {
  if (k <= 0) return;
  addY(t, B.neck, -0.35 * side * k);
  addY(t, B.head, -0.8 * side * k);
  addX(t, B.head, -0.06 * k);
}

// ── the arm solve ─────────────────────────────────────────────────────────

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

/**
 * Put a hand on a point. Closed-form two-bone IK in the CHEST's frame: the
 * shoulder pivot comes off the skeleton, the target is where the wrist
 * pivot should be, `pole` is the direction the ELBOW should go (out and
 * down for a hold — the elbow is most of what a hold says, and a solve that
 * picks its own elbow says nothing, per the dead kit's weapon-hold notes).
 *
 * The upper arm's whole rotation is built as a basis — its −Y down the
 * segment, its −Z the direction the elbow bends — and read back as the
 * table's YXZ eulers, so the puppet's own compose reproduces it exactly;
 * the forearm is then a pure X hinge. Written at weight `w` over whatever
 * the pose already holds, so a hold can be taken up and let go over a few
 * frames rather than switched.
 */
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
  // never fully straight — a locked elbow is ugly and a singularity — and
  // never on top of the shoulder
  const maxD = L1 + L2 - 0.012 * sk.scale;
  if (d > maxD) { vD.multiplyScalar(maxD / d); d = maxD; }
  if (d < 0.05) { vD.set(0, -0.05, 0); d = 0.05; }
  vD.divideScalar(d);
  const alpha = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  // the pole, made perpendicular to the shoulder→target line
  vP.set(px, py, pz);
  vP.addScaledVector(vD, -vP.dot(vD));
  if (vP.lengthSq() < 1e-6) vP.set(0, -1, 0).addScaledVector(vD, vD.y);
  if (vP.lengthSq() < 1e-6) vP.set(1, 0, 0).addScaledVector(vD, -vD.x);
  vP.normalize();
  // the upper arm: swung off the line toward the pole by the shoulder angle
  vU.copy(vD).multiplyScalar(Math.cos(alpha)).addScaledVector(vP, Math.sin(alpha));
  // the forearm: from the elbow on to the target
  vF.copy(vD).multiplyScalar(d).addScaledVector(vU, -L1).normalize();
  // …and the direction the elbow bends in: the forearm's part off the arm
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

// ── the kit ───────────────────────────────────────────────────────────────
//
// THE KIT IS THE ROW'S (`SurvivorDef.gear`, 2026-09-18): the helmet, the
// pack, a cap, a mast — boxes hung on named bones, resolved by the rig.
// What stays here is the one thing every row shares because the HUD is
// drawn against it: where the blast canisters sit.

/** …and where on the chest the blast canisters sit, one per charge: across
 *  the pack's back, proud of it by half their depth */
export const CANISTER: { offset: [number, number, number]; size: [number, number, number] } = {
  offset: [0, 0.13, 0.225], size: [0.05, 0.15, 0.05],
};
export const CANISTER_PITCH = 0.09;
