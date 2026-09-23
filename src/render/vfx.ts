// THE SPRITES (2026-09-20): every soft thing in the street that is not a
// box. Two pooled InstancedMeshes of camera-facing quads — ENERGY, additive,
// for anything that is light (flame, sparks, glints, flashes) and MATTER,
// normal-blended, for anything that is stuff (smoke, dust, ichor mist, a
// cold breath) — plus two flat pools of MARKS on the road (rime, additive;
// scorch, a multiply) and a flat pool of LIGHTS rewritten every frame (the
// warm pool a burning body lays on the road). Five draw calls for the whole
// vocabulary, none in the depth pass, and a pool with nothing alive draws
// nothing.
//
// CPU-STEPPED, IN TYPED ARRAYS, the way `fx.ts`'s debris is: a few hundred
// particles a frame is nothing beside posing 192 bodies, and what a phone
// feels is FILL — so the numbers to watch are in `CONFIG.vfx`, the sprite
// sizes and the pools. A GPU-integrated particle (write a spawn record,
// let the shader compute the rest) was the other way and was not taken: it
// is cheaper on the one thing that is not the cost, and it cannot do what
// this game's effects like to do, which is react mid-life.
//
// DRAWN THE WAY BREATH OF THE WILD DRAWS THEM (the second pass, the same
// day). The first pass was soft radial gradients that faded out, and at a
// phone's size a lick read as a glow blob and smoke as fog. What that game
// does instead, and what this does now:
//
//   · FLAT TONES WITH A HARD EDGE. A cell carries a COVERAGE and a CORE mask,
//     and the fragment posterises the core into bands — a dark rim, the
//     tint, a core lifted toward white — so a flame is three flat tones like
//     the cel-shaded bodies beside it, not a gradient.
//   · EROSION, NOT FADING. A cell carries a NOISE channel, and a threshold
//     that rises with age eats the sprite away from its thin edges inward;
//     the silhouette stays crisp until it is gone. Alpha still fades where a
//     row asks it to, but the disappearing is the erosion's.
//   · STRETCH ALONG MOTION. A puff with `stretch` turns its long axis to its
//     own velocity as the camera sees it and lengthens with speed: a spark is
//     a streak, a lick leans into its rise, dust elongates and relaxes as
//     the drag kills it. Nothing is a uniform circle: every quad also draws
//     an ASPECT of its own.
//   · A SIZE POP: born small, full size over the first tenth of its life,
//     then the row's growth. The anticipation beat.
//
// THE ATLAS IS BAKED HERE, at boot, by `paint.ts` — ten cells, each a
// function of (u, v) and a seed, four channels each: R coverage, G core, B
// erosion noise (blended with the coverage so edges go first), A unused.
// Nothing binary ships (ASSETS.md). Colour is the puff's ramp, tinted per
// instance; the cell says only WHERE the core is.
//
// A PUFF IS A ROW (`PuffDef`, `config/vfx.ts`), and this module knows no
// effect by name: `puff(def, …)` fires one, `mark(kind, …)` lays one,
// `light(…)` is a pool for this frame only. Who fires what is the emitters'
// business — the ball rig for a wake, the view for a burning or chilled
// body, `fx.ts` for events. Presentation only: nothing here reads the sim or
// writes to it, and the randomness is `Math.random`, as the debris's is.

import {
  AdditiveBlending, Color, type ColorRepresentation, DynamicDrawUsage, InstancedBufferAttribute, type InstancedMesh, Matrix4,
  MeshBasicMaterial, NormalBlending, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, type Blending,
} from 'three';
import { CONFIG, type PuffDef, type SpritePool } from '../config.ts';
import { clamp, lerp } from '../math.ts';
import { glowTexture } from './glow.ts';
import { groundPool, publishGround } from './groundlight.ts';
import { f32, instanced, uploadFirst } from './instanced.ts';
import { alphaTexture, rgbaTexture } from './paint.ts';
import { shadowMaterial } from './shadow.ts';
import { LAYER, type Stage } from './stage.ts';

const V = CONFIG.vfx;
const A = V.atlas;

export type MarkKind = 'rime' | 'scorch';

