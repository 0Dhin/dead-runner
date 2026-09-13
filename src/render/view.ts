// The presentation: every moving thing the sim owns, drawn instanced. Reads
// the sim, never writes it. Bodies are the prim puppets (puppet.ts — stage
// two of the plan's representation ladder, §3); this file keeps the paddle,
// balls, drops, and the honest hit ring + shadow under every body.

import {
  AdditiveBlending, CircleGeometry, Color, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, RingGeometry,
  SphereGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CONFIG, type DropKind, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import type { Stage } from './stage.ts';
import { instanced } from './instanced.ts';
import { Puppets } from './puppet.ts';

const R = CONFIG.render;
/** one ring and one shadow per zombie slot — the sim's pool, not a guess */
const POOL = CONFIG.pools.zombies;

export interface View {
  update(sim: Sim, alpha: number, dt: number): void;
  /** once per sim step: flashes keyed off events */
  consume(sim: Sim): void;
  reset(): void;
}

export function createView(stage: Stage): View {
  const { scene, wx, wz } = stage;
  const dummy = new Object3D();
  const color = new Color();
  const white = new Color(R.colors.stagger);
  const red = new Color(R.colors.breach);
  let time = 0;
  const puppets = new Puppets(stage);

  const typeColor: Record<ZombieType, Color> = {
    walker: new Color(R.colors.walker),
    runner: new Color(R.colors.runner),
    brute: new Color(R.colors.brute),
  };
  const dropColor: Record<DropKind, Color> = {
    multi: new Color(R.colors.multi),
    pierce: new Color(R.colors.pierce),
    blast: new Color(R.colors.blast),
  };

  // this file packs live instances from the front and sets `count` per frame,
  // so unlike fx/puppet it starts every mesh empty
  const pooled = (geo: InstancedMesh['geometry'], mat: InstancedMesh['material'], n: number): InstancedMesh => {
    const m = instanced(scene, geo, mat as never, n);
    m.count = 0;
    return m;
  };

  // ── paddle ────────────────────────────────────────────────────────────
  const paddleMat = new MeshStandardMaterial({ color: R.colors.paddle, emissive: R.colors.paddle, emissiveIntensity: 0.35, roughness: 0.35 });
  const paddle = new Mesh(new RoundedBoxGeometry(CONFIG.paddle.w, 0.3, CONFIG.paddle.h, 3, 0.1), paddleMat);
  paddle.position.y = 0.15;
  scene.add(paddle);
  let paddleFlash = 0;

  // ── balls: body, floor shadow, trail ──────────────────────────────────
  const N_BALLS = CONFIG.ball.maxBalls;
  const ballMat = new MeshStandardMaterial({ color: R.colors.ball, emissive: R.colors.ball, emissiveIntensity: 0.9, roughness: 0.3 });
  const balls = pooled(new SphereGeometry(CONFIG.ball.r, 18, 12), ballMat, N_BALLS);
  const shadowGeo = new CircleGeometry(CONFIG.ball.r * 1.35, 18);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadows = pooled(shadowGeo, new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }), N_BALLS);
  const TRAIL = R.trail;
  const trail = pooled(
    new SphereGeometry(CONFIG.ball.r * 0.85, 8, 6),
    new MeshBasicMaterial({ color: R.colors.ball, transparent: true, opacity: 0.28, depthWrite: false, blending: AdditiveBlending }),
    N_BALLS * TRAIL,
  );
  // per ball, a ring of recent world positions (x, z), sampled on a clock so
  // trail length is a distance, not a frame count
  const trailX = new Float32Array(N_BALLS * TRAIL);
  const trailZ = new Float32Array(N_BALLS * TRAIL);
  const trailHead = new Int32Array(N_BALLS);
  const trailFill = new Int32Array(N_BALLS);
  let trailClock = 0;
  const ballTint = new Color();

  // ── zombies: the honest hit ring and a grounding shadow; the bodies are puppets ──
  const ringGeo = new RingGeometry(0.94, 1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = pooled(ringGeo, new MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }), POOL);
  const discGeo = new CircleGeometry(1, 24);
  discGeo.rotateX(-Math.PI / 2);
  const zShadows = pooled(discGeo, new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }), POOL);

  // ── drops ─────────────────────────────────────────────────────────────
  const N_DROPS = CONFIG.pools.drops;
  const drops = pooled(
    new OctahedronGeometry(CONFIG.drops.r, 0),
    new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.3 }),
    N_DROPS,
  );
  const dropShadowGeo = new CircleGeometry(CONFIG.drops.r, 12);
  dropShadowGeo.rotateX(-Math.PI / 2);
  const dropRings = pooled(dropShadowGeo, new MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false }), N_DROPS);

  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

  function update(sim: Sim, alpha: number, dt: number): void {
    time += dt;
    const tick = sim.tick;

    // paddle
    const px = lerp(sim.paddle.px, sim.paddle.x, alpha);
    paddle.position.x = wx(px);
    paddle.position.z = wz(sim.paddle.y);
    paddleFlash = Math.max(0, paddleFlash - dt * 4);
    paddleMat.emissiveIntensity = 0.35 + paddleFlash * 1.2;

    // balls
    const piercing = sim.piercing();
    ballTint.set(R.colors.ball);
    if (sim.mods.blast > 0) ballTint.set(R.colors.blast);
    else if (piercing) ballTint.set(R.colors.pierce);
    const sampleTrail = (trailClock += dt) >= 0.009;
    if (sampleTrail) trailClock = 0;
    let nb = 0;
    let nt = 0;
    for (const b of sim.balls) {
      if (!b.alive) { trailFill[b.id] = 0; continue; }
      const x = wx(lerp(b.px, b.x, alpha));
      const z = wz(lerp(b.py, b.y, alpha));
      dummy.position.set(x, b.r, z);
      dummy.quaternion.identity();
      const pulse = sim.mods.blast > 0 ? 1 + Math.sin(time * 18) * 0.12 : 1;
      dummy.scale.setScalar(pulse);
      dummy.updateMatrix();
      balls.setMatrixAt(nb, dummy.matrix);
      balls.setColorAt(nb, ballTint);
      dummy.position.y = 0.007;
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      shadows.setMatrixAt(nb, dummy.matrix);
      nb++;

      if (!b.attached) {
        if (sampleTrail) {
          const h = trailHead[b.id] = (trailHead[b.id] + 1) % TRAIL;
          trailX[b.id * TRAIL + h] = x;
          trailZ[b.id * TRAIL + h] = z;
          if (trailFill[b.id] < TRAIL) trailFill[b.id]++;
        }
        const fill = trailFill[b.id];
        for (let k = 1; k < fill; k++) {
          const idx = b.id * TRAIL + ((trailHead[b.id] - k + TRAIL) % TRAIL);
          dummy.position.set(trailX[idx], b.r, trailZ[idx]);
          dummy.scale.setScalar(1 - k / TRAIL);
          dummy.updateMatrix();
          trail.setMatrixAt(nt, dummy.matrix);
          trail.setColorAt(nt, ballTint);
          nt++;
        }
      } else {
        trailFill[b.id] = 0;
      }
    }
    balls.count = nb;
    shadows.count = nb;
    trail.count = nt;
    balls.instanceMatrix.needsUpdate = true;
    shadows.instanceMatrix.needsUpdate = true;
    trail.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    if (trail.instanceColor) trail.instanceColor.needsUpdate = true;

    // the horde: bodies are puppets; here only the floor marks. A body's ring
    // is its honest hit shape, and it goes red the moment that body commits to
    // the line — the telegraph is per body now, not one beat for everyone.
    let nh = 0;
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      if (!z.alive) continue;
      const x = wx(lerp(z.px, z.x, alpha));
      const zz = wz(lerp(z.py, z.y, alpha));
      dummy.position.set(x, 0.012, zz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(z.r);
      dummy.updateMatrix();
      rings.setMatrixAt(nh, dummy.matrix);
      color.copy(typeColor[z.type]);
      if (z.commitAt >= 0) color.lerp(red, 0.75 + 0.25 * Math.sin(time * 14));
      if (z.staggerUntil > tick) color.lerp(white, 0.6);
      rings.setColorAt(nh, color);
      dummy.position.y = 0.008;
      dummy.scale.setScalar(z.r * 0.72);
      dummy.updateMatrix();
      zShadows.setMatrixAt(nh, dummy.matrix);
      nh++;
    }
    rings.count = nh;
    zShadows.count = nh;
    rings.instanceMatrix.needsUpdate = true;
    zShadows.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;

    puppets.update(sim, alpha, dt);

    // drops
    let nd = 0;
    for (const d of sim.drops) {
      if (!d.alive) continue;
      const x = wx(d.x);
      const z = wz(lerp(d.py, d.y, alpha));
      dummy.position.set(x, 0.42 + Math.sin(time * 4 + d.id) * 0.06, z);
      dummy.rotation.set(0, time * 2.4 + d.id, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      drops.setMatrixAt(nd, dummy.matrix);
      drops.setColorAt(nd, dropColor[d.kind]);
      dummy.position.y = 0.008;
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dropRings.setMatrixAt(nd, dummy.matrix);
      dropRings.setColorAt(nd, dropColor[d.kind]);
      nd++;
    }
    drops.count = nd;
    dropRings.count = nd;
    drops.instanceMatrix.needsUpdate = true;
    dropRings.instanceMatrix.needsUpdate = true;
    if (drops.instanceColor) drops.instanceColor.needsUpdate = true;
    if (dropRings.instanceColor) dropRings.instanceColor.needsUpdate = true;
  }

  function consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      if (e.kind === 'paddle' || e.kind === 'catch') paddleFlash = 1;
    }
    puppets.consume(sim);
  }

  function reset(): void {
    trailFill.fill(0);
    paddleFlash = 0;
    puppets.reset();
  }

  return { update, consume, reset };
}
