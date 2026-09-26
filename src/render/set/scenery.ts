// The scenery: the place a board is played in and the hour it is played at.
// Built once at boot at CONFIG.pools sizes; a scene swap rewrites the same
// meshes, textures and lightmap bytes, so nothing is created or disposed
// between boards. A scene changes the set, never the game. The hour is
// applied here every frame (key, fill, fog, cel floor, lamp gains); the lamps
// are a baked lightmap and a float per instance, never GPU lights.
// See docs/systems/render-set.md.

import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, ClampToEdgeWrapping, Color, CylinderGeometry, DataTexture,
  Float32BufferAttribute, type InstancedBufferAttribute, type InstancedMesh, LinearFilter, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, Object3D, PlaneGeometry, RGBAFormat, ShaderChunk, Vector2,
} from 'three';
import { CONFIG, PLACES, type EncounterDef, type PropKind, type SceneDef, type SceneKind, type SkyVariantKind } from '../../config.ts';
import { type Quat, qAxisAngleTo, qMulTo, qRotate, smoothstep } from '../../math.ts';
import { Prng } from '../../sim/prng.ts';
import { type FoliageAttributes, type LightAttributes, foliageAttribute, glowAttribute, lampAttribute, makeCelMaterial, setCelShade, setCharacterHue, setGrounding, setLampTint, setRim, setShadeHue, setWind } from '../cel.ts';
import { bindHaze, setMurk } from '../fog.ts';
import { glowQuad, glowTexture } from '../glow.ts';
import { Dirty, f32, instanced, uploadSpan } from '../instanced.ts';
import { hazeAt } from '../fog.ts';
import { setShadowTint, shadowMaterial } from '../shadow.ts';
import { type WeldAttributes, shapeAttribute, shapedBoxGeometry, weldAttributes } from '../shapebox.ts';
import { depthCutAt } from '../shadowmap.ts';
import { GROUND, GROUND_GLSL } from '../groundlight.ts';
import { castSky, createSkyState, skyAt, wrapHour } from '../sky.ts';
import { LAYER, type Stage } from '../stage.ts';
import { FAR, FLICKERS, GLOW_FIRE, GLOW_FLICKER, GLOW_STEADY, NEAR, createDressing, dress, groundHeightAt, throwShadows } from './dress.ts';
import { type SceneLight, bakeLampMap, casters, createCasters, createGlows } from './light.ts';
import { GRAIN_MEAN, grainTexture, roadMacroTexture } from './ground.ts';
import { createLife } from './life.ts';
import { NO_SLOT, createReact, type ReactSim, type Say } from './react.ts';
import { createSprites } from '../vfx.ts';

const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
const P = CONFIG.pools;
const S = CONFIG.set;
const SH = CONFIG.set.shadow;
const LENGTH = FAR - NEAR;
/** scratch for the flapping pieces' turn, so a frame allocates nothing */
const Z_AXIS: readonly [number, number, number] = [0, 0, 1];
const flapQ: Quat = [0, 0, 0, 1];
const flapTurn: Quat = [0, 0, 0, 1];

export interface Scenery {
  /** dress the set for a board and set its clock; returns the light the horde
   *  stands in, kept current every frame */
  show(enc: EncounterDef): SceneLight;
  update(dt: number): void;
  /** the boxes in a ball's reach take its light; per frame, after the ball
   *  rig has written `SceneLight.glows` */
  glow(): void;
  /** the lamps (after the board's scale) and the gust, 0..1, for the ear */
  air(): { lamps: number; gust: number };
  hour(): number;
  clock(hour: number): void;
  /** wind the clock forward to `to` over `seconds`, eased (the dawn ending);
   *  setting the clock cancels it */
  sweep(to: number, seconds: number): void;
  /** pin a sky cast (`?sky=`); `null` hands it back to the board */
  cast(kind: SkyVariantKind | null): void;
  consume(sim: ReactSim): void;
  hazardProp(i: number): PropKind | null;
  wallAt(x: number, y: number): PropKind | null;
  onSay(say: Say): void;
}