export interface Sprites {
  /** fire `n` of a puff at world (x, y, z). `dx, dz` is the direction across
   *  the road they are thrown in (unit; omit for every direction), `spread`
   *  the arc either side of it in radians */
  puff(def: PuffDef, x: number, y: number, z: number, n?: number, dx?: number, dz?: number, spread?: number): void;
  /** fire `n` of a puff on a RING of `radius` round world (x, y, z), each
   *  moving at the row's speed toward the centre (`inward`) or away from
   *  it — the Void's motes fall in, a well collapses (2026-09-21) */
  ring(def: PuffDef, x: number, y: number, z: number, n: number, radius: number, inward: boolean): void;
  /** a STREAK: one of a puff laid from world (x0, y0, z0) to (x1, y1, z1),
   *  turned to the segment as the camera sees it and as long as it — the
   *  Arc's bolt is a chain of these */
  streak(def: PuffDef, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void;
  /** THE SIGIL, for this frame: a flat mark of `size` units across at
   *  world (x, z), turned `angle`, in `colour` at `gain` — rewritten every
   *  frame like `light`, which is how it follows the Void */
  sigil(x: number, z: number, size: number, colour: number, gain: number, angle: number): void;
  /** …and a WELL: a sigil that stays `life` seconds where a body was
   *  unmade, turning, contracting to nothing */
  well(x: number, z: number, size: number, life: number, colour: number, gain: number): void;
  /** lay a mark on the road at world (x, z): `size` in units, `life` in
   *  seconds, `strength` its gain (a rime's brightness, a scorch's dark),
   *  `colour` a rime's hue */
  mark(kind: MarkKind, x: number, z: number, size: number, life: number, strength?: number, colour?: number): void;
  /** a pool of light on the ground at world (x, z) FOR THIS FRAME, `size`
   *  units out — rewritten every frame by whoever is lit, and lit IN the
   *  road (`render/groundlight.ts`'s `groundPool`) */
  light(x: number, z: number, size: number, colour: ColorRepresentation, gain: number, spare?: number): void;
  update(dt: number): void;
  reset(): void;
  /** the board's chrome: off under a screen */
  chrome(on: boolean): void;
}

// ── the atlas ─────────────────────────────────────────────────────────────
// Each painter takes (u, v) in −1..1, v UP, and writes: coverage, core,
// (the noise is added after), all 0..1.

const smooth = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** cheap smooth noise in 0..1, seeded: three sines at incommensurate
 *  frequencies, which is all an erosion threshold needs to look torn */
function noise(u: number, v: number, seed: number): number {
  const a = Math.sin(u * 5.3 + seed * 1.7) * Math.sin(v * 4.1 + seed * 0.9);
  const b = Math.sin(u * 11.7 + v * 3.3 + seed * 2.3) * 0.5;
  const c = Math.sin((u + v) * 8.9 - seed * 1.1) * 0.35;
  return clamp(0.5 + (a + b + c) * 0.42, 0, 1);
}

/** a flame lick: a round body low, a tapering tip that wanders with the
 *  seed; the core sits in the lower middle of the tongue */
function lick(u: number, v: number, seed: number, out: Float32Array): void {
  const body = Math.hypot(u / 0.6, (v + 0.32) / 0.6);
  const t = clamp((v + 0.32) / 1.27, 0, 1);
  const cx = (0.16 * Math.sin(v * 2.6 + seed * 1.7) + 0.07 * Math.sin(v * 6.1 + seed * 3.1)) * t;
  const w = 0.56 * Math.pow(1 - t, 1.15) + 0.02;
  const tip = v > -0.32 ? Math.max(Math.abs(u - cx) / w, t > 0.97 ? 2 : 0) : 2;
  const d = Math.min(body, tip);
  out[0] = smooth(1, 0.8, d);
  out[1] = clamp((0.72 - d) / 0.72, 0, 1) * (1 - 0.5 * t);
}

/** a soot puff: five lobes, so its edge is mottled rather than round; lit
 *  from above, so the top band is the light side and the bottom the shade */
function soot(u: number, v: number, seed: number, out: Float32Array): void {
  const blob = (cx: number, cy: number, r: number): number => {
    const d = Math.hypot(u - cx, v - cy) / r;
    return d >= 1 ? 0 : 1 - d * d;
  };
  let a = blob(0, 0, 0.62);
  for (let k = 0; k < 4; k++) {
    const th = seed * 1.3 + k * 1.57 + Math.sin(seed + k) * 0.5;
    a += 0.85 * blob(0.38 * Math.cos(th), 0.34 * Math.sin(th), 0.4 + 0.1 * Math.sin(seed * 2 + k));
  }
  out[0] = smooth(0.3, 0.7, a);
  out[1] = clamp(0.5 + 0.5 * (v * 0.8 - u * 0.25) + 0.15 * (a - 1), 0, 1);
}

/** a spark: a tight dot, core in the middle */
function spark(u: number, v: number, _seed: number, out: Float32Array): void {
  const d = Math.hypot(u, v);
  out[0] = smooth(1, 0.45, d);
  out[1] = clamp((0.5 - d) / 0.35, 0, 1);
}

/** a six-point flake: three arms with branches, a core dot */
function flake(u: number, v: number, _seed: number, out: Float32Array): void {
  let a = clamp(1 - Math.hypot(u, v) / 0.26, 0, 1);
  for (let k = 0; k < 3; k++) {
    const th = (k * Math.PI) / 3;
    const across = Math.abs(u * Math.sin(th) - v * Math.cos(th));
    const along = Math.abs(u * Math.cos(th) + v * Math.sin(th));
    const arm = clamp(1 - across / 0.11, 0, 1) * Math.pow(clamp(1 - along / 0.92, 0, 1), 0.4);
    const bx = along - 0.55;
    const branch = clamp(1 - Math.abs(bx) / 0.08, 0, 1) * clamp(1 - across / 0.3, 0, 1);
    a = Math.max(a, arm, branch * 0.95);
  }
  out[0] = smooth(0.35, 0.7, a);
  out[1] = clamp(1 - Math.hypot(u, v) / 0.3, 0, 1) * 0.6 + 0.4;
}

/** a hard shard: a seeded five-sided polygon, one facet catching the light */
function shard(u: number, v: number, seed: number, out: Float32Array): void {
  const N = 5;
  const th = Math.atan2(v, u);
  const seg = ((th + Math.PI) / (Math.PI * 2)) * N;
  const i0 = Math.floor(seg) % N;
  const i1 = (i0 + 1) % N;
  const rad = (i: number): number => 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(seed * 2.1 + i * 3.7));
  const r = lerp(rad(i0), rad(i1), seg - Math.floor(seg));
  const d = Math.hypot(u, v);
  out[0] = clamp((r - d) / 0.05, 0, 1);
  // the upper-left facet is the lit one; the rim band is the shade
  const lit = (v - u) > 0.15 ? 1 : 0.5;
  out[1] = d > r - 0.16 ? 0.1 : lit;
}

