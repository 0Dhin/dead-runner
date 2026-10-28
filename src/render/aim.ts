// The throw's guide. Bare hands hold a caught ball up over the head, so the
// offset its throw is decided by is never seen; while a ball they caught waits
// on a row like that (`PaddleDef.guide`), beads of the ball's own light run up
// the lane along the path a tap throws it on — the sim's path (`sim/aim.ts`),
// not a drawing of one — to its first rebound and a little past it, or to the
// body it meets, whose ring the view lights. A fresh serve draws nothing: its
// angle is the stream's, a surprise on every row.
//
// Every bead of every frame stands on that path. What eases is only how much
// of it shows and how bright: a caught ball's path fades in and unrolls from
// the hands (`arrive`), the bar's swing dims it (`calmed`), and once both have
// arrived the path drawn is the traced one, whole. The line trails off with
// distance, a turn is a glint, and a soft dark rim under each bead holds it
// on a sunlit floor: one pool of camera-facing quads in one draw, built once;
// a frame writes its live front and builds nothing. Shown only while the
// board is played (`View.guide`), so never under a screen and never in the
// studio. See docs/systems/render-ball-and-vfx.md.

import {
  AddEquation, Color, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, Matrix4, MeshBasicMaterial,
  OneFactor, OneMinusSrcAlphaFactor,
} from 'three';
import { CONFIG } from '../config.ts';
import { approach, lerp, smoothstep } from '../math.ts';
import { aimPath, tracePath, type AimPath } from '../sim/aim.ts';
import type { Sim } from '../sim/sim.ts';
import type { Throw } from '../sim/throw.ts';
import type { Ball } from '../sim/types.ts';
import { glowQuad } from './glow.ts';
import { f32, instanced, showFront } from './instanced.ts';
import { liftAt, shieldLift } from './lift.ts';
import type { Stage } from './stage.ts';

const G = CONFIG.ballFx.guide;
const BALL_R = CONFIG.ball.r;
const N = CONFIG.ball.maxBalls;
/** the longest path a throw is traced to, u: where the trail-off ends */
const LONGEST = G.reach + G.tail;

/** what the last frame drew, in arena units before the chrome's lift: the
 *  tests' and the harness's to read. `kind` 0 a bead, 1 a glint's pinpoint,
 *  2 its soft light */
export interface GuideDrawn {
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly r: Float32Array;
  readonly k: Float32Array;
  readonly kind: Uint8Array;
  n: number;
}

export interface AimGuide {
  /** per frame, after the ball rig; `on` while the board is played with its
   *  chrome up. Returns the body the first caught ball's path ends on once it
   *  has unrolled to it, or −1 */
  update(sim: Sim, alpha: number, dt: number, on: boolean): number;
  reset(): void;
  readonly drawn: GuideDrawn;
}

/** a ball the hands caught and hold, the rally's: never a fresh serve */
const caught = (b: Ball): boolean => b.alive && b.attached && b.holdSpeed > 0;

/** whether the guide is drawn for this sim now: a row that asks for it, a
 *  board still being played, and a caught ball waiting — the rest is `on` */
export function guided(sim: Sim): boolean {
  if (CONFIG.paddles[sim.paddleKind].guide !== true || (sim.phase !== 'ready' && sim.phase !== 'playing')) return false;
  for (let i = 0; i < sim.balls.length; i++) if (caught(sim.balls[i])) return true;
  return false;
}

/** a caught ball's guide coming in: seconds since the catch, and how far up
 *  its path it is drawn, u */
export interface Arrival {
  age: number;
  reveal: number;
}

/**
 * A frame on, `dt` s, toward a path `total` u long. The reveal grows at
 * `unroll` u/s and is cut at once to a path that got shorter, so no bead is
 * ever past where the ball goes; `whole` (reduced motion) draws it all at
 * once. A sum of steps, so any frame rate lands on the same reveal, and once
 * arrived it IS `total`, not near it.
 */
export function arrive(a: Arrival, total: number, dt: number, whole: boolean): void {
  a.age += dt;
  a.reveal = whole ? total : Math.min(total, a.reveal + G.unroll * dt);
}

