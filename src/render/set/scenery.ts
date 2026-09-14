// THE SCENERY — the place a board is played in. Everything here is built once
// at boot at CONFIG.pools sizes, and a scene swap REWRITES it: matrices and
// colours into the same meshes, colours into the same lights, a different
// texture onto the same ground. Nothing is created or disposed between
// boards, so there is nothing to hitch on.
//
// A scene changes the set, never the game. The arena, the camera, the
// paddle, the ball, the sill and the breach line are the same in every one
// of them; those live in stage.ts and view.ts, and this file does not know
// they exist.

import {
  AdditiveBlending, BoxGeometry, Color, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, PointLight,
  type DataTexture,
} from 'three';
import { CONFIG, type EncounterDef, type SceneKind } from '../../config.ts';
import { Prng } from '../../sim/prng.ts';
import { makeCelMaterial, setCelShade } from '../cel.ts';
import { glowQuad, glowTexture } from '../glow.ts';
import { instanced } from '../instanced.ts';
import { fadeByInstance } from '../shadow.ts';
import { LAYER, type Stage } from '../stage.ts';
import {
  FAR, GLOW_FIRE, GLOW_FLICKER, GLOW_STEADY, NEAR, type Casters, casters, createCasters, createDressing, dress,
} from './dress.ts';
import { GRAIN_MEAN, grainTexture } from './ground.ts';

const W = CONFIG.arena.w;
const P = CONFIG.pools;
const S = CONFIG.set;
const LENGTH = FAR - NEAR;

export interface Scenery {
  /** Dress the set for this board — called when a board starts, never per
   *  frame. Returns the lights that throw a shadow, which is what the horde
   *  needs to aim its own by (`view.show`). */
  show(enc: EncounterDef): Casters;
  /** per frame: the lights that stutter and blink, and the litter */
  update(dt: number): void;
}

