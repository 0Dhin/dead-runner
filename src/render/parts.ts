// THE DETACHED PARTS — dismemberment's pool (`CONFIG.render.dismember`).
//
// A part is a chain of the body's own boxes (`PARTS` in body.ts) that has
// come off: it flies with the blow, tumbles, bounces once, eases flat, and
// lies as litter that fades the way a corpse does. Presentation only, and
// the whole point is what it does NOT cost: the chain's boxes are instances
// in the SAME two meshes the horde draws from, so a board strewn with thrown
// arms is zero extra draw calls — the "bodies are boxes" invariant is what
// makes dismemberment nearly free.
//
// The pool is a ring like the corpses': `pool` parts at once, the oldest
// reused. Flight integrates render dt, which is legal here — fx are
// presentation — and every roll that shapes a throw comes in via `BreakSig`
// (gait.ts), so a seed's board breaks the same way in every run.

import { Color, Matrix4, Quaternion, Vector3, type InstancedBufferAttribute, type InstancedMesh } from 'three';
import { CONFIG } from '../config.ts';
import { smoothstep } from '../math.ts';
import { PART_BONES_MAX, type PartDef, type Skeleton } from './body.ts';
import type { BreakSig } from './gait.ts';
import type { LightAttributes } from './cel.ts';
import { type Glow, type Lamp, type SceneLight, glowAt, lampAt } from './set/light.ts';
import { f32 } from './instanced.ts';

const D = CONFIG.render.dismember;
const POOL = D.pool;
const K = PART_BONES_MAX;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
// a part stays inside the walls the ball knows and short of the corridor's
// murk — it may fly onto the apron, which exists, but never into a facade
const X_MAX = W / 2 - 0.15;
const Z_MIN = -H / 2 - 2.5;
const Z_MAX = H / 2 - 0.25;
/** seconds a landed part lies before it starts sinking (the corpse's beat) */
const FADE_DELAY = 1.7;
const DOWN = new Vector3(0, -1, 0);

const enum Phase { Fly, Settle, Rest, Sink }
/** how far a resting part goes under the road as it sinks — a limb lies
 *  thinner than a body, so less than the corpses' */
const SINK_DEPTH = 0.3;

interface Slot {
  active: boolean;
  phase: Phase;
  /** bone count actually used; reserved slots past it are zeroed */
  bones: number;
  /** per used bone: box within the flight frame (captured at detach) */
  rel: Matrix4[];
  /** per used bone: 1 = drawn in the eye mesh, not the boxes */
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
  /** seconds since detach (the eyes dim on this) and since coming to rest */
  t: number;
  restT: number;
  faded: boolean;
  /** HOW THE CHAIN WANTS TO LIE, both derived from the captured rel
   *  matrices at spawn and never authored, so a future part gets them for
   *  free. `thin` is the chain's clearly SHORT local axis (0/1/2, −1 for
   *  none) and `long` its clearly LONG one; see `flatten` for what each
   *  buys. The most-down-face rule alone stood a limb on its end whenever
   *  its length happened to be the most vertical thing about it. */
  thin: number;
  long: number;
  /** the body's own painted colours, copied at detach; the fade eats them */
  colors: Float32Array;
  eye: Color;
  eyeOut: boolean;
}

export class Parts {
  private readonly slots: Slot[] = [];
  private head = 0;

  // scratch — the flight path allocates nothing after construction
  private readonly mFrame = new Matrix4();
  private readonly mDraw = new Matrix4();
  private readonly q = new Quaternion();
  private readonly v = new Vector3();
  private readonly vFrom = new Vector3();
  private readonly scaleTmp = new Vector3();
  private readonly color = new Color();
  private readonly lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
  private readonly glow: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
  /** what a settled part sinks into — the scene's road (set by `show`) */
  private readonly groundTint = new Color(CONFIG.render.colors.corpse);