/** how far in a caught ball's guide has faded, 0..1, by its age alone */
export const faded = (a: Arrival): number => smoothstep(a.age / G.fadeIn);

/**
 * The calm a frame on: 1 with the bar still, toward 0 as its swing (the
 * thumb's travel over whole frames, `Paddle.swing`) climbs from
 * `PADDLE.swing.still` to `calm.fast`. Into a swing at `calm.drop` 1/s, back
 * at `calm.settle`, an exponential of the time passed whatever the frame rate,
 * and exactly the target once within a thousandth of it.
 */
export function calmed(calm: number, swing: number, dt: number): number {
  const still = CONFIG.paddle.swing.still;
  const target = 1 - smoothstep((Math.abs(swing) - still) / (G.calm.fast - still));
  const next = calm + (target - calm) * approach(target < calm ? G.calm.drop : G.calm.settle, dt);
  return Math.abs(target - next) < 1e-3 ? target : next;
}

/** A bead's look rides `aimLook`: x the dark rim's depth, y how soft (0 a
 *  bead, 1 a glint's light). Drawn premultiplied — the light added, the rim
 *  taken off what is under it — so one draw is both a glow on a dark floor
 *  and a dark-edged bead on a bright one. The shape is the quad's own uv.
 *  A bead's core has no skirt: the blend runs on output-encoded colour,
 *  where a faint linear glow lands bright enough to cancel the rim. */
