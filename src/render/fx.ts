// Hit feedback driven by sim events: pooled debris cubes and floor rings, and the
// sprites those events fire (`vfx.ts`). Presentation-only physics on render dt; a
// dead slot is a zero-scale matrix, so nothing allocates or compacts.

import {
  AdditiveBlending, BoxGeometry, Color, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, RingGeometry,
} from 'three';
import { CONFIG, type DropKind } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { instanced } from './instanced.ts';
import type { Stage } from './stage.ts';
import type { Sprites } from './vfx.ts';

const R = CONFIG.render;
const V = CONFIG.vfx;
const N_PIECES = 192;
const N_RINGS = 32;
const GRAVITY = -18;
const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];

export interface Fx {
  consume(sim: Sim): void;
  update(dt: number): void;
  reset(): void;
}

export function createFx(stage: Stage, sprites: Sprites): Fx {
  const { scene, wx, wz } = stage;
  /** a puff at a sim point, `h` up, thrown along sim (dx, dy) if given */
  const puff = (def: Parameters<Sprites['puff']>[0], sx: number, sy: number, h: number, n: number, dx = NaN, dy = NaN, spread = Math.PI * 2): void => {
    sprites.puff(def, wx(sx), h, wz(sy), n, dx, Number.isNaN(dy) ? NaN : -dy, spread);
  };
  const dummy = new Object3D();
  const color = new Color();
  const zero = new Object3D();
  zero.scale.setScalar(0);
  zero.updateMatrix();

  // ── debris ────────────────────────────────────────────────────────────
  const pieces = instanced(scene, new BoxGeometry(0.11, 0.11, 0.11), new MeshStandardMaterial({ roughness: 0.8 }), N_PIECES);
  const P = {
    x: new Float32Array(N_PIECES), y: new Float32Array(N_PIECES), z: new Float32Array(N_PIECES),
    vx: new Float32Array(N_PIECES), vy: new Float32Array(N_PIECES), vz: new Float32Array(N_PIECES),
    life: new Float32Array(N_PIECES), max: new Float32Array(N_PIECES), spin: new Float32Array(N_PIECES),
  };
  let pieceHead = 0;

  function burst(sx: number, sy: number, h: number, n: number, dx: number, dy: number, spread: number, speed: number, tint: number | Color, life = 0.9): void {
    color.set(tint);
    for (let k = 0; k < n; k++) {
      const i = pieceHead = (pieceHead + 1) % N_PIECES;
      const a = (Math.random() - 0.5) * spread;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const sp = speed * (0.5 + Math.random());
      P.x[i] = wx(sx);
      P.y[i] = h;
      P.z[i] = wz(sy);
      P.vx[i] = (dx * c - dy * s) * sp;
      P.vz[i] = -(dx * s + dy * c) * sp;
      P.vy[i] = 2 + Math.random() * 5;
      P.life[i] = P.max[i] = life * (0.7 + Math.random() * 0.6);
      P.spin[i] = Math.random() * 6;
      pieces.setColorAt(i, color);
    }
    if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
  }

  // ── rings ─────────────────────────────────────────────────────────────
  const ringGeo = new RingGeometry(0.86, 1, 40);
  ringGeo.rotateX(-Math.PI / 2);
  // one side on purpose: three draws a transparent DoubleSide material twice a frame
  // and re-derives its program each time
  const rings = instanced(
    scene,
    ringGeo,
    new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false }),
    N_RINGS,
  );
  const G = {
    x: new Float32Array(N_RINGS), z: new Float32Array(N_RINGS),
    r0: new Float32Array(N_RINGS), r1: new Float32Array(N_RINGS),
    life: new Float32Array(N_RINGS), max: new Float32Array(N_RINGS),
    r: new Float32Array(N_RINGS), g: new Float32Array(N_RINGS), b: new Float32Array(N_RINGS),
  };
  let ringHead = 0;

  function ring(sx: number, sy: number, r0: number, r1: number, tint: number | Color, life = 0.35, gain = 1): void {
    const i = ringHead = (ringHead + 1) % N_RINGS;
    color.set(tint).multiplyScalar(gain);
    G.x[i] = wx(sx);
    G.z[i] = wz(sy);
    G.r0[i] = r0;
    G.r1[i] = r1;
    G.life[i] = G.max[i] = life;
    G.r[i] = color.r;
    G.g[i] = color.g;
    G.b[i] = color.b;
  }

  /** a bolt: the ray cell laid end to end between two sim points, kinked at every joint */
  function bolt(x0: number, y0: number, x1: number, y1: number, h: number): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const segs = Math.max(V.arc.segments.min, Math.round(len * V.arc.segments.perUnit));
    const px = -dy / (len || 1);
    const py = dx / (len || 1);
    let ax = x0;
    let ay = y0;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const k = s === segs ? 0 : (Math.random() - 0.5) * 2 * V.arc.segments.kink;
      const bx = x0 + dx * t + px * k;
      const by = y0 + dy * t + py * k;
      sprites.streak(V.arc.bolt, wx(ax), h + (Math.random() - 0.5) * 0.12, wz(ay), wx(bx), h + (Math.random() - 0.5) * 0.12, wz(by));
      ax = bx;
      ay = by;
    }
  }

  function consume(sim: Sim): void {
    const frost = CONFIG.balls[sim.ballKind].wake === 'frost';
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        case 'hit': {
          // the type's chips, and gore chips: this hit just cost the body an arm
          const t = sim.zombies[e.id].type;
          burst(e.x, e.y, 0.5, 5, e.nx, e.ny, 1.4, 4, R.colors[t]);
          burst(e.x, e.y, 0.55, 4, e.nx, e.ny, 1.1, 3.2, R.colors.gore, 0.7);
          ring(e.x, e.y, 0.25, 0.8, 0xffffff, 0.25, 0.6);
          break;
        }
        case 'guard': {
          // the ball rang off a shield: a spray of the shield's chips and a
          // hard white ring, no gore — nothing was hurt. The last chip
          // (`value` 0) is the shield gone, and throws more of it
          const gone = e.value === 0;
          burst(e.x, e.y, 0.6, gone ? 12 : 6, e.nx, e.ny, gone ? 2.2 : 1.2, gone ? 4.5 : 3.6, R.colors.warden, gone ? 1.2 : 0.8);
          ring(e.x, e.y, 0.3, gone ? 1.3 : 0.9, 0xffffff, gone ? 0.4 : 0.3, 0.7);
          break;
        }
        case 'kill': {
          // two bursts: the type colour says which body, the gore fan and mist that it burst.
          // The Frost's kill shatters instead; the fire's (`value` 1) is a flare.
          const t = sim.zombies[e.id].type;
          // unmade (`value` 3, the Void): a well closing on the spot
          if (e.value === 3) {
            sprites.ring(V.void.collapse, wx(e.x), 0.45, wz(e.y), V.void.well.motes, V.void.well.radius, true);
            puff(V.void.flash, e.x, e.y, 0.5, 1);
            sprites.well(wx(e.x), wz(e.y), V.void.well.sigil, V.void.well.life, V.void.ring, 1);
            ring(e.x, e.y, 0.3, 1.2, V.void.ring, 0.4, 1.1);
            if (t === 'brute') stage.shake(0.1);
            break;
          }
          burst(e.x, e.y, 0.6, 14, e.nx, e.ny, 2.4, 5, R.colors[t], 1.4);
          if (e.value === 1) {
            puff(V.fire.lick, e.x, e.y, 0.5, V.fire.flare.licks);
            puff(V.fire.spark, e.x, e.y, 0.5, V.fire.flare.sparks, e.nx, e.ny, 2.4);
            puff(V.fire.smoke, e.x, e.y, 0.7, 2);
          } else if (e.value === 2) {
            // the Arc's kill (`value` 2): sparks and a flash
            puff(V.arc.shock, e.x, e.y, 0.5, V.arc.hop.sparks * 2);
            puff(V.arc.flash, e.x, e.y, 0.6, 1);
          } else if (frost) {
            puff(V.frost.shard, e.x, e.y, 0.5, V.frost.shatter.shards, e.nx, e.ny, 2.6);
            puff(V.frost.glint, e.x, e.y, 0.6, V.frost.shatter.glints);
          } else {
            burst(e.x, e.y, 0.45, 10, e.nx, e.ny, 1.8, 3.6, R.colors.gore, 1.1);
            puff(V.ichor.mist, e.x, e.y, 0.5, V.ichor.kill, e.nx, e.ny, 2.0);
          }
          ring(e.x, e.y, 0.3, 1.5, R.colors[t], 0.4);
          if (t === 'brute') {
            stage.shake(0.14);
            puff(V.dust.puff, e.x, e.y, 0.25, V.dust.brute);
          }
          break;
        }
        case 'blast': {
          // a detonation: core, rays, rings, licks and shrapnel, then embers, smoke and a scorch
          const rad = CONFIG.drops.blastRadius;
          burst(e.x, e.y, 0.5, V.blast.cubes, e.nx, e.ny, Math.PI * 2, 7, R.colors.blast, 1.6);
          puff(V.blast.core, e.x, e.y, 0.6, 1);
          puff(V.blast.ray, e.x, e.y, 0.55, V.blast.rays);
          puff(V.blast.lick, e.x, e.y, 0.45, V.blast.licks);
          puff(V.fire.spark, e.x, e.y, 0.5, V.blast.embers);
          puff(V.blast.smoke, e.x, e.y, 0.5, V.blast.puffs);
          sprites.mark('scorch', wx(e.x), wz(e.y), V.fire.scorch.blast, V.fire.scorch.life, V.fire.scorch.dark);
          ring(e.x, e.y, 0.4, rad * 1.15, R.colors.blast, 0.55, 1.4);
          ring(e.x, e.y, 0.2, rad * 0.6, 0xffffff, 0.3);
          stage.shake(0.3);
          break;
        }
        case 'ignite':
          puff(V.fire.lick, e.x, e.y, 0.7, V.fire.flare.licks);
          puff(V.fire.spark, e.x, e.y, 0.8, V.fire.flare.sparks);
          break;
        case 'burn':
          // a point of fire damage: nothing struck it, so no chips
          puff(V.fire.lick, e.x, e.y, 0.8, V.fire.tick.licks);
          puff(V.fire.spark, e.x, e.y, 0.9, V.fire.tick.sparks);
          break;
        case 'burnOut':
          puff(V.fire.smoke, e.x, e.y, 0.9, V.fire.out.smoke);
          break;
        case 'arc': {
          // the hit jumps: the event is from (x, y) by (nx, ny)
          const tx = e.x + e.nx;
          const ty = e.y + e.ny;
          bolt(e.x, e.y, tx, ty, 0.62);
          puff(V.arc.flash, tx, ty, 0.6, 1);
          puff(V.arc.shock, tx, ty, 0.55, V.arc.hop.sparks);
          ring(tx, ty, 0.2, 0.9, V.arc.ring, 0.25, 0.9);
          break;
        }
        case 'surge':
          // a charged contact (the Comet): a ray per point spent
          puff(V.comet.flash, e.x, e.y, 0.5, 1);
          puff(V.comet.burst, e.x, e.y, 0.5, V.comet.hit.rays * e.value, e.nx, e.ny, 2.6);
          ring(e.x, e.y, 0.2, 0.6 + 0.3 * e.value, V.comet.ring, 0.3, 1);
          break;
        case 'rift':
          // a mouth at both ends of the door, the entry's louder so the eye follows the ball
          puff(V.rift.flash, e.x, e.y, 0.5, 1);
          puff(V.rift.ray, e.x, e.y, 0.5, V.rift.portal.rays, e.nx, 0, 1.5);
          puff(V.rift.shard, e.x, e.y, 0.4, V.rift.portal.shards, e.nx, 0, 1.6);
          ring(e.x, e.y, 0.15, V.rift.portal.ring, V.rift.ring, 0.4, e.value ? 1.3 : 1.0);
          break;
        case 'breach':
          burst(e.x, CONFIG.breach.y, 0.3, 10, 0, -1, 1.2, 3, R.colors.breach, 0.8);
          ring(e.x, CONFIG.breach.y, 0.3, 1.3, R.colors.breach, 0.45, 1.3);
          stage.shake(0.12);
          break;
        case 'lifeLost':
          ring(sim.paddle.x, CONFIG.paddle.y, 0.5, 3, R.colors.breach, 0.6, 1.2);
          stage.shake(0.35);
          break;
        case 'paddle': {
          const row = CONFIG.paddles[sim.paddleKind];
          ring(e.x, e.y, 0.15, 0.55, row.edge, 0.22, 0.7);
          // this camera sees the shield's back, so what the object throws
          // (`PaddleDef.fx`) leaves its rim; the ball's halo and the rim itself
          // say the rest (`ball.ts`, `paddle.ts`)
          const rim = row.build.height;
          switch (row.fx.catch) {
            case 'sparks': puff(V.fire.spark, e.x, e.y, rim, 5, 0, 1, 1.4); break;
            case 'dust': puff(V.dust.puff, e.x, e.y, rim, 3, 0, 1, 1.8); break;
            case 'splinters': puff(V.splinters, e.x, e.y, rim, 5, 0, 1, 1.6); break;
            default: break;
          }
          // rime a step up the lane: the road under the face is behind the bearer
          if (frost) sprites.mark('rime', wx(e.x), wz(e.y + 0.6), V.frost.rime.size, V.frost.rime.life, V.frost.rime.gain, V.frost.rime.colour);
          break;
        }
        case 'cut': {
          // streaks off the rim the way it was swung, more the harder: from
          // the rim, since the face below it is hidden from this camera
          const n = Math.round(V.cut.n[0] + (V.cut.n[1] - V.cut.n[0]) * e.value);
          puff(V.cut.streak, e.x, e.y, CONFIG.paddles[sim.paddleKind].build.height, n, e.nx, V.cut.lean, V.cut.spread);
          break;
        }
        case 'pulse':
          ring(e.x, e.y, 0.3, sim.active.radius, CONFIG.paddles[sim.paddleKind].edge, 0.5, 1.1);
          stage.shake(0.1);
          break;
        case 'bash':
          // the Brawler's: a short ring off the bar's face, a jolt, no more
          ring(e.x, e.y, 0.2, 1.1, CONFIG.paddles[sim.paddleKind].edge, 0.35, 0.45);
          stage.shake(0.04);
          break;
        case 'wall':
        case 'hazard':
          // what the struck thing throws is the set's (`set/react.ts`)
          ring(e.x, e.y, 0.1, 0.4, 0xffffff, 0.18, 0.35);
          puff(V.dust.puff, e.x, e.y, 0.3, V.dust.wall, e.nx, e.ny, 1.4);
          if (frost) sprites.mark('rime', wx(e.x), wz(e.y), V.frost.rime.size, V.frost.rime.life, V.frost.rime.gain, V.frost.rime.colour);
          break;
        case 'catch': {
          const kind = DROPS[e.value] ?? 'multi';
          burst(e.x, e.y, 0.4, 10, 0, 1, Math.PI * 2, 3.5, R.colors[kind], 0.8);
          ring(e.x, e.y, 0.3, 1.4, R.colors[kind], 0.45, 1.2);
          break;
        }
        case 'drop':
          ring(e.x, e.y, 0.1, 0.5, R.colors[DROPS[e.value] ?? 'multi'], 0.3);
          break;
        case 'gapCrack':
          burst(e.x, e.y, 0.5, 8, e.nx, e.ny, 1.6, 4, 0x74603f, 0.9);
          puff(V.dust.puff, e.x, e.y, 0.4, V.dust.plank, e.nx, e.ny, 1.6);
          ring(e.x, e.y, 0.15, 0.7, 0xffa53c, 0.35, 0.8);
          break;
        case 'gapBreak':
          burst(e.x, e.y, 0.6, 22, e.nx, e.ny, 2.6, 6, 0x74603f, 1.4);
          puff(V.dust.puff, e.x, e.y, 0.4, V.dust.plank * 2, e.nx, e.ny, 2.2);
          ring(e.x, e.y, 0.3, 1.6, 0xffa53c, 0.55, 1.3);
          stage.shake(0.2);
          break;
        case 'fall':
          // over the edge: the body's own colour, not the breach's red
          burst(e.x, e.y, 0.3, 9, e.nx, 0, 1.2, 3.2, R.colors.chip, 0.7);
          puff(V.dust.puff, e.x, e.y, 0.3, V.dust.fall, e.nx, 0, 1.2);
          ring(e.x, e.y, 0.2, 1.0, R.colors[sim.zombies[e.id].type], 0.4, 0.9);
          break;
        case 'ballLost':
          // a ring where it left, amber down the steps (`value` 1), where it cost no life
          ring(e.x, e.y, 0.2, 1.1, e.value ? 0xffa53c : R.colors.breach, 0.45, 0.9);
          break;
        default:
          break;
      }
    }
  }

  function update(dt: number): void {
    for (let i = 0; i < N_PIECES; i++) {
      if (P.life[i] <= 0) { pieces.setMatrixAt(i, zero.matrix); continue; }
      P.life[i] -= dt;
      P.vy[i] += GRAVITY * dt;
      P.x[i] += P.vx[i] * dt;
      P.y[i] += P.vy[i] * dt;
      P.z[i] += P.vz[i] * dt;
      if (P.y[i] < 0.055) {
        P.y[i] = 0.055;
        P.vy[i] = -P.vy[i] * 0.3;
        P.vx[i] *= 0.6;
        P.vz[i] *= 0.6;
      }
      const s = Math.min(1, P.life[i] / 0.3);
      dummy.position.set(P.x[i], P.y[i], P.z[i]);
      dummy.rotation.set(P.spin[i] * P.life[i], P.spin[i], 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pieces.setMatrixAt(i, dummy.matrix);
    }
    pieces.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < N_RINGS; i++) {
      if (G.life[i] <= 0) { rings.setMatrixAt(i, zero.matrix); continue; }
      G.life[i] -= dt;
      const u = 1 - Math.max(0, G.life[i]) / G.max[i];
      const e = 1 - (1 - u) * (1 - u);
      const r = G.r0[i] + (G.r1[i] - G.r0[i]) * e;
      dummy.position.set(G.x[i], 0.02, G.z[i]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(r);
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
      const fade = 1 - e;
      color.setRGB(G.r[i] * fade, G.g[i] * fade, G.b[i] * fade);
      rings.setColorAt(i, color);
    }
    rings.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
  }

  function reset(): void {
    P.life.fill(0);
    G.life.fill(0);
  }

  return { consume, update, reset };
}
