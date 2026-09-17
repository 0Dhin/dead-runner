// THE PADDLE IS A SHIELD-BEARER. What the sim calls a paddle — a box `w` wide
// at `paddle.y` that the ball rebounds off and the horde leans on — is drawn
// as a survivor braced behind a riot shield that IS that box's front face.
// The bearer is a prim body on the horde's own bone table (`body.ts`), posed
// by `bearer.ts` and drawn in one cel draw call with the shield; the lit
// parts (the rim, the canisters, the caps) are a second, unlit one.
//
// THE PADDLE IS STILL THE HUD (docs/ui.md), and the readouts moved with it:
//
//   · the SHIELD PIPS are the shield's own top rim, split into as many lit
//     segments as the run may hold — a breach puts one out. The name was
//     always going to land here: the thing that soaks a breach is the shield.
//   · the BLAST CHARGES are canisters on the bearer's back, which the camera
//     looks straight down onto, cream while held.
//   · an ACTIVE's charges are the shield's two side frames, lit in the row's
//     edge colour while a charge is held (the bar's end caps, as before).
//   · a DROP STATE is the hue the lit rim takes — the same colour the ball's
//     glow takes, so the two readouts agree.
//   · and the BODY carries the shield's state too: a bearer with no pips
//     left sags behind a shield held low (`bracePose`'s `worn`).
//
// A row (`CONFIG.paddles`) brings the shield's colour, the rim's, and the
// box's proportions — never a different kind of effect, the rule the balls
// keep. The shield's body is the cel material under the hour's light, never
// emissive; the bearer's palette is lit by the hour the way the horde's is.
// The BALL TEST (`npm run shots`) reads the brightest pixel of the whole rig
// against the ball's, at 22:00 and at noon.
//
// Nothing here writes to the sim. The bearer's feet are wherever the
// paddle is: at a walking pace it side-steps on a distance-driven phase, and
// past what feet can do it skids, and the lean says so.

import {
  BoxGeometry, Color, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { CONFIG } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { approach, clamp, lerp, smoothstep } from '../math.ts';
import { B, BONE_COUNT, ROOT_HEIGHT, compileSkeleton, type Skeleton } from './body.ts';
import {
  CANISTER, CANISTER_PITCH, GEAR, bashPose, bracePose, catchPose, downPose, glancePose, leanPose, regripPose, restPose,
  sideStep, skidPose, slumpPose, solveArm,
} from './bearer.ts';
import { glowAttribute, lampAttribute, makeCelMaterial } from './cel.ts';
import { lookPose, makePose, type Pose } from './gait.ts';
import { type Glow, type Lamp, type SceneLight, type Shadow, glowAt, lampAt, shadowAt } from './set/light.ts';
import { shadowMaterial, shadowSprite } from './shadow.ts';
import { LAYER, type Stage } from './stage.ts';

const P = CONFIG.render.paddle;
const SH = P.shield;
const BR = P.bearer;
const N = BONE_COUNT;
const N_GEAR = GEAR.length;
// the cel draw: the body's bones, its gear, then the shield — its panel and
// the dark frame on its back (a grip rib, two handles, two struts, a foot)
const I_PANEL = N + N_GEAR;
const I_RIB = I_PANEL + 1;
const I_HANDLE_L = I_PANEL + 2;
const I_HANDLE_R = I_PANEL + 3;
const I_STRUT_L = I_PANEL + 4;
const I_STRUT_R = I_PANEL + 5;
const I_FOOT = I_PANEL + 6;
const N_CEL = I_PANEL + 7;
// the lit draw: the rim's segments, the canisters, the caps, the rim's
// bridge behind the head
const N_SEG = CONFIG.breach.shieldMax;
const N_NOTCH = CONFIG.drops.blastMax;
const I_CAN = N_SEG;
const I_CAP = N_SEG + N_NOTCH;
const I_BRIDGE = I_CAP + 2;
const N_LIGHT = I_BRIDGE + 1;

const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
const FWD = new Vector3(0, 0, 1);

export interface PaddleRig {
  /** per frame. `stateColor` is the drop state the ball's glow is showing,
   *  or null — the rim takes the same one */
  update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null): void;
  /** once per sim step: catches, bashes, breaches and losses become motion */
  consume(sim: Sim): void;
  /** WHERE A WAITING BALL IS DRAWN: the world point in the bearer's hand,
   *  and how far the hand has it (0 in flight, 1 held). The ball rig blends
   *  its drawn position to this, because the sim's own spot is behind the
   *  bearer from this camera (`render.paddle.shield.hold`). */
  held(out: Vector3): number;
  reset(): void;
  chrome(on: boolean): void;
  /** WHOSE CLOTH: the survivor row's palette (`CONFIG.survivors`), jacket,
   *  trousers, gloves. The hour relights it on the next frame. */
  wear(palette: readonly number[]): void;
}