const hash1 = (n: number): number => {
  let h = Math.imul(n | 0, 0x27d4eb2d) ^ 0x165667b1;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

/** A sodium lamp on its way out: mostly on, with dropouts and dips rolled on
 *  a fixed clock, and a faint hum in between. */
function stutter(t: number, phase: number): number {
  const slot = Math.floor(t * S.flickerHz + phase);
  const r = hash1(slot);
  if (r < S.flickerDrop) return 0.12 + 0.5 * hash1(slot + 7919);
  if (r < S.flickerDip) return 0.7;
  return 0.94 + 0.06 * Math.sin(t * 37 + phase);
}

/** a dead signal's flash: on for a beat, off for longer */
const blink = (t: number): number => ((t % S.blinkPeriod) < S.blinkPeriod * S.blinkDuty ? 1 : 0);

/** A fire: a slow wander rather than a lamp's dropouts, never out. Three
 *  sines are the SHAPE, the way the cel ramp's bands are — only how far it
 *  wanders is a number anyone should be turning. */
function fire(t: number, phase: number): number {
  const w = (Math.sin(t * 2.1 + phase) + 0.6 * Math.sin(t * 5.3 + phase * 1.7) + 0.35 * Math.sin(t * 11.7 + phase * 0.6)) / 1.95;
  return 1 - S.fireDepth * (0.5 - 0.5 * w);
}

export function createScenery(stage: Stage): Scenery {
  const { scene, wx, wz } = stage;
  const dummy = new Object3D();
  const color = new Color();
  const D = createDressing();
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time = 0;

  // ── ground: one road plane, one pavement plane each side ──────────────
  // Lambert, not Standard: a matte road wants nothing the PBR path adds, and
  // it is the one material that covers the whole screen under four point
  // lights. Textures are made once per scene kind, at boot.
  const aniso = stage.renderer.capabilities.getMaxAnisotropy();
  const textures = {} as Record<SceneKind, { road: DataTexture; pavement: DataTexture }>;
  for (const kind of Object.keys(CONFIG.scenes) as SceneKind[]) {
    const g = CONFIG.scenes[kind].ground;
    textures[kind] = { road: grainTexture(g.roadGrain, 3, aniso), pavement: grainTexture(g.pavementGrain, 11, aniso) };
  }
  const roadMat = new MeshLambertMaterial();
  const roadGeo = new PlaneGeometry(1, LENGTH);
  const road = new Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, wz((NEAR + FAR) / 2));
  scene.add(road);
  const paveMat = new MeshLambertMaterial();
  const paveGeo = new PlaneGeometry(1, LENGTH);
  const paveL = new Mesh(paveGeo, paveMat);
  const paveR = new Mesh(paveGeo, paveMat);
  for (const m of [paveL, paveR]) {
    m.rotation.x = -Math.PI / 2;
    m.position.z = wz((NEAR + FAR) / 2);
    scene.add(m);
  }

  // ── the boxes: cel-lit, and the ones that glow ────────────────────────
  const boxGeo = new BoxGeometry(1, 1, 1);
  const props = instanced(scene, boxGeo, makeCelMaterial(), P.props);
  const lit = instanced(scene, boxGeo, new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), P.lit);
  props.count = lit.count = 0;

  // ── on the ground: soft dark stains, and the light pools ──────────────
  const flatQuad = new PlaneGeometry(2, 2);
  flatQuad.rotateX(-Math.PI / 2);
  const sprite = glowTexture();
  // black, and each one its own darkness through the red channel of its
  // instance colour — see `fadeByInstance`
  const decalMat = new MeshBasicMaterial({ map: sprite, color: 0x000000, transparent: true, depthWrite: false, vertexColors: true });
  fadeByInstance(flatQuad, decalMat);
  const decals = instanced(scene, flatQuad, decalMat, P.decals);
  decals.renderOrder = LAYER.shadow;
  // Additive and unfogged: a light source is the one thing that should show
  // through haze, and the corridor's lamp and signal are the only light at
  // the top of the frame.
  const pools = instanced(scene, flatQuad, new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.practicals);
  pools.renderOrder = LAYER.pool;
  // …and a HALO in the air at the source itself. A pool on its own reads as a
  // painted patch of road; what says "this thing is emitting" is light around
  // the thing. The camera never rotates, so facing it is one quaternion.
  const halos = instanced(scene, glowQuad(), new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.practicals);
  halos.renderOrder = LAYER.pool;
  const faceCamera = stage.camera.quaternion.clone();
  decals.count = pools.count = halos.count = 0;

  // ── the real lights: a fixed few, handed out by the dresser ───────────
  const lights: PointLight[] = [];
  for (let i = 0; i < P.lights; i++) {
    const l = new PointLight(0xffffff, 0, 1, 2);
    scene.add(l);
    lights.push(l);
  }
  let lampIntensity = 0;
  const glowPhase = new Float32Array(P.practicals);

  // ── haze: ground mist through the far stretch of the lane ─────────────
  // Flat, additive, unfogged: from the pitched camera a wide soft quad on the
  // ground reads as mist lying in the road, lit by the lamps' colour.
  const haze = instanced(scene, flatQuad, new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.haze);
  haze.renderOrder = LAYER.haze;
  haze.count = 0;
  const Z = {
    n: 0, from: 0, to: 0,
    x: new Float32Array(P.haze), y: new Float32Array(P.haze), w: new Float32Array(P.haze), d: new Float32Array(P.haze),
    drift: new Float32Array(P.haze), phase: new Float32Array(P.haze), speed: new Float32Array(P.haze),
  };

  function writeHaze(): void {
    for (let i = 0; i < Z.n; i++) {
      dummy.position.set(wx(Z.x[i] + Math.sin(time * 0.11 + Z.phase[i]) * Z.drift[i]), 0.02, wz(Z.y[i]));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(Z.w[i], 1, Z.d[i]);
      dummy.updateMatrix();
      haze.setMatrixAt(i, dummy.matrix);
    }
    if (Z.n) haze.instanceMatrix.needsUpdate = true;
  }

  // ── litter: scraps the wind carries up the street ─────────────────────
  const litter = instanced(scene, boxGeo, makeCelMaterial(), P.litter);
  litter.count = 0;
  const L = {
    n: 0,
    x: new Float32Array(P.litter), y: new Float32Array(P.litter), h: new Float32Array(P.litter), vh: new Float32Array(P.litter),
    home: new Float32Array(P.litter), speed: new Float32Array(P.litter), sway: new Float32Array(P.litter), phase: new Float32Array(P.litter),
    yaw: new Float32Array(P.litter), spin: new Float32Array(P.litter), w: new Float32Array(P.litter), d: new Float32Array(P.litter),
  };
  let litterSpeedLo = 0;
  let litterSpeedHi = 0;
  let pavementWidth = 0;
  let pavementHeight = 0;
  let gutter = 0;
  const cast = createCasters();

  function spawnScrap(i: number, r: Prng, fresh: boolean): void {
    // most of it blows down the road; some is up on the pavement
    const onRoad = r.next() < 0.7;
    L.home[i] = onRoad ? r.range(0.4, W - 0.4) : r.next() < 0.5 ? r.range(-gutter - pavementWidth + 0.5, -gutter - 0.4) : r.range(W + gutter + 0.4, W + gutter + pavementWidth - 0.5);
    L.x[i] = L.home[i];
    L.y[i] = fresh ? r.range(NEAR + 1, FAR - 3) : NEAR + r.range(0, 1.5);
    L.h[i] = (onRoad ? 0 : pavementHeight) + 0.006;
    L.vh[i] = 0;
    L.speed[i] = r.range(litterSpeedLo, litterSpeedHi);
    L.sway[i] = r.range(0.2, 0.7);
    L.phase[i] = r.range(0, Math.PI * 2);
    L.yaw[i] = r.range(0, Math.PI * 2);
    L.spin[i] = r.range(-1.2, 1.2);
    L.w[i] = r.range(0.14, 0.26);
    L.d[i] = r.range(0.1, 0.2);
  }

  function show(enc: EncounterDef): Casters {
    const sc = CONFIG.scenes[enc.scene];
    const G = sc.ground;
    dress(sc, enc.seed, D);

    // ground
    const tex = textures[enc.scene];
    const roadW = W + 2 * G.gutter;
    road.scale.x = roadW;
    roadMat.map = tex.road;
    roadMat.color.set(G.road).multiplyScalar(1 / GRAIN_MEAN);
    tex.road.repeat.set(roadW / G.roadGrain.period, LENGTH / G.roadGrain.period);
    roadMat.needsUpdate = true;
    paveMat.map = tex.pavement;
    paveMat.color.set(G.pavement).multiplyScalar(1 / GRAIN_MEAN);
    tex.pavement.repeat.set(G.pavementWidth / G.pavementGrain.period, LENGTH / G.pavementGrain.period);
    paveMat.needsUpdate = true;
    pavementWidth = G.pavementWidth;
    pavementHeight = G.pavementHeight;
    gutter = G.gutter;
    paveL.scale.x = paveR.scale.x = G.pavementWidth;
    paveL.position.set(wx(-G.gutter - G.pavementWidth / 2), G.pavementHeight, paveL.position.z);
    paveR.position.set(wx(W + G.gutter + G.pavementWidth / 2), G.pavementHeight, paveR.position.z);

    // boxes
    let np = 0;
    let nl = 0;
    for (let i = 0; i < D.n; i++) {
      dummy.position.set(wx(D.x[i]), D.h[i], wz(D.y[i]));
      dummy.rotation.set(0, D.yaw[i], 0);
      dummy.scale.set(D.sx[i], D.sy[i], D.sz[i]);
      dummy.updateMatrix();
      color.setHex(D.color[i]);
      if (D.lit[i]) {
        lit.setMatrixAt(nl, dummy.matrix);
        lit.setColorAt(nl, color);
        nl++;
      } else {
        props.setMatrixAt(np, dummy.matrix);
        props.setColorAt(np, color);
        np++;
      }
    }
    props.count = np;
    lit.count = nl;
    props.instanceMatrix.needsUpdate = lit.instanceMatrix.needsUpdate = true;
    if (props.instanceColor) props.instanceColor.needsUpdate = true;
    if (lit.instanceColor) lit.instanceColor.needsUpdate = true;

    // the props' baked shadows, and the stains
    for (let k = 0; k < D.dn; k++) {
      dummy.position.set(wx(D.dx[k]), D.dh[k], wz(D.dy[k]));
      dummy.rotation.set(0, D.dangle[k], 0);
      dummy.scale.set(D.dsx[k], 1, D.dsz[k]);
      dummy.updateMatrix();
      decals.setMatrixAt(k, dummy.matrix);
      decals.setColorAt(k, color.setScalar(D.da[k]));
    }
    decals.count = D.dn;
    decals.instanceMatrix.needsUpdate = true;
    if (decals.instanceColor) decals.instanceColor.needsUpdate = true;

    // light: pools on the ground, and the few real lights
    lampIntensity = sc.lamp.intensity;
    for (const l of lights) l.intensity = 0;
    for (let g = 0; g < D.gn; g++) {
      const onPavement = D.gpx[g] < -G.gutter || D.gpx[g] > W + G.gutter;
      dummy.position.set(wx(D.gpx[g]), (onPavement ? G.pavementHeight : 0) + 0.004, wz(D.gpy[g]));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(D.gr[g], 1, D.gr[g]);
      dummy.updateMatrix();
      pools.setMatrixAt(g, dummy.matrix);
      pools.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.poolGain));
      dummy.position.set(wx(D.gx[g]), D.gh[g], wz(D.gy[g]));
      dummy.quaternion.copy(faceCamera);
      dummy.scale.setScalar(D.ghalo[g]);
      dummy.updateMatrix();
      halos.setMatrixAt(g, dummy.matrix);
      halos.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.haloGain));
      dummy.quaternion.identity();
      glowPhase[g] = g * 37.1;
      const li = D.glight[g];
      if (li >= 0) {
        lights[li].position.set(wx(D.gx[g]), D.gh[g], wz(D.gy[g]));
        lights[li].color.set(sc.lamp.color);
        lights[li].distance = sc.lamp.distance;
        lights[li].intensity = sc.lamp.intensity;
      }
    }
    pools.count = halos.count = D.gn;
    pools.instanceMatrix.needsUpdate = halos.instanceMatrix.needsUpdate = true;
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true;
    if (halos.instanceColor) halos.instanceColor.needsUpdate = true;

    // the light of the place
    stage.aimKey(sc.key.color, sc.key.intensity, sc.key.elevation, sc.key.azimuth);
    stage.fill.color.set(sc.fill.sky);
    stage.fill.groundColor.set(sc.fill.ground);
    stage.fill.intensity = sc.fill.intensity;
    stage.atmosphere(sc.fog);
    setCelShade(sc.shade);

    // litter, from the dresser's seed so a board's first frame is the same too
    if (sc.litter) {
      litterSpeedLo = sc.litter.speed[0];
      litterSpeedHi = sc.litter.speed[1];
      const r = new Prng(D.fxSeed);
      L.n = Math.min(sc.litter.count, P.litter);
      for (let i = 0; i < L.n; i++) {
        spawnScrap(i, r, true);
        litter.setColorAt(i, color.set(sc.litter.color).multiplyScalar(r.range(0.7, 1.1)));
      }
      if (litter.instanceColor) litter.instanceColor.needsUpdate = true;
    } else {
      L.n = 0;
    }
    litter.count = L.n;
    writeLitter();

    // haze, seeded from the same stream
    if (sc.haze) {
      const r = new Prng(D.fxSeed ^ 0x6b43);
      Z.n = Math.min(sc.haze.count, P.haze);
      Z.from = sc.haze.from;
      Z.to = sc.haze.to;
      for (let i = 0; i < Z.n; i++) {
        const size = r.range(sc.haze.size[0], sc.haze.size[1]);
        Z.x[i] = r.range(1, W - 1);
        Z.y[i] = r.range(sc.haze.from, sc.haze.to);
        Z.w[i] = size;
        Z.d[i] = size * r.range(0.35, 0.6);
        Z.drift[i] = r.range(0.6, 1.6);
        Z.phase[i] = r.range(0, Math.PI * 2);
        Z.speed[i] = r.range(0.08, 0.2);
        haze.setColorAt(i, color.set(sc.haze.color).multiplyScalar(S.hazeGain * r.range(0.7, 1.2)));
      }
      if (haze.instanceColor) haze.instanceColor.needsUpdate = true;
    } else {
      Z.n = 0;
    }
    haze.count = Z.n;
    writeHaze();

    casters(sc, D, cast);
    return cast;
  }

  function writeLitter(): void {
    for (let i = 0; i < L.n; i++) {
      dummy.position.set(wx(L.x[i]), L.h[i], wz(L.y[i]));
      dummy.rotation.set(L.vh[i] !== 0 ? L.vh[i] * 0.4 : 0, L.yaw[i], 0);
      dummy.scale.set(L.w[i], 0.008, L.d[i]);
      dummy.updateMatrix();
      litter.setMatrixAt(i, dummy.matrix);
    }
    if (L.n) litter.instanceMatrix.needsUpdate = true;
  }

  const hopRng = new Prng(0x51ab);

  function update(dt: number): void {
    time += dt;

    // the lights that move: a stutter, a blink, shown in the pool, the real
    // light and the lens together
    let touchedLit = false;
    for (let g = 0; g < D.gn; g++) {
      const mode = D.gmode[g];
      // a steady lamp is written once by show(); so is every lamp when the
      // player has asked for less motion, and both are then left alone
      if (mode === GLOW_STEADY || reduceMotion) continue;
      const k = mode === GLOW_FLICKER ? stutter(time, glowPhase[g])
        : mode === GLOW_FIRE ? fire(time, glowPhase[g])
          : blink(time + glowPhase[g] * 0.01);
      pools.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.poolGain * k));
      halos.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.haloGain * k));
      const li = D.glight[g];
      if (li >= 0) lights[li].intensity = lampIntensity * k;
      const lens = D.glens[g];
      if (lens >= 0) {
        lit.setColorAt(lens, color.setHex(D.glensColor[g]).multiplyScalar(Math.max(S.lensOff, k)));
        touchedLit = true;
      }
    }
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true;
    if (halos.instanceColor) halos.instanceColor.needsUpdate = true;
    if (touchedLit && lit.instanceColor) lit.instanceColor.needsUpdate = true;

    // litter: carried up the street, swaying about its line, now and then
    // lifted by a gust; past the far end it comes round again at the near
    for (let i = 0; i < L.n; i++) {
      L.y[i] += L.speed[i] * dt;
      L.x[i] = L.home[i] + Math.sin(time * L.sway[i] + L.phase[i]) * 0.6;
      L.yaw[i] += L.spin[i] * dt;
      if (L.vh[i] === 0 && L.h[i] < 0.02 + pavementHeight && hopRng.next() < 0.25 * dt) L.vh[i] = 1.2 + hopRng.next() * 1.6;
      if (L.vh[i] !== 0) {
        L.h[i] += L.vh[i] * dt;
        L.vh[i] -= 7 * dt;
        const floor = (L.home[i] < -gutter || L.home[i] > W + gutter ? pavementHeight : 0) + 0.006;
        if (L.h[i] <= floor) { L.h[i] = floor; L.vh[i] = 0; }
      }
      if (L.y[i] > FAR - 1) spawnScrap(i, hopRng, false);
    }
    writeLitter();

    // the mist creeps up the lane and comes round
    for (let i = 0; i < Z.n; i++) {
      Z.y[i] += Z.speed[i] * dt;
      if (Z.y[i] > Z.to) Z.y[i] = Z.from;
    }
    writeHaze();
  }

  return { show, update };
}
