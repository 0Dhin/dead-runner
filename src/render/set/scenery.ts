// THE SCENERY — the place a board is played in, and the hour it is played
// at. Everything here is built once at boot at CONFIG.pools sizes, and a
// scene swap REWRITES it: matrices and colours into the same meshes, a
// different texture onto the same ground, a lightmap baked into the same
// bytes. Nothing is created or disposed between boards, so there is nothing
// to hitch on.
//
// A scene changes the set, never the game. The arena, the camera, the
// paddle, the ball, the sill and the breach line are the same in every one
// of them; those live in stage.ts and view.ts, and this file does not know
// they exist.
//
// THE HOUR is applied here too, every frame: `render/sky.ts` blends the
// day's frames into numbers and this writes them into the stage's key, fill
// and fog, the cel ramp's floor, and the lamps' gains. The lamps themselves
// are not GPU lights (see `light.ts`): their light on the ground is a
// texture the road multiplies itself by, baked when the board is dressed,
// and their light on things is a float per instance. The hour dims both
// with two uniforms. There is no GPU point light in the scene at all: the
// breach's red was the last, and is painted since 2026-09-22 (`stage.ts`).

import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, ClampToEdgeWrapping, Color, CylinderGeometry, DataTexture,
  type InstancedMesh, LinearFilter, Mesh, MeshBasicMaterial,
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
/** the flapping pieces' turn, composed every frame into scratch — the
 *  fresh-array forms made three arrays a flap a frame */
const Z_AXIS: readonly [number, number, number] = [0, 0, 1];
const flapQ: Quat = [0, 0, 0, 1];
const flapTurn: Quat = [0, 0, 0, 1];

