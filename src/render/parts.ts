// Dismemberment's pool (`render.dismember`): a part is a chain of the body's boxes
// (`PARTS`) that flies with the blow, bounces once, eases flat and fades and sinks
// like a corpse — instances in the horde's own two meshes, so no draw calls. A
// ring, the oldest reused; every roll comes from `BreakSig`, so a seed breaks the same way.

import { Color, Matrix4, Quaternion, Vector3, type InstancedBufferAttribute, type InstancedMesh } from 'three';
import { CONFIG } from '../config.ts';
import { smoothstep } from '../math.ts';
import { LIT_GLOW, LIT_N, PART_BONES_MAX, type PartDef, type Skeleton } from './body.ts';
import type { BreakSig } from './gait.ts';
import type { LightAttributes } from './cel.ts';
import type { WeldAttributes } from './shapebox.ts';
import { type Glow, type Lamp, type SceneLight, glowAt, lampAt } from './set/light.ts';
import { f32 } from './instanced.ts';

const D = CONFIG.render.dismember;
const POOL = D.pool;
const K = PART_BONES_MAX;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
// inside the ball's walls and short of the murk: onto the apron, never a facade
const X_MAX = W / 2 - 0.15;
const Z_MIN = -H / 2 - 2.5;
const Z_MAX = H / 2 - 0.25;
/** seconds a landed part lies before it starts sinking (the corpse's beat) */
const FADE_DELAY = 1.7;
const DOWN = new Vector3(0, -1, 0);

const enum Phase { Fly, Settle, Rest, Sink }
/** how far a resting part sinks: less than a corpse */
const SINK_DEPTH = 0.3;

interface Slot {
  active: boolean;
  phase: Phase;
  bones: number;
  /** per used bone: its box in the flight frame, captured at detach */
  rel: Matrix4[];
  isEye: Uint8Array;
  pos: Vector3;
  vel: Vector3;
  quat: Quaternion;
  axis: Vector3;
  rate: number;
  bounced: boolean;
  settleFrom: Quaternion;
  settleTo: Quaternion;
  settleT: number;
  t: number;
  restT: number;
  faded: boolean;
  /** how the chain lies, derived from `rel` at spawn: its clearly short local axis
   *  and its clearly long one (0/1/2, −1 none); see `flatten` */
  thin: number;
  long: number;
  colors: Float32Array;
  eye: Color;
  eyeOut: boolean;
}

export class Parts {
  private readonly slots: Slot[] = [];
  private head = 0;

  // scratch: the flight path allocates nothing
  private readonly mFrame = new Matrix4();
  private readonly mDraw = new Matrix4();
  private readonly q = new Quaternion();
  private readonly v = new Vector3();
  private readonly vFrom = new Vector3();
  private readonly scaleTmp = new Vector3();
  private readonly color = new Color();
  private readonly lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  private readonly glow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  private readonly groundTint = new Color(CONFIG.render.colors.corpse);

  constructor(
    private readonly boxes: InstancedMesh,
    private readonly eyes: InstancedMesh,
    /** the pool's first box and eye instance: the front of the mesh, always drawn */
    private readonly box0: number,
    private readonly eye0: number,
    private readonly lampAttr: LightAttributes,
    private readonly glowAttr: LightAttributes,
    private readonly shapeAttr: InstancedBufferAttribute,
    private readonly weldAttr: WeldAttributes,
    private readonly zero: Matrix4,
    private readonly markShape: () => void,
  ) {
    for (let s = 0; s < POOL; s++) {
      const rel: Matrix4[] = [];
      for (let k = 0; k < K; k++) rel.push(new Matrix4());
      this.slots.push({
        active: false, phase: Phase.Fly, bones: 0, rel, isEye: new Uint8Array(K),
        pos: new Vector3(), vel: new Vector3(), quat: new Quaternion(),
        axis: new Vector3(0, 1, 0), rate: 0, bounced: false,
        settleFrom: new Quaternion(), settleTo: new Quaternion(), settleT: 0,
        t: 0, restT: 0, faded: false, thin: -1, long: -1,
        colors: new Float32Array(K * 3), eye: new Color(), eyeOut: true,
      });
    }
    this.reset();
  }

  reset(): void {
    for (let s = 0; s < POOL; s++) { this.slots[s].active = false; this.dark(s); }
    this.head = 0;
  }

