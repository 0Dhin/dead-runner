// THE PUPPETS — every zombie and every corpse, as posed prim bodies, in two
// draw calls: one InstancedMesh of unit cubes under the cel material for the
// bones, one unlit InstancedMesh for the eyes. Reads the sim; owns only
// presentation state (eased angles, gait phase, facing, look, flinch clocks).
//
// Instance blocks are STABLE: live zombie z.id owns block z.id, corpse slot j
// owns block LIVE + j. A block that goes dark is written zero-scale once and
// then left alone; a settled corpse is likewise written once.
//
// The gait rides DISTANCE, never wall time: `phase` advances by how far the
// body actually moved, so one cycle always covers one stride of ground and
// the feet do not slide. A body the sim has stopped therefore stops stepping,
// on its own, without being told.

import {
  BoxGeometry, Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Quaternion, Vector3,
} from 'three';
import { CONFIG, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import type { Stage } from './stage.ts';
import { BONE_COUNT, ROOT_HEIGHT, compileSkeleton, type Skeleton } from './body.ts';
import { makeCelMaterial } from './cel.ts';
import {
  POSTURES, STRIDE_WALK, SWING_MAX, addLean, armDrift, armLag, coilPose, corpsePose, flattenCorpse, flinchEnv,
  flinchPose, gaitPose, gaitSigOf, idlePose, lookPose, lungePose, makePose, posturePose,
  type GaitSig, type Pose,
} from './gait.ts';

const LIVE = 32; // the sim's zombie pool
const CORPSES = CONFIG.corpses.cap;
const N = BONE_COUNT;
const FALL_SECONDS = 0.5;
const SETTLE_SECONDS = FALL_SECONDS + 0.6;
const TYPES: ZombieType[] = ['walker', 'runner', 'brute'];
/** how far a head may turn to watch the paddle (rad) */
const LOOK_MAX = 0.85;
/** How far the arms come up in each of a body's four states — see the note
 *  where they are used. Milling, walking in, pressing, committed. */
const REACH_HOLD = 0.4;
const REACH_WALK = 0.72;
const REACH_PRESS = 1.0;
const REACH_COMMIT = 1.15;

interface Flinch { fwd: number; right: number; t: number; mag: number; span: number }

interface Live {
  active: boolean;
  angles: Pose;
  phase: number;
  /** facing, a unit vector in world XZ */
  fx: number;
  fz: number;
  vx: number;
  vz: number;
  lastX: number;
  lastZ: number;
  /** smoothed |v| and its rate of change — the arms lag on these */
  speed: number;
  accel: number;
  /** smoothed turn rate of the facing, rad/s */
  turn: number;
  idle: number;
  look: number;
  /** eased 0..1: how far this body is reaching. Milling bodies let their arms
   *  hang; a body coming for you puts them up. */
  reach: number;
  sig: GaitSig;
  jitter: number;
  flinch: Flinch;
  type: ZombieType;
}

interface Downed {
  gen: number;
  angles: Pose;
  target: Pose;
  fx: number;
  fz: number;
  sig: GaitSig;
  jitter: number;
  settled: boolean;
  type: ZombieType;
}

export class Puppets {
  private readonly boxes: InstancedMesh;
  private readonly eyes: InstancedMesh;
  private readonly skel: Record<ZombieType, Skeleton>;
  /** per skeleton per bone: T(offset) · S(size) — the box within its bone */
  private readonly boxLocal: Record<ZombieType, Matrix4[]>;
  private readonly live: Live[] = [];
  private readonly downed: Downed[] = [];
  private readonly blockDark = new Uint8Array(LIVE + CORPSES);

  // scratch — the pose path allocates nothing
  private readonly world: Matrix4[] = [];
  private readonly mRoot = new Matrix4();
  private readonly mLocal = new Matrix4();
  private readonly mDraw = new Matrix4();
  private readonly mFall = new Matrix4();
  private readonly q = new Quaternion();
  private readonly qBase = new Quaternion();
  private readonly qYaw = new Quaternion();
  private readonly qFall = new Quaternion();
  private readonly v = new Vector3();
  private readonly vScale = new Vector3();
  private readonly axis = new Vector3();
  private readonly euler = new Euler();
  private readonly color = new Color();
  private readonly white = new Color(CONFIG.render.colors.stagger);
  private readonly red = new Color(CONFIG.render.colors.breach);
  private readonly corpseTint = new Color(CONFIG.render.colors.corpse);
  private readonly pA = makePose();
  private readonly pB = makePose();
  private readonly zero = new Object3D();
  private readonly palettes: Record<ZombieType, Color[]>;
  private readonly eyeColor: Record<ZombieType, Color>;
  private time = 0;

  constructor(private readonly stage: Stage) {
    const cap = (LIVE + CORPSES) * N;
    this.boxes = new InstancedMesh(new BoxGeometry(1, 1, 1), makeCelMaterial(), cap);
    this.boxes.instanceMatrix.setUsage(DynamicDrawUsage);
    this.boxes.frustumCulled = false;
    this.boxes.setColorAt(0, this.white); // allocates instanceColor
    this.eyes = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), (LIVE + CORPSES) * 2);
    this.eyes.instanceMatrix.setUsage(DynamicDrawUsage);
    this.eyes.frustumCulled = false;
    this.eyes.setColorAt(0, this.white);
    stage.scene.add(this.boxes, this.eyes);

    this.skel = {} as never;
    this.boxLocal = {} as never;
    this.palettes = {} as never;
    this.eyeColor = {} as never;
    for (const t of TYPES) {
      const def = CONFIG.zombies[t];
      const sk = compileSkeleton(def.height, def.girth);
      this.skel[t] = sk;
      const locals: Matrix4[] = [];
      for (let i = 0; i < N; i++) {
        const m = new Matrix4();
        m.makeScale(sk.size[i * 3], sk.size[i * 3 + 1], sk.size[i * 3 + 2]);
        m.setPosition(sk.offset[i * 3], sk.offset[i * 3 + 1], sk.offset[i * 3 + 2]);
        locals.push(m);
      }
      this.boxLocal[t] = locals;
      this.palettes[t] = def.palette.map((c) => new Color(c));
      this.eyeColor[t] = new Color(def.eyes);
    }
    for (let i = 0; i < N; i++) this.world.push(new Matrix4());
    for (let i = 0; i < LIVE; i++) {
      this.live.push({
        active: false, angles: makePose(), phase: 0, fx: 0, fz: 1, vx: 0, vz: 0, lastX: 0, lastZ: 0,
        speed: 0, accel: 0, turn: 0, idle: 0, look: 0, reach: 0.7,
        sig: gaitSigOf(i), jitter: 1, flinch: { fwd: 0, right: 0, t: 99, mag: 0, span: 1 }, type: 'walker',
      });
    }
    for (let j = 0; j < CORPSES; j++) {
      this.downed.push({ gen: -1, angles: makePose(), target: makePose(), fx: 0, fz: 1, sig: gaitSigOf(j), jitter: 1, settled: false, type: 'walker' });
    }
    this.zero.scale.setScalar(0);
    this.zero.updateMatrix();
    this.reset();
  }

  reset(): void {
    for (const l of this.live) l.active = false;
    for (const d of this.downed) { d.gen = -1; d.settled = false; }
    this.blockDark.fill(0);
    for (let b = 0; b < LIVE + CORPSES; b++) this.darken(b);
  }

  /**
   * Hits become flinches, near misses become smaller ones, and the kill event
   * hands the live pose to a corpse.
   *
   * A near miss must never step on a real hit: it is taken only once the hit's
   * own envelope has most of the way run out, and it plays at a third of the
   * size over a shorter window. A body being shot at twitches; a body being
   * struck is thrown.
   */
  consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      const hit = e.kind === 'hit' || e.kind === 'kill';
      if (!hit && e.kind !== 'near') continue;
      const l = this.live[e.id];
      if (!l || !l.active) continue;
      if (!hit && l.flinch.t < l.flinch.span * 0.7) continue; // a real one is still playing
      // WHERE IT CAME FROM, in the body frame — which is what `flinchPose`
      // wants, because a body jerks away from a threat rather than toward it.
      // Both events report a direction pointing AWAY from the threat (a hit
      // carries the damage's own travel, into the body; a near miss carries
      // ball → body), so both are negated. The body faces (fx, fz), and its
      // own right is (−fz, fx) under that yaw.
      const dx = -e.nx;
      const dz = e.ny;
      l.flinch.fwd = dx * l.fx + dz * l.fz;
      l.flinch.right = dx * -l.fz + dz * l.fx;
      l.flinch.t = 0;
      l.flinch.mag = hit ? 1 : 0.34;
      l.flinch.span = hit ? Math.max(0.2, sim.zombies[e.id].def.stagger + 0.1) : 0.34;
    }
  }

  update(sim: Sim, alpha: number, dt: number): void {
    this.time += dt;
    const { wx, wz } = this.stage;
    const kEase = 1 - Math.exp(-16 * dt);
    const kVel = 1 - Math.exp(-12 * dt);
    const kFace = 1 - Math.exp(-6 * dt);
    const kLook = 1 - Math.exp(-4 * dt);
    const kSlow = 1 - Math.exp(-5 * dt);
    const tick = sim.tick;
    const commitTicks = Math.round(CONFIG.breach.commitWindup * CONFIG.sim.hz);
    // where the player is, for the heads to watch
    const paddleX = wx(sim.paddle.px + (sim.paddle.x - sim.paddle.px) * alpha);
    const paddleZ = wz(CONFIG.paddle.y);

    // ── the living ──────────────────────────────────────────────────────
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      const l = this.live[z.id];
      if (!z.alive) {
        if (l.active) { l.active = false; this.darken(z.id); }
        continue;
      }
      const def = z.def;
      const x = wx(z.px + (z.x - z.px) * alpha);
      const zz = wz(z.py + (z.y - z.py) * alpha);
      if (!l.active) {
        l.active = true;
        l.type = z.type;
        l.lastX = x;
        l.lastZ = zz;
        l.vx = l.vz = 0;
        l.speed = def.speed;
        l.accel = 0;
        l.turn = 0;
        l.fx = 0;
        l.fz = 1;
        l.look = 0;
        l.reach = REACH_WALK;
        l.phase = l.sig.phase;
        l.idle = l.sig.phase * 3;
        l.jitter = 0.93 + 0.14 * ((z.id * 0.7548776662) % 1);
        l.flinch.t = 99;
        // it walks on already carrying its posture, not standing to attention
        this.pA.fill(0);
        posturePose(this.pA, POSTURES[z.type], l.sig, REACH_WALK);
        l.angles.set(this.pA);
        this.blockDark[z.id] = 0;
        this.paint(z.id, z.type, 1, 0, 0);
      }
      // velocity from the DRAWN motion, smoothed — the gait rides distance
      if (dt > 0) {
        l.vx += ((x - l.lastX) / dt - l.vx) * kVel;
        l.vz += ((zz - l.lastZ) / dt - l.vz) * kVel;
      }
      l.lastX = x;
      l.lastZ = zz;
      const speed = Math.hypot(l.vx, l.vz);
      l.accel += ((speed - l.speed) / Math.max(dt, 1e-4) - l.accel) * kSlow;
      l.speed += (speed - l.speed) * kSlow;

      // FACING. Mostly down the arena at the player, leaning into wherever it
      // is actually going — so a body that cuts sideways turns to do it.
      const lean = Math.min(1, speed / (def.speed * 0.8)) * 0.9;
      let tx = 0;
      let tz = 1;
      if (speed > 1e-4) { tx += (l.vx / speed) * lean; tz += (l.vz / speed) * lean; }
      const tl = Math.hypot(tx, tz) || 1;
      const pfx = l.fx;
      l.fx += (tx / tl - l.fx) * kFace;
      l.fz += (tz / tl - l.fz) * kFace;
      const fl = Math.hypot(l.fx, l.fz) || 1;
      l.fx /= fl;
      l.fz /= fl;
      if (dt > 0) l.turn += (((l.fx - pfx) / dt) * 1.4 - l.turn) * kSlow;
      // its own right, and how its travel splits fore/aft vs sideways
      const rx = -l.fz;
      const rz = l.fx;
      let fwdFrac = 0;
      let latFrac = 0;
      if (speed > 1e-4) {
        fwdFrac = (l.vx * l.fx + l.vz * l.fz) / speed;
        latFrac = (l.vx * rx + l.vz * rz) / speed;
      }

      const sk = this.skel[z.type];
      const po = POSTURES[z.type];
      const moving = smooth(Math.min(1, speed / (def.speed * 0.3)));
      const swingN = Math.min(1.15, speed / def.speed);
      l.phase += (speed * dt * Math.PI * 2) / (STRIDE_WALK * l.sig.stride * sk.scale);
      l.idle += dt;

      const bob = gaitPose(this.pA, {
        phase: l.phase, swing: SWING_MAX * 0.82 * swingN, swingN, fwdFrac, latFrac,
        kneeBase: po.kneeBase, thighBias: po.thighBias, lean: po.lean, limp: l.sig.limp,
      });
      const ride = idlePose(this.pB, l.idle, l.sig.breakOff, po.kneeBase);
      const t = this.pA;
      for (let k = 0; k < t.length; k++) t[k] = this.pB[k] + (t[k] - this.pB[k]) * moving;

      // the undead carriage, the commit, the hit — overlays, in that order
      const stunned = z.staggerUntil > tick;
      const committed = z.commitAt >= 0;
      const coil = committed ? 1 - smooth((tick - z.commitAt) / commitTicks) : 0;
      const lunge = committed ? smooth((tick - z.commitAt - commitTicks) / (commitTicks * 1.6)) : 0;
      // THE ARMS COME UP WHEN IT MEANS IT. A zombie milling in the crowd
      // lets them hang and shuffles; one that has picked you out reaches. The
      // classic silhouette is worth more as something a body ARRIVES at than
      // as a pose it holds all the time, so this is eased rather than switched
      // and the transition is the tell — you can see one decide.
      const holding = !z.pressing && z.holdUntil >= 0;
      const want = committed ? REACH_COMMIT : z.pressing ? REACH_PRESS : holding ? REACH_HOLD : REACH_WALK;
      l.reach += (want - l.reach) * (1 - Math.exp(-1.6 * dt));
      const press = z.pressing && !committed ? 1 : 0;
      posturePose(t, po, l.sig, l.reach * (1 - coil * 0.75));
      if (press) addLean(t, 0.1);
      armDrift(t, l.sig, l.idle, l.phase, po.forearmPlay);
      armLag(t, l.turn, Math.max(-2, Math.min(2, l.accel)) / def.speed * 0.25);
      coilPose(t, coil);
      lungePose(t, lunge);

      // THE HEAD WATCHES YOU. Yaw toward the paddle relative to the body's
      // own facing, clamped and eased — a body that never turns its head is
      // the tell that nothing behind the eyes is running.
      const dxp = paddleX - x;
      const dzp = paddleZ - zz;
      const wantLook = Math.atan2(dxp * rx + dzp * rz, dxp * l.fx + dzp * l.fz);
      // …and it locks on at the same time. A body still in the crowd only
      // half-tracks you; the idle's own scan is doing most of its head motion.
      const focus = stunned ? 0 : holding ? 0.45 : 1;
      const target = Math.max(-LOOK_MAX, Math.min(LOOK_MAX, wantLook)) * focus;
      l.look += (target - l.look) * kLook;
      // the posture already holds the head level against the fold; this is
      // only the gaze, tipped a little down at a paddle below it
      lookPose(t, l.look, -0.12 * (1 - coil));

      l.flinch.t += dt;
      const fk = flinchEnv(l.flinch.t / l.flinch.span) * l.flinch.mag;
      flinchPose(t, l.flinch.fwd, l.flinch.right, fk);

      const a = l.angles;
      for (let k = 0; k < a.length; k++) a[k] += (t[k] - a[k]) * kEase;

      // root: on the floor, facing (fx, fz), bobbing with the stride, shaking
      // while stunned, coiling down as it commits
      const s = sk.scale * l.jitter;
      const shake = stunned ? Math.sin(this.time * 70) * 0.03 * fk : 0;
      const yaw = Math.atan2(-l.fx, -l.fz);
      this.qYaw.setFromAxisAngle(this.axis.set(0, 1, 0), yaw);
      this.v.set(x + shake, ROOT_HEIGHT * s + (bob * moving - coil * 0.13) * s, zz);
      this.vScale.setScalar(l.jitter);
      this.mRoot.compose(this.v, this.qYaw, this.vScale);
      this.compose(sk, a, this.mRoot, ride * (1 - moving), 0);
      this.write(z.id, z.type);

      // tint: a hurt brute darkens, a committed body reddens, a stagger flashes
      const hurt = def.hp > 1 ? 0.55 + 0.45 * (z.hp / def.hp) : 1;
      this.paint(z.id, z.type, hurt, committed ? 0.3 : 0, stunned ? fk * 0.85 : 0);
    }

    // ── the fallen ──────────────────────────────────────────────────────
    for (let j = 0; j < sim.corpses.length; j++) {
      const c = sim.corpses[j];
      const d = this.downed[j];
      const block = LIVE + j;
      if (!c.used) {
        if (d.gen !== -1) { d.gen = -1; this.darken(block); }
        continue;
      }
      if (d.gen !== c.gen) {
        // a body just dropped here: carry the live pose and facing across
        d.gen = c.gen;
        d.type = c.type;
        d.settled = false;
        d.sig = gaitSigOf(c.id * 7 + c.gen * 13 + j);
        const src = this.live[c.id];
        if (src && src.type === c.type) {
          d.angles.set(src.angles);
          d.fx = src.fx;
          d.fz = src.fz;
          d.jitter = src.jitter;
        } else {
          d.angles.fill(0);
          posturePose(d.angles, POSTURES[c.type], d.sig, REACH_WALK);
          d.fx = 0;
          d.fz = 1;
          d.jitter = 1;
        }
        corpsePose(d.target, d.sig);
        // WHICH WAY IT LANDED DECIDES WHICH WAY LIMP IS. The sprawl is authored
        // in the body's own frame, where +X swings a limb forward. Once the fall
        // lays the body flat that same rotation points the limb at the sky if it
        // went over backwards and into the FLOOR if it went down on its face —
        // which is why buried corpses were intermittent rather than constant.
        // Mirror the sprawl for a face-down landing so limbs always splay away
        // from the ground. Same dot product the flinch uses for "forward".
        // WHICH WAY IT LANDED DECIDES WHICH WAY LIMP IS. Same dot product the
        // flinch uses for "forward": positive means it went down on its face.
        flattenCorpse(d.target, c.dx * d.fx - c.dy * d.fz > 0 ? -1 : 1);
        this.blockDark[block] = 0;
        this.paint(block, c.type, 0.85, 0, 0, true);
      }
      if (d.settled) continue;
      const age = (tick - c.tick) * sim.dt + alpha * sim.dt;
      const u = Math.min(1, age / FALL_SECONDS);
      const e = u * u * (3 - 2 * u);
      const kFall = 1 - Math.exp(-9 * dt);
      const a = d.angles;
      for (let k = 0; k < a.length; k++) a[k] += (d.target[k] - a[k]) * kFall;

      const sk = this.skel[c.type];
      const s = sk.scale * d.jitter;
      // fall direction in world; the body rotates about the floor axis
      // perpendicular to it, pivoting at the feet, and slides a little
      let dx = c.dx;
      let dz = -c.dy;
      const dl = Math.hypot(dx, dz);
      if (dl < 1e-4) { dx = 0; dz = 1; } else { dx /= dl; dz /= dl; }
      // IT FALLS BACKWARDS, AWAY FROM THE BLOW — so it turns as it goes and
      // always lands on its BACK. Before, the body kept its walking facing and
      // tipped about whatever axis the impact chose, so a hit from the side
      // laid it on its SHOULDER; the sprawl's sideways splay then pointed an
      // arm straight down and the body was buried to the elbow. Landing on its
      // back puts that splay in the ground plane every time, whichever way it
      // was walking. The direction of the blow is still what the corpse shows.
      const yaw = Math.atan2(dx, dz);
      this.qYaw.setFromAxisAngle(this.axis.set(0, 1, 0), yaw);
      this.qFall.setFromAxisAngle(this.axis.set(dz, 0, -dx), (Math.PI / 2) * 0.96 * e);
      // the slide, clamped so a body killed near the ceiling never ends up
      // lying outside the arena it died in
      const cy = Math.min(c.y + dz * -0.35 * e, CONFIG.arena.h - 0.35);
      this.v.set(wx(c.x) + dx * 0.35 * e, 0, wz(cy));
      this.mFall.compose(this.v, this.qFall, this.vScale.setScalar(1));
      this.v.set(0, ROOT_HEIGHT * s + 0.12 * s * e, 0);
      this.vScale.setScalar(d.jitter);
      this.mRoot.compose(this.v, this.qYaw, this.vScale);
      this.mRoot.premultiply(this.mFall);
      this.compose(sk, a, this.mRoot, 0, 0);
      this.write(block, c.type, this.groundLift(c.type));
      if (age > SETTLE_SECONDS) d.settled = true;
    }

    this.boxes.instanceMatrix.needsUpdate = true;
    this.eyes.instanceMatrix.needsUpdate = true;
    if (this.boxes.instanceColor) this.boxes.instanceColor.needsUpdate = true;
    if (this.eyes.instanceColor) this.eyes.instanceColor.needsUpdate = true;
  }

  /** FK: bone-local = T(pivot + root ride) · R(base · euler); world = parent · local. */
  private compose(sk: Skeleton, a: Pose, root: Matrix4, swayX: number, bobY: number): void {
    for (let i = 0; i < N; i++) {
      this.q.setFromEuler(this.euler.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2], 'YXZ'));
      if (sk.hasRot[i]) {
        this.qBase.set(sk.rot[i * 4], sk.rot[i * 4 + 1], sk.rot[i * 4 + 2], sk.rot[i * 4 + 3]);
        this.q.premultiply(this.qBase);
      }
      const p = sk.parent[i];
      this.v.set(
        sk.pivot[i * 3] + (p < 0 ? swayX * sk.scale : 0),
        sk.pivot[i * 3 + 1] + (p < 0 ? bobY : 0),
        sk.pivot[i * 3 + 2],
      );
      this.mLocal.compose(this.v, this.q, this.vScale.set(1, 1, 1));
      this.world[i].multiplyMatrices(p < 0 ? root : this.world[p], this.mLocal);
    }
  }

  /**
   * The lowest point any of this body's boxes reaches, as a positive amount to
   * lift by — 0 if nothing is under the floor.
   *
   * The floor is world y = 0 and NOTHING in the pose path knows that.
   * `corpsePose` is authored in the body's own frame, so once the fall tips the
   * body ~86° onto its side, every X rotation in it (the feet at −0.4, the
   * forearms, the fingers) points partly STRAIGHT DOWN, and how much depends on
   * the angle between the body's facing and the direction it fell — which is
   * why a buried corpse was intermittent rather than constant. Measured over a
   * whole board: every settled corpse had geometry under the floor, a walker by
   * up to 0.59 and a brute by 0.82 — about 40 % of its height.
   */
  private groundLift(type: ZombieType): number {
    const locals = this.boxLocal[type];
    let min = Infinity;
    for (let i = 0; i < N; i++) {
      this.mDraw.multiplyMatrices(this.world[i], locals[i]);
      const e = this.mDraw.elements;
      // the geometry is a unit cube, so the box's half-extent along world Y is
      // half the summed |y| of its three already-scaled basis columns
      const half = 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
      const lo = e[13] - half;
      if (lo < min) min = lo;
    }
    return min < 0 ? -min : 0;
  }

  /** Write a block's boxes and eyes from the composed world matrices, raised by
   *  `lift` so the body rests ON the floor rather than through it. The lift is
   *  rigid: the sprawl keeps the shape it was authored with. */
  private write(block: number, type: ZombieType, lift = 0): void {
    const locals = this.boxLocal[type];
    const sk = this.skel[type];
    let eye = 0;
    for (let i = 0; i < N; i++) {
      this.mDraw.multiplyMatrices(this.world[i], locals[i]);
      if (lift !== 0) this.mDraw.elements[13] += lift;
      if (sk.slot[i] === -2) {
        this.eyes.setMatrixAt(block * 2 + eye++, this.mDraw);
        this.boxes.setMatrixAt(block * N + i, this.zero.matrix);
      } else {
        this.boxes.setMatrixAt(block * N + i, this.mDraw);
      }
    }
  }

  /** Colour a block: the type's rot palette, a darkening (hurt / corpse),
   *  a reddening (a body that has committed) and a flash (the stagger). */
  private paint(block: number, type: ZombieType, dark: number, redden: number, flash: number, corpse = false): void {
    const sk = this.skel[type];
    const pal = this.palettes[type];
    for (let i = 0; i < N; i++) {
      const slot = sk.slot[i];
      if (slot === -2) continue;
      if (slot === -1) this.color.set(sk.fixed[i]);
      else this.color.copy(pal[slot] ?? pal[0]);
      if (corpse) this.color.lerp(this.corpseTint, 0.35);
      this.color.multiplyScalar(dark);
      if (redden > 0) this.color.lerp(this.red, redden);
      if (flash > 0) this.color.lerp(this.white, flash);
      this.boxes.setColorAt(block * N + i, this.color);
    }
    this.color.copy(this.eyeColor[type]);
    if (corpse) this.color.multiplyScalar(0.25);
    this.eyes.setColorAt(block * 2, this.color);
    this.eyes.setColorAt(block * 2 + 1, this.color);
  }

  private darken(block: number): void {
    if (this.blockDark[block]) return;
    this.blockDark[block] = 1;
    for (let i = 0; i < N; i++) this.boxes.setMatrixAt(block * N + i, this.zero.matrix);
    this.eyes.setMatrixAt(block * 2, this.zero.matrix);
    this.eyes.setMatrixAt(block * 2 + 1, this.zero.matrix);
    this.boxes.instanceMatrix.needsUpdate = true;
    this.eyes.instanceMatrix.needsUpdate = true;
  }
}

const smooth = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
