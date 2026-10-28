// The throw's guide. Bare hands hold a caught ball up over the head, so the
// offset its throw is decided by is never seen; while a ball waits on a row
// like that (`PaddleDef.guide`), beads of the ball's own light run up the lane
// along the path a tap throws it on — the sim's path (`sim/aim.ts`), not a
// drawing of one — to its first rebound and a little past it, or to the body
// it meets, whose ring the view lights. One pool of camera-facing glow quads
// in the material the ball's halo and trail are drawn in, built once; a
// frame writes its live front and builds nothing. Shown only while the board
// is played (`View.guide`), so never under a screen and never in the studio.
// See docs/systems/render-ball-and-vfx.md.

import { AdditiveBlending, Color, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { CONFIG } from '../config.ts';
import { lerp, smoothstep } from '../math.ts';
import { aimPath, tracePath, type AimPath } from '../sim/aim.ts';
import type { Sim } from '../sim/sim.ts';
import type { Throw } from '../sim/throw.ts';
import { glowQuad, glowTexture } from './glow.ts';
import { instanced, showFront } from './instanced.ts';
import { liftAt, shieldLift } from './lift.ts';
import type { Stage } from './stage.ts';

const G = CONFIG.ballFx.guide;
const BALL_R = CONFIG.ball.r;
const N = CONFIG.ball.maxBalls;

export interface AimGuide {
  /** per frame, after the ball rig; `on` while the board is played with its
   *  chrome up. Returns the body the first waiting ball's path ends on, or −1 */
  update(sim: Sim, alpha: number, dt: number, on: boolean): number;
  reset(): void;
}

/** whether the guide is drawn for this sim now: a row that asks for it, a
 *  board still being played, and a ball waiting — the rest is `on` */
export const guided = (sim: Sim): boolean =>
  CONFIG.paddles[sim.paddleKind].guide === true && (sim.phase === 'ready' || sim.phase === 'playing') && sim.attachedBall() !== null;

export function createAimGuide(stage: Stage): AimGuide {
  const { scene } = stage;
  const beads = instanced(scene, glowQuad(), new MeshBasicMaterial({
    map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
  }), G.beads);
  beads.name = 'aimGuide';
  showFront(beads, 0, false);
  const throws: Throw[] = [];
  const paths: AimPath[] = [];
  for (let i = 0; i < N; i++) {
    throws.push({ id: 0, hold: 0, vx: 0, vy: 0 });
    paths.push(aimPath());
  }
  const face = new Quaternion();
  const pos = new Vector3();
  const toEye = new Vector3();
  const scale = new Vector3();
  const m = new Matrix4();
  const white = new Color(0xffffff);
  const tint = new Color();
  const color = new Color();
  /** 0..1, the fade in once a ball waits */
  let shown = 0;
  /** how far the beads have drifted out along the path, under one `gap` */
  let march = 0;
  let nb = 0;

  /** a bead at sim (x, y), `r` across and `k` bright, lifted toward the eye by
   *  the chrome's rule (the ball's own), so it wins over a corpse and never
   *  shows through a body it reaches */
  function bead(sim: Sim, x: number, y: number, r: number, k: number): void {
    if (nb >= G.beads || k <= 0) return;
    pos.set(stage.wx(x), BALL_R, stage.wz(y));
    toEye.copy(stage.camera.position).sub(pos).normalize();
    pos.addScaledVector(toEye, shieldLift(sim, liftAt(sim, x, y), x, y, BALL_R, toEye.y, toEye.z));
    m.compose(pos, face, scale.set(r, r, r));
    beads.setMatrixAt(nb, m);
    beads.setColorAt(nb, color.copy(tint).multiplyScalar(k));
    nb++;
  }

  /** how bright the path is `s` units along it, `total` long: dimming toward
   *  the reach, and faded a gap from each end so the drift never pops a bead */
  const brightAt = (s: number, total: number): number =>
    shown * G.bright * lerp(1, G.far, Math.min(1, s / G.reach)) * smoothstep(s / G.gap) * smoothstep((total - s) / G.gap);

  function update(sim: Sim, alpha: number, dt: number, on: boolean): number {
    const held = on && guided(sim) ? sim.throws(throws) : 0;
    if (held === 0) {
      shown = 0;
      if (beads.visible) showFront(beads, 0, false);
      return -1;
    }
    shown = Math.min(1, shown + dt / G.fadeIn);
    march = (march + dt * G.march) % G.gap;
    face.copy(stage.camera.quaternion);
    // from the bar as it is drawn this frame: the throw leaves from where the eye sees it
    const px = lerp(sim.paddle.px, sim.paddle.x, alpha);
    const size = G.size * BALL_R;
    nb = 0;
    let body = -1;
    for (let i = 0; i < held; i++) {
      const path = paths[i];
      tracePath(sim, throws[i], px, G.reach, G.turns, G.tail, path);
      if (i === 0) body = path.body;
      tint.set(CONFIG.balls[sim.balls[throws[i].id].kind].glow).lerp(white, G.core);
      let total = 0;
      for (let c = 1; c < path.n; c++) {
        if (path.jump[c]) continue;
        const dx = path.x[c] - path.x[c - 1];
        const dy = path.y[c] - path.y[c - 1];
        total += Math.sqrt(dx * dx + dy * dy);
      }
      // a bead every `gap` along the whole path, a door's jump adding nothing;
      // every corner between its ends is a turn, marked where it stands
      let s0 = 0;
      for (let c = 1; c < path.n; c++) {
        if (path.jump[c]) {
          bead(sim, path.x[c], path.y[c], size * G.turn, brightAt(s0, total));
          continue;
        }
        const x0 = path.x[c - 1];
        const y0 = path.y[c - 1];
        const dx = path.x[c] - x0;
        const dy = path.y[c] - y0;
        const len = Math.sqrt(dx * dx + dy * dy);
        for (let s = march + Math.ceil((s0 - march) / G.gap) * G.gap; s < s0 + len; s += G.gap) {
          const u = (s - s0) / len;
          bead(sim, x0 + dx * u, y0 + dy * u, size, brightAt(s, total));
        }
        s0 += len;
        if (c < path.n - 1) bead(sim, path.x[c], path.y[c], size * G.turn, brightAt(s0, total));
      }
    }
    showFront(beads, nb, true);
    return body;
  }

  return {
    update,
    reset() {
      shown = 0;
      march = 0;
      showFront(beads, 0, false);
    },
  };
}