  /**
   * detach a chain where `world` draws it this frame, so it appears where the masked
   * bone was; `lift` is applied at write
   */
  spawn(
    def: PartDef, sk: Skeleton, locals: Matrix4[], world: Matrix4[], lift: number,
    srcBase: number, eye: Color | null,
    dirX: number, dirZ: number, speed: number, sig: BreakSig,
  ): void {
    const i = this.head;
    this.head = (this.head + 1) % POOL;
    const s = this.slots[i];
    this.dark(i);

    // the flight frame: the chain root at unit scale, every scale kept inside `rel`,
    // taken unlifted and then raised by the lift
    world[def.root].decompose(s.pos, s.quat, this.scaleTmp);
    this.mFrame.compose(s.pos, s.quat, this.v.set(1, 1, 1));
    this.mFrame.invert();
    const srcColors = f32(this.boxes.instanceColor!);
    const shapes = f32(this.shapeAttr);
    // the chain flies as it was posed, so its elbow keeps the weld it had
    const up = f32(this.weldAttr.up);
    const down = f32(this.weldAttr.down);
    s.bones = def.bones.length;
    for (let k = 0; k < s.bones; k++) {
      const b = def.bones[k];
      s.rel[k].multiplyMatrices(world[b], locals[b]);
      s.rel[k].premultiply(this.mFrame);
      s.isEye[k] = sk.slot[b] <= -2 ? 1 : 0;
      const src = (srcBase + b) * 3;
      s.colors[k * 3] = srcColors[src];
      s.colors[k * 3 + 1] = srcColors[src + 1];
      s.colors[k * 3 + 2] = srcColors[src + 2];
      const from = (srcBase + b) * 4;
      const to = (this.box0 + i * K + k) * 4;
      for (let c = 0; c < 4; c++) {
        shapes[to + c] = shapes[from + c];
        up[to + c] = up[from + c];
        down[to + c] = down[from + c];
      }
    }
    this.markShape();
    s.pos.y += lift;
    this.lie(s);

    // the throw: with the blow, tossed up, tumbling about an axis across it
    const dl = Math.hypot(dirX, dirZ);
    const dx = dl > 1e-4 ? dirX / dl : 0;
    const dz = dl > 1e-4 ? dirZ / dl : -1;
    s.vel.set(dx * speed, D.up + D.upVary * (sig.toss * 2 - 1), dz * speed);
    s.axis.set(-dz, (sig.spin * 2 - 1) * 0.5, dx).normalize();
    s.rate = D.spin * (0.6 + 0.8 * sig.toss) * (sig.spin < 0.5 ? -1 : 1);
    s.bounced = false;
    s.phase = Phase.Fly;
    s.settleT = 0;
    s.t = 0;
    s.restT = 0;
    s.faded = false;
    s.eyeOut = eye === null;
    if (eye) {
      s.eye.copy(eye);
      this.light(i, 1);
    }
    s.active = true;
    this.write(i);
    // wear the copied colours now, or the slot's stale ones show until the first repaint
    this.paint(i, s, 0);
  }

