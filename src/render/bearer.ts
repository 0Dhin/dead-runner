// The shield-bearer's poses on the horde's own bone table, and a two-bone arm
// solve so both hands stay on the shield. The role's numbers come in
// (`Look.motion`). As in `gait.ts`, a base generator clears and an overlay
// adds. Signs: on a hanging limb +x swings it forward, +z rolls it to the body's
// right; on an upright bone +x tips it back, +z tips its top left, +y turns it left.
// See docs/systems/render-bearer.md.

import { Euler, Matrix4, Vector3 } from 'three';
import type { Habit, Manner, Motion } from '../config.ts';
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
export function bracePose(t: Pose, worn: number, clock: number, m: Motion): number {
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
export function restPose(t: Pose, clock: number, m: Motion): number {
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
export function showPose(t: Pose, clock: number, m: Motion): number {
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
export function downPose(t: Pose, clock: number, m: Motion): number {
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
 *  much, and how high the lead and the trailing foot lift (the role's style,
 *  `Motion.step`: a drag-step barely lifts the trail). The phase rides distance,
 *  so a planted foot never slides. An overlay; returns the hip bob. */
export function sideStep(t: Pose, phase: number, amp: number, dir: number, w: number, lead: number, trail: number): number {
  if (w <= 0) return 0;
  const sp = Math.sin(phase);
  // each foot's offset from the hips is (amp/4)·(1 − cos p), an angle over the leg's length
  const spread = (amp * (1 - Math.cos(phase)) * 0.25) / LEG * w;
  addZ(t, B.thighL, -spread);
  addZ(t, B.thighR, spread);
  // the lead foot lifts while the stance spreads, the trail while it closes
  const liftR = (dir > 0 ? Math.max(0, sp) * lead : Math.max(0, -sp) * trail) * w;
  const liftL = (dir > 0 ? Math.max(0, -sp) * trail : Math.max(0, sp) * lead) * w;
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

/** A keeper's hop: on a quick move both feet leave the road together, twice a
 *  stride, the knees tucked `tuck`; `h` the rise at scale 1. An overlay;
 *  returns the rise. */
export function hopPose(t: Pose, phase: number, h: number, tuck: number, w: number): number {
  if (w <= 0) return 0;
  const k = Math.abs(Math.sin(phase)) * w;
  addXPair(t, B.thighL, B.thighR, tuck * k);
  addXPair(t, B.shinL, B.shinR, -tuck * 1.7 * k);
  addXPair(t, B.footL, B.footR, tuck * 0.5 * k);
  return h * k;
}

/** A boxer's weave: the trunk rolls and turns off the line on a slow clock,
 *  ducking twice as often, the head countering to stay on what it watches.
 *  An overlay. */
export function weavePose(t: Pose, clock: number, hz: number, roll: number, duck: number, w: number): void {
  if (w <= 0) return;
  const s = Math.sin(clock * hz * Math.PI * 2);
  const d = 0.5 + 0.5 * Math.sin(clock * hz * Math.PI * 4 + 0.6);
  addZ(t, B.chest, roll * s * w);
  addY(t, B.chest, roll * 0.7 * s * w);
  addZ(t, B.head, -roll * 1.2 * s * w);
  addX(t, B.belly, -duck * d * w);
  addX(t, B.chest, -duck * d * w);
}

/** up on the toes, the heels lifted `k` rad. An overlay; returns the rise. */
export function toesPose(t: Pose, k: number): number {
  if (k <= 0) return 0;
  addXPair(t, B.footL, B.footR, -k);
  addXPair(t, B.shinL, B.shinR, k * 0.3);
  return 0.025 * k / 0.2;
}

/** a machine's lost ball: it jolts, the trunk and head shaken off true for as
 *  long as `k` lasts; the stop-motion makes a stutter of it. An overlay. */
export function joltPose(t: Pose, k: number, clock: number): void {
  if (k <= 0) return;
  addZ(t, B.chest, 0.12 * Math.sin(clock * 47) * k);
  addX(t, B.chest, -0.08 * k);
  addY(t, B.head, 0.3 * Math.sin(clock * 31) * k);
  addX(t, B.head, -0.14 * k);
  addXPair(t, B.shinL, B.shinR, -0.12 * k);
  addXPair(t, B.thighL, B.thighR, 0.07 * k);
}

/** how a person carries themself (`Manner`): a proud chest, a tilted head, a
 *  heavy body's wider stance, `set` how braced. An overlay. */
export function carriagePose(t: Pose, m: Manner, set: number): void {
  addX(t, B.chest, m.proud);
  addX(t, B.head, -m.proud * 0.6);
  // an upright bone's +z tips its top left, so a tilt to their right is −z
  addZ(t, B.head, -m.tilt);
  const wide = (m.weight - 1) * 0.12 * set;
  addZ(t, B.thighL, -wide);
  addZ(t, B.thighR, wide);
}

/** a bump 0..1 centred on `c`, `r` either side */
const bump = (u: number, c: number, r: number): number => {
  const x = (u - c) / r;
  return x <= -1 || x >= 1 ? 0 : 0.5 + 0.5 * Math.cos(x * Math.PI);
};

/** On show, the role's idle between tosses (`Motion.show`), with the free
 *  (right) hand: `u` 0..1 through it, `k` its envelope. A pat on the ball is
 *  the rig's arm solve; here only its bounce on the toes. An overlay. */
export function showIdlePose(t: Pose, kind: Motion['show'], u: number, k: number, clock: number): void {
  if (k <= 0) return;
  switch (kind) {
    case 'tap': {
      // a hand across to the chest, tapped twice: all's well
      addX(t, B.armR, 0.4 * k);
      addZ(t, B.armR, -0.95 * k);
      addX(t, B.foreArmR, (1.55 + 0.2 * (bump(u, 0.45, 0.1) + bump(u, 0.62, 0.1))) * k);
      addX(t, B.head, -0.06 * k);
      break;
    }
    case 'pat': {
      addXPair(t, B.footL, B.footR, -0.3 * (0.5 - 0.5 * Math.cos(clock * 13)) * k);
      addX(t, B.chest, 0.02 * k);
      break;
    }
    case 'shadow': {
      // up into a guard, two jabs at the air, the trunk turning into them
      const jab = Math.max(bump(u, 0.38, 0.09), bump(u, 0.66, 0.09));
      addX(t, B.armR, 1.35 * k);
      addZ(t, B.armR, -0.12 * k);
      addX(t, B.foreArmR, (2 - 1.75 * jab) * k);
      addY(t, B.chest, 0.22 * jab * k);
      addX(t, B.head, -0.05 * Math.sin(u * Math.PI * 6) * k);
      setFingersX(t, 1.3 * k);
      break;
    }
    case 'shade': {
      // a hand over the eyes, the street scanned under it
      addX(t, B.armR, 1.25 * k);
      addZ(t, B.armR, -0.55 * k);
      addX(t, B.foreArmR, 2.15 * k);
      addY(t, B.head, 0.45 * Math.sin(u * Math.PI * 2) * k);
      addY(t, B.neck, 0.2 * Math.sin(u * Math.PI * 2) * k);
      break;
    }
    case 'diagnose': {
      // a self-test: the head to three fixes, then the forearm worked twice
      const fix = Math.min(2, Math.floor(u * 3.2)) - 1;
      addY(t, B.head, 0.5 * fix * k);
      addX(t, B.armR, 0.45 * k);
      addX(t, B.foreArmR, 1.5 * (Math.floor(u * 6) % 2) * k);
      break;
    }
  }
}

/** On show, a trait's habit between the role's idles (`Manner.habit`), the
 *  same free hand. An overlay. */
export function habitPose(t: Pose, habit: Habit, u: number, k: number): void {
  if (k <= 0) return;
  switch (habit) {
    case 'strap': {
      // the charges on the strap, checked
      addX(t, B.armR, 0.85 * k);
      addZ(t, B.armR, -0.6 * k);
      addX(t, B.foreArmR, 2.1 * k);
      addX(t, B.fingersR, 0.6 * Math.max(bump(u, 0.45, 0.1), bump(u, 0.6, 0.1)) * k);
      addX(t, B.head, -0.12 * k);
      addY(t, B.head, 0.15 * k);
      break;
    }
    case 'shoulder': {
      // a stiff shoulder rolled loose
      addX(t, B.armR, 0.3 * Math.sin(u * Math.PI * 4) * k);
      addZ(t, B.armR, 0.25 * (1 - Math.cos(u * Math.PI * 4)) * k);
      addZ(t, B.chest, 0.06 * Math.sin(u * Math.PI * 4) * k);
      addZ(t, B.head, 0.1 * k);
      break;
    }
    case 'flex': {
      // the steel hand opened and shut
      addX(t, B.armR, 0.35 * k);
      addZ(t, B.armR, 0.15 * k);
      addX(t, B.foreArmR, 1.7 * k);
      addX(t, B.fingersR, 1.4 * Math.max(bump(u, 0.35, 0.12), bump(u, 0.65, 0.12)) * k);
      addX(t, B.head, -0.1 * k);
      break;
    }
    case 'yawn': {
      // a stretch overhead, the head back
      addX(t, B.armR, 2.7 * k);
      addZ(t, B.armR, 0.2 * k);
      addX(t, B.foreArmR, 0.3 * k);
      addX(t, B.neck, 0.2 * k);
      addX(t, B.head, 0.3 * k);
      addX(t, B.chest, 0.1 * k);
      break;
    }
  }
}

/** A cleared board, the role's cheer (`Motion.cheer`) with the free (left)
 *  arm while the right rests on the shield; `u` 0..1 through it, `k` its
 *  envelope. An overlay. */
export function cheerPose(t: Pose, cheer: Motion['cheer'], u: number, k: number, clock: number): void {
  if (k <= 0) return;
  const fist = (): void => { addX(t, B.fingersL, 1.3 * k); addX(t, B.thumbL, 0.6 * k); };
  switch (cheer) {
    case 'fist':
      addX(t, B.armL, 2.8 * k);
      addZ(t, B.armL, 0.1 * k);
      addX(t, B.foreArmL, 0.25 * k);
      addX(t, B.head, 0.12 * k);
      fist();
      break;
    case 'pump':
      addX(t, B.armL, 1.3 * k);
      addZ(t, B.armL, -0.2 * k);
      addX(t, B.foreArmL, (2.1 + 0.45 * Math.sin(clock * 16)) * k);
      addX(t, B.chest, -0.06 * k);
      fist();
      break;
    case 'flex':
      addX(t, B.armL, 1.55 * k);
      addZ(t, B.armL, -1.1 * k);
      addX(t, B.foreArmL, 2.3 * k);
      addX(t, B.chest, 0.1 * k);
      fist();
      break;
    case 'salute':
      addX(t, B.armL, 1.25 * k);
      addZ(t, B.armL, 0.6 * k);
      addX(t, B.foreArmL, 2.15 * k);
      addX(t, B.head, 0.06 * k);
      break;
    case 'spin': {
      // the head right round by three quarters of the way, and held there: a
      // whole turn is where it started, so the tick back to rest is no unwind
      const v = Math.min(1, u / 0.75);
      addY(t, B.head, Math.PI * 2 * v * v * (3 - 2 * v));
      addX(t, B.armL, 0.9 * k);
      addX(t, B.foreArmL, 1.2 * k);
      break;
    }
  }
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
