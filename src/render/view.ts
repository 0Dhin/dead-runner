// The presentation: every moving thing the sim owns, drawn instanced. Reads
// the sim, never writes it. Bodies are the prim puppets (puppet.ts — stage
// two of the plan's representation ladder, §3); this file keeps the drops,
// and the honest hit ring + shadow under every body. The paddle is
// `paddle.ts` and the ball is `ball.ts` — rigs the way the bodies are
// puppets, each reading the sim on its own.

import {
  AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, PlaneGeometry, RingGeometry, Vector3,
} from 'three';
import { CONFIG, type DropKind, type EncounterDef, type PackKind, type PaddleKind, type SurvivorDef, type SurvivorKind, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { LAYER, type Stage } from './stage.ts';
import { lerp, smoothstep } from '../math.ts';
import { glowQuad, glowTexture } from './glow.ts';
import { instanced } from './instanced.ts';
import { liftAt } from './lift.ts';
import { createBallRig, energyMaterial } from './ball.ts';
import { createPaddleRig } from './paddle.ts';
import { Puppets } from './puppet.ts';
import { shadowMaterial, shadowSprite } from './shadow.ts';
import type { Sprites } from './vfx.ts';
import { type SceneLight, type Shadow, shadowAt } from './set/light.ts';
import { Color as BeaconColor } from 'three';

/** scratch: the Beacon's rim colour as linear light (`PaddleDef.glow`) */
const beaconTint = new BeaconColor();

const R = CONFIG.render;
/** the ground's moving lights (`render/groundlight.ts`): a fire's pool
 *  leaves `spare` of them for the pickups drawn after it */
const GL = CONFIG.render.groundLight;
/** one ring and one shadow per zombie slot — the sim's pool, not a guess */
const POOL = CONFIG.pools.zombies;

export interface View {
  /** The board is set somewhere: stand the horde in it (`Puppets.show`) and
   *  take the light it will be lit and throw its shadows by — the scenery's
   *  own object, which it keeps current every frame. Everything else here is
   *  game furniture and looks the same in every scene. */
  show(enc: EncounterDef, light: SceneLight): void;
  /** who stands behind the shield: the survivor row (`CONFIG.survivors`) —
   *  its build, kit, cloth and motion, dressed onto the rig */
  wear(survivor: SurvivorDef): void;
  /** THE FALLEN ON THIS BOARD (2026-09-24): the survivor they were, for
   *  the one marked body to wear, the glow of what they carry — a ring
   *  and a pool of it on the road under them, so the pack is seen before it
   *  is taken back — and the SHIELD they were holding, slung on their back
   *  in its own colours (`Puppets.fallen`). Null for a board with nobody of
   *  yours on it; a shield of null (or the bare hands) slings nothing */
  fallen(who: SurvivorKind | null, glow: number | null, shield?: PaddleKind | null): void;
  /** THE PACK ON THE BEARER (2026-09-24, `CONFIG.stash.packs`): which of
   *  the three he carries — drawn on his back, the canisters riding it
   *  (`PaddleRig.pack`) — or none, which is the studio's. The backpack
   *  until told otherwise */
  pack(kind: PackKind | null): void;
  /** the shield's paint, or the row's own (`PaddleRig.paint`) */
  paint(body: number | null): void;
  /** the shield DRAWN, if not the sim's — the live hero's (`PaddleRig.shield`) */
  shield(kind: PaddleKind | null): void;
  /** who is driving, for a row with a visor: the unit, or the thumb */
  drive(unit: boolean): void;
  /** the studio's: the bearer without the shield (`PaddleRig.bare`) … */
  bare(on: boolean): void;
  /** …and the shield without the bearer, facing the lens (`PaddleRig.alone`) */
  alone(on: boolean): void;
  /** …and the pack without either (`PaddleRig.packOnly`, 2026-09-24) */
  packOnly(on: boolean): void;
  /** the harness's way to pose an event: a dive to `side` */
  demo(what: 'dive', side: number): void;
  /** how much of corpse slot `j` is still on the floor (`Puppets.presence`) */
  presence(j: number): number;
  /** where a block's boxes are drawn in the bodies mesh — its first
   *  instance, or −1 while it is dark (`Puppets.bodyAt`); the harnesses'
   *  way in, since the bodies are packed */
  bodyAt(block: number): number;
  /** `emit` false stops the weather spawning — a paused board — while
   *  what is already in the air finishes */
  update(sim: Sim, alpha: number, dt: number, emit?: boolean): void;
  /** once per sim step: flashes keyed off events */
  consume(sim: Sim): void;
  reset(): void;
  /** THE BOARD'S CHROME: paddle, balls, hit rings, drops. Off while a screen
   *  covers the board, because under a list the street is scenery and the
   *  paddle is a teal bar with nothing to do. The bodies stay. */
  chrome(on: boolean): void;
  /** THE LIVE HERO'S PASS (`render/hero.ts`, 2026-09-24): show the rig
   *  and the balls for one render under a screen, and put them back */
  hero(on: boolean): void;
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
  };
  const dropColor: Record<DropKind, Color> = {
    multi: new Color(R.colors.multi),
    pierce: new Color(R.colors.pierce),
    blast: new Color(R.colors.blast),
  };
  /** a chilled body's ring takes the Frost's own hue, a burning one the
   *  fire's, a shocked one the Arc's, a body being DRAWN the Void's */
  const chillColor = new Color(CONFIG.balls.frost.glow);
  const fireColor = new Color(V.fire.ring);
  // THE FALLEN's colour: what they carry, or the tint where it is scrap alone
  const fallenColor = new Color(R.colors.fallen);
  let fallenGain = 0;
  const arcColor = new Color(V.arc.ring);
  const voidColor = new Color(V.void.ring);
  /** SHOCKED (`vfx.arc.hop.glowSeconds`): drawn time a body's ring stays
   *  lilac after an arc landed on it, relayed to the puppets so the body
   *  lights from within for the same moment. Off the `arc` event, which
   *  the view reads here because the ring and the body are the view's. */
  const shockUntil = new Float32Array(POOL);
  // A BODY'S OWN WEATHER (2026-09-20): flames over one that is alight,
  // crystals and a breath off one that is chilled, fire on a burned corpse
  // for a moment — spawned per body per second, the fraction carried
  // between frames, so the density is the same at any frame rate. The
  // ring under the body is the readout; this is the picture over it.
  const burnAcc = new Float32Array(POOL);
  const burnN = new Int32Array(POOL);
  const chillAcc = new Float32Array(POOL);
  const chillN = new Int32Array(POOL);
  const corpseFire = new Float32Array(CONFIG.pools.corpses);
  /** which corpse generation has had its scorch laid, per slot */
  const scorched = new Int32Array(CONFIG.pools.corpses).fill(-1);
  // a body falling into the void (the Last Lodge): the pixels it sheds as
  // it falls, owed as a fraction, and the generation whose last burst is spent
  const derez = new Float32Array(CONFIG.pools.corpses);
  const derezGen = new Int32Array(CONFIG.pools.corpses).fill(-1);
  const burst = new Int32Array(CONFIG.pools.corpses).fill(-1);
  const fallAt = { x: 0, y: 0, z: 0 };
  let chromeOn = true;

  // this file packs live instances from the front and sets `count` per frame,
  // so unlike fx/puppet it starts every mesh empty
  const pooled = (geo: InstancedMesh['geometry'], mat: InstancedMesh['material'], n: number): InstancedMesh => {
    const m = instanced(scene, geo, mat as never, n);
    m.count = 0;
    return m;
  };

  // ── the paddle and the ball: their own rigs, and the HUD's in-rally half ──
  const paddle = createPaddleRig(stage);
  const balls = createBallRig(stage, sprites);

  // THE BOARD'S CHROME RIDES THE RAY TO THE EYE off the road: a step along
  // the ray a thing is seen down is pure depth and moves nothing on screen,
  // which is what lets a drop draw over a corpse it is falling past without
  // lying about where it is (`render.chromeLift`, `render/lift.ts` carry the
  // measurements). One ray per thing, off the live camera, because it slides
  // with the paddle.
  const lift = new Vector3();

  // ── zombies: the honest hit ring, and the shadow each one throws ──
  const ringGeo = new RingGeometry(0.94, 1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  // A RING SHOWS WHERE IT IS READ (`render.rings`, 2026-09-22): its own
  // alpha per instance, full within reach of a ball and gone past it, and
  // full whatever the distance while the ring is SAYING something — a body
  // committed to the line, alight, chilled, drawn, shocked, staggered. A
  // ring under every body in a crowd of forty was a field of circles, and
  // the one question a hit shape answers is "will the ball touch it", which
  // is only ever asked near a ball. three's instance colour has no alpha,
  // so it is an attribute of its own.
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
  // A silhouette stretched away from whatever is lighting the body, by the
  // same maths the dresser bakes the props' shadows with. It replaced a plain
  // disc under each body and costs the same one draw call — a shadow that
  // swings round a lamp as a body passes it is most of what the street's
  // light is for, and out in the dark it still leaves a mark to stand on.
  const shadowGeoZ = new PlaneGeometry(2, 2);
  shadowGeoZ.rotateX(-Math.PI / 2);
  const zShadows = pooled(shadowGeoZ, shadowMaterial(shadowSprite(), shadowGeoZ), POOL);
  // …and what a body leaves when it goes down: a dark pool spreading from
  // under it along the way it fell, one per corpse slot, which stays while
  // the body does. Multiplied into the road like a shadow, so it darkens a
  // lamp pool and a moonlit road alike; its own colour whatever the hour.
  const bloodGeo = new PlaneGeometry(2, 2);
  bloodGeo.rotateX(-Math.PI / 2);
  // …and it goes into the ground with the body: the instance colour's red
  // is the decal's darkness, as the shadows' is, and it follows the
  // puppets' `presence` down to nothing
  const blood = pooled(bloodGeo, shadowMaterial(glowTexture(), bloodGeo, 0.8, R.colors.blood), CONFIG.pools.corpses);
  blood.renderOrder = LAYER.shadow;
  zShadows.renderOrder = LAYER.shadow;
  zShadows.name = 'bodyShadows';
  let light!: SceneLight;
  const cast: Shadow = { dx: 0, dy: -1, len: 0, alpha: 0 };

  // ── drops ─────────────────────────────────────────────────────────────
  // A DROP IS A ROW (`CONFIG.drops.kinds`): the family says "pickup" with
  // what every kind shares — the ground ring, the bob, the glow, one fall
  // speed — and WHICH pickup is the row's silhouette and motion, because
  // colour alone fails small, fogged and colourblind. One pooled mesh per
  // form; the proportions here are structural (the way the bearer's GEAR
  // is), the motion numbers are the row's.
  //
  // THE FINISH IS THE BALL'S OWN (`energyMaterial`, `render.dropFx`): the
  // gems and the lance are CUT — flat faces, so every facet takes its own
  // band against the key, which is what reads as crystal — the canister is
  // smooth, and each mesh is one kind, so its glow colour is written into
  // the instance colours ONCE here and never per frame. A small halo sits
  // over each drop, under the ball's, because a pickup glows and the ball
  // shines.
  const N_DROPS = CONFIG.pools.drops;
  const DFX = CONFIG.dropFx;
  /** a drop's body colour: its own glow lifted toward white, so it can
   *  never drift off its token */
  const coreOf = (kind: DropKind): number => new Color(R.colors[kind]).lerp(new Color(0xffffff), DFX.coreLift).getHex();
  const dropGlow = (mesh: InstancedMesh, kind: DropKind, capacity: number): InstancedMesh => {
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, dropColor[kind]);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // the shader's flash attribute is the ball's hit flare; a drop never
    // flares, and an explicitly zeroed attribute beats a driver's default
    mesh.geometry.setAttribute('aFlash', new InstancedBufferAttribute(new Float32Array(capacity), 1));
    return mesh;
  };
  // the split as an object: three small orbs, drawn three instances per drop,
  // ORBITING — the one form whose motion is its shape
  const dropOrbs = dropGlow(pooled(new OctahedronGeometry(CONFIG.drops.r * 0.58, 0), energyMaterial(coreOf('multi'), true), N_DROPS * 3), 'multi', N_DROPS * 3);
  /** how far off centre a cluster's orb rides */
  const ORBIT = CONFIG.drops.r * 0.72;
  // the through-shot as an object: a needle, stretched the way the shot goes
  const lanceGeo = new OctahedronGeometry(CONFIG.drops.r, 0);
  lanceGeo.scale(0.45, 2.05, 0.45);
  const dropLances = dropGlow(pooled(lanceGeo, energyMaterial(coreOf('pierce'), true), N_DROPS), 'pierce', N_DROPS);
  // the blast as the CANISTER the bearer carries — same object, found then
  // worn (`render/bearer.ts` CANISTER is 1:3; so is this). Smooth, so the
  // flat top cap takes the key's full band: a lit lid over a shaded tin
  const dropCans = dropGlow(pooled(new CylinderGeometry(CONFIG.drops.r * 0.38, CONFIG.drops.r * 0.38, CONFIG.drops.r * 2.2, 10), energyMaterial(coreOf('blast'), false), N_DROPS), 'blast', N_DROPS);
  const dropMesh: Record<'cluster' | 'lance' | 'canister', InstancedMesh> = {
    cluster: dropOrbs, lance: dropLances, canister: dropCans,
  };
  // the halo: the ball's sprite at pickup scale, a colour per instance
  const dropHalos = pooled(glowQuad(), new MeshBasicMaterial({
    map: glowTexture(), transparent: true, opacity: DFX.haloOpacity, depthWrite: false, blending: AdditiveBlending,
  }), N_DROPS);
  // NAMED, because the studio states a shot BY MESH NAME (`studio/studio.ts`)
  // and a drop's portrait is the form AND the glow over it — the pool below
  // is the ROAD's, and there is no road in there. One name per form, because
  // a shot of the cluster must not carry the lance's mesh in it.
  dropOrbs.name = 'dropCluster';
  dropLances.name = 'dropLance';
  dropCans.name = 'dropCanister';
  dropHalos.name = 'dropHalos';
  // ── the boarded cordon: the gap's planks, read off `sim.gapHp` ────────
  // The one piece of the SET that changes mid-board, which is why it lives
  // here and not in the dresser: the dresser's street is written once. A
  // patched stretch of plywood over the broken barricade; every ball hit
  // inside the span knocks planks down (`gapCrack`), and at zero the wall
  // is open and the ball leaves through it. Falls in a scattered order and
  // the survivors lean harder, because a wall that fails plank by plank is
  // what teaches the mechanic without a word of copy.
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
  /** each plank's own lean and seat, fixed per board by the encounter seed */
  const plankLean = new Float32Array(N_PLANKS);
  let gapLen = 0;
  const showPlanks = (enc: EncounterDef): void => {
    // a gap that is OPEN (a place's drop) was never boarded: nothing to draw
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

  const faceCamera = stage.camera.quaternion.clone();


  function update(sim: Sim, alpha: number, dt: number, emit = true): void {
    time += dt;
    const tick = sim.tick;
    const weather = chromeOn && emit;

    // ── the ball, and the paddle that shows its state ───────────────────
    // Identity stays in the ball's CORE; its STATE tints only the GLOW, so
    // an upgraded ball still reads as itself — and the paddle's rim takes
    // the same colour, so the two readouts agree. The paddle goes first
    // because a waiting ball is drawn in the bearer's hand; the balls' light
    // (`SceneLight.glows`) therefore reaches the bearer a frame late, which
    // nobody can see.
    const piercing = sim.piercing();
    const stateColor = sim.mods.blast > 0 ? R.colors.blast : piercing ? R.colors.pierce : null;
    paddle.update(sim, alpha, dt, light, stateColor);
    balls.update(sim, alpha, dt, light, stateColor, paddle.held, weather);
    // A SHIELD THAT IS A LIGHT (`PaddleDef.glow`, the Beacon, 2026-09-22):
    // its light goes onto the road and the bodies near it through the
    // balls' own term, appended AFTER the balls have filled the list (they
    // reset it), and fades with the lamps as theirs does. The pool is the
    // fire's kind, in the row's rim colour, just up the lane of the bar so
    // it shows past the bearer
    const shieldGlow = CONFIG.paddles[sim.paddleKind].glow;
    if (shieldGlow && light.sky.night > 0 && chromeOn) {
      const g = light.glows;
      const i = g.n++;
      const p = sim.paddle;
      const px = lerp(p.px, p.x, alpha);
      const dark = light.sky.night;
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
    // an arc landed this tick: the body it landed on is shocked for a moment
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      if (e.kind !== 'arc') continue;
      shockUntil[e.id] = time + V.arc.hop.glowSeconds;
      puppets.shock(e.id, V.arc.hop.glowSeconds);
    }
    // a body being DRAWN (`BallDef.pull`): within the pull's reach of a
    // ball in flight — read off the sim the way the sim reads it
    const pullReach = sim.ball.pullReach;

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
      // chilled by the Frost: the ring goes to ice, and stays there while
      // the chill does; alight, it goes to fire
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
      // THE FALLEN wears the colour of what they carry, and never fades
      if (z.fallen) color.copy(fallenColor);
      rings.setColorAt(nh, color);
      // how near the nearest ball is, past the body's own edge — the waiting
      // ball in the hand counts, so the crowd at the bar reads before a serve
      let near = Infinity;
      for (let b = 0; b < sim.balls.length; b++) {
        const ball = sim.balls[b];
        if (!ball.alive) continue;
        const dx = ball.x - z.x;
        const dy = ball.y - z.y;
        const d = Math.sqrt(dx * dx + dy * dy) - z.r;
        if (d < near) near = d;
      }
      const saying = z.fallen || z.commitAt >= 0 || alight || chilled || shocked || staggered || pulled;
      ringA[nh] = saying ? 1 : 1 - smoothstep((near - R.rings.near) / (R.rings.far - R.rings.near));
      // …AND LIGHTS THE ROAD UNDER THEM, breathing slowly: a lantern in the
      // crowd, seen from the far end, day or night
      if (z.fallen && chromeOn) {
        const breathe = 0.75 + 0.25 * Math.sin(time * 2.4);
        sprites.light(x, zz, R.fallen.pool, fallenColor, R.fallen.gain * fallenGain * breathe, GL.spare);
      }
      if (alight && chromeOn) {
        // the road under a burning body takes its light, breathing with
        // the flames (`vfx.fire.pool`) — the ball's own pool, on a body
        const breathe = 0.7 + 0.3 * Math.sin(time * 21 + z.id * 1.7) * Math.sin(time * 8.3 + z.id);
        sprites.light(x, zz, V.fire.pool.size * (0.6 + z.r), V.fire.pool.colour, V.fire.pool.gain * breathe * light.sky.night, GL.spare);
      }
      if (weather && (alight || chilled)) {
        const h = CONFIG.zombies[z.type].height;
        // a step toward the eye by the body's own radius, so a flame sits
        // on the near face of the body and not inside its boxes
        dummy.position.set(x, h * 0.5, zz);
        lift.copy(stage.camera.position).sub(dummy.position).normalize().multiplyScalar(z.r * 0.8);
        if (alight) {
          // dies down over its last half second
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
      // Its LAMP shadow: anchored at the feet, stretched away from the
      // lamps — and gone when they are, because the key throws a real one
      // now (`render.keyShadow`) and a sprite beside it is a second shadow
      // from a light that is switched off. That is exactly what it was, for
      // one commit, on every daylight board.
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

    // drops
    // the blood: under each fallen body, spreading over its first second
    let nb2 = 0;
    for (let j = 0; j < sim.corpses.length; j++) {
      const c = sim.corpses[j];
      if (!c.used) continue;
      // a body the Void UNMADE leaves no stain: there was nothing to spill
      if (c.taken) continue;
      // INTO THE VOID (`render.abyss`): nothing to stain, and it comes apart
      // as it falls — pixels shed off it, more the further it has gone, and
      // a burst of them where the last of it goes
      if (c.fell) {
        const k = puppets.abyssAt(j, fallAt);
        if (k >= 0) {
          if (derezGen[j] !== c.gen) { derezGen[j] = c.gen; derez[j] = 0; }
          if (k >= 1) {
            if (burst[j] !== c.gen) {
              burst[j] = c.gen;
              if (weather) sprites.puff(V.derez.pixel, fallAt.x, fallAt.y, fallAt.z, V.derez.burst);
              // …and the floor of the simulation, far below, ripples under it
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
        // a burned corpse burns on for a moment, low and dying, over the
        // scorch it leaves — laid once per body, and it outlasts the body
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

    // three motion signatures, one per row: the cluster's orbs orbit fast,
    // the lance is needle-still, the canister beats like a heart — so a kind
    // still reads at a glance when its colour cannot (fog, night, small)
    const n: Record<'cluster' | 'lance' | 'canister', number> = { cluster: 0, lance: 0, canister: 0 };
    let nd = 0;
    for (const d of sim.drops) {
      if (!d.alive) continue;
      const row = CONFIG.drops.kinds[d.kind];
      const x = wx(d.x);
      const z = wz(lerp(d.py, d.y, alpha));
      const bob = 0.42 + Math.sin(time * 4 + d.id) * 0.06;
      // THIS DROP'S OWN STEP TOWARD THE EYE (`render/lift.ts`), which took
      // the place of one vector for the whole board when the camera stopped
      // being orthographic: a drop at the lane's edge is seen down a
      // different ray from one in the middle, and the camera slides. Taken
      // once per drop and added at each of the three places below, exactly
      // as the constant was — the orbit's 0.2 units cannot change the ray.
      dummy.position.set(x, bob, z);
      lift.copy(stage.camera.position).sub(dummy.position).normalize().multiplyScalar(liftAt(sim, d.x, lerp(d.py, d.y, alpha)));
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
      // the halo, facing the camera over the drop: a pickup glows, under
      // what the ball spends (`dropFx.halo` vs the rows' 2.0–3.4)
      dummy.position.set(x, bob, z).add(lift);
      dummy.quaternion.copy(faceCamera);
      dummy.scale.setScalar(CONFIG.drops.r * DFX.halo);
      dummy.updateMatrix();
      dropHalos.setMatrixAt(nd, dummy.matrix);
      dropHalos.setColorAt(nd, dropColor[d.kind]);
      // the mark on the road is LIGHT, not a sticker — in the road, the
      // ball's pool's rule, in the drop's colour: an opaque coloured disc
      // under a cut crystal read as a game token. At the drop's own x and z,
      // never the lifted ones, or the light slides off the spot it is on.
      sprites.light(x, z, CONFIG.drops.r * DFX.pool, dropColor[d.kind], DFX.poolOpacity);
      nd++;
    }
    for (const form of ['cluster', 'lance', 'canister'] as const) {
      const mesh = dropMesh[form];
      mesh.count = n[form];
      mesh.instanceMatrix.needsUpdate = true;
    }
    dropHalos.count = nd;
    dropHalos.instanceMatrix.needsUpdate = true;
    if (dropHalos.instanceColor) dropHalos.instanceColor.needsUpdate = true;

    // the boarded cordon fails plank by plank: hits knock them down in a
    // scattered order and the survivors lean harder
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
    puppets.consume(sim);
  }

  function reset(): void {
    balls.reset();
    paddle.reset();
    puppets.reset();
    burnAcc.fill(0);
    chillAcc.fill(0);
    shockUntil.fill(0);
    corpseFire.fill(0);
    scorched.fill(-1);
    // the drops' bob and their orbit ride this clock, so a board opens on the
    // same beat every time — the rule `PaddleRig.reset` keeps for the same
    // reason. Nothing in a rally can tell; the STUDIO can, and did: without
    // it a drop's portrait was caught at whatever phase the sitters before it
    // had wound the clock to, so `--only pierce` and a full run disagreed.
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
    hero(on) {
      paddle.chrome(on || chromeOn);
      balls.chrome(on || chromeOn);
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
    bare(on) { paddle.bare(on); },
    alone(on) { paddle.alone(on); },
    packOnly(on) { paddle.packOnly(on); },
    demo(what, side) { paddle.demo(what, side); },
  };
}