/** a sharp attack then a damped ring-down, so a recoil comes back through
 *  neutral and settles — the shield bounces off the body it hit */
function ring(t: number, attack: number, decay: number, hz: number): number {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  const u = t - attack;
  return Math.exp(-decay * u) * Math.cos(hz * u);
}

/** in over `a`, held, out over `b` — a glance, a slump */
function hold(t: number, a: number, on: number, b: number): number {
  if (t < 0) return 0;
  return smoothstep(t / a) * (1 - smoothstep((t - a - on) / b));
}

export function createPaddleRig(stage: Stage): PaddleRig {
  const { scene, wx, wz } = stage;
  const group = new Group();
  scene.add(group);

  // ── the meshes ──
  const geo = new BoxGeometry(1, 1, 1);
  const lampAttr = lampAttribute(geo, N_CEL);
  const glowAttr = glowAttribute(geo, N_CEL);
  const boxes = new InstancedMesh(geo, makeCelMaterial(), N_CEL);
  boxes.frustumCulled = false;
  boxes.castShadow = boxes.receiveShadow = true;
  boxes.name = 'paddle';
  group.add(boxes);
  const lights = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff }), N_LIGHT);
  lights.frustumCulled = false;
  group.add(lights);
  const color = new Color();
  const tmp = new Color();
  boxes.setColorAt(0, color.set(0xffffff));
  lights.setColorAt(0, color.set(0xffffff));
  // the lamps' shadow under the bearer's feet, the horde's own sprite
  const shadowGeo = new PlaneGeometry(2, 2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = shadowMaterial(shadowSprite(), null, 1) as MeshBasicMaterial;
  const shadow = new Mesh(shadowGeo, shadowMat);
  shadow.renderOrder = LAYER.shadow;
  group.add(shadow);

  // ── the body ──
  const sk: Skeleton = compileSkeleton(BR.height, BR.girth);
  const s = sk.scale;
  const g = s * BR.girth;
  const boxLocal: Matrix4[] = [];
  for (let i = 0; i < N; i++) {
    const m = new Matrix4();
    m.makeScale(sk.size[i * 3], sk.size[i * 3 + 1], sk.size[i * 3 + 2]);
    m.setPosition(sk.offset[i * 3], sk.offset[i * 3 + 1], sk.offset[i * 3 + 2]);
    boxLocal.push(m);
  }
  const gearLocal: Matrix4[] = GEAR.map((d) => {
    const m = new Matrix4();
    m.makeScale(d.size[0] * g, d.size[1] * s, d.size[2] * g);
    m.setPosition(d.offset[0] * g, d.offset[1] * s, d.offset[2] * g);
    return m;
  });
  const world: Matrix4[] = [];
  for (let i = 0; i < N; i++) world.push(new Matrix4());
  // the cloth is the survivor's (`CONFIG.survivors`); the first row dresses
  // the rig until `wear` says otherwise, so a harness with no night still
  // has a bearer
  const base = Object.values(CONFIG.survivors)[0].palette.map((c) => new Color(c));
  const palette = base.map((c) => c.clone());
  let litTint = -1;
  let litGain = -1;
  const lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  const ballGlow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  const cast: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };

  // scratch
  const pA = makePose();
  const pB = makePose();
  const pC = makePose();
  const angles: Pose = makePose();
  const mRoot = new Matrix4();
  const mLocal = new Matrix4();
  const mDraw = new Matrix4();
  const mShield = new Matrix4();
  const mInv = new Matrix4();
  const q = new Quaternion();
  const qBase = new Quaternion();
  const q2 = new Quaternion();
  const v = new Vector3();
  const vScale = new Vector3(1, 1, 1);
  const euler = new Euler();
  const handL = new Vector3();
  const handR = new Vector3();
  const rest = new Vector3();

  // ── state ──
  let time = 0;
  let lastX = NaN;
  let vx = 0;
  let lean = 0;
  let leanVel = 0;
  let phase = 0;
  let moving = 0;
  let set = 1;
  let down = 0;
  let worn = 0;
  let look = 0;
  let pitch = 0;
  let flash = 0;
  let breachFlash = 0;
  let catchT = 99;
  let catchMag = 0;
  let catchU = 0;
  let bashT = 99;
  let glanceT = 99;
  let glanceSide = 1;
  let glanceMag = 0;
  let slumpT = 99;
  let serveT = 99;
  let shoveT = 99;
  let restBlend = 0;
  /** 1 while a ball waits on the box: the free hand holds it up (`SH.hold`),
   *  on the side a Net catch landed on, the right for a serve */
  let held = 0;
  let heldSide = 1;
  /** THE RECALL (`render.ceremony`): a cleared board calls the ball home —
   *  the free hand comes up to take it while the bearer stands down, and
   *  the ball rig glides the ball onto it (`ball.ts`). Rest normally gates
   *  the hold pose off (`held * set`), so the recall carries its own gate. */
  let recall = 0;
  const heldLocal = new Vector3();
  const heldHand = new Vector3();
  const heldWorld = new Vector3();

  /** the bearer's palette in the hour's light — the horde's rule, so the
   *  two are the same world (`Puppets.light`) */
  function relight(light: SceneLight): void {
    const sky = light.sky;
    if (sky.bodyTint === litTint && sky.bodyGain === litGain) return;
    litTint = sky.bodyTint;
    litGain = sky.bodyGain;
    const c = color.set(sky.bodyTint);
    const k = sky.bodyGain / Math.max(1e-4, (c.r + c.g + c.b) / 3);
    for (let i = 0; i < palette.length; i++) palette[i].copy(base[i]).multiply(c).multiplyScalar(k);
  }

  /** FK, with the arms solved onto their targets on the way past the chest */
  function compose(root: Matrix4, wL: number, wR: number): void {
    for (let i = 0; i < N; i++) {
      if (i === B.armL || i === B.armR) {
        // the target, in the chest's frame — where the shoulder pivot lives
        mInv.copy(world[B.chest]).invert();
        if (i === B.armL) {
          v.copy(handL).applyMatrix4(mInv);
          solveArm(angles, sk, B.armL, B.foreArmL, B.handL, v.x, v.y, v.z, -1, -0.45, -0.1, wL);
        } else {
          v.copy(handR).applyMatrix4(mInv);
          solveArm(angles, sk, B.armR, B.foreArmR, B.handR, v.x, v.y, v.z, 1, -0.45, -0.1, wR);
        }
      }
      q.setFromEuler(euler.set(angles[i * 3], angles[i * 3 + 1], angles[i * 3 + 2], 'YXZ'));
      if (sk.hasRot[i]) {
        qBase.set(sk.rot[i * 4], sk.rot[i * 4 + 1], sk.rot[i * 4 + 2], sk.rot[i * 4 + 3]);
        q.premultiply(qBase);
      }
      const p = sk.parent[i];
      v.set(sk.pivot[i * 3], sk.pivot[i * 3 + 1], sk.pivot[i * 3 + 2]);
      mLocal.compose(v, q, vScale.set(1, 1, 1));
      world[i].multiplyMatrices(p < 0 ? root : world[p], mLocal);
    }
  }

  /** a box in the shield's frame */
  function shieldPart(index: number, mesh: InstancedMesh, x: number, y: number, z: number, w: number, h: number, d: number): void {
    mDraw.makeScale(w, h, d);
    mDraw.setPosition(x, y, z);
    mDraw.premultiply(mShield);
    mesh.setMatrixAt(index, mDraw);
  }

  function update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null): void {
    time += dt;
    relight(light);
    const row = CONFIG.paddles[sim.paddleKind];
    const p = sim.paddle;
    const { w, h } = p;
    const px = lerp(p.px, p.x, alpha);
    group.position.set(wx(px), 0, wz(p.y));

    // the lamps' light on the whole rig, sampled where it stands
    lampAt(light.casters, px, p.y, lamp);
    (lampAttr.light.array as Float32Array).fill(lamp.steady * light.steady + lamp.flicker * light.flicker);
    // …and a ball's, when one is passing or waiting on the box
    glowAt(light.glows, px, p.y, 0.7, ballGlow);
    const ld = lampAttr.dir.array as Float32Array;
    const ga = glowAttr.light.array as Float32Array;
    const gd = glowAttr.dir.array as Float32Array;
    for (let i = 0; i < N_CEL; i++) {
      const j = i * 3;
      ld[j] = lamp.dx; ld[j + 1] = lamp.dh; ld[j + 2] = -lamp.dy;
      ga[j] = ballGlow.r; ga[j + 1] = ballGlow.g; ga[j + 2] = ballGlow.b;
      gd[j] = ballGlow.dx; gd[j + 1] = ballGlow.dh; gd[j + 2] = -ballGlow.dy;
    }
    lampAttr.light.needsUpdate = lampAttr.dir.needsUpdate = true;
    glowAttr.light.needsUpdate = glowAttr.dir.needsUpdate = true;

    // ── how it is moving: velocity off the drawn motion, a sprung lean ──
    if (Number.isNaN(lastX)) lastX = px;
    if (dt > 0) vx += ((px - lastX) / dt - vx) * approach(14, dt);
    lastX = px;
    const speed = Math.abs(vx);
    const leanTarget = clamp(vx * BR.leanPerSpeed, -BR.leanMax, BR.leanMax);
    // under-damped on purpose: a stop rocks back through neutral, which is
    // what a body does when its feet catch up with it
    leanVel += (BR.leanOmega * BR.leanOmega * (leanTarget - lean) - 2 * BR.leanZeta * BR.leanOmega * leanVel) * dt;
    lean += leanVel * dt;
    const leanN = lean / BR.leanMax;
    moving += (smoothstep(Math.min(1, speed / 0.35)) - moving) * approach(10, dt);
    // the step widens with pace; the phase rides distance, capped where
    // feet give out — past that the bearer skids and the lean is the read
    const amp = BR.step + BR.stepGain * Math.min(1, speed / 2.5);
    phase += Math.min((speed / (2 * amp * s)) * Math.PI * 2, BR.cadenceMax * Math.PI * 2) * dt;

    // ── what state the board is in decides the stance ──
    const playing = sim.phase === 'ready' || sim.phase === 'playing';
    set += ((playing ? 1 : 0) - set) * approach(3, dt);
    down += ((sim.phase === 'over' ? 1 : 0) - down) * approach(2.5, dt);
    restBlend = (1 - set) * (1 - down);
    worn += ((1 - sim.shield / Math.max(1, sim.maxShield)) - worn) * approach(2, dt);
    // A BALL WAITING: the free hand holds it up beside the helmet (`SH.hold`
    // has the geometry), and the serve throws it from there
    const waiting = sim.attachedBall();
    if (waiting) heldSide = waiting.hold < 0 ? -1 : 1;
    recall += ((sim.phase === 'cleared' ? 1 : 0) - recall) * approach(8, dt);
    held += ((waiting || sim.phase === 'cleared' ? 1 : 0) - held) * approach(12, dt);

    // ── the events' envelopes ──
    catchT += dt; bashT += dt; glanceT += dt; slumpT += dt; serveT += dt; shoveT += dt;
    const kick = ring(catchT, 0.04, 7, 19) * catchMag;
    const bash = bashT < 0.12 ? smoothstep(bashT / 0.12) : 1 - smoothstep((bashT - 0.12) / 0.45);
    const glance = hold(glanceT, 0.14, 0.45, 0.45) * glanceMag;
    const slump = hold(slumpT, 0.2, 0.5, 0.6);
    const serve = ring(serveT, 0.05, 9, 14) * 0.35;
    const shove = ring(shoveT, 0.06, 8, 12) * 0.5;
    flash *= 1 - approach(P.flashEase, dt);
    breachFlash *= 1 - approach(5, dt);
    // the idle break: a re-grip every so often, only while braced and still
    const bt = time % BR.regripEvery;
    const regrip = bt < 0.7 ? Math.sin((bt / 0.7) * Math.PI) * set * (1 - moving) : 0;

    // ── the pose ──
    const dropA = bracePose(pA, worn, time);
    const dropB = restPose(pB, time);
    const dropC = downPose(pC, time);
    const t = pA;
    for (let k = 0; k < t.length; k++) {
      const m = pB[k] + (pA[k] - pB[k]) * set;
      t[k] = m + (pC[k] - m) * down;
    }
    let drop = (dropB + (dropA - dropB) * set);
    drop += (dropC - drop) * down;
    const bob = sideStep(t, phase, amp, vx < 0 ? -1 : 1, moving * set);
    leanPose(t, lean * (0.4 + 0.6 * set));
    drop += skidPose(t, leanN) * set;
    catchPose(t, Math.max(0, kick) * set, catchU < 0 ? -1 : 1);
    bashPose(t, (bash + shove + serve * 0.4) * set);
    glancePose(t, glanceSide, glance);
    slumpPose(t, slump);
    regripPose(t, regrip);

    // THE HEAD WATCHES THE BALL. The nearest one in flight; a held one on the
    // shield; with none, the nearest body — and with nothing at all, a scan.
    const by = p.y - BR.standOff;
    let wantLook = 0.3 * Math.sin(time * 0.4);
    let wantPitch = 0;
    let best = Infinity;
    for (const b of sim.balls) {
      if (!b.alive) continue;
      const dx = b.x - px;
      const dy = b.y - by;
      const d2 = dx * dx + dy * dy;
      if (d2 >= best) continue;
      best = d2;
      wantLook = -Math.atan2(dx, Math.max(0.05, dy));
      wantPitch = b.attached ? -0.55 : -Math.atan2(1.1, Math.sqrt(d2));
      // a held ball is beside the helmet, in the hand: glance at it there
      if (b.attached) { wantLook = -0.5 * heldSide; wantPitch = -0.2; }
    }
    if (best === Infinity) {
      for (let i = 0; i < sim.zombieCount; i++) {
        const z = sim.zombies[i];
        if (!z.alive) continue;
        const dx = z.x - px;
        const dy = z.y - by;
        const d2 = dx * dx + dy * dy;
        if (d2 >= best) continue;
        best = d2;
        wantLook = -Math.atan2(dx, Math.max(0.05, dy));
        wantPitch = -0.35 * Math.atan2(1.1, Math.sqrt(d2));
      }
    }
    look += (clamp(wantLook, -0.9, 0.9) * (1 - glance) - look) * approach(5, dt);
    pitch += (clamp(wantPitch, -0.75, 0.1) * (1 - down) - pitch) * approach(5, dt);
    lookPose(t, look, pitch);

    for (let k = 0; k < t.length; k++) angles[k] += (t[k] - angles[k]) * approach(BR.ease, dt);

    // ── the root: on the road behind the shield, turned a little into a
    //    fast strafe, dipping with the absorb and the bash ──
    const standOff = BR.standOff + (SH.rest.standOff - BR.standOff) * restBlend;
    const rootY = (ROOT_HEIGHT - drop + bob) * s - Math.max(0, kick) * 0.05 - bash * 0.04;
    const rootZ = standOff + Math.max(0, kick) * 0.03 - bash * 0.14 - shove * 0.05;
    q.setFromAxisAngle(UP, -0.5 * lean * set);
    mRoot.compose(v.set(0, rootY, rootZ), q, vScale.set(1, 1, 1));

    // ── the shield: its base at the box's front edge, its top leaning back
    //    toward the bearer; kicked back by a catch (the hit end most),
    //    driven forward by a bash, dipped at the leading end by the lean ──
    const tilt = (SH.tilt + kick * 0.2 - bash * 0.12) * set + SH.rest.tilt * restBlend + SH.down.tilt * down;
    const yawS = -0.15 * catchU * kick * set;
    const roll = -0.1 * leanN * set;
    const lift = (regrip * 0.03 - worn * 0.04 + bob * 0.5 + 0.005 * Math.sin(time * 1.35)) * set;
    const posZ = -h / 2 + (Math.max(-0.35, kick) * SH.kick - (bash + shove * 0.4 + serve * 0.3) * SH.bash) * set;
    q.setFromAxisAngle(UP, yawS).multiply(q2.setFromAxisAngle(RIGHT, tilt)).multiply(q2.setFromAxisAngle(FWD, roll));
    mShield.compose(v.set(0, lift, posZ), q, vScale.set(1, 1, 1));

    // where the hands go: the handles on the shield's back — and at rest,
    // the right hand on its rim
    const hb = SH.thick + 0.06;
    handL.set(-SH.handles.spread, SH.handles.height, hb).applyMatrix4(mShield);
    handR.set(SH.handles.spread, SH.handles.height, hb).applyMatrix4(mShield);
    rest.set(SH.handles.spread * 0.8, SH.height + 0.02, SH.thick / 2 + 0.02).applyMatrix4(mShield);
    handR.lerp(rest, restBlend);
    // …and while a ball waits, the near hand comes off its handle and cups
    // the ball from below, beside the helmet — the ball rig draws the ball
    // where `held` says
    heldLocal.set(SH.hold.x * heldSide, SH.hold.y, SH.hold.z).applyMatrix4(mRoot);
    heldWorld.copy(heldLocal).add(group.position);
    heldHand.copy(heldLocal).add(v.set(0, -(CONFIG.ball.r + 0.04), 0.02));
    (heldSide > 0 ? handR : handL).lerp(heldHand, held * Math.max(set, recall));
    compose(mRoot, set * (1 - down), 1 - down);

    // ── write the cel draw: the body, its gear, the shield's parts ──
    for (let i = 0; i < N; i++) {
      mDraw.multiplyMatrices(world[i], boxLocal[i]);
      boxes.setMatrixAt(i, mDraw);
    }
    for (let j = 0; j < N_GEAR; j++) {
      mDraw.multiplyMatrices(world[GEAR[j].bone], gearLocal[j]);
      boxes.setMatrixAt(N + j, mDraw);
    }
    const capW = SH.cap.w;
    shieldPart(I_PANEL, boxes, 0, SH.height / 2, SH.thick / 2, w - 2 * capW, SH.height, SH.thick);
    shieldPart(I_RIB, boxes, 0, SH.handles.height, SH.thick + 0.015, Math.max(0.1, w - 2 * capW - 0.12), 0.06, 0.03);
    shieldPart(I_HANDLE_L, boxes, -SH.handles.spread, SH.handles.height, SH.thick + 0.035, 0.05, 0.13, 0.05);
    shieldPart(I_HANDLE_R, boxes, SH.handles.spread, SH.handles.height, SH.thick + 0.035, 0.05, 0.13, 0.05);
    const strutX = w / 2 - capW - 0.16;
    shieldPart(I_STRUT_L, boxes, -strutX, SH.height / 2, SH.thick + 0.012, 0.045, SH.height - 0.02, 0.025);
    shieldPart(I_STRUT_R, boxes, strutX, SH.height / 2, SH.thick + 0.012, 0.045, SH.height - 0.02, 0.025);
    shieldPart(I_FOOT, boxes, 0, 0.03, SH.thick + 0.012, Math.max(0.1, w - 2 * capW - 0.02), 0.05, 0.025);
    boxes.instanceMatrix.needsUpdate = true;

    // ── and the lit draw ──
    // the rim, in as many segments as the run may hold pips — IN TWO SPANS,
    // either side of the stretch the bearer's own head and shoulders cover
    // from this camera (`rim.headGap`), because a pip behind the helmet is a
    // pip nobody can count. Odd pips go left, even go right, filled from the
    // outside in, so every loss is on show. Laid out every frame because the
    // width is the board's and the count the run's.
    const n = Math.max(1, sim.maxShield);
    const usable = w - 2 * capW - 2 * SH.rim.gap;
    const span = Math.max(0.1, (usable - SH.rim.headGap) / 2);
    const rimY = SH.height + SH.rim.height / 2 - 0.005;
    for (let i = 0; i < N_SEG; i++) {
      if (i >= n) { shieldPart(i, lights, 0, -1, 0, 0, 0, 0); continue; }
      const left = i % 2 === 0;
      const k = left ? i / 2 : (i - 1) / 2;
      const count = left ? Math.ceil(n / 2) : Math.floor(n / 2);
      const segW = (span - (count - 1) * SH.rim.gap) / count;
      const x = usable / 2 - segW / 2 - k * (segW + SH.rim.gap);
      shieldPart(i, lights, left ? -x : x, rimY, SH.thick / 2, segW, SH.rim.height, SH.rim.depth);
    }
    shieldPart(I_BRIDGE, lights, 0, rimY, SH.thick / 2, SH.rim.headGap - SH.rim.gap, SH.rim.height, SH.rim.depth);
    for (let i = 0; i < N_NOTCH; i++) {
      mDraw.makeScale(CANISTER.size[0] * g, CANISTER.size[1] * s, CANISTER.size[2] * g);
      mDraw.setPosition((CANISTER.offset[0] + (i - (N_NOTCH - 1) / 2) * CANISTER_PITCH) * g, CANISTER.offset[1] * s, CANISTER.offset[2] * g);
      mDraw.premultiply(world[B.chest]);
      lights.setMatrixAt(I_CAN + i, mDraw);
    }
    shieldPart(I_CAP, lights, -(w / 2 - capW / 2), SH.height / 2, SH.thick / 2, capW, SH.height + 0.01, SH.thick + 0.01);
    shieldPart(I_CAP + 1, lights, w / 2 - capW / 2, SH.height / 2, SH.thick / 2, capW, SH.height + 0.01, SH.thick + 0.01);
    lights.instanceMatrix.needsUpdate = true;

    // ── colours ──
    for (let i = 0; i < N; i++) {
      const slot = sk.slot[i];
      if (slot === -2) color.set(BR.visor);
      else if (slot === -1) color.set(sk.fixed[i]);
      else color.copy(palette[slot] ?? palette[0]);
      boxes.setColorAt(i, color);
    }
    for (let j = 0; j < N_GEAR; j++) {
      const c = GEAR[j].color;
      boxes.setColorAt(N + j, color.set(c === 'row' ? row.body : c));
    }
    boxes.setColorAt(I_PANEL, color.set(row.body));
    boxes.setColorAt(I_RIB, color.set(SH.frame));
    boxes.setColorAt(I_HANDLE_L, color.set(SH.frame));
    boxes.setColorAt(I_HANDLE_R, color.set(SH.frame));
    boxes.setColorAt(I_STRUT_L, color.set(SH.frame));
    boxes.setColorAt(I_STRUT_R, color.set(SH.frame));
    boxes.setColorAt(I_FOOT, color.set(SH.frame));
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true;

    // the rim: the row's colour pulled toward the drop state, flared by a
    // catch, breathing while a ball waits on it — on the segments still
    // standing; a spent one stays, dark. A breach flashes the lot white.
    color.set(row.edge);
    if (stateColor !== null) color.lerp(tmp.set(stateColor), P.stateMix);
    let glow = SH.rim.glow * (1 + P.flash * flash);
    if (sim.attachedBall()) glow *= 1 + 0.12 * Math.sin(time * 3);
    const lit = tmp.copy(color).multiplyScalar(glow);
    for (let i = 0; i < N_SEG; i++) {
      color.copy(i < sim.shield ? lit : tmp.set(SH.rim.off));
      if (breachFlash > 0) color.lerp(tmp.set(0xffffff), breachFlash * 0.8);
      lights.setColorAt(i, color);
    }
    // …and the bridge between the spans: the strip is one strip, so it takes
    // the lit colour, at a fraction, while any pip stands
    lights.setColorAt(I_BRIDGE, sim.shield > 0 ? color.copy(lit).multiplyScalar(0.45) : color.set(SH.rim.off));
    for (let i = 0; i < N_NOTCH; i++) lights.setColorAt(I_CAN + i, color.set(i < sim.mods.blast ? BR.canister.lit : BR.canister.dark));
    for (let i = 0; i < 2; i++) {
      if (row.active) color.set(i < sim.active.charges ? row.edge : SH.cap.dark).multiplyScalar(i < sim.active.charges ? SH.rim.glow : 1);
      else color.set(SH.frame);
      lights.setColorAt(I_CAP + i, color);
    }
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;

    // ── the lamps' shadow at its feet, the horde's own maths ──
    shadowAt(light.casters, px, by, BR.height, light.sky.lamps, cast);
    const r = 0.36;
    const half = (cast.len + r) / 2;
    shadow.position.set(cast.dx * half, 0.008, rootZ - cast.dy * half);
    shadow.rotation.set(0, Math.atan2(cast.dy, cast.dx), 0);
    shadow.scale.set(half + r * 0.5, 1, r * 0.85);
    shadowMat.opacity = cast.alpha;
    shadow.visible = cast.alpha > 0.005;
  }

  function consume(sim: Sim): void {
    const p = sim.paddle;
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        case 'paddle': {
          // the absorb scales with the ball's pace; the hit end leads
          const v = Math.hypot(e.nx, e.ny);
          catchMag = v > 0 ? 0.55 + 0.45 * Math.min(1, v / sim.ball.cap) : 0.8;
          catchU = e.value;
          catchT = 0;
          flash = 1;
          break;
        }
        case 'catch': flash = 1; break;
        case 'pulse': bashT = 0; break;
        case 'launch': serveT = 0; break;
        case 'breach':
          glanceSide = e.x < p.x ? -1 : 1;
          glanceMag = e.value > 0 ? 1 : 1.35;
          glanceT = 0;
          breachFlash = 1;
          if (e.value === 0) slumpT = 0;
          break;
        case 'lifeLost': slumpT = 0; break;
        case 'hit':
          // a body hurt by leaning on the bar: the damage travels straight
          // up the lane from the bar, and only that path sends it that way
          if (e.nx === 0 && e.ny === 1 && Math.abs(e.x - p.x) < p.w / 2 + 0.7 && e.y < p.y + 1.2) shoveT = 0;
          break;
        default: break;
      }
    }
  }

  return {
    update,
    consume,
    held(out) {
      out.copy(heldWorld);
      return held;
    },
    reset() {
      flash = breachFlash = 0;
      catchT = bashT = glanceT = slumpT = serveT = shoveT = 99;
      lean = leanVel = vx = 0;
      held = 0;
      recall = 0;
      lastX = NaN;
    },
    chrome(on) { group.visible = on; },
    wear(cloth) {
      for (let i = 0; i < base.length; i++) base[i].set(cloth[i] ?? cloth[0]);
      litTint = -1; // relit from the new base on the next frame
    },
  };
}