  constructor(
    private readonly boxes: InstancedMesh,
    private readonly eyes: InstancedMesh,
    /** first box / eye instance of the pool — the FRONT of the mesh since the
     *  bodies were packed after it (`Puppets.slotOf`), so it is always drawn */
    private readonly box0: number,
    private readonly eye0: number,
    private readonly lampAttr: LightAttributes,
    private readonly glowAttr: LightAttributes,
    /** the shaped box's numbers (`shapebox.ts`): a part keeps its taper and
     *  its bevel, copied off the body at detach like its colours */
    private readonly shapeAttr: InstancedBufferAttribute,
    private readonly zero: Matrix4,
    /** the shapes changed: the puppets send them with the frame's uploads */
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
   * Detach a chain at its current drawn transform. `world` is the puppet's
   * composed bone frames for the source body THIS frame — the part appears
   * exactly where the bone was, on the same frame the mask hides it, so
   * nothing pops. `lift` is the corpse ground lift, applied at write rather
   * than in `world`, which is why it arrives separately.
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

    // the flight frame: the chain root's position and rotation, unit scale —
    // every scale (the body's jitter, the skeleton's) stays inside `rel`.
    // `rel` is taken against the UNLIFTED frame (the world matrices carry no
    // lift), then the frame rises by the corpse's lift, so the part draws
    // exactly where the masked bone was drawn.
    world[def.root].decompose(s.pos, s.quat, this.scaleTmp);
    this.mFrame.compose(s.pos, s.quat, this.v.set(1, 1, 1));
    this.mFrame.invert();
    const srcColors = f32(this.boxes.instanceColor!);
    const shapes = f32(this.shapeAttr);
    s.bones = def.bones.length;
    for (let k = 0; k < s.bones; k++) {
      const b = def.bones[k];
      s.rel[k].multiplyMatrices(world[b], locals[b]);
      s.rel[k].premultiply(this.mFrame);
      s.isEye[k] = sk.slot[b] === -2 ? 1 : 0;
      const src = (srcBase + b) * 3;
      s.colors[k * 3] = srcColors[src];
      s.colors[k * 3 + 1] = srcColors[src + 1];
      s.colors[k * 3 + 2] = srcColors[src + 2];
      const from = (srcBase + b) * 4;
      const to = (this.box0 + i * K + k) * 4;
      for (let c = 0; c < 4; c++) shapes[to + c] = shapes[from + c];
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
      this.eyes.setColorAt(this.eye0 + i * 2, s.eye);
      this.eyes.setColorAt(this.eye0 + i * 2 + 1, s.eye);
    }
    s.active = true;
    this.write(i);
    // and WEAR the copied colours now — they were stored but not written,
    // and a slot's stale colour dressed every fresh part grey until the
    // litter fade's first repaint stamped the right one (2026-09-17)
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
        // the walls the ball knows; a part stays on the road it died on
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
            // come to rest: the chain's own proportions say how it lies
            // (`flatten`), no per-part lying pose. The sprawls' lesson holds
            // here too: this camera reads the ground plane, so flat against
            // it is all a part owes it.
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
          this.lampOn(i, s, light); // the light it lies in, like a corpse
        }
      } else if (s.phase === Phase.Rest) {
        // rest: the litter stays but stops shouting — the corpse's own fade
        s.restT += dt;
        const k = Math.min(1, (s.restT - FADE_DELAY) / CONFIG.render.corpseFade);
        if (k > 0) {
          this.paint(i, s, k);
          // …and then INTO THE GROUND, like the corpse it came off
          // (`render.corpseSink`): faded litter is a cost for nothing
          if (k >= 1) { s.phase = Phase.Sink; s.settleT = 0; }
        }
      } else {
        s.settleT += dt / CONFIG.render.corpseSink;
        const u = Math.min(1, s.settleT);
        s.pos.y -= (SINK_DEPTH * 2 * u * dt) / CONFIG.render.corpseSink;
        this.write(i);
        if (u >= 1) { s.faded = true; s.active = false; this.dark(i); }
      }

      // a thrown head's eyes go out on their own clock, whatever the flight
      if (!s.eyeOut) {
        const e = Math.max(0, 1 - s.t / D.eyeFade);
        this.color.copy(s.eye).multiplyScalar(e);
        this.eyes.setColorAt(this.eye0 + i * 2, this.color);
        this.eyes.setColorAt(this.eye0 + i * 2 + 1, this.color);
        if (e <= 0) s.eyeOut = true;
      }
    }
  }

  /** lowest world y any of the part's boxes reaches — `groundLift`'s trick */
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

  /** How far the chain reaches along each of its local axes: centre offset
   *  plus half-extent per bone, the widest wins. Says which axis is the
   *  part's LENGTH and which is its THICKNESS — an arm's thickness clearly,
   *  a straightened limb's length clearly, a head's neither (−1, −1). */
  private lie(s: Slot): void {
    let lo0 = Infinity, lo1 = Infinity, lo2 = Infinity;
    let hi0 = -Infinity, hi1 = -Infinity, hi2 = -Infinity;
    for (let k = 0; k < s.bones; k++) {
      if (s.isEye[k]) continue;
      const e = s.rel[k].elements;
      // half-extents of the unit-cube bone along the FRAME's axes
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
    // the same 1.5 either way: an axis has to be half again clear of the
    // middle one to be called the part's thickness or its length
    s.thin = min * 1.5 < mid ? (min === d0 ? 0 : min === d1 ? 1 : 2) : -1;
    s.long = max < mid * 1.5 ? -1 : max === d0 ? 0 : max === d1 ? 1 : 2;
  }

  /** settleTo, in three rules and in this order:
   *
   *  A part with a THIN axis puts that axis straight down, which lays both
   *  of its long directions on the road at once. This is the rule a whole
   *  ARM needs and a forearm never did: the elbow is bent in every pose a
   *  living body is in when a limb leaves it, so the chain is an L with no
   *  single length (measured over every type, walking, reaching and idle —
   *  the length rule below returns −1 for all of them), and an L settled by
   *  the face-down rule stands on its elbow or its hand.
   *
   *  A part with a LONG axis and no thin one — a limb straightened by the
   *  corpse press, square in section — lies with its length horizontal,
   *  because a limb on its end is a bollard.
   *
   *  A part with neither (the head) puts its most-downward face flat down. */
  private flatten(s: Slot): void {
    this.mFrame.makeRotationFromQuaternion(s.quat);
    const e = this.mFrame.elements;
    if (s.thin >= 0) {
      const c = s.thin * 4;
      // signed so the thin axis points DOWNWARD — the shortest arc onto
      // straight down, so the heading the part flew in is kept
      const sign = e[c + 1] > 0 ? -1 : 1;
      this.vFrom.set(e[c] * sign, e[c + 1] * sign, e[c + 2] * sign).normalize();
      this.q.setFromUnitVectors(this.vFrom, DOWN);
      s.settleTo.copy(s.quat).premultiply(this.q);
      return;
    }
    if (s.long >= 0) {
      const c = s.long * 4;
      this.vFrom.set(e[c], e[c + 1], e[c + 2]);
      // shortest arc onto its own horizontal shadow; a length that fell
      // dead vertical has no shadow to keep, so any heading will do
      const h = Math.hypot(this.vFrom.x, this.vFrom.z);
      if (h > 0.05) this.v.set(this.vFrom.x / h, 0, this.vFrom.z / h);
      else this.v.set(1, 0, 0);
      this.q.setFromUnitVectors(this.vFrom.normalize(), this.v);
      s.settleTo.copy(s.quat).premultiply(this.q);
      return;
    }
    // world-y of the rotated X, Y, Z axes lives at elements 1, 5, 9
    let best = 0;
    if (Math.abs(e[5]) > Math.abs(e[best * 4 + 1])) best = 1;
    if (Math.abs(e[9]) > Math.abs(e[best * 4 + 1])) best = 2;
    const c = best * 4;
    // signed so the chosen axis points DOWNWARD; an orthonormal basis always
    // has one axis within 55° of vertical, so the arc is never degenerate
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
      if (s.isEye[k]) this.eyes.setMatrixAt(this.eye0 + i * 2 + eye++, this.mDraw);
      else this.boxes.setMatrixAt(this.box0 + i * K + k, this.mDraw);
    }
  }

  /** repaint a resting part `k` of the way into the road, like a corpse */
  private paint(i: number, s: Slot, k: number): void {
    for (let b = 0; b < s.bones; b++) {
      if (s.isEye[b]) continue;
      this.color.setRGB(s.colors[b * 3], s.colors[b * 3 + 1], s.colors[b * 3 + 2]);
      this.color.lerp(this.groundTint, k * 0.62);
      this.boxes.setColorAt(this.box0 + i * K + b, this.color);
    }
  }

  /** stand the pool in a new place: the road is what litter sinks into */
  show(road: number): void {
    this.groundTint.set(road);
  }

  /** the lamps' and the balls' light where the part is, onto all its bones */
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
    this.eyes.setMatrixAt(this.eye0 + i * 2, this.zero);
    this.eyes.setMatrixAt(this.eye0 + i * 2 + 1, this.zero);
  }
}
