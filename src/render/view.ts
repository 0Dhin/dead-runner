// The presentation of what the sim owns, drawn instanced; it reads the sim and
// never writes it. The bodies, the paddle and the ball are rigs of their own
// (`puppet.ts`, `paddle.ts`, `ball.ts`); this keeps the drops, the gap's planks,
// and each body's hit ring, lamp shadow and stain.

import {
  AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute,
  InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, PlaneGeometry,
  Quaternion, RingGeometry, Vector3,
} from 'three';
import { CONFIG, type DropKind, type EncounterDef, type Look, type PackKind, type PaddleKind, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { LAYER, type Stage } from './stage.ts';
import { lerp, smoothstep } from '../math.ts';
import { glowQuad, glowTexture } from './glow.ts';
import { instanced } from './instanced.ts';
import { liftAt, shieldLift } from './lift.ts';
import { createAimGuide } from './aim.ts';
import { createBallRig, energyMaterial } from './ball.ts';
import { createPaddleRig } from './paddle.ts';
import { Puppets } from './puppet.ts';
import { shadowMaterial, shadowSprite } from './shadow.ts';
import type { Sprites } from './vfx.ts';
import { type SceneLight, type Shadow, shadowAt } from './set/light.ts';
/** scratch: the Beacon's rim colour, linear */
const beaconTint = new Color();

const R = CONFIG.render;
const DROP_FORMS = ['cluster', 'lance', 'canister'] as const;
/** a fire's ground pool leaves `spare` lights for the pickups drawn after it */
const GL = CONFIG.render.groundLight;
/** one ring and one shadow per zombie slot */
const POOL = CONFIG.pools.zombies;

export interface View {
  /** stand the horde in the board's place and take the scenery's light */
  show(enc: EncounterDef, light: SceneLight): void;
  /** the bearer dressed as a person; kept by identity (`PaddleRig.wear`) */
  wear(look: Look): void;
  /** the fallen on this board: their look, for the marked body to wear in its
   *  colours; the glow they carry, as a ring and a pool; and the shield slung
   *  on their back */
  fallen(who: Look | null, glow: number | null, shield?: PaddleKind | null): void;
  /** the pack on the bearer's back; null (the studio's) for none */
  pack(kind: PackKind | null): void;
  paint(body: number | null): void;
  /** the shield drawn, if not the sim's (the live hero's) */
  shield(kind: PaddleKind | null): void;
  drive(unit: boolean): void;
  /** whether the board is past midnight, for the bearer's low hours */
  hour(pastMidnight: boolean): void;
  /** the studio's: the shield without the bearer, facing the lens… */
  alone(on: boolean): void;
  /** …and the pack without either */
  packOnly(on: boolean): void;
  /** the harness's way to pose a dive to `side` */
  demo(what: 'dive', side: number): void;
  presence(j: number): number;
  /** a block's first instance in the packed bodies mesh, or −1 while dark: the harnesses' way in */
  bodyAt(block: number): number;
  /** `emit` false (a paused board) stops the weather spawning; what is in the air finishes */
  update(sim: Sim, alpha: number, dt: number, emit?: boolean): void;
  consume(sim: Sim): void;
  reset(): void;
  /** the board's chrome: paddle, balls, rings, drops — off under a screen; the bodies stay */
  chrome(on: boolean): void;
  /** the board is being played, with nothing over it: the throw's guide may
   *  show (`render/aim.ts`). Off until the app says so, so the studio never draws it */
  guide(on: boolean): void;
  /** the live hero's pass: show the rig, and the balls unless `balls` is
   *  false, for one render under a screen */
  hero(on: boolean, balls?: boolean): void;
  /** the rig in its display pose (`PaddleRig.showcase`), while a hero plate is up */
  showcase(on: boolean): void;
  /** the rig sitting for a portrait (`PaddleRig.sit`), for the one frame the
   *  still is taken in (`hero(true, false)`: the rig without the balls) */
  sit(on: boolean): void;
}

export function createView(stage: Stage, sprites: Sprites): View {
  const { scene, wx, wz } = stage;
  const V = CONFIG.vfx;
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
    warden: new Color(R.colors.warden),
  };
  const dropColor: Record<DropKind, Color> = {
    multi: new Color(R.colors.multi),
    pierce: new Color(R.colors.pierce),
    blast: new Color(R.colors.blast),
  };
  /** a ring takes the hue of what is on the body: frost, fire, the Arc, the Void */
  const chillColor = new Color(CONFIG.balls.frost.glow);
  const fireColor = new Color(V.fire.ring);
  // the fallen's colour: what they carry, or the plain tint
  const fallenColor = new Color(R.colors.fallen);
  let fallenGain = 0;
  const arcColor = new Color(V.arc.ring);
  const voidColor = new Color(V.void.ring);
  /** until when (drawn time) a body stays shocked after an arc lands on it */
  const shockUntil = new Float32Array(POOL);
  // a body's own weather, per body per second with the fraction carried, so the
  // density is the same at any frame rate
  const burnAcc = new Float32Array(POOL);
  const burnN = new Int32Array(POOL);
  const chillAcc = new Float32Array(POOL);
  const chillN = new Int32Array(POOL);
  const corpseFire = new Float32Array(CONFIG.pools.corpses);
  const scorched = new Int32Array(CONFIG.pools.corpses).fill(-1);
  // a body falling into the void: the pixels it owes, and the generation whose burst is spent
  const derez = new Float32Array(CONFIG.pools.corpses);
  const derezGen = new Int32Array(CONFIG.pools.corpses).fill(-1);
  const burst = new Int32Array(CONFIG.pools.corpses).fill(-1);
  const fallAt = { x: 0, y: 0, z: 0 };
  let chromeOn = true;

  // this file packs from the front and sets `count` per frame, so every mesh starts empty
  const pooled = (geo: InstancedMesh['geometry'], mat: InstancedMesh['material'], n: number): InstancedMesh => {
    const m = instanced(scene, geo, mat as never, n);
    m.count = 0;
    return m;
  };

  const paddle = createPaddleRig(stage);
  const balls = createBallRig(stage, sprites);
  const aim = createAimGuide(stage);
  let guideOn = false;

  // the chrome's step toward the eye (`lift.ts`), per thing, off the live camera
  const lift = new Vector3();

  // ── zombies: the hit ring, and the shadow each throws ──
  const ringGeo = new RingGeometry(0.94, 1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  // a ring shows where it is read (`render.rings`): full within reach of a ball,
  // and anywhere while it says something (committed, alight, chilled, drawn,
  // shocked, staggered). Its own alpha attribute: three's instance colour has none.
  const ringAlpha = new InstancedBufferAttribute(new Float32Array(POOL), 1);
  ringAlpha.setUsage(DynamicDrawUsage);
  ringGeo.setAttribute('ringAlpha', ringAlpha);
  const ringMat = new MeshBasicMaterial({ transparent: true, opacity: R.rings.opacity, depthWrite: false });
  ringMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ringAlpha;\nvarying float vRingAlpha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRingAlpha = ringAlpha;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRingAlpha;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vRingAlpha;');
  };
  const rings = pooled(ringGeo, ringMat, POOL);
  const ringA = ringAlpha.array as Float32Array;
  // the lamps' shadow, by the dresser's own maths (`shadowAt`)
  const shadowGeoZ = new PlaneGeometry(2, 2);
  shadowGeoZ.rotateX(-Math.PI / 2);
  const zShadows = pooled(shadowGeoZ, shadowMaterial(shadowSprite(), shadowGeoZ), POOL);
  // …and the stain a body leaves, multiplied into the road like a shadow
  const bloodGeo = new PlaneGeometry(2, 2);
  bloodGeo.rotateX(-Math.PI / 2);
  // …sinking with the body (its darkness follows `presence`)
  const blood = pooled(bloodGeo, shadowMaterial(glowTexture(), bloodGeo, 0.8, R.colors.blood), CONFIG.pools.corpses);
  blood.renderOrder = LAYER.shadow;
  zShadows.renderOrder = LAYER.shadow;
  zShadows.name = 'bodyShadows';
  let light!: SceneLight;
  const cast: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };

  // ── drops ──
  // A drop is a row; which pickup it is lives in its silhouette and motion, since
  // colour alone fails small, fogged and colourblind. Each mesh is one kind, so its
  // glow colour is written once here, never per frame.
  const N_DROPS = CONFIG.pools.drops;
  const DFX = CONFIG.dropFx;
  /** a drop's body colour: its glow lifted toward white, so it never drifts off its token */
  const coreOf = (kind: DropKind): number => new Color(R.colors[kind]).lerp(new Color(0xffffff), DFX.coreLift).getHex();
  const dropGlow = (mesh: InstancedMesh, kind: DropKind, capacity: number): InstancedMesh => {
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, dropColor[kind]);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // a drop never flares: a zeroed flash attribute beats a driver's default
    mesh.geometry.setAttribute('aFlash', new InstancedBufferAttribute(new Float32Array(capacity), 1));
    return mesh;
  };
  // the split: three orbs a drop, orbiting — the form whose motion is its shape
  const dropOrbs = dropGlow(pooled(new OctahedronGeometry(CONFIG.drops.r * 0.58, 0), energyMaterial(coreOf('multi'), true), N_DROPS * 3), 'multi', N_DROPS * 3);
  const ORBIT = CONFIG.drops.r * 0.72;
  // the through-shot: a needle
  const lanceGeo = new OctahedronGeometry(CONFIG.drops.r, 0);
  lanceGeo.scale(0.45, 2.05, 0.45);
  const dropLances = dropGlow(pooled(lanceGeo, energyMaterial(coreOf('pierce'), true), N_DROPS), 'pierce', N_DROPS);
  // the blast as the canister the bearer carries (`CANISTER`, at 1:3)
  const dropCans = dropGlow(pooled(new CylinderGeometry(CONFIG.drops.r * 0.38, CONFIG.drops.r * 0.38, CONFIG.drops.r * 2.2, 10), energyMaterial(coreOf('blast'), false), N_DROPS), 'blast', N_DROPS);
  const dropMesh: Record<'cluster' | 'lance' | 'canister', InstancedMesh> = {
    cluster: dropOrbs, lance: dropLances, canister: dropCans,
  };
  const dropHalos = pooled(glowQuad(), new MeshBasicMaterial({
    map: glowTexture(), transparent: true, opacity: DFX.haloOpacity, depthWrite: false, blending: AdditiveBlending,
  }), N_DROPS);
  // named: a drop's studio portrait is its form and glow, one name per form
  dropOrbs.name = 'dropCluster';
  dropLances.name = 'dropLance';
  dropCans.name = 'dropCanister';
  dropHalos.name = 'dropHalos';
  // ── the boarded cordon, read off `sim.gapHp` ──
  // The one piece of the set that changes mid-board, so it lives here.
  const N_PLANKS = 5;
  const FALL_ORDER = [2, 0, 4, 1, 3];
  const plankGroup = new Group();
  const plankMat = new MeshStandardMaterial({ color: 0x8f7854, roughness: 0.92 });
  const planks: Mesh[] = [];
  for (let i = 0; i < N_PLANKS; i++) {
    const m = new Mesh(new BoxGeometry(0.16, 0.92, 1), plankMat);
    m.castShadow = m.receiveShadow = true;
    planks.push(m);
    plankGroup.add(m);
  }
  plankGroup.visible = false;
  scene.add(plankGroup);
  const plankLean = new Float32Array(N_PLANKS);
  let gapLen = 0;
  const showPlanks = (enc: EncounterDef): void => {
    // an open gap (a place's drop) was never boarded
    plankGroup.visible = !!enc.gap && !enc.gap.open;
    if (!enc.gap || enc.gap.open) return;
    gapLen = enc.gap.to - enc.gap.from;
    const step = gapLen / N_PLANKS;
    for (let i = 0; i < N_PLANKS; i++) {
      const m = planks[i];
      const jitter = Math.sin(enc.seed * 0.7 + i * 5.13);
      plankLean[i] = 0.05 + 0.06 * jitter;
      m.scale.set(1, 1, step * 0.94);
      m.position.set(
        wx(enc.gap.wall === 'left' ? -0.02 : CONFIG.arena.w + 0.02),
        0.46,
        wz(enc.gap.from + (i + 0.5) * step),
      );
      m.rotation.set(0, jitter * 0.06, (enc.gap.wall === 'left' ? 1 : -1) * plankLean[i]);
    }
  };

  const faceCamera = new Quaternion();
  const perForm: Record<'cluster' | 'lance' | 'canister', number> = { cluster: 0, lance: 0, canister: 0 };


  function update(sim: Sim, alpha: number, dt: number, emit = true): void {
    time += dt;
    const tick = sim.tick;
    const weather = chromeOn && emit;

    // ── the ball, and the paddle that shows its state ──
    // A state tints the glow, never the core, and the rim takes it too. The paddle goes
    // first (a waiting ball is in the bearer's hand), so his glow is a frame late.
    const piercing = sim.piercing();
    const stateColor = sim.mods.blast > 0 ? R.colors.blast : piercing ? R.colors.pierce : null;
    paddle.update(sim, alpha, dt, light, stateColor);
    balls.update(sim, alpha, dt, light, stateColor, paddle.held, weather);
    // where a held ball goes, and the body it meets, whose ring says so
    const aimed = aim.update(sim, alpha, dt, guideOn && chromeOn);
    // a shield that is a light (the Beacon) joins the balls' list after they fill it,
    // its pool just up the lane so it shows past the bearer
    const shieldGlow = CONFIG.paddles[sim.paddleKind].glow;
    if (shieldGlow && light.sky.night > 0 && chromeOn) {
      const g = light.glows;
      const i = g.n++;
      const p = sim.paddle;
      const px = lerp(p.px, p.x, alpha);
      const dark = light.sky.night * paddle.shine();
      beaconTint.set(CONFIG.paddles[sim.paddleKind].edge);
      g.x[i] = px;
      g.y[i] = p.y + 0.4;
      g.h[i] = shieldGlow.height;
      g.reach[i] = shieldGlow.reach;
      g.r[i] = beaconTint.r * shieldGlow.gain * dark;
      g.g[i] = beaconTint.g * shieldGlow.gain * dark;
      g.b[i] = beaconTint.b * shieldGlow.gain * dark;
      sprites.light(wx(px), wz(p.y + 0.9), shieldGlow.pool, CONFIG.paddles[sim.paddleKind].edge, shieldGlow.poolGain * dark);
    }
    // an arc landed this tick: its body is shocked for a moment
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      if (e.kind !== 'arc') continue;
      shockUntil[e.id] = time + V.arc.hop.glowSeconds;
      puppets.shock(e.id, V.arc.hop.glowSeconds);
    }
    // a body being drawn (`BallDef.pull`): within the pull's reach of a ball in flight
    const pullReach = sim.ball.pullReach;

    // a body's ring is its hit shape, red the moment it commits to the line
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
      const alight = z.burnUntil > tick;
      const chilled = z.chillUntil > tick;
      if (alight) color.lerp(fireColor, 0.8);
      if (chilled) color.lerp(chillColor, 0.7);
      let pulled = false;
      if (pullReach > 0) {
        for (let b = 0; b < sim.balls.length; b++) {
          const ball = sim.balls[b];
          if (!ball.alive || ball.attached) continue;
          const dx = ball.x - z.x;
          const dy = ball.y - z.y;
          if (Math.sqrt(dx * dx + dy * dy) - z.r <= pullReach) { color.lerp(voidColor, V.void.tint); pulled = true; break; }
        }
      }
      const shocked = shockUntil[z.id] > time;
      const staggered = z.staggerUntil > tick;
      if (shocked) color.lerp(arcColor, 0.85);
      if (staggered) color.lerp(white, 0.6);
      // the fallen wear the colour of what they carry
      if (z.fallen) color.copy(fallenColor);
      rings.setColorAt(nh, color);
      // the nearest ball past the body's edge, the waiting one included
      let near = Infinity;
      for (let b = 0; b < sim.balls.length; b++) {
        const ball = sim.balls[b];
        if (!ball.alive) continue;
        const dx = ball.x - z.x;
        const dy = ball.y - z.y;
        const d = Math.sqrt(dx * dx + dy * dy) - z.r;
        if (d < near) near = d;
      }
      const saying = z.fallen || z.commitAt >= 0 || alight || chilled || shocked || staggered || pulled || z.id === aimed;
      ringA[nh] = saying ? 1 : 1 - smoothstep((near - R.rings.near) / (R.rings.far - R.rings.near));
      // …and light the road under them: a lantern in the crowd
      if (z.fallen && chromeOn) {
        const breathe = 0.75 + 0.25 * Math.sin(time * 2.4);
        sprites.light(x, zz, R.fallen.pool, fallenColor, R.fallen.gain * fallenGain * breathe, GL.spare);
      }
      if (alight && chromeOn) {
        // the road under a burning body takes its light
        const breathe = 0.7 + 0.3 * Math.sin(time * 21 + z.id * 1.7) * Math.sin(time * 8.3 + z.id);
        sprites.light(x, zz, V.fire.pool.size * (0.6 + z.r), V.fire.pool.colour, V.fire.pool.gain * breathe * light.sky.night, GL.spare);
      }
      if (weather && (alight || chilled)) {
        const h = CONFIG.zombies[z.type].height;
        // a step toward the eye, so a flame sits on the body's near face, not inside it
        dummy.position.set(x, h * 0.5, zz);
        lift.copy(stage.camera.position).sub(dummy.position).normalize().multiplyScalar(z.r * 0.8);
        if (alight) {
          const left = Math.min(1, ((z.burnUntil - tick) * sim.dt) / 0.5);
          burnAcc[z.id] += dt * V.fire.body.rate * (0.35 + 0.65 * left);
          while (burnAcc[z.id] >= 1) {
            burnAcc[z.id] -= 1;
            const i = burnN[z.id]++;
            const fy = h * (V.fire.body.height[0] + Math.random() * (V.fire.body.height[1] - V.fire.body.height[0]));
            const fx = x + (Math.random() - 0.5) * z.r * 1.3 + lift.x;
            const fz = zz + (Math.random() - 0.5) * z.r * 0.9 + lift.z;
            sprites.puff(V.fire.lick, fx, fy + lift.y, fz);
            if (i % V.fire.body.sparkEvery === 0) sprites.puff(V.fire.spark, fx, fy + lift.y, fz);
            if (i % V.fire.body.smokeEvery === 0) sprites.puff(V.fire.smoke, fx, h * 0.95 + lift.y, fz);
          }
        } else burnAcc[z.id] = 0;
        if (chilled) {
          chillAcc[z.id] += dt * V.frost.body.rate;
          while (chillAcc[z.id] >= 1) {
            chillAcc[z.id] -= 1;
            const i = chillN[z.id]++;
            const fy = h * (V.frost.body.height[0] + Math.random() * (V.frost.body.height[1] - V.frost.body.height[0]));
            const fx = x + (Math.random() - 0.5) * z.r * 1.6 + lift.x;
            const fz = zz + (Math.random() - 0.5) * z.r * 1.2 + lift.z;
            sprites.puff(V.frost.flake, fx, fy + lift.y, fz);
            if (i % V.frost.body.breathEvery === 0) sprites.puff(V.frost.breath, x + lift.x, h * 0.85 + lift.y, zz + lift.z);
          }
        } else chillAcc[z.id] = 0;
      }
      // its lamp shadow, gone when the lamps are (the key throws the real one)
      shadowAt(light.casters, lerp(z.px, z.x, alpha), lerp(z.py, z.y, alpha), CONFIG.zombies[z.type].height, light.sky.lamps, cast);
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
    ringAlpha.needsUpdate = true;
    if (zShadows.instanceColor) zShadows.instanceColor.needsUpdate = true;

    puppets.update(sim, alpha, dt, light);

    // the stains: under each fallen body, spreading over its first second
    let nb2 = 0;
    for (let j = 0; j < sim.corpses.length; j++) {
      const c = sim.corpses[j];
      if (!c.used) continue;
      // a body the Void unmade leaves no stain
      if (c.taken) continue;
      // into the void: no stain, pixels shed as it falls and a burst where it goes
      if (c.fell) {
        const k = puppets.abyssAt(j, fallAt);
        if (k >= 0) {
          if (derezGen[j] !== c.gen) { derezGen[j] = c.gen; derez[j] = 0; }
          if (k >= 1) {
            if (burst[j] !== c.gen) {
              burst[j] = c.gen;
              if (weather) sprites.puff(V.derez.pixel, fallAt.x, fallAt.y, fallAt.z, V.derez.burst);
              // …and the grid far below ripples under it
              stage.ripple(fallAt.x, fallAt.y, fallAt.z);
            }
          } else if (weather) {
            derez[j] += dt * V.derez.rate * (0.2 + 1.6 * k * k);
            while (derez[j] >= 1) {
              derez[j] -= 1;
              sprites.puff(V.derez.pixel, fallAt.x + (Math.random() - 0.5) * 0.9, fallAt.y + (Math.random() - 0.5) * 0.9, fallAt.z + (Math.random() - 0.5) * 0.6);
            }
          }
          continue;
        }
      }
      const presence = puppets.presence(j);
      if (presence <= 0) continue;
      const age = (tick - c.tick) * sim.dt;
      if (c.burned) {
        // a burned corpse burns on for a moment over its scorch, laid once
        if (scorched[j] !== c.gen) {
          scorched[j] = c.gen;
          sprites.mark('scorch', wx(c.x), wz(c.y), V.fire.scorch.size, V.fire.scorch.life, V.fire.scorch.dark);
        }
        if (chromeOn && age < V.fire.body.corpse) {
          sprites.light(wx(c.x), wz(c.y), V.fire.pool.size, V.fire.pool.colour, V.fire.pool.corpseGain * (1 - age / V.fire.body.corpse) * light.sky.night, GL.spare);
        }
        if (weather && age < V.fire.body.corpse) {
          corpseFire[j] += dt * V.fire.body.corpseRate * (1 - age / V.fire.body.corpse);
          while (corpseFire[j] >= 1) {
            corpseFire[j] -= 1;
            const fx = wx(c.x) + (Math.random() - 0.5) * 0.9;
            const fz = wz(c.y) + (Math.random() - 0.5) * 0.7;
            sprites.puff(V.fire.lick, fx, 0.15 + Math.random() * 0.25, fz);
            sprites.puff(V.fire.smoke, fx, 0.4, fz);
          }
        }
      }
      const spread = 0.45 + 0.55 * smoothstep(age / 1.4);
      let dx = c.dx;
      let dy = c.dy;
      const dl = Math.sqrt(dx * dx + dy * dy);
      if (dl < 1e-4) { dx = 0; dy = -1; } else { dx /= dl; dy /= dl; }
      dummy.position.set(wx(c.x + dx * 0.35 * spread), 0.0035, wz(c.y + dy * 0.35 * spread));
      dummy.rotation.set(0, Math.atan2(dy, dx), 0);
      dummy.scale.set(0.95 * spread, 1, 0.6 * spread);
      dummy.updateMatrix();
      blood.setMatrixAt(nb2, dummy.matrix);
      blood.setColorAt(nb2, color.setScalar(presence));
      nb2++;
    }
    blood.count = nb2;
    blood.instanceMatrix.needsUpdate = true;
    if (blood.instanceColor) blood.instanceColor.needsUpdate = true;

    // three motion signatures (orbit, stillness, a heartbeat): a kind reads when colour cannot
    const n = perForm;
    n.cluster = 0; n.lance = 0; n.canister = 0;
    faceCamera.copy(stage.camera.quaternion);
    let nd = 0;
    for (const d of sim.drops) {
      if (!d.alive) continue;
      const row = CONFIG.drops.kinds[d.kind];
      const x = wx(d.x);
      const z = wz(lerp(d.py, d.y, alpha));
      const bob = 0.42 + Math.sin(time * 4 + d.id) * 0.06;
      // this drop's own step toward the eye, once, for all three places below
      dummy.position.set(x, bob, z);
      const at = lerp(d.py, d.y, alpha);
      lift.copy(stage.camera.position).sub(dummy.position).normalize();
      lift.multiplyScalar(shieldLift(sim, liftAt(sim, d.x, at), d.x, at, bob, lift.y, lift.z));
      if (row.form === 'cluster') {
        for (let k = 0; k < 3; k++) {
          const a = time * row.spin + d.id + (k * Math.PI * 2) / 3;
          dummy.position.set(x + Math.cos(a) * ORBIT, bob + Math.sin(a * 2) * 0.03, z + Math.sin(a) * ORBIT).add(lift);
          dummy.rotation.set(0, a, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          dropOrbs.setMatrixAt(n.cluster, dummy.matrix);
          n.cluster++;
        }
      } else {
        const mesh = dropMesh[row.form];
        const pulse = row.pulse > 0 ? 1 + 0.12 * Math.sin(time * row.pulse * Math.PI * 2 + d.id) : 1;
        dummy.position.set(x, bob, z).add(lift);
        dummy.rotation.set(0, time * row.spin + d.id, 0);
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        mesh.setMatrixAt(n[row.form], dummy.matrix);
        n[row.form]++;
      }
      // the halo: a pickup glows, under what the ball spends
      dummy.position.set(x, bob, z).add(lift);
      dummy.quaternion.copy(faceCamera);
      dummy.scale.setScalar(CONFIG.drops.r * DFX.halo);
      dummy.updateMatrix();
      dropHalos.setMatrixAt(nd, dummy.matrix);
      dropHalos.setColorAt(nd, dropColor[d.kind]);
      // its mark is light in the road, at the drop's own x and z so it stays on its spot
      sprites.light(x, z, CONFIG.drops.r * DFX.pool, dropColor[d.kind], DFX.poolOpacity);
      nd++;
    }
    for (const form of DROP_FORMS) {
      const mesh = dropMesh[form];
      mesh.count = n[form];
      mesh.instanceMatrix.needsUpdate = true;
    }
    dropHalos.count = nd;
    dropHalos.instanceMatrix.needsUpdate = true;
    if (dropHalos.instanceColor) dropHalos.instanceColor.needsUpdate = true;

    // the cordon fails plank by plank, the survivors leaning harder
    if (plankGroup.visible) {
      const max = CONFIG.board.hazard.gapHits;
      const standing = sim.gapHp <= 0 ? 0 : Math.ceil((N_PLANKS * sim.gapHp) / max);
      const strain = (max - sim.gapHp) / max;
      for (let k = 0; k < N_PLANKS; k++) {
        const m = planks[FALL_ORDER[k]];
        m.visible = k < standing;
        if (m.visible) m.rotation.x = strain * (0.1 + 0.05 * Math.sin(FALL_ORDER[k] * 3.7));
      }
    }
  }

  function consume(sim: Sim): void {
    paddle.consume(sim);
    balls.consume(sim);
    puppets.consume(sim);
  }

  function reset(): void {
    balls.reset();
    aim.reset();
    paddle.reset();
    puppets.reset();
    burnAcc.fill(0);
    chillAcc.fill(0);
    shockUntil.fill(0);
    corpseFire.fill(0);
    scorched.fill(-1);
    // the drops' bob rides this clock, so a board (and a portrait) opens on the same beat
    time = 0;
  }

  return {
    show(enc, l) {
      puppets.show(CONFIG.scenes[enc.scene]);
      showPlanks(enc);
      light = l;
    },
    chrome(on) {
      chromeOn = on;
      paddle.chrome(on);
      balls.chrome(on);
      sprites.chrome(on);
      rings.visible = on;
      dropOrbs.visible = dropLances.visible = dropCans.visible = dropHalos.visible = on;
    },
    guide(on) { guideOn = on; },
    hero(on, withBalls = true) {
      paddle.chrome(on || chromeOn);
      balls.chrome((on && withBalls) || chromeOn);
    },
    update, consume, reset,
    wear(def) { paddle.wear(def); },
    paint(body) { paddle.paint(body); },
    shield(kind) { paddle.shield(kind); },
    pack(kind) { paddle.pack(kind); },
    fallen(who, glow, shield = null) {
      puppets.fallen(who, shield);
      fallenColor.set(glow ?? R.colors.fallen);
      fallenGain = who ? 1 : 0;
    },
    presence(j) { return puppets.presence(j); },
    bodyAt(block) { return puppets.bodyAt(block); },
    drive(unit) { paddle.drive(unit); },
    hour(pastMidnight) { paddle.hour(pastMidnight); },
    alone(on) { paddle.alone(on); },
    packOnly(on) { paddle.packOnly(on); },
    showcase(on) { paddle.showcase(on); },
    sit(on) { paddle.sit(on); },
    demo(what, side) { paddle.demo(what, side); },
  };
}