  update(dt: number, light: SceneLight): void {
    for (let i = 0; i < POOL; i++) {
      const s = this.slots[i];
      if (!s.active || s.faded) continue;
      s.t += dt;

      if (s.phase === Phase.Fly) {
        s.vel.y -= D.gravity * dt;
        s.pos.addScaledVector(s.vel, dt);
        this.q.setFromAxisAngle(s.axis, s.rate * dt);
        s.quat.premultiply(this.q).normalize();
        if (s.pos.x > X_MAX) { s.pos.x = X_MAX; s.vel.x *= -0.4; }
        else if (s.pos.x < -X_MAX) { s.pos.x = -X_MAX; s.vel.x *= -0.4; }
        if (s.pos.z > Z_MAX) { s.pos.z = Z_MAX; s.vel.z *= -0.4; }
        else if (s.pos.z < Z_MIN) { s.pos.z = Z_MIN; s.vel.z *= -0.4; }
        const lo = this.lowest(s);
        if (lo < 0 && s.vel.y < 0) {
          if (!s.bounced && s.vel.y < -1.4) {
            s.pos.y -= lo;
            s.vel.y *= -D.bounce;
            s.vel.x *= 0.6;
            s.vel.z *= 0.6;
            s.rate *= 0.5;
            s.bounced = true;
          } else {
            s.settleFrom.copy(s.quat);
            this.flatten(s);
            s.vel.set(0, 0, 0);
            s.rate = 0;
            s.settleT = 0;
            s.phase = Phase.Settle;
          }
        }
        this.write(i);
        this.lampOn(i, s, light);
      } else if (s.phase === Phase.Settle) {
        s.settleT += dt / D.settle;
        const e = smoothstep(Math.min(1, s.settleT));
        s.quat.slerpQuaternions(s.settleFrom, s.settleTo, e);
        s.pos.y -= this.lowest(s);
        this.write(i);
        if (s.settleT >= 1) {
          s.phase = Phase.Rest;
          this.lampOn(i, s, light);
        }
      } else if (s.phase === Phase.Rest) {
        s.restT += dt;
        const k = Math.min(1, (s.restT - FADE_DELAY) / CONFIG.render.corpseFade);
        if (k > 0) {
          this.paint(i, s, k);
          if (k >= 1) { s.phase = Phase.Sink; s.settleT = 0; }
        }
      } else {
        s.settleT += dt / CONFIG.render.corpseSink;
        const u = Math.min(1, s.settleT);
        s.pos.y -= (SINK_DEPTH * 2 * u * dt) / CONFIG.render.corpseSink;
        this.write(i);
        if (u >= 1) { s.faded = true; s.active = false; this.dark(i); }
      }

      // a thrown head's eyes go out on their own clock
      if (!s.eyeOut) {
        const e = Math.max(0, 1 - s.t / D.eyeFade);
        this.light(i, e);
        if (e <= 0) s.eyeOut = true;
      }
    }
  }

  private lowest(s: Slot): number {
    this.mFrame.compose(s.pos, s.quat, this.v.set(1, 1, 1));
    let min = Infinity;
    for (let k = 0; k < s.bones; k++) {
      if (s.isEye[k]) continue;
      this.mDraw.multiplyMatrices(this.mFrame, s.rel[k]);
      const e = this.mDraw.elements;
      const half = 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
      const lo = e[13] - half;
      if (lo < min) min = lo;
    }
    return min;
  }

  /** how far the chain reaches along each local axis: its length, its thickness */
  private lie(s: Slot): void {
    let lo0 = Infinity, lo1 = Infinity, lo2 = Infinity;
    let hi0 = -Infinity, hi1 = -Infinity, hi2 = -Infinity;
    for (let k = 0; k < s.bones; k++) {
      if (s.isEye[k]) continue;
      const e = s.rel[k].elements;
      const hx = 0.5 * (Math.abs(e[0]) + Math.abs(e[4]) + Math.abs(e[8]));
      const hy = 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
      const hz = 0.5 * (Math.abs(e[2]) + Math.abs(e[6]) + Math.abs(e[10]));
      lo0 = Math.min(lo0, e[12] - hx); hi0 = Math.max(hi0, e[12] + hx);
      lo1 = Math.min(lo1, e[13] - hy); hi1 = Math.max(hi1, e[13] + hy);
      lo2 = Math.min(lo2, e[14] - hz); hi2 = Math.max(hi2, e[14] + hz);
    }
    const d0 = hi0 - lo0, d1 = hi1 - lo1, d2 = hi2 - lo2;
    const max = Math.max(d0, d1, d2);
    const min = Math.min(d0, d1, d2);
    const mid = d0 + d1 + d2 - max - min;
    // an axis must be half again clear of the middle one to count
    s.thin = min * 1.5 < mid ? (min === d0 ? 0 : min === d1 ? 1 : 2) : -1;
    s.long = max < mid * 1.5 ? -1 : max === d0 ? 0 : max === d1 ? 1 : 2;
  }

