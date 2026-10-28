// The bearer rig driven headless as the frame loop drives it (`main.ts`): the
// sim steps from an accumulator at its fixed rate, the rig is posed once a
// frame at the interpolation's alpha, and what the frame drew is read back
// off the rig's own instance matrices — the arm the player sees. Render-side,
// so it may import three; the sim's tests never reach for it.

import { type InstancedMesh, Matrix4, Quaternion, Scene, Vector3 } from 'three';
import { CONFIG, type Look } from '../src/config.ts';
import { LODGE, siegeOpts } from '../src/meta/lodge.ts';
import { Run } from '../src/meta/run.ts';
import { B, WELDS } from '../src/render/body.ts';
import { createPaddleRig } from '../src/render/paddle.ts';
import { createCasters, createGlows, type SceneLight } from '../src/render/set/light.ts';
import { studioSky } from '../src/render/sky.ts';
import type { Stage } from '../src/render/stage.ts';
import { Sim } from '../src/sim/sim.ts';
import type { SimInput } from '../src/sim/types.ts';
import { SCRIPTED_DAY } from './helpers.ts';

const W = CONFIG.arena.w;
const H = CONFIG.arena.h;

/** a thumb across the lane, arena x at `t` seconds: a walk eased side to side,
 *  a strafe at a steady pace turning hard at each end, and jabs back and forth */
export const THUMBS: Record<string, (t: number) => number> = {
  walk: (t) => W / 2 + W * 0.22 * Math.sin((t * 2 * Math.PI) / 3),
  strafe: (t) => { const u = (t / 1.6) % 2; return W * (0.25 + 0.5 * (u < 1 ? u : 2 - u)); },
  reverse: (t) => W / 2 + (Math.floor(t / 0.45) % 2 === 0 ? -0.9 : 0.9),
};

/** one side's arm as a frame drew it: each bone's turn in its parent's frame
 *  (the arm and its cap off the chest), the turn of the arm's welded top end
 *  (`weldInto`), and the hand's box centre in the rig's frame */
export interface HeldArm { arm: Quaternion; cap: Quaternion; fore: Quaternion; hand: Quaternion; weld: Quaternion; palm: Vector3 }

export interface HeldFrame {
  t: number;
  dt: number;
  /** sim ticks stepped this frame, and the interpolation's alpha after them */
  ticks: number;
  alpha: number;
  /** the sim's paddle x, and the drawn one (`lerp(px, x, alpha)`), arena units */
  x: number;
  drawn: number;
  /** where a held ball is drawn (`PaddleRig.held`, the ball rig's hand), in the rig's frame */
  ball: Vector3;
  L: HeldArm;
  R: HeldArm;
}

export interface HeldDrive {
  /** the display's rate; `jitterMs` its timestamps' wobble either side */
  hz: number;
  seconds: number;
  thumb: (t: number) => number;
  jitterMs?: number;
  look?: Look;
}

/** Bare hands holding the ball while the thumb moves, one row a frame. The
 *  ball is never served, so the board stays `ready` and the ball in the hands. */
export function driveHeld(opts: HeldDrive): HeldFrame[] {
  const scene = new Scene();
  const stage = { scene, wx: (x: number) => x - W / 2, wz: (y: number) => H / 2 - y } as unknown as Stage;
  const rig = createPaddleRig(stage);
  if (opts.look) rig.wear(opts.look);
  const light: SceneLight = { casters: createCasters(), sky: studioSky(), steady: 0, flicker: 0, glows: createGlows() };
  const run = new Run({ ...siegeOpts(LODGE, SCRIPTED_DAY), paddle: 'hands' });
  const sim = new Sim(run.seed, run.board(), run.ledger());
  const group = scene.children[0];
  const boxes = group.getObjectByName('paddle') as InstancedMesh;
  const m = new Matrix4();
  const at = new Vector3();
  const size = new Vector3();
  const world = (i: number, q: Quaternion): Vector3 => { boxes.getMatrixAt(i, m); m.decompose(at, q, size); return at; };
  const parent = new Quaternion();
  /** bone `i`'s turn in bone `p`'s frame */
  const local = (i: number, p: number): Quaternion => {
    const q = new Quaternion();
    world(p, parent);
    world(i, q);
    return q.premultiply(parent.invert());
  };
  /** an arm's own weld end, stored negated as the shader's mark */
  const weldOf = (arm: number): Quaternion => {
    const w = WELDS.find((x) => x.child === arm && x.kind === 'self');
    if (!w) throw new Error('an arm welds its own top');
    const a = boxes.geometry.getAttribute(w.childUp ? 'weldUp' : 'weldDown');
    return new Quaternion(a.getX(arm), a.getY(arm), a.getZ(arm), -a.getW(arm));
  };
  const side = (arm: number, cap: number, fore: number, hand: number): HeldArm => ({
    arm: local(arm, B.chest), cap: local(cap, B.chest), fore: local(fore, arm), hand: local(hand, fore),
    weld: weldOf(arm), palm: world(hand, new Quaternion()).clone(),
  });
  // the stamp a frame starts on, wobbling as a display's does, off a fixed stream
  let seed = 0x2f6e2b1;
  const wobble = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed / 0x100000000) * 2 - 1; };
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const frames: HeldFrame[] = [];
  const n = Math.round(opts.seconds * opts.hz);
  const jitter = (opts.jitterMs ?? 0) / 1000;
  let last = 0;
  let acc = 0;
  const ball = new Vector3();
  for (let k = 1; k <= n; k++) {
    const now = k / opts.hz + jitter * wobble();
    const dt = now - last;
    last = now;
    // the thumb is read once a frame, and every tick of it plays that read
    input.target = opts.thumb(now);
    acc += dt;
    let ticks = 0;
    while (acc >= sim.dt && ticks < CONFIG.sim.maxStepsPerFrame) {
      sim.step(input);
      rig.consume(sim);
      acc -= sim.dt;
      ticks++;
    }
    const alpha = acc / sim.dt;
    rig.update(sim, alpha, dt, light, null);
    rig.held(ball);
    const p = sim.paddle;
    frames.push({
      t: now, dt, ticks, alpha, x: p.x, drawn: p.px + (p.x - p.px) * alpha,
      ball: ball.clone().sub(group.position),
      L: side(B.armL, B.shoulderL, B.foreArmL, B.handL),
      R: side(B.armR, B.shoulderR, B.foreArmR, B.handR),
    });
  }
  return frames;
}

/** the angle between two turns, radians, either sign of either */
export function between(a: Quaternion, b: Quaternion): number {
  return 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));
}

/** a turn's angle off none, radians, 0..π */
export function turnOf(q: Quaternion): number {
  return 2 * Math.acos(Math.min(1, Math.abs(q.w)));
}
