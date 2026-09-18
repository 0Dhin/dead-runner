// Hit feedback: pooled debris cubes and floor rings, driven by sim events.
// Presentation-only physics (render dt, gravity, one floor bounce) — none of
// it can touch the game. Everything is a fixed-size InstancedMesh; a dead
// slot is a zero-scale matrix, so there is no allocation and no compaction.

import {
  AdditiveBlending, BoxGeometry, Color, DoubleSide, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, RingGeometry,
} from 'three';
import { CONFIG, type DropKind } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { instanced } from './instanced.ts';
import type { Stage } from './stage.ts';

const R = CONFIG.render;
const N_PIECES = 192;
const N_RINGS = 32;
const GRAVITY = -18;
const DROPS: DropKind[] = ['multi', 'pierce', 'blast'];

export interface Fx {
  consume(sim: Sim): void;
  update(dt: number): void;
  reset(): void;
}

export function createFx(stage: Stage): Fx {
  const { scene, wx, wz } = stage;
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
  const rings = instanced(
    scene,
    ringGeo,
    new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide }),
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

  function consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        case 'hit': {
          // the type's chips carry the read; a few gore chips say WOUNDED —
          // this is the hit that just cost the body a forearm (puppet.ts)
          const t = sim.zombies[e.id].type;
          burst(e.x, e.y, 0.5, 5, e.nx, e.ny, 1.4, 4, R.colors[t]);
          burst(e.x, e.y, 0.55, 4, e.nx, e.ny, 1.1, 3.2, R.colors.gore, 0.7);
          ring(e.x, e.y, 0.25, 0.8, 0xffffff, 0.25, 0.6);
          break;
        }
        case 'kill': {
          // two bursts on purpose: the type colour is the spray that says
          // WHICH body burst, the gore is the low, heavy fan that says it
          // BURST — one burst in a mixed colour said neither
          const t = sim.zombies[e.id].type;
          burst(e.x, e.y, 0.6, 14, e.nx, e.ny, 2.4, 5, R.colors[t], 1.4);
          burst(e.x, e.y, 0.45, 10, e.nx, e.ny, 1.8, 3.6, R.colors.gore, 1.1);
          ring(e.x, e.y, 0.3, 1.5, R.colors[t], 0.4);
          // the biggest body landing is felt, not just seen
          if (t === 'brute') stage.shake(0.14);
          break;
        }
        case 'blast':
          burst(e.x, e.y, 0.5, 36, e.nx, e.ny, Math.PI * 2, 7, R.colors.blast, 1.6);
          ring(e.x, e.y, 0.4, CONFIG.drops.blastRadius * 1.15, R.colors.blast, 0.55, 1.4);
          ring(e.x, e.y, 0.2, CONFIG.drops.blastRadius * 0.6, 0xffffff, 0.3);
          stage.shake(0.3);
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
        case 'paddle':
          ring(e.x, e.y, 0.15, 0.55, CONFIG.paddles[sim.paddleKind].edge, 0.22, 0.7);
          break;
        case 'pulse':
          // the shove, as a ring the size of its reach in the row's own colour
          ring(e.x, e.y, 0.3, sim.active.radius, CONFIG.paddles[sim.paddleKind].edge, 0.5, 1.1);
          stage.shake(0.1);
          break;
        case 'wall':
          // a ring, and a few grey chips off the barricade: the sound of
          // concrete, since the barrier's face toward the lane cannot be seen
          ring(e.x, e.y, 0.1, 0.4, 0xffffff, 0.18, 0.35);
          burst(e.x, e.y, 0.25, 3, e.nx, e.ny, 1.3, 2.6, R.colors.chip, 0.5);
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
          // a plank down: splinters off the boards, and a warning ring
          burst(e.x, e.y, 0.5, 8, e.nx, e.ny, 1.6, 4, 0x74603f, 0.9);
          ring(e.x, e.y, 0.15, 0.7, 0xffa53c, 0.35, 0.8);
          break;
        case 'gapBreak':
          // the cordon gives way: the loudest thing a wall ever does here
          burst(e.x, e.y, 0.6, 22, e.nx, e.ny, 2.6, 6, 0x74603f, 1.4);
          ring(e.x, e.y, 0.3, 1.6, 0xffa53c, 0.55, 1.3);
          stage.shake(0.2);
          break;
        case 'fall':
          // over the edge: dust off the lip, and a ring where it went, in
          // the body's own colour — the drop is the wall's language, not the
          // breach's, so no red
          burst(e.x, e.y, 0.3, 9, e.nx, 0, 1.2, 3.2, R.colors.chip, 0.7);
          ring(e.x, e.y, 0.2, 1.0, R.colors[sim.zombies[e.id].type], 0.4, 0.9);
          break;
        case 'ballLost':
          // said WHERE it happened, which matters most when the ball left
          // through a broken cordon mid-wall — a life mark dropping with no
          // ring at the hole reads as the game cheating. Below the paddle
          // the ring is off screen and costs nothing. DOWN THE STEPS
          // (`value` 1) it cost no life, so the ring is the hazard's amber
          // and not the breach's red: red is a life's language.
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