const hash1 = (n: number): number => {
  let h = Math.imul(n | 0, 0x27d4eb2d) ^ 0x165667b1;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

/** a dying sodium lamp: mostly on, with dropouts and dips on a fixed clock */
function stutter(t: number, phase: number): number {
  const slot = Math.floor(t * S.flickerHz + phase);
  const r = hash1(slot);
  if (r < S.flickerDrop) return 0.12 + 0.5 * hash1(slot + 7919);
  if (r < S.flickerDip) return 0.7;
  return 0.94 + 0.06 * Math.sin(t * 37 + phase);
}

const blink = (t: number): number => ((t % S.blinkPeriod) < S.blinkPeriod * S.blinkDuty ? 1 : 0);

/** a fire: a slow wander, never out; only `fireDepth` is a tuning knob */
function fire(t: number, phase: number): number {
  const w = (Math.sin(t * 2.1 + phase) + 0.6 * Math.sin(t * 5.3 + phase * 1.7) + 0.35 * Math.sin(t * 11.7 + phase * 0.6)) / 1.95;
  return 1 - S.fireDepth * (0.5 - 0.5 * w);
}

/** the lightmap's uniforms, shared by road and pavements; a world rectangle
 *  maps position to texel, so the ground needs no second UV set */
const LAMP = {
  uLampMap: { value: null as DataTexture | null },
  uLampSteady: { value: new Color(0, 0, 0) },
  uLampFlicker: { value: new Color(0, 0, 0) },
  uCoreSteady: { value: new Color(0, 0, 0) },
  uCoreFlicker: { value: new Color(0, 0, 0) },
  uLampFlat: { value: 0 },
  uLampOrigin: { value: new Vector2() },
  uLampInvSize: { value: new Vector2() },
  uMacroMap: { value: null as DataTexture | null },
  /** `ground.polish`: strength and power of the key's highlight (0 on asphalt) */
  uPolish: { value: new Vector2(0, 60) },
};

/** Three's Lambert light with the key's half-vector highlight added through
 *  the already-shadowed `directLight`, riding the diffuse sum (Lambert has no
 *  specular output). Without polish it is a multiply by zero. */
const POLISHED_LAMBERT = (() => {
  const src = ShaderChunk.lights_lambert_pars_fragment;
  const at = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  if (!src.includes(at)) throw new Error('scenery.ts: three\'s Lambert light has moved — re-read it before polishing it');
  return 'uniform vec2 uPolish;\n' + src.replace(at, at + `
	vec3 polishH = normalize( directLight.direction + geometryViewDir );
	reflectedLight.directDiffuse += directLight.color * ( dotNL * uPolish.x * pow( saturate( dot( geometryNormal, polishH ) ), uPolish.y ) );`);
})();

/** Teach a Lambert material the lightmap (three's `lightMap` wants a second
 *  UV set). Added to `irradiance`, not the output, so the road's colour and
 *  grain multiply it and a pool sits in the road. */
function lampLit(m: MeshLambertMaterial, macro = false): void {
  m.onBeforeCompile = (shader) => {
    // an own `onBeforeCompile` shadows the prototype's, which binds the haze
    bindHaze(shader);
    Object.assign(shader.uniforms, LAMP, GROUND);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uLampOrigin;\nuniform vec2 uLampInvSize;\nvarying vec2 vLampUv;\nvarying vec2 vGroundXZ;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 lampWorld = modelMatrix * vec4(transformed, 1.0);\nvLampUv = (lampWorld.xz - uLampOrigin) * uLampInvSize;\nvGroundXZ = lampWorld.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', POLISHED_LAMBERT)
      .replace('#include <common>', '#include <common>\nuniform sampler2D uLampMap;\nuniform vec3 uLampSteady;\nuniform vec3 uLampFlicker;\nuniform vec3 uCoreSteady;\nuniform vec3 uCoreFlicker;\nuniform float uLampFlat;\nvarying vec2 vLampUv;\nvarying vec2 vGroundXZ;' + (macro ? '\nuniform sampler2D uMacroMap;' : '') + GROUND_GLSL)
      // The road's macro layer times the grain tile, at the lamp map's UV;
      // the grain (and the macro) flatten toward `diffuse` under full light,
      // or a lit patch reads as a stain. The lamps' skirts and the moving
      // lights are stepped here by `groundBand`, the threshold nudged by the
      // grain; the cores stay smooth. Stepped before the hour and flicker
      // multiply in, so a stuttering lamp dims its rings and never moves them.
      .replace('#include <map_fragment>', `#include <map_fragment>${macro ? '\nvec4 macroT = texture2D(uMacroMap, vLampUv);\ndiffuseColor.rgb *= macroT.rgb * 1.6667;' : ''}
float groundGrain = (dot(diffuseColor.rgb, vec3(1.0)) / max(dot(diffuse, vec3(1.0)), 1e-3) - 1.0) * uGroundBands.z + groundWander(vGroundXZ);
vec4 lampTexel = texture2D(uLampMap, vLampUv);
lampTexel.rg = vec2(groundBand(lampTexel.r, groundGrain), groundBand(lampTexel.g, groundGrain));
vec3 groundLit = groundLight(vGroundXZ, groundGrain);
float lampLit = clamp(dot(lampTexel, vec4(1.0)), 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse, lampLit * uLampFlat);`)
      // skirt in rg, core in ba, by group (`bakeLampMap`), plus the moving lights
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += uLampSteady * lampTexel.r + uLampFlicker * lampTexel.g + uCoreSteady * lampTexel.b + uCoreFlicker * lampTexel.a + groundLit;');
  };
}

/** A cel-lit instance set: one geometry's mesh and its attributes, and the
 *  lamp light per instance, sampled at dress time and scaled by the hour.
 *  Three of them sharing one code path: the shaped boxes, the cylinders
 *  (tapered, never bevelled) and a tree's welded limbs. */
interface Batch {
  mesh: InstancedMesh;
  /** each instance's taper, bevel and surface (`shapebox.ts`) */
  shape: InstancedBufferAttribute;
  /** a limb's two ends (the bark's alone) */
  weld: WeldAttributes | null;
  lamp: LightAttributes;
  /** the balls' light on each instance (`Scenery.glow`) */
  glow: LightAttributes;
  /** a crown's and a leaf's (not the bark's, whose program has none) */
  leaf: FoliageAttributes | null;
  s: Float32Array;
  f: Float32Array;
  /** where each instance stands (sim x, y, middle height) and its footprint's
   *  reach, for a ball's light */
  px: Float32Array;
  py: Float32Array;
  ph: Float32Array;
  pr: Float32Array;
  /** the instances a ball lit last frame, to put out this frame */
  lit: Int32Array;
  nLit: number;
  n: number;
  /** what a frame touched, each uploaded as one range (`Dirty`) */
  moved: Dirty;
  glowed: Dirty;
  /** first and last instance on a flickering lamp: a stutter re-sends only these */
  flo: number;
  fhi: number;
}

export function createScenery(stage: Stage): Scenery {
  const { scene, wx, wz } = stage;
  const dummy = new Object3D();
  const color = new Color();
  const D = createDressing();
  const life = createLife(stage);
  // a sprite pool of the set's own: the board's hide under a screen, and a
  // torchère burns on under Tonight
  const weather = createSprites(stage);
  const fireAcc = new Float32Array(CONFIG.pools.practicals);
  const fireN = new Int32Array(CONFIG.pools.practicals);
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time = 0;

  // ── the light the horde reads: the scenery's, kept current every frame ──
  const live: SceneLight = { casters: createCasters(), sky: createSkyState(), steady: 1, flicker: 1, glows: createGlows() };
  const sky = live.sky;
  let hour = 0;
  let gustNow = 0;
  const GUST_MAX = (2 - 1.35) * 2.4;
  // the dawn sweep; `sweepT` −1 when the clock runs at its own rate
  let sweepFrom = 0;
  let sweepTo = 0;
  let sweepLen = 1;
  let sweepT = -1;
  /** the lamp level the props' shadows were last thrown for */
  let thrownLamps = NaN;
  /** the lamp state the props and lenses were last written for */
  let wroteOn = -1;
  let wroteFlick = -1;

  // ── ground: one road plane, one pavement plane each side ──────────────
  // Lambert: the one material covering the whole screen wants nothing PBR adds
  const aniso = stage.renderer.capabilities.getMaxAnisotropy();
  const TPU = S.lamp.texelsPerUnit;
  const textures = {} as Record<SceneKind, { road: DataTexture; pavement: DataTexture; macro: DataTexture; lamps: DataTexture; x0: number; w: number; h: number }>;
  for (const kind of PLACES) {
    const g = CONFIG.scenes[kind].ground;
    const x0 = -g.gutter - g.pavementWidth;
    const w = Math.ceil((W - 2 * x0) * TPU);
    const h = Math.ceil(LENGTH * TPU);
    const lamps = new DataTexture(new Uint8Array(w * h * 4), w, h, RGBAFormat);
    lamps.minFilter = lamps.magFilter = LinearFilter;
    lamps.wrapS = lamps.wrapT = ClampToEdgeWrapping;
    lamps.generateMipmaps = false;
    // the macro shares the lamp map's rect exactly, so the shader reuses `vLampUv`
    textures[kind] = {
      road: grainTexture(g.roadGrain, 3, aniso),
      pavement: grainTexture(g.pavementGrain, 11, aniso),
      macro: roadMacroTexture(g.macro, 97, aniso, x0, NEAR, W - 2 * x0, LENGTH, W, g.gutter),
      lamps, x0, w, h,
    };
  }
  const roadMat = new MeshLambertMaterial();
  lampLit(roadMat, true);
  const roadGeo = new PlaneGeometry(1, LENGTH);
  const road = new Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, wz((NEAR + FAR) / 2));
  // the ground receives the key's shadow and casts none
  road.receiveShadow = true;
  scene.add(road);
  const paveMat = new MeshLambertMaterial();
  lampLit(paveMat);
  const paveGeo = new PlaneGeometry(1, LENGTH);
  const paveL = new Mesh(paveGeo, paveMat);
  const paveR = new Mesh(paveGeo, paveMat);
  for (const m of [paveL, paveR]) {
    m.rotation.x = -Math.PI / 2;
    m.position.z = wz((NEAR + FAR) / 2);
    m.receiveShadow = true;
    scene.add(m);
  }

  // ── the boxes: cel-lit, and the ones that glow ────────────────────────
  // Every box casts and catches; one InstancedMesh is one depth draw. The
  // junction casts nothing (`keyShadow.farCast`): a moon from up the lane
  // would lay the whole street in its shadow.
  const cut = wz(H + CONFIG.render.corridor + CONFIG.render.keyShadow.farCast);
  const makeBatch = (geometry: BufferGeometry, cap: number, welded: boolean): Batch => {
    const lamp = lampAttribute(geometry, cap);
    const glow = glowAttribute(geometry, cap);
    const leaf = welded ? null : foliageAttribute(geometry, cap);
    const shape = shapeAttribute(geometry, cap);
    const weld = welded ? weldAttributes(geometry, cap) : null;
    const mesh = instanced(scene, geometry, makeCelMaterial(welded ? { bark: true } : { shaped: true }), cap);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depthCutAt(cut, welded ? 'welded' : 'shaped');
    mesh.count = 0;
    const f = (): Float32Array => new Float32Array(cap);
    return {
      mesh, shape, weld, lamp, glow, leaf, s: f(), f: f(), px: f(), py: f(), ph: f(), pr: f(), lit: new Int32Array(cap), nLit: 0, n: 0,
      moved: new Dirty([mesh.instanceMatrix]), glowed: new Dirty([glow.light, glow.dir]), flo: 0, fhi: -1,
    };
  };
  const boxes = makeBatch(shapedBoxGeometry(), P.props, false);
  // a unit cylinder, so a `size` scales it as it scales the unit cube; it
  // tapers but has no inset to bevel by
  const cylinder = new CylinderGeometry(0.5, 0.5, 1, S.roundSides);
  cylinder.setAttribute('inset', new Float32BufferAttribute(new Float32Array(cylinder.getAttribute('position').count * 3), 3));
  const round = makeBatch(cylinder, P.round, false);
  const bark = makeBatch(shapedBoxGeometry(), P.bark, true);
  const batches = [boxes, round, bark];
  const lit = instanced(scene, new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), P.lit);
  lit.count = 0;
  const litMoved = new Dirty([lit.instanceMatrix]);
  /** each lit box's lens factor, and which dressed box it is */
  const lensK = new Float32Array(P.lit);
  const litBox = new Int16Array(P.lit);
  // what `react.ts` writes (a lens colour added, a glow multiplied), and
  // which instance each dressed box became, so a spring can move it
  const lensAdd = new Float32Array(P.lit * 3);
  const glowMul = new Float32Array(P.practicals).fill(1);
  const slotOf = new Int32Array(P.props + P.lit + P.round);
  let say: Say = () => {};
  /** where a crow may sit on the barricade: x, y, height */
  const perches: number[] = [];
  /** boxes the wind poses every frame: instance, rest pose, hinge */
  const M = {
    n: 0,
    inst: new Int16Array(64), box: new Int16Array(64),
    q: [] as Quat[],
    hx: new Float32Array(64), hy: new Float32Array(64), hz: new Float32Array(64),
  };
  for (let i = 0; i < 64; i++) M.q.push([0, 0, 0, 1]);
  const mv: [number, number, number] = [0, 0, 0];
  const lampTint = new Color();
  const coreTint = new Color();
  const HOT = new Color(S.lamp.core.hot);
  const mistLamp = new Color();

  // ── on the ground: stains and shadows, and the painted light pools ─────
  const flatQuad = new PlaneGeometry(2, 2);
  flatQuad.rotateX(-Math.PI / 2);
  const sprite = glowTexture();
  // each decal's darkness rides its instance colour's red (`shadowMaterial`)
  const decals = instanced(scene, flatQuad, shadowMaterial(sprite, flatQuad), P.decals);
  decals.renderOrder = LAYER.shadow;
  // additive and unfogged; only painted light draws a pool sprite, since a
  // real lamp's pool is in the lightmap
  const pools = instanced(scene, flatQuad, new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.practicals);
  pools.renderOrder = LAYER.pool;
  // a halo at every source; the camera never rotates, so facing it is one quaternion
  const halos = instanced(scene, glowQuad(), new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.practicals);
  halos.renderOrder = LAYER.pool;
  const faceCamera = stage.camera.quaternion.clone();
  decals.count = pools.count = halos.count = 0;
  const glowPhase = new Float32Array(P.practicals);

  // ── mist: ground mist through the far stretch of the lane ────────────
  // `mist`, not `haze` (that is `SkyDef.haze`); lit by the lamps, then the sky
  const mist = instanced(scene, flatQuad, new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.mist);
  mist.renderOrder = LAYER.mist;
  mist.count = 0;
  const Z = {
    n: 0, from: 0, to: 0,
    x: new Float32Array(P.mist), y: new Float32Array(P.mist), w: new Float32Array(P.mist), d: new Float32Array(P.mist),
    drift: new Float32Array(P.mist), phase: new Float32Array(P.mist), speed: new Float32Array(P.mist), jitter: new Float32Array(P.mist),
  };

  function writeMist(): void {
    for (let i = 0; i < Z.n; i++) {
      dummy.position.set(wx(Z.x[i] + Math.sin(time * 0.11 + Z.phase[i]) * Z.drift[i]), 0.02, wz(Z.y[i]));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(Z.w[i], 1, Z.d[i]);
      dummy.updateMatrix();
      mist.setMatrixAt(i, dummy.matrix);
    }
    if (Z.n) mist.instanceMatrix.needsUpdate = true;
  }

  // ── litter: scraps the wind carries up the street ─────────────────────
  const litterGeo = new BoxGeometry(1, 1, 1);
  lampAttribute(litterGeo, P.litter); // zero: too small to read as lit
  glowAttribute(litterGeo, P.litter);
  foliageAttribute(litterGeo, P.litter);
  const litter = instanced(scene, litterGeo, makeCelMaterial(), P.litter);
  // scraps catch shadows but throw none: one more depth mesh for a texel of noise
  litter.receiveShadow = true;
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
  let gutter = 0;
  let here: SceneDef = CONFIG.scenes.street;
  let skyKind: SkyVariantKind | undefined;
  let castPin: SkyVariantKind | null = null;
  /** the board's lamp gain as a fraction of the hour's (a special's) */
  let lampScale = 1;
  const floorAt = (x: number): number => groundHeightAt(here, x);

  function spawnScrap(i: number, r: Prng, fresh: boolean): void {
    const onRoad = r.next() < 0.7;
    L.home[i] = onRoad ? r.range(0.4, W - 0.4) : r.next() < 0.5 ? r.range(-gutter - pavementWidth + 0.5, -gutter - 0.4) : r.range(W + gutter + 0.4, W + gutter + pavementWidth - 0.5);
    L.x[i] = L.home[i];
    L.y[i] = fresh ? r.range(NEAR + 1, FAR - 3) : NEAR + r.range(0, 1.5);
    L.h[i] = floorAt(L.home[i]) + 0.006;
    L.vh[i] = 0;
    L.speed[i] = r.range(litterSpeedLo, litterSpeedHi);
    L.sway[i] = r.range(0.2, 0.7);
    L.phase[i] = r.range(0, Math.PI * 2);
    L.yaw[i] = r.range(0, Math.PI * 2);
    L.spin[i] = r.range(-1.2, 1.2);
    L.w[i] = r.range(0.14, 0.26);
    L.d[i] = r.range(0.1, 0.2);
  }

  /** the decals in [from, to): all on a swap, the shadows on a re-throw */
  function writeDecals(from: number, to: number): void {
    for (let k = from; k < to; k++) {
      dummy.position.set(wx(D.dx[k]), D.dh[k], wz(D.dy[k]));
      dummy.rotation.set(0, D.dangle[k], 0);
      dummy.scale.set(D.dsx[k], 1, D.dsz[k]);
      dummy.updateMatrix();
      decals.setMatrixAt(k, dummy.matrix);
      decals.setColorAt(k, color.setScalar(D.da[k]));
    }
    decals.instanceMatrix.needsUpdate = true;
    if (decals.instanceColor) decals.instanceColor.needsUpdate = true;
  }

  function show(enc: EncounterDef): SceneLight {
    const sc = CONFIG.scenes[enc.scene];
    const G = sc.ground;
    here = sc;
    // how low the key's fitted shadow box must reach
    stage.shadowFloor(G.drop ? -G.drop.depth : 0);
    skyKind = enc.sky;
    // a special may dim the lamps and close the murk early: the encounter's,
    // not the place's, and applied every frame so the clock runs under them
    lampScale = enc.lamps ?? 1;
    setMurk(enc.fog ?? null);
    dress(sc, enc.seed, D, { blocks: enc.blocks, bars: enc.bars, gap: enc.gap, trip: enc.trip });
    weather.reset();
    fireAcc.fill(0);
    // crows perch on the line's pieces in the far band
    perches.length = 0;
    const band = CONFIG.set.life.crows.band;
    for (let k = 0; k < D.pieces.n; k++) {
      if (D.pieces.side[k] < 0 || D.pieces.y[k] < band[0] || D.pieces.y[k] > band[1]) continue;
      let top = 0;
      for (let i = D.pieces.from[k]; i < D.pieces.to[k]; i++) top = Math.max(top, D.h[i] + D.sy[i] / 2);
      perches.push(D.pieces.x[k], D.pieces.y[k], top);
    }
    life.show(sc, enc.seed, perches);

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
    LAMP.uPolish.value.set(G.polish?.strength ?? 0, G.polish?.power ?? 60);
    pavementWidth = G.pavementWidth;
    gutter = G.gutter;
    paveL.scale.x = paveR.scale.x = G.pavementWidth;
    // a flank sits at its ground height, or is not drawn at all (`drop.void`)
    paveL.position.set(wx(-G.gutter - G.pavementWidth / 2), floorAt(-G.gutter - 1), paveL.position.z);
    paveR.position.set(wx(W + G.gutter + G.pavementWidth / 2), floorAt(W + G.gutter + 1), paveR.position.z);
    paveL.visible = paveR.visible = !G.drop?.void;
    stage.stars(!!sc.stars);
    stage.beyond(!!sc.beyond);

    M.n = 0;
    let nl = 0;
    boxes.n = round.n = bark.n = 0;
    for (const b of batches) {
      f32(b.glow.light).fill(0);
      b.glowed.markAll();
      b.nLit = 0;
    }
    for (let i = 0; i < D.n; i++) {
      dummy.position.set(wx(D.x[i]), D.h[i], wz(D.y[i]));
      dummy.quaternion.set(D.qx[i], D.qy[i], D.qz[i], D.qw[i]);
      dummy.scale.set(D.sx[i], D.sy[i], D.sz[i]);
      dummy.updateMatrix();
      color.setHex(D.color[i]);
      // a limb never moves: a struck tree rustles its crown
      slotOf[i] = D.lit[i] ? -1 - nl : D.round[i] || D.bark[i] ? NO_SLOT : boxes.n;
      if (D.lit[i]) {
        lit.setMatrixAt(nl, dummy.matrix);
        lit.setColorAt(nl, color);
        lensK[nl] = 1;
        litBox[nl] = i;
        nl++;
        continue;
      }
      const b = D.round[i] ? round : D.bark[i] ? bark : boxes;
      const k = b.n++;
      b.mesh.setMatrixAt(k, dummy.matrix);
      b.mesh.setColorAt(k, color);
      const sh = f32(b.shape);
      sh[k * 4] = D.tx[i]; sh[k * 4 + 1] = D.tz[i]; sh[k * 4 + 2] = D.bevel[i]; sh[k * 4 + 3] = D.surface[i];
      if (b.weld) {
        const up = f32(b.weld.up);
        const down = f32(b.weld.down);
        for (let c = 0; c < 4; c++) {
          up[k * 4 + c] = D.weld[i * 8 + c];
          down[k * 4 + c] = D.weld[i * 8 + 4 + c];
        }
      }
      b.s[k] = D.lampS[i];
      b.f[k] = D.lampF[i];
      b.px[k] = D.x[i];
      b.py[k] = D.y[i];
      b.ph[k] = D.h[i];
      b.pr[k] = 0.4 * Math.max(D.sx[i], D.sz[i]);
      // sim axes to world
      const pd = f32(b.lamp.dir);
      pd[k * 3] = D.lampDx[i]; pd[k * 3 + 1] = D.lampDh[i]; pd[k * 3 + 2] = -D.lampDy[i];
      // no sway under reduced motion
      if (b.leaf) {
        const cr = f32(b.leaf.crown);
        cr[k * 4] = wx(D.crownX[i]); cr[k * 4 + 1] = D.crownH[i]; cr[k * 4 + 2] = wz(D.crownY[i]); cr[k * 4 + 3] = D.crownA[i];
        const lf = f32(b.leaf.leaf);
        lf[k * 3] = D.leafK[i]; lf[k * 3 + 1] = D.leafPhase[i]; lf[k * 3 + 2] = reduceMotion ? 0 : D.leafAmp[i];
      }
      // movers are boxes only: the pose writes into the box mesh by instance
      if (b === boxes && D.flap[i] && M.n < 64) {
        const m = M.n++;
        M.inst[m] = k;
        M.box[m] = i;
        M.q[m][0] = D.qx[i]; M.q[m][1] = D.qy[i]; M.q[m][2] = D.qz[i]; M.q[m][3] = D.qw[i];
        qRotate(M.q[m], 0, D.sy[i] / 2, 0, mv);
        M.hx[m] = wx(D.x[i]) + mv[0];
        M.hy[m] = D.h[i] + mv[1];
        M.hz[m] = wz(D.y[i]) + mv[2];
      }
    }
    for (const b of batches) {
      b.mesh.count = b.n;
      b.moved.markAll();
      b.flo = 0;
      b.fhi = -1;
      for (let i = 0; i < b.n; i++) if (b.f[i] !== 0) { if (b.fhi < 0) b.flo = i; b.fhi = i; }
      b.lamp.dir.needsUpdate = true;
      if (b.leaf) b.leaf.crown.needsUpdate = b.leaf.leaf.needsUpdate = true;
      b.shape.needsUpdate = true;
      if (b.weld) b.weld.up.needsUpdate = b.weld.down.needsUpdate = true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
    }
    lit.count = nl;
    litMoved.markAll();
    if (lit.instanceColor) lit.instanceColor.needsUpdate = true;
    react.show(enc);

    // shadows (re-thrown for the hour by the sky pass below) and stains
    writeDecals(0, D.dn);
    decals.count = D.dn;

    casters(D, FLICKERS, live.casters);
    bakeLampMap(live.casters, tex.x0, NEAR, tex.w, tex.h, TPU, tex.lamps.image.data as Uint8Array);
    tex.lamps.needsUpdate = true;
    LAMP.uLampMap.value = tex.lamps;
    LAMP.uMacroMap.value = tex.macro;
    // texel (0, 0) is sim (x0, NEAR); world z = H/2 − sim y, so v runs against z
    LAMP.uLampOrigin.value.set(tex.x0 - W / 2, H / 2 - NEAR);
    LAMP.uLampInvSize.value.set(TPU / tex.w, -TPU / tex.h);
    lampTint.set(sc.lamp.color).multiplyScalar(sc.lamp.gain);
    for (let g = 0; g < D.gn; g++) {
      const real = D.glight[g] >= 0;
      dummy.position.set(wx(D.gpx[g]), floorAt(D.gpx[g]) + 0.004, wz(D.gpy[g]));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(real ? 0 : D.gr[g], 1, real ? 0 : D.gr[g]);
      dummy.updateMatrix();
      pools.setMatrixAt(g, dummy.matrix);
      dummy.position.set(wx(D.gx[g]), D.gh[g], wz(D.gy[g]));
      dummy.quaternion.copy(faceCamera);
      dummy.scale.setScalar(D.ghalo[g]);
      dummy.updateMatrix();
      halos.setMatrixAt(g, dummy.matrix);
      dummy.quaternion.identity();
      glowPhase[g] = g * 37.1;
    }
    pools.count = halos.count = D.gn;
    pools.instanceMatrix.needsUpdate = halos.instanceMatrix.needsUpdate = true;

    // litter off the dresser's seed, so a board's first frame repeats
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

    if (sc.mist) {
      const r = new Prng(D.fxSeed ^ 0x6b43);
      Z.n = Math.min(sc.mist.count, P.mist);
      Z.from = sc.mist.from;
      Z.to = sc.mist.to;
      mistLamp.set(sc.mist.color);
      for (let i = 0; i < Z.n; i++) {
        const size = r.range(sc.mist.size[0], sc.mist.size[1]);
        Z.x[i] = r.range(1, W - 1);
        Z.y[i] = r.range(sc.mist.from, sc.mist.to);
        Z.w[i] = size;
        Z.d[i] = size * r.range(0.35, 0.6);
        Z.drift[i] = r.range(0.6, 1.6);
        Z.phase[i] = r.range(0, Math.PI * 2);
        Z.speed[i] = r.range(0.08, 0.2);
        Z.jitter[i] = r.range(0.7, 1.2);
      }
    } else {
      Z.n = 0;
    }
    mist.count = Z.n;
    writeMist();

    hour = enc.hour;
    sweepT = -1;
    thrownLamps = NaN;
    wroteOn = wroteFlick = -1;
    applySky();
    return live;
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

  /** The hour into everything it touches: uniforms, cheap to rewrite, and the
   *  props' lamp shadows, re-thrown only when the lamps have dimmed enough
   *  to see (`shadow.rethrow`). */
  function applySky(): void {
    skyAt(hour, sky, here.sky?.frames);
    // the blackout scales the lamps before anything reads them, so the cast,
    // the pools, the shadows, the mist and the balls' glow all agree
    if (lampScale !== 1) {
      // the moon carries the night, so the key and fill dim too, by the root
      // of the lamps' scale as far as it is night — never to black
      const k = 1 + (Math.sqrt(lampScale) - 1) * sky.lamps;
      sky.keyIntensity *= k;
      sky.fillIntensity *= k;
      sky.lamps *= lampScale;
    }
    castSky(castPin ?? skyKind, sky);
    stage.aimKey(sky.keyColor, sky.keyIntensity, sky.elevation, sky.azimuth, sky.shadowStrength, sky.shadowSoft);
    stage.fill.color.set(sky.fillSky);
    stage.fill.groundColor.set(sky.fillGround);
    stage.fill.intensity = sky.fillIntensity;
    stage.atmosphere(sky.fog, sky.haze, sky.fogSpan);
    setCelShade(sky.shade);
    setShadowTint(color.set(sky.shadow));
    // the hour's shadow hue into the cel ramp's dark end: warm light, cool shadow
    setShadeHue(color.set(sky.shadow));
    setGrounding(S.grounding.k, S.grounding.h);
    setRim(color.set(sky.fillSky).multiplyScalar(S.rim.gain), S.rim.power);
    setCharacterHue(CONFIG.render.character.hue.keep * sky.night);
    if (Math.abs(sky.lamps - thrownLamps) > SH.rethrow || Number.isNaN(thrownLamps)) {
      thrownLamps = sky.lamps;
      throwShadows(D, sky.lamps);
      writeDecals(0, D.stand.n);
    }
  }

  const hopRng = new Prng(0x51ab);

  // the props' mesh carries the crowns; the bark's alone has none
  const crowns = boxes.leaf;
  if (!crowns) throw new Error('the props mesh carries the foliage');
  const react = createReact({
    D, slot: slotOf, boxes: boxes.mesh, lit, leaf: f32(crowns.leaf), markLeaf: () => { crowns.leaf.needsUpdate = true; },
    markBox: (i) => boxes.moved.mark(i), markLit: (i) => litMoved.mark(i),
    lensAdd, glowMul, weather, life, wx, wz,
  }, (key, x, y) => say(key, x, y));

  function update(dt: number): void {
    time += dt;
    // the gust: two incommensurate sines floored, so everything on the wind
    // kicks together now and then; deterministic under a stepped clock
    const gust = Math.max(0, Math.sin(time * 0.23) + Math.sin(time * 0.101 + 1.7) - 1.35) * 2.4;
    gustNow = gust;
    setWind(time * S.foliage.swayHz, gust);
    if (sweepT >= 0) {
      sweepT = Math.min(1, sweepT + dt / sweepLen);
      hour = sweepFrom + (sweepTo - sweepFrom) * smoothstep(sweepT);
      if (sweepT >= 1) sweepT = -1;
    } else {
      // a place's own rate; 0 pins the hour (the siege has no dawn)
      hour += dt * (here.sky?.rate ?? CONFIG.sky.rate);
    }
    applySky();

    if (!reduceMotion) {
      for (let m = 0; m < M.n; m++) {
        const i = M.box[m];
        const ph = D.phase[i];
        const swell = (0.55 + 0.45 * Math.sin(time * 0.43 + ph * 0.7)) * (1 + gust);
        const w = Math.sin(time * 2.1 + ph) * swell + 0.3 * Math.sin(time * 5.7 + ph * 1.3) * swell;
        // swing about the top edge: the centre hangs sy/2 below the hinge
        const sq = qMulTo(flapQ, M.q[m], qAxisAngleTo(flapTurn, Z_AXIS, D.flap[i] * w));
        qRotate(sq, 0, -D.sy[i] / 2, 0, mv);
        dummy.position.set(M.hx[m] + mv[0], M.hy[m] + mv[1], M.hz[m] + mv[2]);
        dummy.quaternion.set(sq[0], sq[1], sq[2], sq[3]);
        dummy.scale.set(D.sx[i], D.sy[i], D.sz[i]);
        dummy.updateMatrix();
        boxes.mesh.setMatrixAt(M.inst[m], dummy.matrix);
        boxes.moved.mark(M.inst[m]);
      }
    }

    // the set's answers read last frame's balls; the rig writes this frame's after
    react.update(dt, live.glows);
    boxes.moved.flush();
    litMoved.flush();

    // ── the lamps: the hour's level and the stutter, into the lightmap,
    //    the things in it, the halos and the lenses ──
    const on = sky.lamps;
    const flick = reduceMotion ? 1 : here.lamp.fire ? fire(time, 0) : stutter(time, 0);
    const ground = S.lamp.ground * on;
    LAMP.uLampSteady.value.copy(lampTint).multiplyScalar(ground);
    LAMP.uLampFlicker.value.copy(lampTint).multiplyScalar(ground * flick);
    coreTint.copy(lampTint).lerp(HOT, S.lamp.core.mix).multiplyScalar(ground * S.lamp.core.gain);
    LAMP.uCoreSteady.value.copy(coreTint);
    LAMP.uCoreFlicker.value.copy(coreTint).multiplyScalar(flick);
    LAMP.uLampFlat.value = S.lamp.flatten * on;
    setLampTint(color.copy(lampTint).multiplyScalar(S.lamp.things));
    live.steady = on;
    live.flicker = on * flick;

    if (on !== wroteOn || flick !== wroteFlick) {
      // the hour moves every instance; a stutter alone only the flickering stretch
      const whole = on !== wroteOn;
      wroteOn = on;
      wroteFlick = flick;
      for (let bi = 0; bi < batches.length; bi++) {
        const b = batches[bi];
        const arr = f32(b.lamp.light);
        const lo = whole ? 0 : b.flo;
        const hi = whole ? b.n - 1 : b.fhi;
        for (let i = lo; i <= hi; i++) arr[i] = b.s[i] * on + b.f[i] * flick * on;
        if (whole) { b.lamp.light.clearUpdateRanges(); b.lamp.light.needsUpdate = true; }
        else uploadSpan(b.lamp.light, lo, hi);
      }
      lensK.fill(on, 0, lit.count);
    }

    // a real lamp's halo and lens follow its group; a painted glow keeps its
    // own clock; a fire does not go out at dawn
    for (let g = 0; g < D.gn; g++) {
      const mode = D.gmode[g];
      const real = D.glight[g] >= 0;
      let k: number;
      if (real) k = on * (mode === GLOW_FLICKER ? flick : mode === GLOW_FIRE && !reduceMotion ? fire(time, glowPhase[g]) : 1);
      else if (mode === GLOW_FIRE) k = (S.fireByDay + (1 - S.fireByDay) * on) * (reduceMotion ? 1 : fire(time, glowPhase[g]));
      else if (mode === GLOW_STEADY || reduceMotion) k = on;
      else k = on * (mode === GLOW_FLICKER ? stutter(time, glowPhase[g]) : blink(time + glowPhase[g] * 0.01));
      k *= glowMul[g];
      if (!real) pools.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.poolGain * k));
      // an unfogged halo still dims with the deep haze by hand (`hazeAt`),
      // except a fire, the far anchor meant to show through
      halos.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.haloGain * k * (mode === GLOW_FIRE ? 1 : 1 - hazeAt(D.gy[g], sky.fogSpan))));
      const lens = D.glens[g];
      if (lens >= 0) lensK[lens] = k;
    }
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true;
    if (halos.instanceColor) halos.instanceColor.needsUpdate = true;

    // a real fire spawns flames per second, the fraction carried between
    // frames so it is the same at any frame rate (`SET.torch`)
    if (!reduceMotion) {
      const T = S.torch;
      const V = CONFIG.vfx.fire;
      for (let g = 0; g < D.gn; g++) {
        if (D.gmode[g] !== GLOW_FIRE || D.glight[g] < 0) continue;
        fireAcc[g] += dt * T.rate * (0.75 + 0.25 * fire(time, glowPhase[g]));
        while (fireAcc[g] >= 1) {
          fireAcc[g] -= 1;
          const i = fireN[g]++;
          const fx = wx(D.gx[g]) + (Math.random() - 0.5) * T.scatter;
          const fz = wz(D.gy[g]) + (Math.random() - 0.5) * T.scatter;
          const fy = D.gh[g] + T.lift;
          weather.puff(V.lick, fx, fy, fz);
          if (i % T.sparkEvery === 0) weather.puff(V.spark, fx, fy, fz);
          if (i % T.smokeEvery === 0) weather.puff(V.smoke, fx, fy + 0.45, fz);
        }
      }
    }
    weather.update(dt);
    for (let n = 0; n < lit.count; n++) {
      color.setHex(D.color[litBox[n]]).multiplyScalar(Math.max(S.lensOff, lensK[n]));
      color.r += lensAdd[n * 3];
      color.g += lensAdd[n * 3 + 1];
      color.b += lensAdd[n * 3 + 2];
      lit.setColorAt(n, color);
    }
    if (lit.instanceColor) lit.instanceColor.needsUpdate = true;

    // litter blows up the street, hops in a gust, and comes round again
    for (let i = 0; i < L.n; i++) {
      L.y[i] += L.speed[i] * (1 + gust) * dt;
      L.x[i] = L.home[i] + Math.sin(time * L.sway[i] + L.phase[i]) * 0.6;
      L.yaw[i] += L.spin[i] * (1 + gust * 0.7) * dt;
      const floor = floorAt(L.home[i]) + 0.006;
      if (L.vh[i] === 0 && L.h[i] < floor + 0.02 && hopRng.next() < (0.25 + gust * 0.8) * dt) L.vh[i] = 1.2 + hopRng.next() * 1.6 + gust * 0.5;
      if (L.vh[i] !== 0) {
        L.h[i] += L.vh[i] * dt;
        L.vh[i] -= 7 * dt;
        if (L.h[i] <= floor) { L.h[i] = floor; L.vh[i] = 0; }
      }
      if (L.y[i] > FAR - 1) spawnScrap(i, hopRng, false);
    }
    writeLitter();

    for (let i = 0; i < Z.n; i++) {
      Z.y[i] += Z.speed[i] * dt;
      if (Z.y[i] > Z.to) Z.y[i] = Z.from;
      // an additive quad cannot take the fog chunk, so the haze is applied by hand
      mist.setColorAt(i, color.set(sky.mist).lerp(mistLamp, on).multiplyScalar(S.mistGain * Z.jitter[i] * (1 - hazeAt(Z.y[i], sky.fogSpan))));
    }
    if (Z.n && mist.instanceColor) mist.instanceColor.needsUpdate = true;
    writeMist();

    life.update(dt, live, gust);
  }

  /** Every set box within a ball's reach takes its light as a body does,
   *  measured from the box's footprint so a long piece lights at its end.
   *  Only boxes near a ball are written; last frame's are put out. */
  function glow(): void {
    const g = live.glows;
    for (let bi = 0; bi < batches.length; bi++) {
      const b = batches[bi];
      const on = f32(b.glow.light);
      const dir = f32(b.glow.dir);
      for (let n = 0; n < b.nLit; n++) {
        const j = b.lit[n] * 3;
        on[j] = on[j + 1] = on[j + 2] = 0;
        b.glowed.mark(b.lit[n]);
      }
      b.nLit = 0;
      for (let k = 0; g.n > 0 && k < b.n; k++) {
        let r = 0;
        let gg = 0;
        let bl = 0;
        let vx = 0;
        let vy = 0;
        let vh = 0;
        for (let i = 0; i < g.n; i++) {
          const ox = g.x[i] - b.px[k];
          const oy = g.y[i] - b.py[k];
          const reach = g.reach[i] + b.pr[k];
          const d2 = ox * ox + oy * oy;
          if (d2 >= reach * reach) continue;
          const q = 1 - Math.max(0, Math.sqrt(d2) - b.pr[k]) / g.reach[i];
          const w = q * q * S.glow;
          r += g.r[i] * w;
          gg += g.g[i] * w;
          bl += g.b[i] * w;
          const oh = g.h[i] - b.ph[k];
          const m = Math.sqrt(d2 + oh * oh);
          if (m > 1e-6) { vx += (ox / m) * w; vy += (oy / m) * w; vh += (oh / m) * w; }
        }
        if (r + gg + bl < 1e-3) continue;
        const j = k * 3;
        on[j] = r; on[j + 1] = gg; on[j + 2] = bl;
        const m = Math.sqrt(vx * vx + vy * vy + vh * vh) || 1;
        // sim to world: up the lane is −z
        dir[j] = vx / m; dir[j + 1] = vh / m; dir[j + 2] = -vy / m;
        b.lit[b.nLit++] = k;
        b.glowed.mark(k);
      }
      b.glowed.flush();
    }
    react.lights();
  }

  return {
    show,
    update,
    glow,
    hour: () => wrapHour(hour),
    // the gust over its own peak (1.56), so a listener reads 0..1
    air: () => ({ lamps: sky.lamps, gust: gustNow / GUST_MAX }),
    clock(h) {
      hour = h;
      sweepT = -1;
      applySky();
    },
    sweep(to, seconds) {
      // forward only: a backward sweep is a bug upstream
      if (to <= hour) return;
      sweepFrom = hour;
      sweepTo = to;
      sweepLen = Math.max(0.1, seconds);
      sweepT = 0;
    },
    cast(kind) {
      castPin = kind;
      applySky();
    },
    consume: (sim) => react.consume(sim),
    hazardProp: (i) => react.hazardProp(i),
    wallAt: (x, y) => react.wallAt(x, y),
    onSay(fn) { say = fn; },
  };
}