/** a spiky star: the detonation's core, eight points */
function star(u: number, v: number, seed: number, out: Float32Array): void {
  const th = Math.atan2(v, u);
  const d = Math.hypot(u, v);
  const r = 0.42 + 0.5 * Math.pow(Math.abs(Math.cos(th * 4 + seed)), 0.7);
  out[0] = clamp((r - d) / 0.06, 0, 1);
  out[1] = clamp((0.5 - d) / 0.3, 0, 1);
}

/** a ray: a streak across the cell, tapering at both ends, its core along
 *  the middle — stretched along its own velocity when fired */
function ray(u: number, v: number, _seed: number, out: Float32Array): void {
  const along = 1 - Math.abs(u);
  const w = 0.16 + 0.22 * Math.pow(Math.max(0, along), 0.8);
  const across = Math.abs(v) / w;
  out[0] = smooth(1, 0.6, across) * smooth(0, 0.18, along);
  out[1] = clamp(1 - across / 0.5, 0, 1);
}

/** a pixel: a hard square with a crisp edge, bright in the middle and a
 *  dimmer rim — a square reads as DIGITAL where every other cell is round */
function pixel(u: number, v: number, _seed: number, out: Float32Array): void {
  const d = Math.max(Math.abs(u), Math.abs(v));
  out[0] = clamp((0.62 - d) / 0.04, 0, 1);
  out[1] = d < 0.38 ? 1 : 0.35;
}

/**
 * THE SIGIL (2026-09-21): rings, sixteen radial ticks between the outer
 * two, a triangle with a circle at each vertex, a centre dot — coverage in
 * the alpha, white, tinted per instance. Sheikah rune circles rather than
 * pentagrams; the design is geometry, not a symbol. Its own texture and not
 * an atlas cell, because a ring with ticks is nothing at 64 px and the mark
 * on the road is drawn a unit wide.
 */
function sigilAt(u: number, v: number): number {
  const d = Math.hypot(u, v);
  if (d > 1) return 0;
  const line = (x: number, w: number): number => clamp(1 - Math.abs(x) / w, 0, 1);
  let a = line(d - 0.95, 0.03);
  a = Math.max(a, line(d - 0.82, 0.018));
  const seg = (Math.atan2(v, u) / (Math.PI * 2)) * 16;
  if (d > 0.845 && d < 0.925) a = Math.max(a, line(seg - Math.round(seg), 0.09));
  a = Math.max(a, line(d - 0.6, 0.022));
  // the triangle: three edges a quarter out from the centre, with normals
  // at 90°, 210° and 330° — the vertices sit half out, sixty degrees on
  let outside = 0;
  let edge = 0;
  for (let k = 0; k < 3; k++) {
    const ph = Math.PI / 2 + (k * Math.PI * 2) / 3;
    const p = u * Math.cos(ph) + v * Math.sin(ph);
    if (p > 0.25 + 0.03) outside++;
    edge = Math.max(edge, line(p - 0.25, 0.022));
    const vx = 0.5 * Math.cos(ph + Math.PI / 3);
    const vy = 0.5 * Math.sin(ph + Math.PI / 3);
    a = Math.max(a, line(Math.hypot(u - vx, v - vy) - 0.06, 0.02));
  }
  if (outside === 0) a = Math.max(a, edge);
  return Math.max(a, clamp(1 - (d - 0.03) / 0.025, 0, 1));
}

function bakeSigil(): ReturnType<typeof alphaTexture> {
  const px = V.sigilPx;
  return alphaTexture(px, (x, y) => sigilAt(((x + 0.5) / px) * 2 - 1, ((y + 0.5) / px) * 2 - 1));
}