export interface Scenery {
  /** Dress the set for this board and set its clock — called when a board
   *  starts, never per frame. Returns the light the horde stands in, which
   *  this keeps current every frame (`view.show`). */
  show(enc: EncounterDef): SceneLight;
  /** per frame: the clock, the sky, the lights that stutter and blink, the litter */
  update(dt: number): void;
  /** THE BALLS LIGHT THE SET (`set.glow`): per frame, AFTER the ball rig
   *  has written this frame's lights (`SceneLight.glows`) — the boxes in a
   *  ball's reach take its light, and last frame's are put out */
  glow(): void;
  /** what the ear reads of the scene: how far on the lamps are (after the
   *  board's own scale) and the gust — the same signal the litter rides */
  air(): { lamps: number; gust: number };
  /** read the clock, and set it — for a still, or a look, at a chosen hour */
  hour(): number;
  clock(hour: number): void;
  /** THE DAWN SWEEP (`render.ceremony.dawn`): wind the clock forward to
   *  `to` over `seconds` of real time, eased — the day breaking live
   *  behind the ending's screen. Setting the clock cancels it. */
  sweep(to: number, seconds: number): void;
  /** THE NIGHT'S CAST, pinned (`?sky=`): a look at any sky over any board.
   *  `null` hands the choice back to the board (`EncounterDef.sky`). */
  cast(kind: SkyVariantKind | null): void;
  /** THE SET ANSWERS THE BALL (`set/react.ts`, 2026-09-22): one sim step's
   *  events — a hazard struck, a wall, the wreck's alarm, a blast — read,
   *  never written back */
  consume(sim: ReactSim): void;
  /** what the board's hazard `i` is, and what stands in the lane's line at
   *  (x, y): the ear's question, `PROP_VOICES` the answer */
  hazardProp(i: number): PropKind | null;
  wallAt(x: number, y: number): PropKind | null;
  /** how the set speaks (a lamp's crackle, a flare) — the app hands it the ear */
  onSay(say: Say): void;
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

/**
 * The lightmap's uniforms, shared by the road and the pavements: the
 * texture, the two group colours (the hour and the flicker folded in), and
 * the rectangle that turns a world position back into a texel — so the
 * ground needs no second UV set, and anything else flat could sample it.
 */
const LAMP = {
  uLampMap: { value: null as DataTexture | null },
  uLampSteady: { value: new Color(0, 0, 0) },
  uLampFlicker: { value: new Color(0, 0, 0) },
  /** the CORE's colour, by group: the sodium pulled toward white */
  uCoreSteady: { value: new Color(0, 0, 0) },
  uCoreFlicker: { value: new Color(0, 0, 0) },
  /** how far the grain flattens at full light; the hour scales it with the lamps */
  uLampFlat: { value: 0 },
  uLampOrigin: { value: new Vector2() },
  uLampInvSize: { value: new Vector2() },
  uMacroMap: { value: null as DataTexture | null },
  /** THE POLISH (`ground.polish`): how much of the key a polished floor
   *  gives back, and how tight the highlight — zero on asphalt and grass */
  uPolish: { value: new Vector2(0, 60) },
};

/**
 * A POLISHED FLOOR (2026-09-22, the temple's marble): three's Lambert light
 * with the key's highlight added — the half-vector's term, through the same
 * `directLight` three has already shadowed, so the sheen is the moon caught
 * in the stone and is never in a shadow. Lambert has no specular channel in
 * its output, so it rides the diffuse sum. A place without polish pays a
 * multiply by zero.
 */
const POLISHED_LAMBERT = (() => {
  const src = ShaderChunk.lights_lambert_pars_fragment;
  const at = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  if (!src.includes(at)) throw new Error('scenery.ts: three\'s Lambert light has moved — re-read it before polishing it');
  return 'uniform vec2 uPolish;\n' + src.replace(at, at + `
	vec3 polishH = normalize( directLight.direction + geometryViewDir );
	reflectedLight.directDiffuse += directLight.color * ( dotNL * uPolish.x * pow( saturate( dot( geometryNormal, polishH ) ), uPolish.y ) );`);
})();

/**
 * Teach a Lambert material the lightmap. Three's own `lightMap` is close —
 * it is added to the irradiance exactly like this — but it wants a second
 * UV set and one colour per texel, and this wants a world rectangle and two
 * groups a uniform apiece. Added to `irradiance` and not to the output, so
 * the road's own colour and grain multiply it: a pool sits IN the road,
 * where the old additive sprite sat on it and flattened the surface.
 */
function lampLit(m: MeshLambertMaterial, macro = false): void {
  m.onBeforeCompile = (shader) => {
    // …and the fog's haze, for the reason `render/cel.ts` states at its own
    // hook: an own `onBeforeCompile` shadows the prototype's, which is where
    // that uniform is otherwise bound.
    bindHaze(shader);
    // and every other light on the ground (`render/groundlight.ts`)
    Object.assign(shader.uniforms, LAMP, GROUND);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uLampOrigin;\nuniform vec2 uLampInvSize;\nvarying vec2 vLampUv;\nvarying vec2 vGroundXZ;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 lampWorld = modelMatrix * vec4(transformed, 1.0);\nvLampUv = (lampWorld.xz - uLampOrigin) * uLampInvSize;\nvGroundXZ = lampWorld.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', POLISHED_LAMBERT)
      .replace('#include <common>', '#include <common>\nuniform sampler2D uLampMap;\nuniform vec3 uLampSteady;\nuniform vec3 uLampFlicker;\nuniform vec3 uCoreSteady;\nuniform vec3 uCoreFlicker;\nuniform float uLampFlat;\nvarying vec2 vLampUv;\nvarying vec2 vGroundXZ;' + (macro ? '\nuniform sampler2D uMacroMap;' : '') + GROUND_GLSL)
      // THE GRAIN FLATTENS UNDER THE LIGHT (`set.lamp.flatten`): the map is
      // a modulation about the material's own colour, so mixing back toward
      // `diffuse` by how lit the texel is takes the speckle out where glare
      // would. A lit patch with the dark road's mottle reads as a stain.
      // THE ROAD MACRO (2026-09-17): the composed whole-street layer, times
      // the grain tile — composition the tile could never carry, sampled at
      // the lamp map's own UV. The glare flatten applies to BOTH (a lit
      // patch keeps neither speckle nor wear — glare is glare). The
      // pavement keeps the plain single-sample path.
      //
      // THE LIGHT IS STEPPED HERE (`render/groundlight.ts`'s `groundBand`):
      // the skirt channels (rg) of the lamps, and the moving lights and the
      // breach line summed at this pixel — every step's threshold nudged by
      // the surface's own grain, taken once the macro has had its say, so a
      // pool's edge follows the asphalt's wear and cracks. The lamps' cores
      // (ba) stay the smooth hot spot. On the lightmap's normalised shapes,
      // BEFORE the hour and the flicker multiply in, so a stuttering lamp
      // dims its rings and never moves them.
      .replace('#include <map_fragment>', `#include <map_fragment>${macro ? '\nvec4 macroT = texture2D(uMacroMap, vLampUv);\ndiffuseColor.rgb *= macroT.rgb * 1.6667;' : ''}
float groundGrain = (dot(diffuseColor.rgb, vec3(1.0)) / max(dot(diffuse, vec3(1.0)), 1e-3) - 1.0) * uGroundBands.z + groundWander(vGroundXZ);
vec4 lampTexel = texture2D(uLampMap, vLampUv);
lampTexel.rg = vec2(groundBand(lampTexel.r, groundGrain), groundBand(lampTexel.g, groundGrain));
vec3 groundLit = groundLight(vGroundXZ, groundGrain);
float lampLit = clamp(dot(lampTexel, vec4(1.0)), 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse, lampLit * uLampFlat);`)
      // the skirt in rg and the core in ba, each by group (`bakeLampMap`),
      // and the light that moves
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += uLampSteady * lampTexel.r + uLampFlicker * lampTexel.g + uCoreSteady * lampTexel.b + uCoreFlicker * lampTexel.a + groundLit;');
  };
}

/**
 * A CEL-LIT INSTANCE SET: one geometry's mesh, the light and foliage
 * attributes every cel geometry owes, and the lamp light on each instance
 * by group — sampled once at dress time, re-scaled by the hour every frame.
 *
 * The set has TWO of these and would have had one, but a round thing wants
 * to BE round (`PropBox.round`, 2026-09-18) and a cylinder is a different
 * geometry, which is a different draw. Nothing else about them differs: same
 * cel material, same lamp field, same shadow, same pass. So the difference
 * is one struct and one extra draw call for every round thing in the set,
 * rather than a second code path.
 */
interface Batch {
  mesh: InstancedMesh;
  lamp: LightAttributes;
  /** the balls' light on each instance (`Scenery.glow`), zero until one comes near */
  glow: LightAttributes;
  leaf: FoliageAttributes;
  /** the lamp light on each instance, by group */
  s: Float32Array;
  f: Float32Array;
  /** where each instance stands (sim x, y and its middle's height) and
   *  how far its footprint reaches from there — what a ball's light is
   *  measured against */
  px: Float32Array;
  py: Float32Array;
  ph: Float32Array;
  pr: Float32Array;
  /** the instances a ball lit last frame, to put out this frame */
  lit: Int32Array;
  nLit: number;
  n: number;
  /** WHAT A FRAME TOUCHED (`instanced.ts` `Dirty`): the matrices (a tarp, a
   *  prop springing from a blow) and the balls' light, each sent as one
   *  range a frame rather than the whole mesh */
  moved: Dirty;
  glowed: Dirty;
  /** the instances whose lamp light FLICKERS (`f` non-zero), first and
   *  last: a stutter re-sends only these, the hour everything */
  flo: number;
  fhi: number;
}

export function createScenery(stage: Stage): Scenery {
  const { scene, wx, wz } = stage;
  const dummy = new Object3D();
  const color = new Color();
  const D = createDressing();
  const life = createLife(stage);
  // THE SET'S OWN WEATHER (2026-09-22): a sprite pool of its own — the
  // board's pools are chrome and hide under a screen, and a torchère
  // burns on under Tonight's window. Empty on a place with no fire, and
  // an empty pool draws nothing.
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
  // the dawn sweep's envelope; −1 when the clock runs at its own rate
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
  // Lambert, not Standard: a matte road wants nothing the PBR path adds, and
  // it is the one material that covers the whole screen. Textures are made
  // once per scene kind, at boot — the grain, and the bytes the lamps are
  // baked into per board.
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
    // the macro shares the lamp map's rect exactly, so the shader reuses
    // `vLampUv` and the second fetch replaces the old anti-tile's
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
  // The ground RECEIVES the key's shadow and casts none — it is a plane, and
  // a plane in its own depth pass is only a chance to self-shadow.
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
  // The props' geometry carries the lamp float (see `cel.ts`); the lit
  // boxes are unlit and carry their light in their colour.
  // Every box the dresser stands is a caster and a catcher. One InstancedMesh
  // is one extra draw in the depth pass however many props are in it, which is
  // the whole reason the key can afford a map here (`render.keyShadow`).
  // THE JUNCTION CASTS NOTHING (`render.keyShadow.farCast`): the moon comes
  // from up the lane, and the fronts across its far end would lay the whole
  // street in shadow — `render/shadowmap.ts` has the account
  const farDepth = depthCutAt(wz(H + CONFIG.render.corridor + CONFIG.render.keyShadow.farCast));
  const makeBatch = (geometry: BufferGeometry, cap: number): Batch => {
    const lamp = lampAttribute(geometry, cap);
    // the balls' light: zero until a ball comes near (`glow` below)
    const glow = glowAttribute(geometry, cap);
    // the crowns the leaf boxes are lit by, and their sway — written once a
    // board with the matrices, read by the vertex shader every frame
    const leaf = foliageAttribute(geometry, cap);
    const mesh = instanced(scene, geometry, makeCelMaterial(), cap);
    mesh.castShadow = mesh.receiveShadow = true;
    // …except what stands past the corridor's end (`keyShadow.farCast`)
    mesh.customDepthMaterial = farDepth;
    mesh.count = 0;
    const f = (): Float32Array => new Float32Array(cap);
    return {
      mesh, lamp, glow, leaf, s: f(), f: f(), px: f(), py: f(), ph: f(), pr: f(), lit: new Int32Array(cap), nLit: 0, n: 0,
      moved: new Dirty([mesh.instanceMatrix]), glowed: new Dirty([glow.light, glow.dir]), flo: 0, fhi: -1,
    };
  };
  const boxes = makeBatch(new BoxGeometry(1, 1, 1), P.props);
  // A UNIT CYLINDER: diameter 1 across x and z and height 1, so a `size`
  // scales it exactly as it scales the unit cube beside it and an uneven
  // one is an elliptical column. This is the whole cost of round things —
  // one geometry, one mesh, one draw, for every circle in the set.
  const round = makeBatch(new CylinderGeometry(0.5, 0.5, 1, S.roundSides), P.round);
  const batches = [boxes, round];
  const lit = instanced(scene, new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), P.lit);
  lit.count = 0;
  /** the lit boxes' matrices a frame touched (a struck lamp swings) */
  const litMoved = new Dirty([lit.instanceMatrix]);
  /** each lit box's lens factor: 1, or its lamp's stutter — and which
   *  dressed box it is, so the hour can recolour it without a search */
  const lensK = new Float32Array(P.lit);
  const litBox = new Int16Array(P.lit);
  // THE SET ANSWERS (`set/react.ts`, 2026-09-22): what a reaction writes —
  // a colour added to a lens (an indicator blinking), a multiplier on a
  // glow (a lamp stuttering, a torchère flaring) — and which instance each
  // dressed box was written to, so a spring can move a car's boxes
  const lensAdd = new Float32Array(P.lit * 3);
  const glowMul = new Float32Array(P.practicals).fill(1);
  const slotOf = new Int32Array(P.props + P.lit + P.round);
  let say: Say = () => {};
  /** the barricade's top, where a crow may sit: x, y, height */
  const perches: number[] = [];
  /** THE MOVERS: boxes the wind poses every frame. Their instance in the
   *  props mesh, their rest pose, and the hinge a flapping one swings on. */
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

