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

import { approach, lerp, smoothstep } from '../math.ts';
import {
  BoxGeometry, Color, Euler, type InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Quaternion, Vector3,
} from 'three';
import { CONFIG, type SceneDef, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { instanced } from './instanced.ts';
import type { Stage } from './stage.ts';
import { BONE_COUNT, ROOT_HEIGHT, compileSkeleton, type Skeleton } from './body.ts';
import { type LightAttributes, glowAttribute, lampAttribute, makeCelMaterial } from './cel.ts';
import { type Glow, type Lamp, type SceneLight, glowAt, lampAt } from './set/light.ts';
import type { SkyState } from './sky.ts';
import {
  POSTURES, STRIDE_WALK, SWING_MAX, addLean, armDrift, armLag, coilPose, corpsePose, flattenCorpse, flinchEnv,
  flinchPose, gaitPose, gaitSigOf, idlePose, lookPose, lungePose, makePose, posturePose,
  type GaitSig, type Pose,
} from './gait.ts';

// A live body's instance block IS its sim slot, and a corpse's is its corpse
// slot, so both of these have to be the sim's own pool sizes — not numbers
// that happen to match today.
const LIVE = CONFIG.pools.zombies;
const CORPSES = CONFIG.pools.corpses;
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
  /** how far off its back it came to rest — its sprawl's, signed per body */
  roll: number;
  settled: boolean;
  /** sunk all the way to the floor's colour; nothing more to write */
  faded: boolean;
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
  /** the grey a body goes the moment it dies … */
  private readonly corpseTint = new Color(CONFIG.render.colors.corpse);
  /** …and the ground it then sinks into, which is the scene's own road */
  private readonly groundTint = new Color(CONFIG.render.colors.corpse);
  /** the type palettes as the CURRENT scene lights them (see `show`) */
  private readonly pA = makePose();
  private readonly pB = makePose();
  private readonly zero = new Object3D();
  private readonly palettes: Record<ZombieType, Color[]>;
  private readonly eyeColor: Record<ZombieType, Color>;
  /** each block's own take on its palette — a little lighter or darker, a
   *  little warmer or cooler — so a crowd is not clones. Set when a body
   *  walks on, carried to its corpse. */
  private readonly tone = new Float32Array(LIVE + CORPSES).fill(1);
  private readonly warm = new Float32Array(LIVE + CORPSES);
  /** the lamp light on each bone, and where it comes from — see `cel.ts`;
   *  written for every body, every frame */
  private readonly lampAttr: LightAttributes;
  private readonly lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  /** …and the balls' light, in their own colour (`render/ball.ts`) */
  private readonly glowAttr: LightAttributes;
  private readonly glow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  /** the hour the palettes were last lit for, so a still sky costs nothing */
  private litTint = -1;
  private litGain = -1;
  private time = 0;

  constructor(private readonly stage: Stage) {
    const cap = (LIVE + CORPSES) * N;
    const geo = new BoxGeometry(1, 1, 1);
    this.lampAttr = lampAttribute(geo, cap);
    this.glowAttr = glowAttribute(geo, cap);
    this.boxes = instanced(stage.scene, geo, makeCelMaterial(), cap);
    // The horde casts and catches the key's shadow — one InstancedMesh, so
    // one extra draw in the depth pass for every body and every corpse.
    this.boxes.castShadow = this.boxes.receiveShadow = true;
    // the shot harness measures corpses off this mesh's raw matrices and has
    // to find it among every other InstancedMesh in the scene by name — the
    // set's prop mesh is the same geometry and material
    this.boxes.name = 'bodies';
    this.eyes = instanced(stage.scene, new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), (LIVE + CORPSES) * 2);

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
      this.downed.push({ gen: -1, angles: makePose(), target: makePose(), fx: 0, fz: 1, sig: gaitSigOf(j), jitter: 1, roll: 0, settled: false, faded: false, type: 'walker' });
    }
    this.zero.scale.setScalar(0);
    this.zero.updateMatrix();
    this.reset();
  }

  /** Stand the horde in a new place: the road is what a corpse sinks into. */
  show(scene: SceneDef): void {
    this.groundTint.set(scene.ground.road);
  }

  /**
   * Light the horde for the hour. The rot palettes in `CONFIG.zombies` are
   * the horde's identity and never change; a sky's `bodies` row is the light
   * they are standing in. One row per hour rather than a palette per hour —
   * a walker has to be the same walker whenever it is walking.
   *
   * Live bodies are painted every frame and pick this up on the next one;
   * corpses are painted when they land and as they fade, and lie in whatever
   * light they landed in after that — which is the road's, and the road is
   * lit live.
   */
  private light(sky: SkyState): void {
    if (sky.bodyTint === this.litTint && sky.bodyGain === this.litGain) return;
    this.litTint = sky.bodyTint;
    this.litGain = sky.bodyGain;
    // normalise the light so `gain` is the only brightness dial — three works
    // in linear here, which is where a light × albedo multiply belongs
    const c = this.color.set(sky.bodyTint);
    const k = sky.bodyGain / Math.max(1e-4, (c.r + c.g + c.b) / 3);
    for (const t of TYPES) {
      const src = CONFIG.zombies[t].palette;
      const pal = this.palettes[t];
      for (let i = 0; i < pal.length; i++) pal[i].set(src[i]).multiply(c).multiplyScalar(k);
    }
  }

  /** how much lamp light a body at sim (x, y) stands in, onto all its bones */
  private lampOn(block: number, light: SceneLight, x: number, y: number): void {
    lampAt(light.casters, x, y, this.lamp);
    const k = this.lamp.steady * light.steady + this.lamp.flicker * light.flicker;
    const arr = this.lampAttr.light.array as Float32Array;
    const ld = this.lampAttr.dir.array as Float32Array;
    // and the balls': a body a ball passes lights up in the ball's colour,
    // on the side the ball is — its middle is what the direction is taken to
    glowAt(light.glows, x, y, 0.7, this.glow);
    const g = this.glowAttr.light.array as Float32Array;
    const gd = this.glowAttr.dir.array as Float32Array;
    for (let i = 0; i < N; i++) {
      const j = (block * N + i) * 3;
      arr[block * N + i] = k;
      // sim axes to world: x is x, up is up, up the lane is −z
      ld[j] = this.lamp.dx; ld[j + 1] = this.lamp.dh; ld[j + 2] = -this.lamp.dy;
      g[j] = this.glow.r; g[j + 1] = this.glow.g; g[j + 2] = this.glow.b;
      gd[j] = this.glow.dx; gd[j + 1] = this.glow.dh; gd[j + 2] = -this.glow.dy;
    }
  }

  reset(): void {
    for (const l of this.live) l.active = false;
    for (const d of this.downed) { d.gen = -1; d.settled = false; d.faded = false; }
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

  update(sim: Sim, alpha: number, dt: number, light: SceneLight): void {
    this.time += dt;
    this.light(light.sky);
    const { wx, wz } = this.stage;
    const kEase = approach(16, dt);
    const kVel = approach(12, dt);
    const kFace = approach(6, dt);
    const kLook = approach(4, dt);
    const kSlow = approach(5, dt);
    const tick = sim.tick;
    const commitTicks = Math.round(CONFIG.breach.commitWindup * CONFIG.sim.hz);
    // where the player is, for the heads to watch
    const paddleX = wx(lerp(sim.paddle.px, sim.paddle.x, alpha));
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
      const x = wx(lerp(z.px, z.x, alpha));
      const zz = wz(lerp(z.py, z.y, alpha));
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
        this.tone[z.id] = 0.86 + 0.28 * ((z.id * 0.3819660113 + 0.21) % 1);
        this.warm[z.id] = ((z.id * 0.6180339887 + 0.5) % 1 - 0.5) * 0.14;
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
      const moving = smoothstep(Math.min(1, speed / (def.speed * 0.3)));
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
      const coil = committed ? 1 - smoothstep((tick - z.commitAt) / commitTicks) : 0;
      const lunge = committed ? smoothstep((tick - z.commitAt - commitTicks) / (commitTicks * 1.6)) : 0;
      // THE ARMS COME UP WHEN IT MEANS IT. A zombie milling in the crowd
      // lets them hang and shuffles; one that has picked you out reaches. The
      // classic silhouette is worth more as something a body ARRIVES at than
      // as a pose it holds all the time, so this is eased rather than switched
      // and the transition is the tell — you can see one decide.
      const holding = !z.pressing && z.holdUntil >= 0;
      const want = committed ? REACH_COMMIT : z.pressing ? REACH_PRESS : holding ? REACH_HOLD : REACH_WALK;
      l.reach += (want - l.reach) * approach(1.6, dt);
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
      this.lampOn(z.id, light, lerp(z.px, z.x, alpha), lerp(z.py, z.y, alpha));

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
      this.lampOn(block, light, c.x, c.y);
      if (d.gen !== c.gen) {
        // a body just dropped here: carry the live pose and facing across
        d.gen = c.gen;
        d.type = c.type;
        d.settled = false;
        d.faded = false;
        d.sig = gaitSigOf(c.id * 7 + c.gen * 13 + j);
        const src = this.live[c.id];
        if (src && src.type === c.type) {
          d.angles.set(src.angles);
          d.fx = src.fx;
          d.fz = src.fz;
          d.jitter = src.jitter;
          this.tone[block] = this.tone[c.id];
          this.warm[block] = this.warm[c.id];
        } else {
          d.angles.fill(0);
          posturePose(d.angles, POSTURES[c.type], d.sig, REACH_WALK);
          d.fx = 0;
          d.fz = 1;
          d.jitter = 1;
        }
        d.roll = corpsePose(d.target, d.sig);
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
      if (d.settled) {
        // The evidence stays but stops shouting: over `corpseFade` seconds a
        // settled body sinks toward the floor's colour and its eyes go out,
        // then it is left alone. A cleared board used to be a field of bodies
        // as bright as the living, competing with the ball.
        if (d.faded) continue;
        const k = Math.min(1, ((tick - c.tick) * sim.dt - SETTLE_SECONDS) / CONFIG.render.corpseFade);
        this.paint(block, c.type, 0.85, 0, 0, true, k);
        if (k >= 1) d.faded = true;
        continue;
      }
      const age = (tick - c.tick) * sim.dt + alpha * sim.dt;
      const u = Math.min(1, age / FALL_SECONDS);
      const e = smoothstep(u);
      const kFall = approach(9, dt);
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
      // …and then it rolls off its back, by however much its sprawl can
      // afford (`SPRAWLS`). Once the body is flat its long axis IS the
      // direction it fell, so that is the axis to roll about. `groundLift`
      // catches whatever this puts near the road, and `npm run shots`
      // fails the board if a limb goes through it.
      if (d.roll !== 0) {
        this.q.setFromAxisAngle(this.axis.set(dx, 0, dz), d.roll * e);
        this.qFall.premultiply(this.q);
      }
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
    this.lampAttr.light.needsUpdate = this.lampAttr.dir.needsUpdate = true;
    this.glowAttr.light.needsUpdate = this.glowAttr.dir.needsUpdate = true;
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
   *  a reddening (a body that has committed), a flash (the stagger), and for
   *  a corpse how far it has sunk toward the floor. */
  private paint(block: number, type: ZombieType, dark: number, redden: number, flash: number, corpse = false, fade = 0): void {
    const sk = this.skel[type];
    const pal = this.palettes[type];
    for (let i = 0; i < N; i++) {
      const slot = sk.slot[i];
      if (slot === -2) continue;
      if (slot === -1) this.color.set(sk.fixed[i]);
      else {
        this.color.copy(pal[slot] ?? pal[0]).multiplyScalar(this.tone[block]);
        this.color.r *= 1 + this.warm[block];
        this.color.b *= 1 - this.warm[block];
      }
      if (corpse) this.color.lerp(this.corpseTint, 0.35);
      this.color.multiplyScalar(dark);
      if (fade > 0) this.color.lerp(this.groundTint, fade * 0.62);
      if (redden > 0) this.color.lerp(this.red, redden);
      if (flash > 0) this.color.lerp(this.white, flash);
      this.boxes.setColorAt(block * N + i, this.color);
    }
    this.color.copy(this.eyeColor[type]);
    if (corpse) this.color.multiplyScalar(0.25 * (1 - fade));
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