function bakeAtlas(): ReturnType<typeof rgbaTexture> {
  const size = A.cell;
  return rgbaTexture(size * A.cols, size * A.rows, (x, y, out) => {
    const cell = Math.floor(x / size) + Math.floor(y / size) * A.cols;
    const u = (((x % size) + 0.5) / size) * 2 - 1;
    const v = (((y % size) + 0.5) / size) * 2 - 1;
    const seed = cell + 1;
    if (cell <= 3) lick(u, v, seed, out);
    else if (cell === A.soot) soot(u, v, 2.3, out);
    else if (cell === A.spark) spark(u, v, seed, out);
    else if (cell === A.flake) flake(u, v, seed, out);
    else if (cell === A.shard) shard(u, v, 1.3, out);
    else if (cell === A.star) star(u, v, 0.4, out);
    else if (cell === A.ray) ray(u, v, seed, out);
    else if (cell === A.pixel) pixel(u, v, seed, out);
    // the erosion noise, blended with the coverage so the thin edges go
    // first and the middle last — mostly noise, so a sprite TEARS rather
    // than shrinking from its rim (measured: at 0.55/0.45 the smoke stayed
    // a round bubble to the end)
    out[2] = 0.72 * noise(u, v, seed) + 0.28 * out[0];
    out[3] = 1;
  });
}