  // ── on the ground: soft dark stains, and the painted light pools ──────
  const flatQuad = new PlaneGeometry(2, 2);
  flatQuad.rotateX(-Math.PI / 2);
  const sprite = glowTexture();
  // the hour's shadow colour, and each one its own darkness through the red
  // channel of its instance colour — see `shadowMaterial`
  const decals = instanced(scene, flatQuad, shadowMaterial(sprite, flatQuad), P.decals);
  decals.renderOrder = LAYER.shadow;
  // Additive and unfogged: a light source is the one thing that should show
  // through the mist. Only PAINTED light — a glow the dresser gave no real lamp —
  // draws a pool sprite now; a real lamp's pool is in the lightmap.
  const pools = instanced(scene, flatQuad, new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.practicals);
  pools.renderOrder = LAYER.pool;
  // …and a HALO in the air at the source itself, real or painted. A pool on
  // its own reads as a patch of road; what says "this thing is emitting" is
  // light around the thing. The camera never rotates, so facing it is one
  // quaternion.
  const halos = instanced(scene, glowQuad(), new MeshBasicMaterial({ map: sprite, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), P.practicals);
  halos.renderOrder = LAYER.pool;
  const faceCamera = stage.camera.quaternion.clone();
  decals.count = pools.count = halos.count = 0;
  const glowPhase = new Float32Array(P.practicals);

  // ── mist: ground mist through the far stretch of the lane ────────────
  // `mist`, not `haze`: since the fog grew a second colour, HAZE means the
  // distance haze at the top of the lane (`SkyDef.haze`) and this is the
  // other end of the street. `SkyDef.mist` was already this one's colour.
  // Flat, additive, unfogged: from the pitched camera a wide soft quad on the
  // ground reads as mist lying in the road, lit by whatever is lighting the
  // road — the lamps while they are on, the sky once they are not.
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
  lampAttribute(litterGeo, P.litter); // zero: a scrap is too small to read as lit
  glowAttribute(litterGeo, P.litter);
  foliageAttribute(litterGeo, P.litter); // zero: a scrap is no leaf
  const litter = instanced(scene, litterGeo, makeCelMaterial(), P.litter);
  // scraps blowing down the street catch the light but throw nothing: a
  // shadow off a sheet of paper is a texel of noise, and it is one more mesh
  // in the depth pass for it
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
  /** the scene on the set, for the one question the flanks answer per x */
  let here: SceneDef = CONFIG.scenes.street;
  /** the night's sky over this board, and the dev switch that pins one */
  let skyKind: SkyVariantKind | undefined;
  let castPin: SkyVariantKind | null = null;
  /** the board's lamp gain as a fraction of the hour's (`SpecialDef.lamps`) */
  let lampScale = 1;
  const floorAt = (x: number): number => groundHeightAt(here, x);

  function spawnScrap(i: number, r: Prng, fresh: boolean): void {
    // most of it blows down the road; some is up on the pavement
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

  /** the decals in [from, to) — all of them on a swap, the shadows on a re-throw */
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
    // the board's hazards ride in with the encounter: the same rows the sim
    // collides with, stood up as props
    here = sc;
    // how low the ground goes here, which the key's fitted box reaches down to
    stage.shadowFloor(G.drop ? -G.drop.depth : 0);
    skyKind = enc.sky;
    // A SPECIAL'S PICTURE (`CONFIG.specials`, 2026-09-18): the board may dim
    // the lamps to a fraction of the hour's and close the murk early. Both
    // are the ENCOUNTER's, not the place's — a special is a level, and the
    // place beneath it is unchanged — and both are read back every frame by
    // `applySky`, so the clock still runs under them.
    lampScale = enc.lamps ?? 1;
    setMurk(enc.fog ?? null);
    dress(sc, enc.seed, D, { blocks: enc.blocks, bars: enc.bars, gap: enc.gap, trip: enc.trip });
    weather.reset();
    fireAcc.fill(0);
    // a crow sits on the top of a piece of the line, in the far half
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
    // each flank sits where the place says: a pavement, a garden nine
    // tenths of a unit down (`ground.drop`) — or NOTHING (`drop.void`,
    // the temple), where no plane is drawn and the sky shows past the edge
    paveL.position.set(wx(-G.gutter - G.pavementWidth / 2), floorAt(-G.gutter - 1), paveL.position.z);
    paveR.position.set(wx(W + G.gutter + G.pavementWidth / 2), floorAt(W + G.gutter + 1), paveR.position.z);
    paveL.visible = paveR.visible = !G.drop?.void;
    stage.stars(!!sc.stars);
    stage.beyond(!!sc.beyond);

    // boxes, and the round things beside them: one write, two meshes
    M.n = 0;
    let nl = 0;
    boxes.n = round.n = 0;
    // a new dressing: whatever a ball lit on the last one is out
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
      slotOf[i] = D.lit[i] ? -1 - nl : D.round[i] ? NO_SLOT : boxes.n;
      if (D.lit[i]) {
        lit.setMatrixAt(nl, dummy.matrix);
        lit.setColorAt(nl, color);
        lensK[nl] = 1;
        litBox[nl] = i;
        nl++;
        continue;
      }
      const b = D.round[i] ? round : boxes;
      const k = b.n++;
      b.mesh.setMatrixAt(k, dummy.matrix);
      b.mesh.setColorAt(k, color);
      b.s[k] = D.lampS[i];
      b.f[k] = D.lampF[i];
      b.px[k] = D.x[i];
      b.py[k] = D.y[i];
      b.ph[k] = D.h[i];
      b.pr[k] = 0.4 * Math.max(D.sx[i], D.sz[i]);
      // where its lamp light comes from, once: sim axes to world
      const pd = f32(b.lamp.dir);
      pd[k * 3] = D.lampDx[i]; pd[k * 3 + 1] = D.lampDh[i]; pd[k * 3 + 2] = -D.lampDy[i];
      // the crown it is lit by (sim axes to world) and its sway; a still
      // crown for anyone who asked for less motion
      const cr = f32(b.leaf.crown);
      cr[k * 4] = wx(D.crownX[i]); cr[k * 4 + 1] = D.crownH[i]; cr[k * 4 + 2] = wz(D.crownY[i]); cr[k * 4 + 3] = D.crownA[i];
      const lf = f32(b.leaf.leaf);
      lf[k * 3] = D.leafK[i]; lf[k * 3 + 1] = D.leafPhase[i]; lf[k * 3 + 2] = reduceMotion ? 0 : D.leafAmp[i];
      // a mover is a BOX: nothing round hangs on the wind, and the pose
      // below writes into the box mesh by instance
      if (b === boxes && D.flap[i] && M.n < 64) {
        const m = M.n++;
        M.inst[m] = k;
        M.box[m] = i;
        M.q[m][0] = D.qx[i]; M.q[m][1] = D.qy[i]; M.q[m][2] = D.qz[i]; M.q[m][3] = D.qw[i];
        // a flapping box hangs from its top edge
        qRotate(M.q[m], 0, D.sy[i] / 2, 0, mv);
        M.hx[m] = wx(D.x[i]) + mv[0];
        M.hy[m] = D.h[i] + mv[1];
        M.hz[m] = wz(D.y[i]) + mv[2];
      }
    }
    for (const b of batches) {
      b.mesh.count = b.n;
      b.moved.markAll();
      // the flickering stretch, for the stutter to re-send alone
      b.flo = 0;
      b.fhi = -1;
      for (let i = 0; i < b.n; i++) if (b.f[i] !== 0) { if (b.fhi < 0) b.flo = i; b.fhi = i; }
      b.lamp.dir.needsUpdate = true;
      b.leaf.crown.needsUpdate = b.leaf.leaf.needsUpdate = true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
    }
    lit.count = nl;
    litMoved.markAll();
    if (lit.instanceColor) lit.instanceColor.needsUpdate = true;
    react.show(enc);

    // the props' shadows (thrown for the night key; the first sky pass below
    // throws them again for the hour) and the stains
    writeDecals(0, D.dn);
    decals.count = D.dn;

    // light: the real lamps into the lightmap; a painted glow gets a pool
    // sprite; every source gets a halo
    casters(D, FLICKERS, live.casters);
    bakeLampMap(live.casters, tex.x0, NEAR, tex.w, tex.h, TPU, tex.lamps.image.data as Uint8Array);
    tex.lamps.needsUpdate = true;
    LAMP.uLampMap.value = tex.lamps;
    LAMP.uMacroMap.value = tex.macro;
    // texel (0, 0) is sim (x0, NEAR); world x = sim x − W/2 and world z =
    // H/2 − sim y, so v runs against z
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

    // ground mist, seeded from the same stream; its colour is the hour's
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

    // the clock, and everything it lights — written now so the first frame
    // is right, and every frame after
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

  /**
   * The hour, into everything it touches. The stage's lights and fog and
   * the cel floor are uniforms and cost nothing to rewrite. The props'
   * shadows are baked decals thrown by the LAMPS, so they are thrown again
   * only once the lamps have dimmed enough to see (`shadow.rethrow`); the
   * horde's are aimed live off the same `casters`, every frame. The key is
   * in neither: it has a depth map (`render.keyShadow`).
   */
  function applySky(): void {
    // a place with a sky of its own reads its frames, not the day's
    skyAt(hour, sky, here.sky?.frames);
    // THE BLACKOUT, before anything reads the hour: the lamps are scaled
    // first so the CAST is gated by the dimmed value too — a cast belongs to
    // how far on the lamps are, and a sky that stayed at full strength over
    // a street with no lamps lit would be the one thing on screen that had
    // not noticed. It is also what makes the ground's pools, the sprite
    // shadows, the mist and the balls' glow fade all agree, since every one
    // of them reads `sky.lamps`.
    if (lampScale !== 1) {
      // …AND THE MOON GOES IN WITH THEM (2026-09-22). The moon carries the
      // night since the night pass lifted it into the main light, so lamps
      // alone going out left a moonlit street and a special whose line —
      // "the ball is the only light you have" — was false. The key and the
      // fill dim by the root of the lamps' scale, as far as it is night:
      // not to black, which is a screen nobody can play, but to the dark
      // the street was before the night pass, which is what the blackout
      // was tuned in.
      const k = 1 + (Math.sqrt(lampScale) - 1) * sky.lamps;
      sky.keyIntensity *= k;
      sky.fillIntensity *= k;
      sky.lamps *= lampScale;
    }
    // the board's cast over the hour, before anything reads it
    castSky(castPin ?? skyKind, sky);
    stage.aimKey(sky.keyColor, sky.keyIntensity, sky.elevation, sky.azimuth, sky.shadowStrength, sky.shadowSoft);
    stage.fill.color.set(sky.fillSky);
    stage.fill.groundColor.set(sky.fillGround);
    stage.fill.intensity = sky.fillIntensity;
    stage.atmosphere(sky.fog, sky.haze, sky.fogSpan);
    setCelShade(sky.shade);
    setShadowTint(color.set(sky.shadow));
    // the same hour's hue, into the cel ramp's dark end and the grounding —
    // warm light, cool shadow, everywhere at once (`cel.ts`, 2026-09-17)
    setShadeHue(color.set(sky.shadow));
    setGrounding(S.grounding.k, S.grounding.h);
    setRim(color.set(sky.fillSky).multiplyScalar(S.rim.gain), S.rim.power);
    // a character keeps its own hue through the moon, as far as it is night
    // (`render.character.hue`)
    setCharacterHue(CONFIG.render.character.hue.keep * sky.night);
    if (Math.abs(sky.lamps - thrownLamps) > SH.rethrow || Number.isNaN(thrownLamps)) {
      thrownLamps = sky.lamps;
      throwShadows(D, sky.lamps);
      writeDecals(0, D.stand.n);
    }
  }

  const hopRng = new Prng(0x51ab);

  const react = createReact({
    D, slot: slotOf, boxes: boxes.mesh, lit, leaf: f32(boxes.leaf.leaf), markLeaf: () => { boxes.leaf.leaf.needsUpdate = true; },
    markBox: (i) => boxes.moved.mark(i), markLit: (i) => litMoved.mark(i),
    lensAdd, glowMul, weather, life, wx, wz,
  }, (key, x, y) => say(key, x, y));

  function update(dt: number): void {
    time += dt;
    // THE GUST (2026-09-17): the wind is a slow constant plus BURSTS — two
    // incommensurate sines summed and floored, so every twenty seconds or
    // so everything on the wind kicks together for a moment and then dies
    // back. Pure functions of `time`: deterministic under a stepped clock,
    // nothing to seed.
    const gust = Math.max(0, Math.sin(time * 0.23) + Math.sin(time * 0.101 + 1.7) - 1.35) * 2.4;
    gustNow = gust;
    // the foliage sways on the same wind, in the vertex shader: one uniform
    setWind(time * S.foliage.swayHz, gust);
    if (sweepT >= 0) {
      // the sweep replaces the clock's own rate while it runs, then hands
      // the clock back at the hour it landed on
      sweepT = Math.min(1, sweepT + dt / sweepLen);
      hour = sweepFrom + (sweepTo - sweepFrom) * smoothstep(sweepT);
      if (sweepT >= 1) sweepT = -1;
    } else {
      // …and a clock of its own: 0 pins the hour (the siege has no dawn)
      hour += dt * (here.sky?.rate ?? CONFIG.sky.rate);
    }
    applySky();

    // on the wind: a gust is a slow swell under a quicker flutter, and each
    // piece has its own phase so nothing moves in step
    if (!reduceMotion) {
      for (let m = 0; m < M.n; m++) {
        const i = M.box[m];
        const ph = D.phase[i];
        const swell = (0.55 + 0.45 * Math.sin(time * 0.43 + ph * 0.7)) * (1 + gust);
        const w = Math.sin(time * 2.1 + ph) * swell + 0.3 * Math.sin(time * 5.7 + ph * 1.3) * swell;
        // swing about the top edge: the centre hangs sy/2 below the hinge
        // along the swung box's own −y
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

    // the set's answers to the ball: springs, blinks, flares (last frame's
    // balls, as the rats read them — the rig writes this frame's after)
    react.update(dt, live.glows);
    // …and what the wind and the blows moved goes up, as one range each
    boxes.moved.flush();
    litMoved.flush();

    // ── the lamps: how far on the hour has them, and the stutter of the
    //    ones on their way out — into the lightmap's two colours, the
    //    things standing in them, the halos, and the lenses ──
    const on = sky.lamps;
    // a place whose lamps are FIRES breathes; the street's dying sodium stutters
    const flick = reduceMotion ? 1 : here.lamp.fire ? fire(time, 0) : stutter(time, 0);
    const ground = S.lamp.ground * on;
    LAMP.uLampSteady.value.copy(lampTint).multiplyScalar(ground);
    LAMP.uLampFlicker.value.copy(lampTint).multiplyScalar(ground * flick);
    // the core: the same lamp pulled toward its hot amber, at its own gain
    coreTint.copy(lampTint).lerp(HOT, S.lamp.core.mix).multiplyScalar(ground * S.lamp.core.gain);
    LAMP.uCoreSteady.value.copy(coreTint);
    LAMP.uCoreFlicker.value.copy(coreTint).multiplyScalar(flick);
    LAMP.uLampFlat.value = S.lamp.flatten * on;
    setLampTint(color.copy(lampTint).multiplyScalar(S.lamp.things));
    live.steady = on;
    live.flicker = on * flick;

    if (on !== wroteOn || flick !== wroteFlick) {
      // the HOUR moves every instance's lamp light; a STUTTER alone moves
      // only the ones on a flickering lamp — a stretch a fraction of the set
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
      // every lens and lit window takes the hour; a lamp's lens takes its
      // stutter as well, below
      lensK.fill(on, 0, lit.count);
    }

    // the sources: a real lamp's halo and lens follow the group; a painted
    // glow keeps its own clock, and a fire does not go out at dawn
    for (let g = 0; g < D.gn; g++) {
      const mode = D.gmode[g];
      const real = D.glight[g] >= 0;
      let k: number;
      if (real) k = on * (mode === GLOW_FLICKER ? flick : mode === GLOW_FIRE && !reduceMotion ? fire(time, glowPhase[g]) : 1);
      else if (mode === GLOW_FIRE) k = (S.fireByDay + (1 - S.fireByDay) * on) * (reduceMotion ? 1 : fire(time, glowPhase[g]));
      else if (mode === GLOW_STEADY || reduceMotion) k = on;
      else k = on * (mode === GLOW_FLICKER ? stutter(time, glowPhase[g]) : blink(time + glowPhase[g] * 0.01));
      // …and whatever the ball has done to it: a stutter, a flare, a race
      k *= glowMul[g];
      if (!real) pools.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.poolGain * k));
      // a halo is drawn unfogged (a source shows through haze), but it still
      // goes WITH DISTANCE: the deep haze dims it by hand, the way the fog
      // would if an additive sprite could take the fog chunk (`hazeAt`).
      // Since the camera came down the far lamps are on screen, and a head
      // at the corridor's end burning at full was a lamp floating in the sky
      // — except a FIRE, which is the far anchor: something burning past
      // the street, whose glow is the one thing meant to come through
      halos.setColorAt(g, color.setHex(D.gcolor[g]).multiplyScalar(S.haloGain * k * (mode === GLOW_FIRE ? 1 : 1 - hazeAt(D.gy[g], sky.fogSpan))));
      const lens = D.glens[g];
      if (lens >= 0) lensK[lens] = k;
    }
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true;
    if (halos.instanceColor) halos.instanceColor.needsUpdate = true;

    // THE TORCHÈRES BURN (`SET.torch`): a real fire spawns the fire rows
    // from the set's own pool, per second with the fraction carried between
    // frames, so the flame is the same at any frame rate — the painted fire
    // beyond the street's junction is not real and spawns nothing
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
      // an indicator blinking (`react.ts`): its amber added to its glass
      color.r += lensAdd[n * 3];
      color.g += lensAdd[n * 3 + 1];
      color.b += lensAdd[n * 3 + 2];
      lit.setColorAt(n, color);
    }
    if (lit.instanceColor) lit.instanceColor.needsUpdate = true;

    // litter: carried up the street, swaying about its line, now and then
    // lifted by a gust; past the far end it comes round again at the near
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

    // the mist creeps up the lane and comes round, lit by the lamps while
    // they are on and by the sky once they are not
    for (let i = 0; i < Z.n; i++) {
      Z.y[i] += Z.speed[i] * dt;
      if (Z.y[i] > Z.to) Z.y[i] = Z.from;
      // …and dissolves into the deep haze with distance, by hand, because
      // an additive quad cannot take the fog chunk (`hazeAt`): a bank of
      // mist lying on a road the haze has already taken was a brighter
      // patch with a hard far edge, the corridor's end drawn in mist
      mist.setColorAt(i, color.set(sky.mist).lerp(mistLamp, on).multiplyScalar(S.mistGain * Z.jitter[i] * (1 - hazeAt(Z.y[i], sky.fogSpan))));
    }
    if (Z.n && mist.instanceColor) mist.instanceColor.needsUpdate = true;
    writeMist();

    // …and the street's own life (`set/life.ts`): the rats, the bats, the
    // steam — reading the same light everything else does, and the wind
    life.update(dt, live, gust);
  }