function beadMaterial(): MeshBasicMaterial {
  const m = new MeshBasicMaterial({
    transparent: true, depthWrite: false, fog: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aimLook;\nvarying vec2 vAimLook;\nvarying vec2 vAimUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAimLook = aimLook;\nvAimUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAimLook;\nvarying vec2 vAimUv;')
      .replace('#include <map_fragment>', [
        // 0 at the centre, 1 at the quad's inscribed edge
        'float aimD = length( vAimUv * 2.0 - 1.0 );',
        'float aimSkirt = 1.0 - min( aimD, 1.0 );',
        'aimSkirt *= aimSkirt;',
        // a bead is a crisp core; a glint's light is all skirt
        'float aimCore = 1.0 - smoothstep( 0.26, 0.42, aimD );',
        'diffuseColor.rgb *= mix( aimCore, aimSkirt, vAimLook.y );',
        'diffuseColor.a = ( 1.0 - smoothstep( 0.34, 0.96, aimD ) ) * vAimLook.x;',
      ].join('\n'));
  };
  return m;
}

export function createAimGuide(stage: Stage): AimGuide {
  const { scene } = stage;
  const geo = glowQuad();
  const look = new InstancedBufferAttribute(new Float32Array(G.beads * 2), 2);
  look.setUsage(DynamicDrawUsage);
  geo.setAttribute('aimLook', look);
  const looks = f32(look);
  const beads = instanced(scene, geo, beadMaterial(), G.beads);
  beads.name = 'aimGuide';
  const extra = [look];
  showFront(beads, 0, false, extra);
  const throws: Throw[] = [];
  const paths: AimPath[] = [];
  const arrivals: Arrival[] = [];
  for (let i = 0; i < N; i++) {
    throws.push({ id: 0, hold: 0, vx: 0, vy: 0 });
    paths.push(aimPath());
    arrivals.push({ age: 0, reveal: 0 });
  }
  /** which ball slots were drawn this frame: the rest start over */
  const seen = new Uint8Array(N);
  const drawn: GuideDrawn = {
    x: new Float64Array(G.beads), y: new Float64Array(G.beads), r: new Float32Array(G.beads),
    k: new Float32Array(G.beads), kind: new Uint8Array(G.beads), n: 0,
  };
  /** the camera's rotation, for every bead to face it */
  const facing = new Matrix4();
  const mats = f32(beads.instanceMatrix);
  const cols = f32(beads.instanceColor!);
  const white = new Color(0xffffff);
  const tint = new Color();
  /** reduced motion: the beads hold still and a path comes in whole */
  const reduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  /** how far the beads have drifted out along the path (under one `gap`),
   *  and the calm: typed, so writing them a frame boxes no number */
  const clock = new Float64Array([0, 1]);
  const MARCH = 0;
  const CALM = 1;
  let nb = 0;

  /** a bead at sim (x, y), `r` across and `k` bright, into this frame's list */
  function lay(x: number, y: number, r: number, k: number, kind: number): void {
    if (nb >= G.beads || k <= 0) return;
    drawn.x[nb] = x;
    drawn.y[nb] = y;
    drawn.r[nb] = r;
    drawn.k[nb] = k;
    drawn.kind[nb] = kind;
    nb++;
  }

  /** a bead's radius `s` u along a path, trailing off */
  const sizeAt = (s: number, thin: number): number => G.size * BALL_R * thin * lerp(1, G.shrink, Math.min(1, s / LONGEST));
  /** …and its brightness, before the ends and the turns */
  const brightAt = (s: number): number => G.bright * lerp(1, G.far, Math.min(1, s / LONGEST));

  function update(sim: Sim, alpha: number, dt: number, on: boolean): number {
    // kept while hidden, so a catch on the swing comes in already dimmed
    clock[CALM] = calmed(clock[CALM], sim.paddle.swing, dt);
    const held = on && guided(sim) ? sim.throws(throws) : 0;
    if (held === 0) {
      hide();
      return -1;
    }
    const whole = reduce !== null && reduce.matches;
    if (!whole) clock[MARCH] = (clock[MARCH] + dt * G.march) % G.gap;
    const march = clock[MARCH];
    const dim = lerp(G.calm.dim, 1, clock[CALM]);
    const thin = lerp(G.calm.thin, 1, clock[CALM]);
    // from the bar as it is drawn this frame: the throw leaves from where the eye sees it
    const px = lerp(sim.paddle.px, sim.paddle.x, alpha);
    nb = 0;
    seen.fill(0);
    let body = -1;
    let first = true;
    for (let i = 0; i < held; i++) {
      const t = throws[i];
      if (!caught(sim.balls[t.id])) continue;
      const path = paths[t.id];
      const a = arrivals[t.id];
      seen[t.id] = 1;
      tracePath(sim, t, px, G.reach, G.turns, G.tail, path);
      let total = 0;
      for (let c = 1; c < path.n; c++) {
        if (path.jump[c]) continue;
        const dx = path.x[c] - path.x[c - 1];
        const dy = path.y[c] - path.y[c - 1];
        total += Math.sqrt(dx * dx + dy * dy);
      }
      arrive(a, total, dt, whole);
      const reveal = a.reveal;
      // the ring lights as the line arrives at the body, not before
      if (first && reveal >= total) body = path.body;
      first = false;
      const k0 = faded(a) * dim;
      const from = nb;
      // the turn this leg runs toward and the one it left, by length along
      // the path (−∞ for none), for the dip around a glint
      let sTurn = -Infinity;
      let s0 = 0;
      for (let c = 1; c < path.n && s0 < reveal; c++) {
        if (path.jump[c]) continue;
        const x0 = path.x[c - 1];
        const y0 = path.y[c - 1];
        const dx = path.x[c] - x0;
        const dy = path.y[c] - y0;
        const len = Math.sqrt(dx * dx + dy * dy);
        const sNext = c < path.n - 1 ? s0 + len : Infinity;
        const end = Math.min(s0 + len, reveal);
        // a bead every `gap` along the whole path, a door's jump adding nothing
        for (let s = march + Math.ceil((Math.max(s0, G.lead) - march) / G.gap) * G.gap; s < end; s += G.gap) {
          const near = Math.min(s - sTurn, sNext - s);
          const k = k0 * brightAt(s)
            * smoothstep((s - G.lead) / G.rampIn)
            * smoothstep((reveal - s) / G.gap)
            * lerp(G.glint.dip, 1, smoothstep(near / G.glint.clear));
          const u = (s - s0) / len;
          lay(x0 + dx * u, y0 + dy * u, sizeAt(s, thin), k, 0);
        }
        s0 += len;
        if (c === path.n - 1 || s0 > reveal) break;
        // a turn reached: a soft light and a pinpoint, flaring as a drifting
        // bead passes through it and fading until the next — and the door's
        // far mouth with it
        sTurn = s0;
        const since = (((march - s0) % G.gap) + G.gap) % G.gap / G.gap;
        const ping = whole ? 0 : G.glint.ping * (1 - since) * (1 - since) * (1 - since);
        const k = k0 * brightAt(s0);
        const r = sizeAt(s0, thin);
        const mouths = c + 1 < path.n && path.jump[c + 1] ? 2 : 1;
        for (let j = c; j < c + mouths; j++) {
          lay(path.x[j], path.y[j], r * G.glint.size, k * G.glint.bright * (1 + ping), 2);
          lay(path.x[j], path.y[j], r * G.glint.pin, k * (1 + 0.5 * ping), 1);
        }
      }
      draw(sim, from, CONFIG.balls[sim.balls[t.id].kind].glow);
    }
    for (let i = 0; i < N; i++) {
      if (seen[i]) continue;
      arrivals[i].age = 0;
      arrivals[i].reveal = 0;
    }
    drawn.n = nb;
    showFront(beads, nb, true, extra);
    return body;
  }

  /** The beads `from` on, in a ball's `glow` lifted toward white, each lifted
   *  toward the eye by the chrome's rule (the ball's own), so it wins over a
   *  corpse and never shows through a body it reaches. Written straight into
   *  the instance arrays, `compose`'s sums for a uniform scale: three's
   *  helpers would spend the inliner's budget the lift needs, and a lift
   *  left a call boxes every number it is handed. */
  function draw(sim: Sim, from: number, glow: number): void {
    tint.set(glow).lerp(white, G.core);
    const e = facing.makeRotationFromQuaternion(stage.camera.quaternion).elements;
    const eye = stage.camera.position;
    for (let i = from; i < nb; i++) {
      const x = drawn.x[i];
      const y = drawn.y[i];
      const r = drawn.r[i];
      const k = drawn.k[i];
      const wx = stage.wx(x);
      const wz = stage.wz(y);
      let ex = eye.x - wx;
      let ey = eye.y - BALL_R;
      let ez = eye.z - wz;
      const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      ex /= d;
      ey /= d;
      ez /= d;
      const lift = shieldLift(sim, liftAt(sim, x, y), x, y, BALL_R, ey, ez);
      const o = i * 16;
      mats[o] = e[0] * r; mats[o + 1] = e[1] * r; mats[o + 2] = e[2] * r; mats[o + 3] = 0;
      mats[o + 4] = e[4] * r; mats[o + 5] = e[5] * r; mats[o + 6] = e[6] * r; mats[o + 7] = 0;
      mats[o + 8] = e[8] * r; mats[o + 9] = e[9] * r; mats[o + 10] = e[10] * r; mats[o + 11] = 0;
      mats[o + 12] = wx + ex * lift; mats[o + 13] = BALL_R + ey * lift; mats[o + 14] = wz + ez * lift; mats[o + 15] = 1;
      cols[i * 3] = tint.r * k;
      cols[i * 3 + 1] = tint.g * k;
      cols[i * 3 + 2] = tint.b * k;
      // the rim fades with the bead, and a glint's light has none: it is light
      const light = drawn.kind[i] === 2;
      looks[i * 2] = light ? 0 : G.shade * Math.min(1, k / G.bright);
      looks[i * 2 + 1] = light ? 1 : 0;
    }
  }

  /** nothing caught: every ball's arrival starts over */
  function hide(): void {
    for (let i = 0; i < N; i++) {
      arrivals[i].age = 0;
      arrivals[i].reveal = 0;
    }
    drawn.n = 0;
    if (beads.visible) showFront(beads, 0, false, extra);
  }

  return {
    update,
    reset() {
      clock[MARCH] = 0;
      clock[CALM] = 1;
      hide();
    },
    drawn,
  };
}