// ── the material ──────────────────────────────────────────────────────────
const VERT = /* glsl */ `
attribute float aCell;
attribute float aAlpha;
attribute float aErode;
uniform vec2 uGrid;
varying vec2 vUv;
varying vec3 vTint;
varying float vAlpha;
varying float vErode;
void main() {
  float col = mod(aCell, uGrid.x);
  float row = floor(aCell / uGrid.x);
  vUv = (uv + vec2(col, row)) / uGrid;
  vTint = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
    vTint = instanceColor;
  #endif
  vAlpha = aAlpha;
  vErode = aErode;
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uBands;
uniform float uShade;
uniform float uLift;
varying vec2 vUv;
varying vec3 vTint;
varying float vAlpha;
varying float vErode;
void main() {
  vec4 t = texture2D(uMap, vUv);
  // erosion: what survives is what the noise puts above the threshold, with
  // a sliver of softness so the edge is crisp rather than aliased
  float keep = smoothstep(vErode, vErode + 0.1, t.b);
  float cover = t.r * keep;
  if (cover < 0.01) discard;
  // the tones: the core mask posterised into bands — the rim in shade, the
  // tint, and a core lifted toward white
  float band = min(floor(t.g * uBands), uBands - 1.0) / max(uBands - 1.0, 1.0);
  vec3 col = mix(vTint * uShade, vTint, min(1.0, band * 2.0));
  col = mix(col, mix(vTint, vec3(1.0), uLift), max(0.0, band * 2.0 - 1.0));
  gl_FragColor = vec4(col, cover * vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function spriteMaterial(map: ReturnType<typeof bakeAtlas>, blending: Blending, bands: number, shade: number, lift: number): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uMap: { value: map },
      uGrid: { value: new Vector2(A.cols, A.rows) },
      uBands: { value: bands },
      uShade: { value: shade },
      uLift: { value: lift },
    },
    transparent: true,
    depthWrite: false,
    blending,
    // NEVER FOGGED: everything here is in play
    fog: false,
  });
}

// ── a pool ────────────────────────────────────────────────────────────────
class Pool {
  readonly mesh: InstancedMesh;
  /** whether the board's chrome is up — an empty pool is hidden whatever */
  shown = true;
  private readonly cellAttr: InstancedBufferAttribute;
  private readonly alphaAttr: InstancedBufferAttribute;
  private readonly erodeAttr: InstancedBufferAttribute;
  private readonly n: number;
  private head = 0;
  // state of arrays: the pose path allocates nothing
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly z: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly vz: Float32Array;
  private readonly life: Float32Array;
  private readonly max: Float32Array;
  private readonly s0: Float32Array;
  private readonly s1: Float32Array;
  private readonly aspect: Float32Array;
  private readonly rot: Float32Array;
  private readonly spin: Float32Array;
  private readonly grav: Float32Array;
  private readonly drag: Float32Array;
  private readonly stretch: Float32Array;
  private readonly pop: Float32Array;
  private readonly e0: Float32Array;
  private readonly e1: Float32Array;
  /** the three-stop ramp, nine floats a particle */
  private readonly ramp: Float32Array;
  private readonly a0: Float32Array;
  private readonly a1: Float32Array;
  private readonly fadeIn: Float32Array;
  private readonly cell: Float32Array;
  /** a STREAK's own length in units, 0 for a puff that is sized by its
   *  row — a streak keeps its rotation and never spins */
  private readonly len: Float32Array;

  constructor(stage: Stage, map: ReturnType<typeof bakeAtlas>, blending: Blending, n: number, name: string, order: number, bands: number, shade: number, lift: number) {
    this.n = n;
    const geo = new PlaneGeometry(1, 1);
    this.cellAttr = new InstancedBufferAttribute(new Float32Array(n), 1);
    this.alphaAttr = new InstancedBufferAttribute(new Float32Array(n), 1);
    this.erodeAttr = new InstancedBufferAttribute(new Float32Array(n), 1);
    this.cellAttr.setUsage(DynamicDrawUsage);
    this.alphaAttr.setUsage(DynamicDrawUsage);
    this.erodeAttr.setUsage(DynamicDrawUsage);
    geo.setAttribute('aCell', this.cellAttr);
    geo.setAttribute('aAlpha', this.alphaAttr);
    geo.setAttribute('aErode', this.erodeAttr);
    this.mesh = instanced(stage.scene, geo, spriteMaterial(map, blending, bands, shade, lift), n);
    this.mesh.name = name;
    this.mesh.renderOrder = order;
    this.mesh.count = 0;
    const f = (): Float32Array => new Float32Array(n);
    this.x = f(); this.y = f(); this.z = f();
    this.vx = f(); this.vy = f(); this.vz = f();
    this.life = f(); this.max = f();
    this.s0 = f(); this.s1 = f(); this.aspect = f();
    this.rot = f(); this.spin = f();
    this.grav = f(); this.drag = f();
    this.stretch = f(); this.pop = f();
    this.e0 = f(); this.e1 = f();
    this.ramp = new Float32Array(n * 9);
    this.a0 = f(); this.a1 = f(); this.fadeIn = f();
    this.cell = f();
    this.len = f();
  }

  /** the slot the last `spawn` took, so a caller can set what a row does
   *  not carry — a streak's length and turn */
  streakLast(len: number, rot: number): void {
    this.len[this.head] = len;
    this.rot[this.head] = rot;
    this.stretch[this.head] = 0;
    this.spin[this.head] = 0;
  }

  spawn(def: PuffDef, x: number, y: number, z: number, vx: number, vy: number, vz: number, c: Color): void {
    const i = this.head = (this.head + 1) % this.n;
    this.len[i] = 0;
    this.x[i] = x; this.y[i] = y; this.z[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    const life = def.life[0] + Math.random() * (def.life[1] - def.life[0]);
    this.life[i] = this.max[i] = life;
    const s = def.size[0] + Math.random() * (def.size[1] - def.size[0]);
    this.s0[i] = s;
    this.s1[i] = s * def.grow;
    // nothing is a uniform circle: an aspect of its own, either way
    this.aspect[i] = def.grid ? 1 : Math.pow(V.aspect, Math.random() * 2 - 1);
    this.rot[i] = def.grid ? 0 : Math.random() * Math.PI * 2;
    this.spin[i] = def.grid ? 0 : (Math.random() - 0.5) * 2 * def.spin;
    this.grav[i] = def.gravity;
    this.drag[i] = def.drag;
    this.stretch[i] = def.stretch;
    this.pop[i] = def.pop;
    this.e0[i] = def.erode[0];
    this.e1[i] = def.erode[1];
    for (let k = 0; k < 3; k++) {
      c.set(def.ramp[k]);
      this.ramp[i * 9 + k * 3] = c.r;
      this.ramp[i * 9 + k * 3 + 1] = c.g;
      this.ramp[i * 9 + k * 3 + 2] = c.b;
    }
    this.a0[i] = def.alpha[0];
    this.a1[i] = def.alpha[1];
    this.fadeIn[i] = def.fadeIn;
    this.cell[i] = def.cells[Math.floor(Math.random() * def.cells.length)];
  }

  update(dt: number, face: Quaternion, right: Vector3, up: Vector3, q: Quaternion, m: Matrix4, pos: Vector3, scale: Vector3, axis: Vector3, c: Color): void {
    const cells = f32(this.cellAttr);
    const alphas = f32(this.alphaAttr);
    const erodes = f32(this.erodeAttr);
    let k = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      const u = 1 - this.life[i] / this.max[i];
      this.vy[i] += this.grav[i] * dt;
      const damp = Math.max(0, 1 - this.drag[i] * dt);
      this.vx[i] *= damp; this.vy[i] *= damp; this.vz[i] *= damp;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      // the size: a pop in over the first `pop` of its life, then the row's growth
      const popK = this.pop[i] > 0 ? Math.min(1, u / this.pop[i]) : 1;
      const size = (this.s0[i] + (this.s1[i] - this.s0[i]) * u) * (0.35 + 0.65 * popK * (2 - popK));
      // the ramp: birth → half → death
      const r = i * 9;
      let t: number;
      let o: number;
      if (u < 0.5) { t = u * 2; o = 0; } else { t = (u - 0.5) * 2; o = 3; }
      c.setRGB(
        this.ramp[r + o] + (this.ramp[r + o + 3] - this.ramp[r + o]) * t,
        this.ramp[r + o + 1] + (this.ramp[r + o + 4] - this.ramp[r + o + 1]) * t,
        this.ramp[r + o + 2] + (this.ramp[r + o + 5] - this.ramp[r + o + 2]) * t,
      );
      const fi = this.fadeIn[i];
      const alpha = (this.a0[i] + (this.a1[i] - this.a0[i]) * u) * (fi > 0 ? Math.min(1, u / fi) : 1);
      // the erosion threshold, from the row's `erode` window of its life
      const erode = clamp((u - this.e0[i]) / Math.max(1e-3, this.e1[i] - this.e0[i]), 0, 1);
      let long = size * this.aspect[i];
      let wide = size / this.aspect[i];
      if (this.len[i] > 0) {
        // a streak: as long as the segment it was laid along, as wide as
        // its row says, turned once at birth. The RAY cell runs along the
        // quad's own x, so the length goes on x and the turn is the
        // segment's own angle — where a stretched puff turns its y to its
        // motion and lengthens that
        wide = this.len[i];
        long = size;
      } else if (this.stretch[i] > 0) {
        // along its own motion as the camera sees it: the velocity's parts
        // across the camera's right and up, the quad's +y turned to them
        const sx = this.vx[i] * right.x + this.vy[i] * right.y + this.vz[i] * right.z;
        const sy = this.vx[i] * up.x + this.vy[i] * up.y + this.vz[i] * up.z;
        const sp = Math.hypot(sx, sy);
        if (sp > 1e-3) this.rot[i] = Math.atan2(sy, sx) - Math.PI / 2;
        long = size * (1 + this.stretch[i] * sp);
        wide = size / Math.sqrt(1 + this.stretch[i] * sp);
      } else {
        this.rot[i] += this.spin[i] * dt;
      }
      q.setFromAxisAngle(axis, this.rot[i]);
      q.premultiply(face);
      pos.set(this.x[i], this.y[i], this.z[i]);
      m.compose(pos, q, scale.set(wide, long, 1));
      this.mesh.setMatrixAt(k, m);
      this.mesh.setColorAt(k, c);
      cells[k] = this.cell[i];
      alphas[k] = alpha;
      erodes[k] = erode;
      k++;
    }
    this.mesh.count = k;
    // only the live ones go up, and an empty pool is not drawn at all
    // (`uploadFirst`; an empty mesh still cost a program switch a frame)
    this.mesh.visible = this.shown && k > 0;
    uploadFirst(this.mesh.instanceMatrix, k);
    if (this.mesh.instanceColor) uploadFirst(this.mesh.instanceColor, k);
    uploadFirst(this.cellAttr, k);
    uploadFirst(this.alphaAttr, k);
    uploadFirst(this.erodeAttr, k);
  }

  reset(): void {
    this.life.fill(0);
    this.mesh.count = 0;
  }
}

// ── the marks on the road ─────────────────────────────────────────────────
class Marks {
  readonly mesh: InstancedMesh;
  /** whether the board's chrome is up — an empty pool is hidden whatever */
  shown = true;
  private readonly n: number;
  private head = 0;
  private readonly x: Float32Array;
  private readonly z: Float32Array;
  private readonly size: Float32Array;
  private readonly life: Float32Array;
  private readonly max: Float32Array;
  private readonly gain: Float32Array;
  private readonly r: Float32Array;
  private readonly g: Float32Array;
  private readonly b: Float32Array;

  constructor(stage: Stage, additive: boolean, n: number, name: string) {
    this.n = n;
    const geo = new PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    // a rime is LIGHT on the road, the drops' pool sprite in the frost's
    // hue; a scorch is a multiply, the blood's own material in soot —
    // darkness in the instance colour's red, as every shadow here is
    const mat = additive
      ? new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false })
      : shadowMaterial(glowTexture(), geo, 1, 0x0c0906);
    this.mesh = instanced(stage.scene, geo, mat, n);
    this.mesh.name = name;
    this.mesh.renderOrder = additive ? LAYER.pool : LAYER.shadow;
    this.mesh.count = 0;
    const f = (): Float32Array => new Float32Array(n);
    this.x = f(); this.z = f(); this.size = f(); this.life = f(); this.max = f(); this.gain = f();
    this.r = f(); this.g = f(); this.b = f();
  }

  lay(x: number, z: number, size: number, life: number, gain: number, c: Color): void {
    const i = this.head = (this.head + 1) % this.n;
    this.x[i] = x; this.z[i] = z; this.size[i] = size;
    this.life[i] = this.max[i] = life;
    this.gain[i] = gain;
    this.r[i] = c.r; this.g[i] = c.g; this.b[i] = c.b;
  }

  update(dt: number, m: Matrix4, pos: Vector3, scale: Vector3, q: Quaternion, c: Color, additive: boolean): void {
    let k = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      const u = 1 - this.life[i] / this.max[i];
      // in over its first tenth, then an ease-out to nothing
      const fade = Math.min(1, u / 0.1) * (1 - u * u);
      pos.set(this.x[i], additive ? 0.007 : 0.0045, this.z[i]);
      m.compose(pos, q, scale.set(this.size[i], 1, this.size[i]));
      this.mesh.setMatrixAt(k, m);
      const g = this.gain[i] * fade;
      if (additive) c.setRGB(this.r[i] * g, this.g[i] * g, this.b[i] * g);
      else c.setScalar(g);
      this.mesh.setColorAt(k, c);
      k++;
    }
    this.mesh.count = k;
    this.mesh.visible = this.shown && k > 0;
    uploadFirst(this.mesh.instanceMatrix, k);
    if (this.mesh.instanceColor) uploadFirst(this.mesh.instanceColor, k);
  }

  reset(): void {
    this.life.fill(0);
    this.mesh.count = 0;
  }
}

// ── the sigils ────────────────────────────────────────────────────────────
// One flat additive pool of the baked sigil, turned about the road's
// normal: the Void's own mark under it (immediate, rewritten every frame the
// way `light` is) and the WELLS it leaves where it unmakes a body (timed,
// contracting). Both in one mesh, the immediate ones first.
class Sigils {
  readonly mesh: InstancedMesh;
  /** whether the board's chrome is up — an empty pool is hidden whatever */
  shown = true;
  private readonly n: number;
  private head = 0;
  private now = 0;
  private readonly x: Float32Array;
  private readonly z: Float32Array;
  private readonly size: Float32Array;
  private readonly life: Float32Array;
  private readonly max: Float32Array;
  private readonly gain: Float32Array;
  private readonly rot: Float32Array;
  private readonly r: Float32Array;
  private readonly g: Float32Array;
  private readonly b: Float32Array;

  constructor(stage: Stage, map: ReturnType<typeof bakeSigil>, n: number, name: string) {
    this.n = n;
    const geo = new PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    const mat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
    this.mesh = instanced(stage.scene, geo, mat, n);
    this.mesh.name = name;
    this.mesh.renderOrder = LAYER.pool;
    this.mesh.count = 0;
    const f = (): Float32Array => new Float32Array(n);
    this.x = f(); this.z = f(); this.size = f(); this.life = f(); this.max = f(); this.gain = f(); this.rot = f();
    this.r = f(); this.g = f(); this.b = f();
  }

  /** for this frame */
  place(x: number, z: number, size: number, c: Color, gain: number, angle: number, m: Matrix4, pos: Vector3, scale: Vector3, q: Quaternion, up: Vector3): void {
    if (this.now >= this.n) return;
    pos.set(x, 0.0075, z);
    q.setFromAxisAngle(up, angle);
    m.compose(pos, q, scale.set(size / 2, 1, size / 2));
    this.mesh.setMatrixAt(this.now, m);
    this.mesh.setColorAt(this.now, c.multiplyScalar(gain));
    this.now++;
  }

  lay(x: number, z: number, size: number, life: number, c: Color, gain: number): void {
    const i = this.head = (this.head + 1) % this.n;
    this.x[i] = x; this.z[i] = z; this.size[i] = size;
    this.life[i] = this.max[i] = life;
    this.gain[i] = gain;
    this.rot[i] = Math.random() * Math.PI * 2;
    this.r[i] = c.r; this.g[i] = c.g; this.b[i] = c.b;
  }

  update(dt: number, m: Matrix4, pos: Vector3, scale: Vector3, q: Quaternion, up: Vector3, c: Color): void {
    let k = this.now;
    for (let i = 0; i < this.n && k < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      const u = 1 - this.life[i] / this.max[i];
      // it CONTRACTS as it turns, quickening — a well closing — and is
      // full from the first frame
      const s = this.size[i] * (1 - u * u) * 0.5;
      this.rot[i] += V.void.sigil.spin[1] * 2 * dt;
      pos.set(this.x[i], 0.0075, this.z[i]);
      q.setFromAxisAngle(up, this.rot[i]);
      m.compose(pos, q, scale.set(s, 1, s));
      this.mesh.setMatrixAt(k, m);
      const g = this.gain[i] * (1 - u * u * u);
      this.mesh.setColorAt(k, c.setRGB(this.r[i] * g, this.g[i] * g, this.b[i] * g));
      k++;
    }
    this.mesh.count = k;
    this.mesh.visible = this.shown && k > 0;
    uploadFirst(this.mesh.instanceMatrix, k);
    if (this.mesh.instanceColor) uploadFirst(this.mesh.instanceColor, k);
    this.now = 0;
  }

  reset(): void {
    this.life.fill(0);
    this.now = 0;
    this.mesh.count = 0;
  }
}

export interface SpritesOpts {
  /** THE BOARD'S POOL owns the ground's moving lights: its `update` hands
   *  the frame's pools to the road (`render/groundlight.ts`), under its own
   *  chrome. The set's weather and the studio's do not — the list is the
   *  frame's, and it is handed over once. */
  ground?: boolean;
}

export function createSprites(stage: Stage, opts: SpritesOpts = {}): Sprites {
  const map = bakeAtlas();
  const sigils = new Sigils(stage, bakeSigil(), V.pools.sigils, 'vfxSigils');
  // matter first, energy over it: a flame ADDS onto the smoke behind it,
  // which is what fire in front of its own smoke looks like; both after
  // every other transparent thing in the set. Three tones for light (rim,
  // tint, a core to white), two for stuff (shade, lit)
  const pools: Record<SpritePool, Pool> = {
    matter: new Pool(stage, map, NormalBlending, V.pools.matter, 'vfxMatter', LAYER.furniture + 1, V.tones.matter.bands, V.tones.matter.shade, V.tones.matter.lift),
    energy: new Pool(stage, map, AdditiveBlending, V.pools.energy, 'vfxEnergy', LAYER.furniture + 2, V.tones.energy.bands, V.tones.energy.shade, V.tones.energy.lift),
  };
  const marks: Record<MarkKind, Marks> = {
    rime: new Marks(stage, true, V.pools.marks, 'vfxRime'),
    scorch: new Marks(stage, false, V.pools.marks, 'vfxScorch'),
  };
  // the lights are not a mesh any more: a pool on the ground is the road's
  // own light (`render/groundlight.ts`), and this pool only says when a
  // frame's list is done — if it is the one that owns the ground
  let chromeOn = true;

  const eye = stage.camera.position;
  const face = new Quaternion();
  const right = new Vector3();
  const up = new Vector3();
  const q = new Quaternion();
  const flat = new Quaternion();
  const m = new Matrix4();
  const pos = new Vector3();
  const scale = new Vector3();
  const toEye = new Vector3();
  const Z = new Vector3(0, 0, 1);
  const Y = new Vector3(0, 1, 0);
  const c = new Color();

  return {
    ring(def, x, y, z, n, radius, inward) {
      const pool = pools[def.pool];
      const count = Math.min(n, V.maxPerCall);
      pos.set(x, y, z);
      toEye.copy(eye).sub(pos).normalize().multiplyScalar(def.lift);
      for (let k = 0; k < count; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (def.speed[0] + Math.random() * (def.speed[1] - def.speed[0])) * (inward ? -1 : 1);
        const j = def.jitter;
        pool.spawn(
          def,
          x + Math.cos(a) * radius + (Math.random() - 0.5) * 2 * j + toEye.x,
          y + (Math.random() - 0.5) * 2 * j + toEye.y,
          z + Math.sin(a) * radius + (Math.random() - 0.5) * 2 * j + toEye.z,
          Math.cos(a) * sp, def.rise * (0.75 + Math.random() * 0.5), Math.sin(a) * sp,
          c,
        );
      }
    },
    streak(def, x0, y0, z0, x1, y1, z1) {
      const pool = pools[def.pool];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dz = z1 - z0;
      pos.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      toEye.copy(eye).sub(pos).normalize().multiplyScalar(def.lift);
      pool.spawn(def, pos.x + toEye.x, pos.y + toEye.y, pos.z + toEye.z, 0, 0, 0, c);
      // the segment as the camera sees it, the way a stretched puff turns
      const sx = dx * right.x + dy * right.y + dz * right.z;
      const sy = dx * up.x + dy * up.y + dz * up.z;
      pool.streakLast(Math.hypot(dx, dy, dz), Math.atan2(sy, sx));
    },
    sigil(x, z, size, colour, gain, angle) {
      sigils.place(x, z, size, c.set(colour), gain, angle, m, pos, scale, q, Y);
    },
    well(x, z, size, life, colour, gain) {
      sigils.lay(x, z, size, life, c.set(colour), gain);
    },
    puff(def, x, y, z, n = 1, dx = NaN, dz = NaN, spread = Math.PI * 2) {
      const pool = pools[def.pool];
      const count = Math.min(n, V.maxPerCall);
      const aimed = !Number.isNaN(dx) && !Number.isNaN(dz);
      const base = aimed ? Math.atan2(dz, dx) : 0;
      // the step toward the eye, once per call: the particles of one puff
      // are within a unit of each other and the ray hardly turns
      pos.set(x, y, z);
      toEye.copy(eye).sub(pos).normalize().multiplyScalar(def.lift);
      for (let k = 0; k < count; k++) {
        const a = base + (Math.random() - 0.5) * (aimed ? spread : Math.PI * 2);
        const sp = def.speed[0] + Math.random() * (def.speed[1] - def.speed[0]);
        const j = def.jitter;
        pool.spawn(
          def,
          x + (Math.random() - 0.5) * 2 * j + toEye.x,
          y + (Math.random() - 0.5) * 2 * j + toEye.y,
          z + (Math.random() - 0.5) * 2 * j + toEye.z,
          Math.cos(a) * sp, def.rise * (0.75 + Math.random() * 0.5), Math.sin(a) * sp,
          c,
        );
      }
    },
    mark(kind, x, z, size, life, strength = 1, colour = 0xffffff) {
      marks[kind].lay(x, z, size, life, strength, c.set(colour));
    },
    light(x, z, size, colour, gain, spare) {
      groundPool(x, z, size, colour, gain, spare);
    },
    update(dt) {
      face.copy(stage.camera.quaternion);
      right.set(1, 0, 0).applyQuaternion(face);
      up.set(0, 1, 0).applyQuaternion(face);
      pools.matter.update(dt, face, right, up, q, m, pos, scale, Z, c);
      pools.energy.update(dt, face, right, up, q, m, pos, scale, Z, c);
      marks.rime.update(dt, m, pos, scale, flat, c, true);
      marks.scorch.update(dt, m, pos, scale, flat, c, false);
      sigils.update(dt, m, pos, scale, q, Y, c);
      // every pool on the ground was written since the last frame: hand the
      // list to the road and start again
      if (opts.ground) publishGround(chromeOn);
    },
    reset() {
      pools.matter.reset();
      pools.energy.reset();
      marks.rime.reset();
      marks.scorch.reset();
      sigils.reset();
    },
    chrome(on) {
      for (const p of [pools.matter, pools.energy, marks.rime, marks.scorch, sigils]) {
        p.shown = on;
        p.mesh.visible = on && p.mesh.count > 0;
      }
      chromeOn = on;
    },
  };
}
