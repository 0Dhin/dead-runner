// The shield-bearer's poses on the horde's own bone table, and a two-bone arm
// solve so both hands stay on the shield. The role's numbers come in
// (`Look.motion`). As in `gait.ts`, a base generator clears and an overlay
// adds. Signs: on a hanging limb +x swings it forward, +z rolls it to the body's
// right; on an upright bone +x tips it back, +z tips its top left, +y turns it left.
// See docs/systems/render-bearer.md.

import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { CONFIG, type Habit, type Manner, type Motion, type ShieldReact } from '../config.ts';
import { clamp, smoothstep } from '../math.ts';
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
      // a hand across to the chest (`idleReach`), tapped twice: all's well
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
      // the fist's guard and jabs are its reach (`idleReach`)
      const jab = Math.max(bump(u, 0.38, 0.09), bump(u, 0.66, 0.09));
      addY(t, B.chest, 0.22 * jab * k);
      addX(t, B.head, -0.05 * Math.sin(u * Math.PI * 6) * k);
      setFingersX(t, 1.3 * k);
      break;
    }
    case 'shade': {
      // a hand over the eyes (`idleReach`, on the head, so it goes where
      // the head turns), the street scanned under it with the shoulders
      // turning too: the head alone would drag the arm across the chest
      const scan = Math.sin(u * Math.PI * 2) * k;
      addY(t, B.chest, 0.15 * scan);
      addY(t, B.neck, 0.15 * scan);
      addY(t, B.head, 0.3 * scan);
      break;
    }
    case 'diagnose': {
      // a self-test: the head to three fixes, then the forearm worked twice
      // …the forearm's reach (`idleReach`)
      const fix = Math.min(2, Math.floor(u * 3.2)) - 1;
      addY(t, B.head, 0.5 * fix * k);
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
      // the charges on the strap, checked (the hand's reach, `habitReach`)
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
      // a stretch overhead (the hand's reach, `habitReach`), the head back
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
export function cheerPose(t: Pose, cheer: Motion['cheer'], u: number, k: number): void {
  if (k <= 0) return;
  const fist = (): void => { addX(t, B.fingersL, 1.3 * k); addX(t, B.thumbL, 0.6 * k); };
  switch (cheer) {
    // a fist up, a pump, a flex and a salute are the hand's reach (`cheerReach`)
    case 'fist':
      addX(t, B.head, 0.12 * k);
      fist();
      break;
    case 'pump':
      addX(t, B.chest, -0.06 * k);
      fist();
      break;
    case 'flex':
      addX(t, B.chest, 0.1 * k);
      fist();
      break;
    case 'salute':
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

// ── a free hand's reach to its own body ───────────────────────────────────
// A hand that comes near the body is not posed by angles, which land it on a
// lean chest and inside a heavy one: it is REACHED to a place on the body's
// own boxes, measured off them as they stand, the arm solved to it (the rig's
// `Reach`). What it reaches on the head goes where the head turns.

/** a place on a bone's box as fractions of it from its middle (x his right,
 *  y up, z back), `out` metres in front of that (−z is the front); the
 *  elbow's pole; whether the palm turns to the box; and how much */
export interface Reach { bone: number; x: number; y: number; z: number; out: number; pole: readonly number[]; palm: boolean; w: number }

/** the elbows' poles (x out, y up, z back): the shoulder hinges at the
 *  chest's side, so an elbow that drops or swings behind a hand before the
 *  body drives the arm through the chest; it goes out and forward.
 *  FRONT before the ribs, a little out; SIDE out to the side and forward;
 *  HIGH out at the shoulder's height; UP out and above it */
export const FRONT = [0.48, -0.26, -0.84] as const;
const SIDE = [0.84, -0.26, -0.48] as const;
const HIGH = [0.9, 0.3, -0.3] as const;
const UP = [0.9, 0.43, 0] as const;
/** UNDER down beneath an arm raised before him; OVER a stretch's elbow on
 *  its way from there to UP, written as the arm goes (`habitReach`) */
const UNDER = [0.45, -1, 0] as const;
const OVER = [0, 0, 0];

function aim(r: Reach, bone: number, x: number, y: number, out: number, k: number, pole: readonly number[], palm = false): void {
  r.bone = bone; r.x = x; r.y = y; r.z = -0.5; r.out = out; r.pole = pole; r.palm = palm; r.w = k;
}

/** On show, where the role's idle takes the free (right) hand; nothing for
 *  an idle posed by angles alone (a pat is the ball's). */
export function idleReach(r: Reach, kind: Motion['show'], u: number, k: number): void {
  r.w = 0;
  if (k <= 0) return;
  switch (kind) {
    case 'tap': {
      // the palm flat across the breastbone, the fingers over the heart,
      // tapped twice onto what is worn there — a vest's plate and a pack's
      // harness stand 4 cm proud; across to the heart itself, the upper arm
      // would cut the chest's corner whatever the elbow did
      const tap = bump(u, 0.45, 0.1) + bump(u, 0.62, 0.1);
      aim(r, B.chest, 0.1, -0.02, 0.08 - 0.02 * tap, k, FRONT, true);
      break;
    }
    case 'shadow': {
      // a guard before the chin, and two jabs straight out from the shoulder
      const jab = Math.max(bump(u, 0.38, 0.09), bump(u, 0.66, 0.09));
      aim(r, B.chest, 0.34 + 0.28 * jab, 1.05 - 0.3 * jab, 0.2 + 0.34 * jab, k, SIDE);
      break;
    }
    case 'shade':
      // flat over the brows, a hand's breadth out, on the head
      aim(r, B.head, 0.32, 0.34, 0.15, k, HIGH);
      break;
    case 'diagnose': {
      // the forearm raised before the chest, worked up and down twice
      const worked = Math.floor(u * 6) % 2;
      aim(r, B.chest, 0.32, 0.15 + 0.35 * worked, 0.18, k, SIDE);
      break;
    }
    default:
      break;
  }
}

/** On show, where a trait's habit takes the free hand (`u` 0..1 through it);
 *  nothing for a shoulder rolled or a steel hand flexed, posed by angles
 *  clear of the body. */
export function habitReach(r: Reach, habit: Habit, u: number, k: number): void {
  r.w = 0;
  if (k <= 0) return;
  if (habit === 'strap') {
    // the strap on the chest
    aim(r, B.chest, 0.28, 0.2, 0.07, k, SIDE, true);
  } else if (habit === 'yawn') {
    // a stretch up in front and over: the hand taken up before the shoulder,
    // a little under its height, then round on an arc to straight over it
    // and back, the elbow down under the arm while it is before him and
    // turning out as it goes over. Taken up and let go there, below level,
    // so it is only ever blended where a blend is a swing up the front;
    // taken straight up from hanging, the arm went out the side and over,
    // and let go overhead it came down round the back.
    const s = smoothstep((u - 0.15) / 0.2) * (1 - smoothstep((u - 0.65) / 0.2));
    const up = Math.sin((s * Math.PI) / 2);
    const fore = Math.cos((s * Math.PI) / 2);
    for (let a = 0; a < 3; a++) OVER[a] = UNDER[a] + (UP[a] - UNDER[a]) * s;
    aim(r, B.chest, 0.65, 0.35 + 2.15 * up, -0.09 + 0.49 * fore, k, OVER);
  }
}

/** A cleared board, where the cheer takes the free (left) hand; nothing for
 *  the machine's head. */
export function cheerReach(r: Reach, cheer: Motion['cheer'], k: number, clock: number): void {
  r.w = 0;
  if (k <= 0) return;
  switch (cheer) {
    case 'fist':
      // straight up over the shoulder, a little before it
      aim(r, B.chest, -0.6, 2.5, -0.09, k, UP);
      break;
    case 'pump':
      // the fist pumped before the chest
      aim(r, B.chest, -0.22, 0.55 + 0.25 * Math.sin(clock * 16), 0.26, k, SIDE);
      break;
    case 'flex':
      // the upper arm out level, the fist up beside the head, clear of it
      aim(r, B.chest, -1.45, 1.35, -0.12, k, UP);
      break;
    case 'salute':
      // the hand's edge at the brow, off its side
      aim(r, B.head, -0.65, 0.3, 0.075, k, HIGH);
      break;
    default:
      break;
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

// ── the ball on show ──

const SHOW = CONFIG.render.hero.show;
const vPat = new Vector3();

/** On show, where the waiting ball rides and where the wrists that hold it
 *  go, in the root's frame, off the wearer's own trunk — the widest and
 *  deepest of the chest and the belly at rest, so a broad chest or a heavy
 *  belly never swallows it: in the free (left) hand off the trunk's front
 *  corner, or before its middle in both bare hands. A keeper's pat (`pat`
 *  its weight) brings it up before the middle and the other hand pats its
 *  near side (`tap` 0..1 the pat's bounce): from its corner the ball is past
 *  the far side of a wide chest and out of a short arm's reach, and a hand
 *  on its top as well as one under it would straighten an arm through a
 *  deep chest. `follow` lifts the holding hands after a toss. */
export function showHold(sk: Skeleton, hands: boolean, pat: number, follow: number, tap: number, ball: Vector3, left: Vector3, right: Vector3): void {
  const c = B.chest * 3;
  const b = B.belly * 3;
  const foot = sk.pivot[B.pelvis * 3 + 1] + sk.pivot[b + 1] + sk.pivot[c + 1] + sk.at[c + 1] - sk.box[c + 1] / 2;
  const side = Math.max(sk.box[c], sk.box[b]) / 2;
  const front = Math.max(sk.box[c + 2], sk.box[b + 2]) / 2;
  const r = CONFIG.ball.r;
  if (hands) {
    ball.set(0, foot + SHOW.both.y, -(front + SHOW.both.z));
    left.set(ball.x - (r + 0.03), ball.y + follow - SHOW.palm.side, ball.z + SHOW.palm.back);
    right.set(ball.x + r + 0.03, ball.y + follow - SHOW.palm.side, ball.z + SHOW.palm.back);
    return;
  }
  ball.set(-(side + SHOW.hold.x), foot + SHOW.hold.y, -(front + SHOW.hold.z));
  if (pat > 0) {
    // out before him first, then in, so it passes clear of the chest's corner
    vPat.set(-SHOW.pat.x, foot + SHOW.pat.y, -(front + SHOW.pat.z));
    const fore = 1 - (1 - pat) * (1 - pat);
    const across = pat * pat;
    ball.set(ball.x + (vPat.x - ball.x) * across, ball.y + (vPat.y - ball.y) * pat, ball.z + (vPat.z - ball.z) * fore);
  }
  // the wrist behind the ball, so it rests on the palm's middle and not the
  // wrist; held out to be patted, from under its outer side, nearer its shoulder
  left.set(ball.x - 0.08 * pat, ball.y + follow - (r + SHOW.palm.under) + 0.04 * pat, ball.z + SHOW.palm.back);
  if (pat > 0) right.set(ball.x + r + 0.02 + 0.03 * tap, ball.y - 0.03, ball.z + SHOW.palm.back * 0.5);
}

// ── the shield answers a catch ──

/** how one part of a shield is moved off its place this frame */
export interface PartReact {
  dx: number;
  dy: number;
  dz: number;
  /** a turn about its own y and z, radians */
  ry: number;
  rz: number;
  /** its height and depth, scaled */
  sy: number;
  sz: number;
}

const TAU_R = Math.PI * 2;

/** What a catch `t` s ago does to one part of the object (`ShieldBuild.react`):
 *  `m` the absorb's size times the part's `flex`, `i` its place in the build
 *  (a rattle's phase), `x0`..`x1` its span and `cx` where the ball landed,
 *  across the shield. Presentation: the sim's box does not move. */
export function shieldReact(R: ShieldReact, m: number, t: number, i: number, x0: number, x1: number, cx: number, out: PartReact): void {
  out.dx = out.dy = out.dz = out.ry = out.rz = 0;
  out.sy = out.sz = 1;
  if (m <= 0 || t > 6) return;
  switch (R.kind) {
    case 'ring':
      out.dz = R.amp * m * Math.exp(-R.decay * t) * Math.sin(TAU_R * R.hz * t);
      break;
    case 'bulge': {
      // back and down round where the ball landed, then sprung out past it
      const e = R.depth * m * Math.exp(-R.decay * t) * Math.cos(TAU_R * R.hz * t);
      const z0 = e * Math.exp(-(((x0 - cx) / R.reach) ** 2));
      const z1 = e * Math.exp(-(((x1 - cx) / R.reach) ** 2));
      out.dz = (z0 + z1) / 2;
      out.dy = -0.5 * out.dz;
      out.ry = x1 - x0 > 1e-3 ? -Math.atan2(z1 - z0, x1 - x0) : 0;
      break;
    }
    case 'squash': {
      // sunk in at once, and slow to come back
      const e = m * (t < 0.06 ? t / 0.06 : Math.exp((-(t - 0.06) * 3) / R.recover));
      const g = e * Math.exp(-((((x0 + x1) / 2 - cx) / R.reach) ** 2));
      out.dz = R.depth * g;
      out.sy = 1 - 0.18 * g;
      out.sz = 1 - 0.3 * g;
      break;
    }
    case 'rattle': {
      // each part on its own phase: bars in a frame, glass in a sash
      const e = R.amp * m * Math.exp(-R.decay * t);
      const ph = i * 2.39996;
      out.dx = 0.5 * e * Math.sin(TAU_R * R.hz * t + ph);
      out.dy = 0.4 * e * Math.sin(TAU_R * R.hz * 1.31 * t + ph * 1.7);
      out.dz = e * Math.sin(TAU_R * R.hz * 0.87 * t + ph * 0.6);
      out.rz = 2 * e * Math.sin(TAU_R * R.hz * 1.13 * t + ph * 2.3);
      break;
    }
    case 'flicker':
    case 'still':
      break;
  }
}

/** a flicker's stutter on the lit parts after a catch `t` s ago of size `m`: 1 steady */
export function shieldShine(R: ShieldReact, m: number, t: number): number {
  if (R.kind !== 'flicker') return 1;
  const e = m * Math.exp(-R.decay * t);
  if (e < 0.05) return 1;
  const off = Math.sin(TAU_R * R.hz * t) + Math.sin(TAU_R * R.hz * 1.7 * t + 1) > 0.4;
  return off ? 1 - R.amp * Math.min(1, e) : 1;
}

// ── the arm solve ──

/** where an arm solve puts the elbow when nothing else says, in the chest's
 *  frame (x his right, y up, z back), mirrored for the left: out and a
 *  little forward on the shield's handles; out, down and a little forward
 *  while a hand carries the ball on show — one dropped behind the ball
 *  drives a deep chest's arm through it */
export const POLE_OUT = [1, -0.45, -0.1] as const;
export const POLE_HOLD = [0.8, -0.4, -0.45] as const;

/** the palm's middle past the wrist, metres at scale 1: a reach lands the palm */
const REACH_PALM = 0.07;
const vShoulder = new Vector3();
const vBack = new Vector3();
const mBack = new Matrix4();

/** Where a reach lands, in the frame `world` is in: the point on its box (a
 *  fraction of the box from its middle, then `out` in front of it), the
 *  wrist drawn back toward the shoulder by the hand's own length so it is
 *  the PALM that lands there, not the wrist inside the body. A palm laid on
 *  the box draws it back along the box's face, as fingers lie on it: drawn
 *  toward a shoulder behind that face, the wrist would sink the forearm. */
function reachPoint(sk: Skeleton, world: readonly Matrix4[], r: Reach, arm: number, out: Vector3): void {
  const b = r.bone;
  out.set(
    sk.offset[b * 3] + r.x * sk.size[b * 3],
    sk.offset[b * 3 + 1] + r.y * sk.size[b * 3 + 1],
    sk.offset[b * 3 + 2] + r.z * sk.size[b * 3 + 2] - r.out,
  );
  vShoulder.set(sk.pivot[arm * 3], sk.pivot[arm * 3 + 1], sk.pivot[arm * 3 + 2]).applyMatrix4(world[B.chest]);
  // the pull, in the box's own frame
  mBack.copy(world[b]).invert();
  const back = vBack.copy(vShoulder).applyMatrix4(mBack).sub(out);
  if (r.palm) back.z = 0;
  const len = back.length();
  if (len > 1e-4) out.addScaledVector(back, Math.min(REACH_PALM * sk.scale, len * 0.3) / len);
  out.applyMatrix4(world[b]);
}

const vReach = new Vector3();

/** A reach laid over what already holds a hand (`hand`, at weight `w`, its
 *  elbow toward `pole`): the target moved to the reach by its share of the
 *  two — all of it where nothing else holds the hand, so a hand let go is not
 *  drawn in from a target behind him — and the pole turned as far toward the
 *  reach's, never snapped. Both are written in place; the weight the arm is
 *  solved at is returned. */
export function reachOver(sk: Skeleton, world: readonly Matrix4[], r: Reach, arm: number, hand: Vector3, w: number, pole: number[]): number {
  if (r.w <= 0) return w;
  const share = r.w / (r.w + w);
  reachPoint(sk, world, r, arm, vReach);
  hand.lerp(vReach, share);
  for (let a = 0; a < 3; a++) pole[a] += (r.pole[a] - pole[a]) * share;
  return Math.max(w, r.w);
}

const vWrist = new Vector3();
const vPalm = new Vector3();
const vFing = new Vector3();
const vAx = new Vector3();
const vAy = new Vector3();
const vAz = new Vector3();
const mAim = new Matrix4();
const qPar = new Quaternion();

/** the local turn that points a hand's palm at `aim` (the parent's frame is
 *  `parent`, the hand's pivot in it `pivot`): the palm faces −Z, the fingers
 *  carry on from the forearm as far as the palm lets them, and so the thumb
 *  falls outward on either hand */
export function palmAt(parent: Matrix4, pivot: Vector3, aim: Vector3, out: Quaternion): void {
  vWrist.copy(pivot).applyMatrix4(parent);
  vPalm.copy(aim).sub(vWrist).normalize();
  parent.extractBasis(vAx, vAy, vAz);
  // the fingers: down the forearm, off the palm's normal
  vFing.copy(vAy).negate().addScaledVector(vPalm, vAy.dot(vPalm));
  if (vFing.lengthSq() < 1e-6) vFing.copy(vAz).negate();
  vFing.normalize();
  vAy.copy(vFing).negate();
  vAz.copy(vPalm).negate();
  vAx.crossVectors(vAy, vAz).normalize();
  out.setFromRotationMatrix(mAim.makeBasis(vAx, vAy, vAz));
  out.premultiply(qPar.setFromRotationMatrix(parent).invert());
}

const vD = new Vector3();
const vP = new Vector3();
const qNow = new Quaternion();
const qTo = new Quaternion();
const eTurn = new Euler();

/** Ease a bone's turn toward the pose's by `k`, as a turn rather than angle
 *  by angle. An arm the solve has put overhead holds half-turns on two of
 *  its YXZ angles, and eased angle by angle from there it swings out and
 *  round the back on its way down. */
export function easeTurn(a: Pose, t: Pose, bone: number, k: number): void {
  const i = bone * 3;
  qNow.setFromEuler(eTurn.set(a[i], a[i + 1], a[i + 2], 'YXZ'));
  qTo.setFromEuler(eTurn.set(t[i], t[i + 1], t[i + 2], 'YXZ'));
  qNow.slerp(qTo, k);
  eTurn.setFromQuaternion(qNow, 'YXZ');
  a[i] = eTurn.x;
  a[i + 1] = eTurn.y;
  a[i + 2] = eTurn.z;
}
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
 *  YXZ eulers; the forearm is an X hinge. Blended in at weight `w`, angle by angle:
 *  a reach is taken up and let go only where the arm is below level, since above
 *  it YXZ says the arm with half-turns and a blend there swings it round (the
 *  stretch in `habitReach`, and `easeTurn`). */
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
