// The presentation: every moving thing the sim owns, drawn instanced. Reads
// the sim, never writes it. Bodies are the prim puppets (puppet.ts — stage
// two of the plan's representation ladder, §3); this file keeps the paddle,
// balls, drops, and the honest hit ring + shadow under every body.

import {
  AdditiveBlending, CircleGeometry, Color, IcosahedronGeometry, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, PlaneGeometry, Quaternion,
  RingGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CONFIG, type BallKind, type DropKind, type EncounterDef, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { LAYER, type Stage } from './stage.ts';
import { approach, lerp } from '../math.ts';
import { glowQuad, glowTexture } from './glow.ts';
import { instanced } from './instanced.ts';
import { Puppets } from './puppet.ts';
import { fadeByInstance, shadowSprite } from './shadow.ts';
import { type Casters, type Shadow, createCasters, shadowAt } from './set/dress.ts';

const R = CONFIG.render;
/** one ring and one shadow per zombie slot — the sim's pool, not a guess */
const POOL = CONFIG.pools.zombies;

export interface View {
  /** The board is set somewhere: light the horde for it (`Puppets.show`) and
   *  take the lights it will throw its shadows by. Everything else here is
   *  game furniture and looks the same in every scene. */
  show(enc: EncounterDef, lights: Casters): void;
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

  // ── balls ─────────────────────────────────────────────────────────────
  // A ball is a CORE (opaque, lit, faceted — its identity) inside a GLOW
  // (additive, unlit — its energy), trailing the glow colour behind it. One
  // pair of meshes per variant in CONFIG.balls, because variants may differ in
  // facet count and so cannot share a geometry; an unused variant draws
  // nothing, since its count stays 0.
  const glowSprite = glowTexture();
  // the camera never rotates, so "facing the camera" is one quaternion, taken
  // once — the glow quads and the trail are billboards on it
  const faceCamera = stage.camera.quaternion.clone();
  const N_BALLS = CONFIG.ball.maxBalls;
  const TRAIL = Math.max(...Object.values(CONFIG.balls).map((d) => d.trail));
  const BALL_KINDS = Object.keys(CONFIG.balls) as BallKind[];
  const ballMesh: Record<string, { core: InstancedMesh; glow: InstancedMesh }> = {};
  for (const k of BALL_KINDS) {
    const def = CONFIG.balls[k];
    ballMesh[k] = {
      core: pooled(
        new IcosahedronGeometry(CONFIG.ball.r, def.facets),
        new MeshStandardMaterial({ color: def.core, emissive: def.core, emissiveIntensity: 0.75, roughness: 0.35, flatShading: true }),
        N_BALLS,
      ),
      glow: pooled(
        glowQuad(),
        new MeshBasicMaterial({
          map: glowSprite, transparent: true, opacity: def.glowOpacity,
          depthWrite: false, blending: AdditiveBlending,
        }),
        N_BALLS,
      ),
    };
  }
  const shadowGeo = new CircleGeometry(CONFIG.ball.r * 1.35, 18);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadows = pooled(shadowGeo, new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }), N_BALLS);
  const trail = pooled(
    glowQuad(),
    new MeshBasicMaterial({ map: glowSprite, transparent: true, opacity: 0.8, depthWrite: false, blending: AdditiveBlending }),
    N_BALLS * TRAIL,
  );
  // per ball, carried between frames: its spin, and how much a contact is
  // still squashing and flaring it
  const spin = new Float32Array(N_BALLS);
  const squash = new Float32Array(N_BALLS);
  const flash = new Float32Array(N_BALLS);
  const lastVx = new Float32Array(N_BALLS);
  const lastVy = new Float32Array(N_BALLS);
  const travel = new Vector3();
  const axisX = new Vector3(1, 0, 0);
  const qAim = new Quaternion();
  const qSpin = new Quaternion();
  const glowTint = new Color();
  // per ball, a ring of recent world positions (x, z), sampled on a clock so
  // trail length is a distance, not a frame count
  const trailX = new Float32Array(N_BALLS * TRAIL);
  const trailZ = new Float32Array(N_BALLS * TRAIL);
  const trailHead = new Int32Array(N_BALLS);
  const trailFill = new Int32Array(N_BALLS);
  let trailClock = 0;

  // ── zombies: the honest hit ring, and the shadow each one throws ──
  const ringGeo = new RingGeometry(0.94, 1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = pooled(ringGeo, new MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }), POOL);
  // A silhouette stretched away from whatever is lighting the body, by the
  // same maths the dresser bakes the props' shadows with. It replaced a plain
  // disc under each body and costs the same one draw call — a shadow that
  // swings round a lamp as a body passes it is most of what the street's
  // light is for, and out in the dark it still leaves a mark to stand on.
  const shadowGeoZ = new PlaneGeometry(2, 2);
  shadowGeoZ.rotateX(-Math.PI / 2);
  const zShadowMat = new MeshBasicMaterial({ map: shadowSprite(), color: 0x000000, transparent: true, depthWrite: false, vertexColors: true });
  fadeByInstance(shadowGeoZ, zShadowMat);
  const zShadows = pooled(shadowGeoZ, zShadowMat, POOL);
  zShadows.renderOrder = LAYER.shadow;
  zShadows.name = 'bodyShadows';
  const lights = createCasters();
  const cast: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };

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


  function update(sim: Sim, alpha: number, dt: number): void {
    time += dt;
    const tick = sim.tick;

    // paddle
    const px = lerp(sim.paddle.px, sim.paddle.x, alpha);
    paddle.position.x = wx(px);
    paddle.position.z = wz(sim.paddle.y);
    paddleFlash = Math.max(0, paddleFlash - dt * 4);
    paddleMat.emissiveIntensity = 0.35 + paddleFlash * 1.2;

    // ── balls ───────────────────────────────────────────────────────────
    // Identity stays in the CORE; the ball's STATE tints only the GLOW, so an
    // upgraded ball still reads as itself while it is empowered.
    const FX = CONFIG.ballFx;
    const piercing = sim.piercing();
    const stateColor = sim.mods.blast > 0 ? R.colors.blast : piercing ? R.colors.pierce : null;
    const sampleTrail = (trailClock += dt) >= FX.trailStep;
    if (sampleTrail) trailClock = 0;
    const counts: Record<string, number> = {};
    for (const k of BALL_KINDS) counts[k] = 0;
    let nb = 0;
    let nt = 0;
    for (const b of sim.balls) {
      if (!b.alive) { trailFill[b.id] = 0; squash[b.id] = flash[b.id] = 0; continue; }
      const def = CONFIG.balls[b.kind];
      const x = wx(lerp(b.px, b.x, alpha));
      const z = wz(lerp(b.py, b.y, alpha));
      const speed = Math.hypot(b.vx, b.vy);

      // A REBOUND IS A CHANGE OF DIRECTION, whoever caused it. Reading it off
      // the velocity catches walls, the paddle and bodies alike, and needs no
      // ball id on the events — which 'hit' and 'kill' do not carry, since
      // their id is the zombie's.
      if (!b.attached && speed > 0) {
        const dot = (b.vx * lastVx[b.id] + b.vy * lastVy[b.id]) / Math.max(1e-6, speed * Math.hypot(lastVx[b.id], lastVy[b.id]));
        // both components, because a dead-centre paddle catch leaves vx
        // exactly 0 (sin(0)) and testing vx alone reads that as "no previous
        // sample" — losing the squash on the very next rebound
        const hadLast = lastVx[b.id] !== 0 || lastVy[b.id] !== 0;
        if (hadLast && dot < 0.93) { squash[b.id] = 1; flash[b.id] = 1; }
      }
      lastVx[b.id] = b.vx;
      lastVy[b.id] = b.vy;
      squash[b.id] *= 1 - approach(FX.squashEase, dt);
      flash[b.id] *= 1 - approach(FX.flashEase, dt);

      // Along the direction of travel: longer the faster it goes, shorter the
      // moment it lands a hit. Volume is preserved, so it thins as it
      // stretches. The hit shape never changes — this is presentation.
      const k = Math.min(1, speed / FX.stretchAt);
      const long = Math.max(0.35, 1 + (FX.stretch - 1) * k - FX.squash * squash[b.id]);
      const cross = 1 / Math.sqrt(long);
      if (speed > 1e-4) travel.set(b.vx / speed, 0, -b.vy / speed);
      else travel.set(1, 0, 0);
      qAim.setFromUnitVectors(axisX, travel);
      spin[b.id] = (spin[b.id] + def.spin * k * dt * Math.PI * 2) % (Math.PI * 2);
      qSpin.setFromAxisAngle(travel, spin[b.id]);

      dummy.position.set(x, CONFIG.ball.r, z);
      dummy.quaternion.copy(qSpin).multiply(qAim);
      dummy.scale.set(long, cross, cross);
      dummy.updateMatrix();
      const slot = counts[b.kind]++;
      const mesh = ballMesh[b.kind];
      mesh.core.setMatrixAt(slot, dummy.matrix);

      // the glow: the variant's colour, pulled toward whatever state the ball
      // is in, and flared by a fresh contact
      glowTint.set(def.glow);
      if (stateColor !== null) glowTint.lerp(color.set(stateColor), 0.75);
      glowTint.multiplyScalar(1 + FX.flash * flash[b.id]);
      dummy.quaternion.copy(faceCamera);
      dummy.scale.setScalar(CONFIG.ball.r * def.halo);
      dummy.updateMatrix();
      mesh.glow.setMatrixAt(slot, dummy.matrix);
      mesh.glow.setColorAt(slot, glowTint);

      dummy.position.set(x, 0.007, z);
      dummy.quaternion.identity();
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
        // taper in BOTH size and brightness — a trail that only shrinks reads
        // as a string of beads, one that only fades reads as a smear
        const fill = Math.min(trailFill[b.id], def.trail);
        for (let j = 1; j < fill; j++) {
          const u = 1 - j / def.trail;
          const idx = b.id * TRAIL + ((trailHead[b.id] - j + TRAIL) % TRAIL);
          dummy.position.set(trailX[idx], CONFIG.ball.r, trailZ[idx]);
          dummy.quaternion.copy(faceCamera);
          // widest at the head, narrowing to a point — and never snapping to
          // nothing, which is what made it read as three beads and a gap
          dummy.scale.setScalar(CONFIG.ball.r * (0.4 + 1.1 * u));
          dummy.updateMatrix();
          trail.setMatrixAt(nt, dummy.matrix);
          trail.setColorAt(nt, color.copy(glowTint).multiplyScalar(u * u));
          nt++;
        }
      } else {
        trailFill[b.id] = 0;
      }
    }
    for (const k of BALL_KINDS) {
      const m = ballMesh[k];
      m.core.count = m.glow.count = counts[k];
      m.core.instanceMatrix.needsUpdate = true;
      m.glow.instanceMatrix.needsUpdate = true;
      if (m.glow.instanceColor) m.glow.instanceColor.needsUpdate = true;
    }
    shadows.count = nb;
    trail.count = nt;
    shadows.instanceMatrix.needsUpdate = true;
    trail.instanceMatrix.needsUpdate = true;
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
      // its shadow: anchored at the feet, stretched away from the light
      shadowAt(lights, lerp(z.px, z.x, alpha), lerp(z.py, z.y, alpha), CONFIG.zombies[z.type].height, cast);
      const half = (cast.len + z.r) / 2;
      dummy.position.set(x + cast.dx * half, 0.008, zz - cast.dy * half);
      dummy.rotation.set(0, Math.atan2(cast.dy, cast.dx), 0);
      dummy.scale.set(half + z.r * 0.5, 1, z.r * 0.85);
      dummy.updateMatrix();
      zShadows.setMatrixAt(nh, dummy.matrix);
      zShadows.setColorAt(nh, color.setScalar(cast.alpha));
      nh++;
    }
    rings.count = nh;
    zShadows.count = nh;
    rings.instanceMatrix.needsUpdate = true;
    zShadows.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    if (zShadows.instanceColor) zShadows.instanceColor.needsUpdate = true;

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
    // …and every per-ball carry-over. A stale lastV reads as a direction
    // change on the first frame of the next run, i.e. a rebound that never
    // happened, complete with its squash and flare.
    spin.fill(0);
    squash.fill(0);
    flash.fill(0);
    lastVx.fill(0);
    lastVy.fill(0);
    paddleFlash = 0;
    puppets.reset();
  }

  return {
    show(enc, scene) {
      puppets.show(CONFIG.scenes[enc.scene]);
      lights.kx = scene.kx;
      lights.ky = scene.ky;
      lights.kStretch = scene.kStretch;
      lights.n = scene.n;
      lights.x.set(scene.x);
      lights.y.set(scene.y);
      lights.h.set(scene.h);
    },
    update, consume, reset,
  };
}