  /** settleTo, by three rules in order: a thin axis goes straight down (a whole arm
   *  is an L, which the face-down rule stands on its elbow); a long axis lies
   *  horizontal; else the most downward face goes flat. Held by `test/parts.test.ts`. */
  private flatten(s: Slot): void {
    this.mFrame.makeRotationFromQuaternion(s.quat);
    const e = this.mFrame.elements;
    if (s.thin >= 0) {
      const c = s.thin * 4;
      // signed down; the shortest arc keeps the heading it flew in
      const sign = e[c + 1] > 0 ? -1 : 1;
      this.vFrom.set(e[c] * sign, e[c + 1] * sign, e[c + 2] * sign).normalize();
      this.q.setFromUnitVectors(this.vFrom, DOWN);
      s.settleTo.copy(s.quat).premultiply(this.q);
      return;
    }
    if (s.long >= 0) {
      const c = s.long * 4;
      this.vFrom.set(e[c], e[c + 1], e[c + 2]);
      // onto its horizontal shadow; one that fell dead vertical takes any heading
      const h = Math.hypot(this.vFrom.x, this.vFrom.z);
      if (h > 0.05) this.v.set(this.vFrom.x / h, 0, this.vFrom.z / h);
      else this.v.set(1, 0, 0);
      this.q.setFromUnitVectors(this.vFrom.normalize(), this.v);
      s.settleTo.copy(s.quat).premultiply(this.q);
      return;
    }
    let best = 0;
    if (Math.abs(e[5]) > Math.abs(e[best * 4 + 1])) best = 1;
    if (Math.abs(e[9]) > Math.abs(e[best * 4 + 1])) best = 2;
    const c = best * 4;
    // an orthonormal basis always has an axis within 55° of vertical: never degenerate
    const sign = e[c + 1] > 0 ? -1 : 1;
    this.vFrom.set(e[c] * sign, e[c + 1] * sign, e[c + 2] * sign).normalize();
    this.q.setFromUnitVectors(this.vFrom, DOWN);
    s.settleTo.copy(s.quat).premultiply(this.q);
  }

  private write(i: number): void {
    const s = this.slots[i];
    this.mFrame.compose(s.pos, s.quat, this.v.set(1, 1, 1));
    let eye = 0;
    for (let k = 0; k < s.bones; k++) {
      this.mDraw.multiplyMatrices(this.mFrame, s.rel[k]);
      if (s.isEye[k]) this.eyes.setMatrixAt(this.eye0 + i * LIT_N + eye++, this.mDraw);
      else this.boxes.setMatrixAt(this.box0 + i * K + k, this.mDraw);
    }
  }

  private paint(i: number, s: Slot, k: number): void {
    for (let b = 0; b < s.bones; b++) {
      if (s.isEye[b]) continue;
      this.color.setRGB(s.colors[b * 3], s.colors[b * 3 + 1], s.colors[b * 3 + 2]);
      this.color.lerp(this.groundTint, k * 0.62);
      this.boxes.setColorAt(this.box0 + i * K + b, this.color);
    }
  }

  show(road: number): void {
    this.groundTint.set(road);
  }

  private lampOn(i: number, s: Slot, light: SceneLight): void {
    const sx = s.pos.x + W / 2;
    const sy = H / 2 - s.pos.z;
    lampAt(light.casters, sx, sy, this.lamp);
    const k = this.lamp.steady * light.steady + this.lamp.flicker * light.flicker;
    glowAt(light.glows, sx, sy, 0.4, this.glow);
    const arr = f32(this.lampAttr.light);
    const ld = f32(this.lampAttr.dir);
    const g = f32(this.glowAttr.light);
    const gd = f32(this.glowAttr.dir);
    for (let b = 0; b < K; b++) {
      const at = this.box0 + i * K + b;
      const j = at * 3;
      arr[at] = k;
      ld[j] = this.lamp.dx; ld[j + 1] = this.lamp.dh; ld[j + 2] = -this.lamp.dy;
      g[j] = this.glow.r; g[j + 1] = this.glow.g; g[j + 2] = this.glow.b;
      gd[j] = this.glow.dx; gd[j + 1] = this.glow.dh; gd[j + 2] = -this.glow.dy;
    }
  }

  private dark(i: number): void {
    for (let k = 0; k < K; k++) this.boxes.setMatrixAt(this.box0 + i * K + k, this.zero);
    for (let e = 0; e < LIT_N; e++) this.eyes.setMatrixAt(this.eye0 + i * LIT_N + e, this.zero);
  }

  /** a thrown head's lit parts (`LIT`), each its share of the eye colour, × `k` */
  private light(i: number, k: number): void {
    const s = this.slots[i];
    for (let e = 0; e < LIT_N; e++) {
      this.color.copy(s.eye).multiplyScalar(LIT_GLOW[e] * k);
      this.eyes.setColorAt(this.eye0 + i * LIT_N + e, this.color);
    }
  }
}