  /**
   * THE BALLS LIGHT THE SET (2026-09-22). A ball lit the bodies it passed
   * and the road under it, and the barricade it was rattling along stayed
   * dark: the one light in the street the furniture ignored. Now every box
   * of the set within a ball's reach takes the ball's light the way a body
   * does — the same per-instance term, shaded by the face through the cel
   * ramp, so the side of a barrier toward the ball lights and the far side
   * keeps its shade — measured from the box's footprint rather than its
   * centre, so a long barricade piece lights when the ball reaches its end.
   * Only the boxes a ball is near are written, the ones it lit last frame
   * are put out, and nothing is uploaded while no ball is near anything.
   * A few thousand distance checks a frame, on typed arrays.
   */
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
        // sim axes to world: x is x, up is up, up the lane is −z
        dir[j] = vx / m; dir[j + 1] = vh / m; dir[j + 2] = -vy / m;
        b.lit[b.nLit++] = k;
        b.glowed.mark(k);
      }
      b.glowed.flush();
    }
    // …and the set's own answering lights on the road, after the balls'
    react.lights();
  }

  return {
    show,
    update,
    glow,
    hour: () => wrapHour(hour),
    // the gust as a FRACTION of its own peak (the sum of two unit sines
    // floored at 1.35 and scaled 2.4 tops out at 1.56), so a listener can
    // treat it as 0..1 — the park's wind was sized to 1 and gusted to 1.56
    air: () => ({ lamps: sky.lamps, gust: gustNow / GUST_MAX }),
    clock(h) {
      hour = h;
      sweepT = -1;
      applySky();
    },
    sweep(to, seconds) {
      // only ever forward: a run ends before morning, and a sweep asked to
      // run the day backwards is a bug upstream, not a picture to draw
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
