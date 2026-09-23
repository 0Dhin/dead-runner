// BEYOND THE PLATFORM (the Last Lodge, 2026-09-22, `SceneDef.beyond`,
// `render.beyond`). ONE IDEA: THE LODGE IS THE LAST PLACE THE SIMULATION
// STILL RENDERS, and past the rail the world comes apart — told as a
// gradient from the lane outward, mirrored about the lane, in the lodge's
// marble for what is rendered and one cyan for what is not:
//
//   · THE SHELF — the floor going on past the rail as a lower terrace of
//     Penrose's rhombs (`render/penrose.ts`; the tiling is exactly mirror-
//     symmetric about the lane's axis, so the two sides are one floor):
//     solid near the lip, then sinking and flickering, then only its cyan
//     edges, then nothing. A tile's state is decided in the shader from its
//     RENDER DISTANCE against three thresholds, so the frontier moves by a
//     uniform: a SCAN running out from the lane along one ribbon pushes it
//     back where it passes, and the SIEGE's pressure (`pressure`) draws it
//     in. The edges are drawn in the fragment off the tile's own
//     parameters, a pixel and a half wide at any distance.
//   · THE COLONNADE — a row of columns each side standing in the dissolving
//     floor, solid marble up to where each one's render stops and
//     WIREFRAME above it (flutes and rings in the fragment), a Platonic
//     solid in cyan lines for a capital, the five in Plato's order.
//   · THE CODE UNDER IT — Metatron's Cube flat and faint under the
//     platform, and the grid far below, rippled where a body goes into it.
//   · THE SENTINELS — two of Penrose's impossible triangles past the porch,
//     one each side like the pillars they echo, mirrored, rolling slowly.
//
// Seven draws, none lit by a GPU light and none in the depth pass, and
// nothing here reads the sim: the pressure is handed in. Things up the lane
// go with the deep haze by the game's own law (`hazeLaw`), per fragment.

import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, FrontSide, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Object3D, PlaneGeometry,
  Quaternion, ShaderMaterial, Vector3, Vector4, type Camera,
} from 'three';
import { CONFIG } from '../config.ts';
import { approach } from '../math.ts';
import { hazeAt, hazeClose, hazeLaw } from './fog.ts';
import { glsl } from './paint.ts';
import { penrose } from './penrose.ts';
import { metatron, solid, type Segment } from './sacred.ts';

type BeyondDef = typeof CONFIG.render.beyond;

export interface Beyond {
  group: Group;
  /** turn, scan and dissolve, per frame; `span` is the hour's haze stretch */
  update(dt: number, camera: Camera, span: number): void;
  /** how hard the siege is pressing, 0..1: the rendered world shrinks */
  pressure(k: number): void;
  /** a body reclaimed at world (x, y, z): a ring on the grid where it meets
   *  it IN THE PICTURE — along the ray from the eye through it, since the
   *  grid straight under a fall is off the bottom of every frame */
  ripple(x: number, y: number, z: number): void;
}

/** at most this many line objects (each a matrix and a gain) */
const OBJECTS = 16;
const RIPPLES = 4;
/** scan slots: a scan lights three neighbouring rungs, two may overlap */
const SCANS = 6;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;

/** the deep haze per fragment, off a lane y (world z's mirror) */
const HAZE_GLSL = /* glsl */ `
  uniform vec4 uHazeLaw;
  float hazeOf(float laneY) {
    float raw = (laneY - uHazeLaw.x) / max(0.001, uHazeLaw.y - uHazeLaw.x);
    float d = clamp(raw * uHazeLaw.z, 0.0, 1.0);
    return uHazeLaw.w * (1.0 - exp(-${glsl(hazeClose)} * d * d));
  }
`;
const LANE_ORIGIN = glsl(H / 2);

// ── the glowing lines: the capitals and Metatron's Cube ─────────────────
// A segment is a quad stood across the view: its two ends projected, the
// quad widened along the side square to both the segment and the ray to the
// eye (eye × dir — dir × eye winds every quad clockwise and the whole mesh
// is culled), lengthened by half its width so a solid's corners meet as a
// knot of light. A narrow core inside a soft halo, additive.
const LINE_VERT = /* glsl */ `
  attribute vec3 aA;
  attribute vec3 aB;
  attribute float aW;
  attribute float aObj;
  uniform mat4 uObj[${OBJECTS}];
  uniform float uGain[${OBJECTS}];
  varying float vGain;
  varying float vV;
  void main() {
    int o = int(aObj + 0.5);
    mat4 M = viewMatrix * uObj[o];
    vec4 a = M * vec4(aA, 1.0);
    vec4 b = M * vec4(aB, 1.0);
    vec3 dir = b.xyz - a.xyz;
    dir /= max(length(dir), 1e-5);
    vec4 p = mix(a, b, position.x);
    vec3 side = normalize(cross(normalize(-p.xyz), dir));
    p.xyz += side * position.y * aW + dir * (position.x * 2.0 - 1.0) * aW * 0.5;
    vV = position.y;
    vGain = uGain[o];
    gl_Position = projectionMatrix * p;
  }
`;
const LINE_FRAG = /* glsl */ `
  uniform vec3 uCode;
  varying float vGain;
  varying float vV;
  void main() {
    float d = abs(vV);
    float core = exp(-d * d * 28.0);
    float halo = exp(-d * d * 4.0) * 0.22;
    gl_FragColor = vec4(uCode * vGain * (core + halo), 1.0);
  }
`;

// ── the shelf ────────────────────────────────────────────────────────────
const TILE_VERT = /* glsl */ `
  attribute vec2 aUv;
  attribute vec4 aInfo;
  attribute vec2 aRib;
  attribute vec2 aAlong;
  uniform float uTime;
  uniform vec4 uFront;
  uniform float uSink;
  uniform vec4 uScan[${SCANS}];
  uniform float uTail;
  uniform float uPush;
  varying vec2 vUv;
  varying float vSolid;
  varying float vWire;
  varying float vGlow;
  varying float vTone;
  varying float vSunk;
  varying float vLaneY;
  void main() {
    // a scan running out from the lane along its ribbon, both sides at once
    float glow = 0.0;
    for (int i = 0; i < ${SCANS}; i++) {
      vec4 q = uScan[i];
      if (q.z <= 0.0) continue;
      float a = abs(aRib.x - q.x) < 0.5 ? aAlong.x : (abs(aRib.y - q.x) < 0.5 ? aAlong.y : 1e9);
      if (a > 1e8) continue;
      float x = q.y - abs(a);
      glow += q.z * (x < 0.0 ? exp(x * 5.0) : exp(-x / uTail));
    }
    float re = aInfo.x - uPush * min(glow, 1.0);
    // near the frontier a tile is solid or wire by a coin tossed three times
    // a second, weighted by how far past the line it stands: the renderer
    // losing its grip, tile by tile
    float coin = fract(sin(aInfo.z * 91.7 + floor(uTime * 3.0 + aInfo.z * 7.0) * 12.9898) * 43758.5453);
    float solid = 1.0 - smoothstep(uFront.x, uFront.x + uFront.w, re);
    vSolid = step(coin, solid);
    vWire = 1.0 - smoothstep(uFront.y, uFront.z, re);
    // a tile drops as it loses its grip — and has finished dropping by the
    // time it is only an outline, so the outlines lie in ONE plane and meet
    // edge to edge: sunk by degrees, they doubled into a tangle
    float sunk = smoothstep(uFront.x, uFront.x + uFront.w, re);
    vSunk = sunk;
    vec3 p = position;
    p.y -= uSink * sunk + 0.08 * sunk * (1.0 - sunk) * 4.0 * sin(uTime * 0.7 + aInfo.z * 40.0);
    vGlow = glow;
    vTone = aInfo.y;
    vUv = aUv;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vLaneY = ${LANE_ORIGIN} - w.z;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const TILE_FRAG = /* glsl */ `
  ${HAZE_GLSL}
  uniform vec3 uLight;
  uniform vec3 uDark;
  uniform vec3 uCode;
  uniform float uWireGain;
  uniform float uScanLight;
  varying vec2 vUv;
  varying float vSolid;
  varying float vWire;
  varying float vGlow;
  varying float vTone;
  varying float vSunk;
  varying float vLaneY;
  void main() {
    vec2 fw = max(fwidth(vUv), vec2(1e-5));
    vec2 e = min(vUv, 1.0 - vUv) / fw;
    float line = 1.0 - smoothstep(0.5, 1.5, min(e.x, e.y));
    vec3 col;
    if (vSolid > 0.5) {
      col = mix(uLight, uDark, vTone) * (1.0 - 0.6 * vSunk);
      col *= 1.0 - 0.65 * line;
      col += uCode * min(vGlow, 1.0) * (0.25 + 0.5 * line) * uScanLight;
    } else {
      float g = min(vGlow, 1.0);
      float a = line * max(vWire, g);
      if (a < 0.03) discard;
      col = uCode * a * (uWireGain + g * uScanLight);
    }
    gl_FragColor = vec4(col * (1.0 - hazeOf(vLaneY)), 1.0);
  }
`;

// ── the colonnade ────────────────────────────────────────────────────────
const COLUMN_VERT = /* glsl */ `
  attribute float aClip;
  uniform float uDrop;
  varying vec2 vUv;
  varying float vY;
  varying float vClip;
  varying vec3 vN;
  varying float vLaneY;
  void main() {
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vY = w.y;
    vClip = aClip - uDrop;
    vUv = uv;
    vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vLaneY = ${LANE_ORIGIN} - w.z;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const COLUMN_FRAG = /* glsl */ `
  ${HAZE_GLSL}
  uniform vec3 uMarble;
  uniform vec3 uCode;
  uniform vec3 uKey;
  uniform float uAmbient;
  uniform float uBase;
  uniform float uWireGain;
  varying vec2 vUv;
  varying float vY;
  varying float vClip;
  varying vec3 vN;
  varying float vLaneY;
  void main() {
    float haze = 1.0 - hazeOf(vLaneY);
    // the render front: a ring of light where the column stops being stone
    float front = 1.0 - smoothstep(0.0, 0.14, abs(vY - vClip));
    if (vY < vClip) {
      vec3 col;
      if (gl_FrontFacing) {
        float lit = uAmbient + (1.0 - uAmbient) * max(0.0, dot(normalize(vN), uKey));
        // it rises out of the dark it stands in
        col = uMarble * lit * smoothstep(uBase, uBase + 8.0, vY);
      } else {
        // the inside, seen down the open top: a core of the code
        col = uCode * 0.18;
      }
      col = mix(col, uCode, front * 0.85);
      gl_FragColor = vec4(col * haze, 1.0);
      return;
    }
    // above it: flutes and rings, thinning as they climb
    float u = vUv.x * 10.0;
    float lu = 1.0 - smoothstep(0.5, 1.5, abs(fract(u - 0.5) - 0.5) / max(fwidth(u), 1e-5));
    float t = (vY - vClip) / 1.6;
    float lt = 1.0 - smoothstep(0.5, 1.5, abs(fract(t - 0.5) - 0.5) / max(fwidth(t), 1e-5));
    float a = max(max(lu, lt * 0.5), front);
    if (a < 0.03) discard;
    float thin = 1.0 - 0.55 * smoothstep(0.0, 5.0, vY - vClip);
    gl_FragColor = vec4(uCode * a * thin * uWireGain * haze, 1.0);
  }
`;

// ── the grid ─────────────────────────────────────────────────────────────
const GRID_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const GRID_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSpacing;
  uniform float uScroll;
  uniform float uFade;
  uniform vec3 uColor;
  uniform vec3 uRippleColor;
  uniform vec4 uRipple[${RIPPLES}];
  uniform vec3 uRippleLaw;
  varying vec3 vWorld;
  void main() {
    vec2 p = vWorld.xz / uSpacing;
    p.y += uTime * uScroll / uSpacing;
    vec2 fw = fwidth(p);
    vec2 g = abs(fract(p - 0.5) - 0.5) / max(fw, vec2(1e-4));
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    // lines closer together than a few pixels are moiré, not a grid
    line *= 1.0 - smoothstep(0.12, 0.45, max(fw.x, fw.y));
    float d = length(vWorld.xz - cameraPosition.xz);
    float fade = exp(-(d * d) / (uFade * uFade));
    vec3 col = uColor * line * fade;
    // a body reclaimed: a ring running out over the floor, brightest on
    // the lines it crosses and faint between them
    for (int i = 0; i < ${RIPPLES}; i++) {
      vec4 r = uRipple[i];
      float age = uTime - r.z;
      if (r.w <= 0.0 || age < 0.0 || age > uRippleLaw.z) continue;
      float rad = age * uRippleLaw.x;
      float dr = length(vWorld.xz - r.xy) - rad;
      float ring = exp(-(dr * dr) / (uRippleLaw.y * uRippleLaw.y));
      float life = 1.0 - age / uRippleLaw.z;
      col += uRippleColor * ring * life * life * r.w * (0.25 + line);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ── Penrose's triangle ───────────────────────────────────────────────────
// Three beams in an OPEN chain — along x, then y, then z — whose two free
// ends lie on one line along the local (1, 1, 1). Turn that diagonal onto
// the camera's own axis and draw the beams at ONE depth (every point scaled
// to the depth of the triangle's centre: an orthographic view along the
// camera's axis), and the two ends meet in the picture. Where they meet, the
// nearer beam (C) would cover the farther (A); a solid corner has it the
// other way, so a fragment of C with A behind it along the ray is thrown
// away and A shows. The roll about the axis is free: it turns in the picture
// and never stops being impossible. A MIRRORED one is flipped about its own
// centre in view space, which reverses its winding: it culls front faces.
const TRI_VERT = /* glsl */ `
  attribute float aBeam;
  uniform vec3 uCentre;
  uniform float uMirror;
  varying vec3 vLocal;
  varying vec3 vN;
  varying vec3 vLN;
  varying float vBeam;
  void main() {
    vLocal = position;
    vLN = normal;
    vN = normalize(mat3(modelMatrix) * normal);
    vBeam = aBeam;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 c = modelViewMatrix * vec4(uCentre, 1.0);
    mv.xy *= mv.z / c.z;
    if (uMirror > 0.5) mv.x = 2.0 * c.x - mv.x;
    gl_Position = projectionMatrix * mv;
  }
`;
const TRI_FRAG = /* glsl */ `
  uniform vec3 uA0;
  uniform vec3 uA1;
  uniform vec3 uTone0;
  uniform vec3 uTone1;
  uniform vec3 uTone2;
  uniform vec3 uKey;
  uniform float uDim;
  varying vec3 vLocal;
  varying vec3 vN;
  varying vec3 vLN;
  varying float vBeam;
  void main() {
    if (vBeam > 1.5) {
      vec3 t0 = vLocal - uA0;
      vec3 t1 = vLocal - uA1;
      vec3 tmin = min(t0, t1);
      vec3 tmax = max(t0, t1);
      float tn = max(max(tmin.x, tmin.y), tmin.z);
      float tf = min(min(tmax.x, tmax.y), tmax.z);
      if (tf >= max(tn, 0.0)) discard;
    }
    // a face's tone is which way it faces in the triangle's own frame — the
    // three a viewer down the diagonal sees — lifted a little by the key as
    // it turns, so it reads as a thing and not a logo
    float k = 0.8 + 0.35 * max(0.0, dot(normalize(vN), uKey));
    vec3 c = vLN.x > 0.5 ? uTone0 : (vLN.y > 0.5 ? uTone1 : uTone2);
    gl_FragColor = vec4(c * k * (1.0 - uDim), 1.0);
  }
`;

/** a hash of a point, the same for a point and its mirror across the lane */
function mirrorHash(ax: number, y: number): number {
  const h = Math.sin(Math.round(ax * 1000) * 12.9898 + Math.round(y * 1000) * 78.233) * 43758.5453;
  return h - Math.floor(h);
}

export function createBeyond(o: BeyondDef, wx: (x: number) => number, wz: (y: number) => number): Beyond {
  const group = new Group();
  group.name = 'beyond';
  const code = new Color(o.code);
  const key = new Vector3(0.12, 0.85, 0.5).normalize();
  const keyView = new Vector3();
  const law = new Vector4();
  const hazeU = { value: law };
  let time = 0;
  let press = 0;
  let pressWant = 0;

  // ── the lines: the capitals and Metatron's Cube ──
  interface LineObj { at: Vector3; y: number; rate: number; angle: number; gain: number }
  const objs: LineObj[] = [];
  const segs: { s: Segment; w: number; obj: number }[] = [];
  const addObj = (x: number, y: number, h: number, rate: number, angle: number, gain: number, list: Segment[], width: number): void => {
    const obj = objs.length;
    objs.push({ at: new Vector3(wx(x), h, wz(y)), y, rate, angle, gain });
    for (const s of list) segs.push({ s, w: width, obj });
  };
  const C = o.colonnade;
  const colX = [-C.out, W + C.out];
  const cols: { x: number; y: number; clip: number }[] = [];
  for (let i = 0; i < C.count; i++) {
    const y = C.from + i * C.every;
    // each pair's render stops at its own height, the same both sides
    const clip = C.solid[0] + mirrorHash(i + 0.5, y) * (C.solid[1] - C.solid[0]);
    const last = i === C.count - 1;
    for (let s = 0; s < 2; s++) {
      cols.push({ x: colX[s], y, clip });
      // the last pair's capital is the triangle, below; the rest turn,
      // mirrored — the right one the other way
      if (!last) addObj(colX[s], y, C.top + C.capital.lift, s === 0 ? C.capital.rate : -C.capital.rate, (s === 0 ? 1 : -1) * i * 0.7, C.capital.gain, solid(C.kinds[i % C.kinds.length], C.capital.r), o.line.width);
    }
  }
  const lastY = C.from + (C.count - 1) * C.every;
  const M = o.metatron;
  const disc = metatron(M.r, M.sides);
  addObj(M.at[0], M.at[1], M.at[2], M.rate, 0, M.gain, [...disc.lines, ...disc.circles], M.width);
  if (objs.length > OBJECTS) throw new Error(`beyond: ${objs.length} line objects, room for ${OBJECTS}`);

  const lineGeo = new InstancedBufferGeometry();
  lineGeo.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  lineGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const n = segs.length;
  const aA = new Float32Array(n * 3);
  const aB = new Float32Array(n * 3);
  const aW = new Float32Array(n);
  const aObj = new Float32Array(n);
  segs.forEach(({ s, w, obj }, i) => {
    aA.set(s[0], i * 3);
    aB.set(s[1], i * 3);
    aW[i] = w;
    aObj[i] = obj;
  });
  lineGeo.setAttribute('aA', new InstancedBufferAttribute(aA, 3));
  lineGeo.setAttribute('aB', new InstancedBufferAttribute(aB, 3));
  lineGeo.setAttribute('aW', new InstancedBufferAttribute(aW, 1));
  lineGeo.setAttribute('aObj', new InstancedBufferAttribute(aObj, 1));
  lineGeo.instanceCount = n;
  const objMats = Array.from({ length: OBJECTS }, () => new Matrix4());
  const objGains = new Array<number>(OBJECTS).fill(0);
  const lines = new Mesh(lineGeo, new ShaderMaterial({
    uniforms: { uObj: { value: objMats }, uGain: { value: objGains }, uCode: { value: code } },
    vertexShader: LINE_VERT, fragmentShader: LINE_FRAG,
    transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  lines.frustumCulled = false;
  lines.name = 'beyondLines';
  group.add(lines);

  // ── the shelf: the floor past the rail ──
  const S = o.shelf;
  const midY = (S.from + S.to) / 2;
  const { rhombs, ribbons } = penrose(S.levels, S.radius);
  const pos: number[] = [];
  const uvs: number[] = [];
  const info: number[] = [];
  const rib: number[] = [];
  const along: number[] = [];
  const idx: number[] = [];
  const corner = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const rh of rhombs) {
    const ax = Math.abs(rh.cx);
    const y = midY + rh.cy;
    const d = ax - W / 2 - S.lip;
    if (d < -0.25 || d > S.width || y < S.from || y > S.to) continue;
    // how far out it RENDERS: its distance, a ragged coastline along the
    // lane, and a tile's own luck — all mirror-invariant, so the two
    // shelves come apart as one
    const r = d + (mirrorHash(ax, rh.cy) - 0.5) * 2 * S.jitter + Math.sin(y * 0.33 + 1.3) * 0.55;
    const base = pos.length / 3;
    for (let k = 0; k < 4; k++) {
      // the tiling's x is across the lane from its middle, its y up it
      pos.push(rh.v[k][0], S.h, wz(midY + rh.v[k][1]));
      uvs.push(corner[k][0], corner[k][1]);
      info.push(r, rh.thick ? 0 : 1, mirrorHash(ax + 7, rh.cy), 0);
      rib.push(rh.ribbon[0], rh.ribbon[1]);
      along.push(rh.along[0], rh.along[1]);
    }
    // wound to face up: world z runs DOWN the lane, so a turn that is
    // anticlockwise in the tiling's own (x, y) is clockwise from above
    const [a, b, c] = rh.v;
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (cross > 0) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const shelfGeo = new BufferGeometry();
  shelfGeo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  shelfGeo.setAttribute('aUv', new BufferAttribute(new Float32Array(uvs), 2));
  shelfGeo.setAttribute('aInfo', new BufferAttribute(new Float32Array(info), 4));
  shelfGeo.setAttribute('aRib', new BufferAttribute(new Float32Array(rib), 2));
  shelfGeo.setAttribute('aAlong', new BufferAttribute(new Float32Array(along), 2));
  shelfGeo.setIndex(idx);
  const scans = Array.from({ length: SCANS }, () => new Vector4(-1, 0, 0, 0));
  const scanEnd = new Array<number>(SCANS).fill(0);
  // the scans run ACROSS the lane: ribbons whose shared edges run along it
  // (direction 2, at 90°), each a straight rung from one shelf to the other
  // — sorted up the lane, so a scan can light three that lie side by side:
  // one rung is a single row of tiles, and a single row was not seen
  const rungY = new Map<number, number>();
  for (const rh of rhombs) {
    for (let k = 0; k < 2; k++) rungY.set(rh.ribbon[k], rh.cy);
  }
  const rungs = ribbons.filter((rb) => rb.k === 2 && rb.count > 20)
    .sort((a, b) => (rungY.get(a.id) ?? 0) - (rungY.get(b.id) ?? 0));
  const lit = S.ambient + (1 - S.ambient) * key.y;
  const front = new Vector4();
  const shelfMat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFront: { value: front },
      uSink: { value: S.sink },
      uScan: { value: scans },
      uTail: { value: S.scan.tail },
      uPush: { value: S.scan.push },
      uLight: { value: new Color(S.light).multiplyScalar(lit) },
      uDark: { value: new Color(S.dark).multiplyScalar(lit) },
      uCode: { value: code },
      uWireGain: { value: 0.7 },
      uScanLight: { value: S.scan.light },
      uHazeLaw: hazeU,
    },
    vertexShader: TILE_VERT, fragmentShader: TILE_FRAG,
    side: DoubleSide,
  });
  const shelf = new Mesh(shelfGeo, shelfMat);
  shelf.frustumCulled = false;
  shelf.name = 'beyondShelf';
  group.add(shelf);
  let scanWait = 1;

  // ── the colonnade ──
  const colGeo = new CylinderGeometry(1, 1, 1, 20, 1, true);
  const clips = new Float32Array(cols.length);
  colGeo.setAttribute('aClip', new InstancedBufferAttribute(clips, 1));
  const colMat = new ShaderMaterial({
    uniforms: {
      uDrop: { value: 0 },
      uMarble: { value: new Color(S.light) },
      uCode: { value: code },
      uKey: { value: keyView },
      uAmbient: { value: S.ambient },
      uBase: { value: C.base },
      uWireGain: { value: C.wire },
      uHazeLaw: hazeU,
    },
    vertexShader: COLUMN_VERT, fragmentShader: COLUMN_FRAG,
    side: DoubleSide,
  });
  const columns = new InstancedMesh(colGeo, colMat, cols.length);
  const dummy = new Object3D();
  cols.forEach((c, i) => {
    dummy.position.set(wx(c.x), (C.base + C.top) / 2, wz(c.y));
    dummy.scale.set(C.r, C.top - C.base, C.r);
    dummy.updateMatrix();
    columns.setMatrixAt(i, dummy.matrix);
    clips[i] = c.clip;
  });
  columns.frustumCulled = false;
  columns.name = 'beyondColumns';
  group.add(columns);

  // ── the grid ──
  const G = o.grid;
  const gridGeo = new PlaneGeometry(G.size, G.size);
  gridGeo.rotateX(-Math.PI / 2);
  const ripples = Array.from({ length: RIPPLES }, () => new Vector4(0, 0, -99, 0));
  let nextRipple = 0;
  const gridMat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpacing: { value: G.spacing },
      uScroll: { value: G.scroll },
      uFade: { value: G.fade },
      uColor: { value: code.clone().multiplyScalar(G.gain) },
      uRippleColor: { value: code.clone().lerp(new Color(0xffffff), 0.4).multiplyScalar(G.ripple.gain) },
      uRipple: { value: ripples },
      uRippleLaw: { value: new Vector3(G.ripple.speed, G.ripple.width, G.ripple.life) },
    },
    vertexShader: GRID_VERT, fragmentShader: GRID_FRAG,
    transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const grid = new Mesh(gridGeo, gridMat);
  grid.position.set(wx(W / 2), G.h, wz(H / 2));
  grid.frustumCulled = false;
  grid.renderOrder = -1;
  grid.name = 'beyondGrid';
  group.add(grid);

  // ── the sentinels: Penrose's triangle, twice ──
  const T = o.sentinels;
  const L = T.length;
  const w = T.width;
  // beam A runs x from the open end to its far corner, B runs y off it and
  // stops where C begins, C rises in z from that corner and ends in the one
  // that closes the triangle. Each reaches a hair into the one before it —
  // flush faces meeting edge to edge left a dashed crack of sky along every
  // joint — and no beam runs on UNDER the next: the one-depth drawing bends
  // a face a little, and a hidden face against a visible one poked through
  // it as a hairline
  const E = 0.004;
  const beams: [number, number, number, number, number, number][] = [
    [0, 0, 0, L, w, w],
    [L - w, w - E, 0, L, L - w + E, w],
    [L - w, L - w, 0, L, L, L],
  ];
  const tpos: number[] = [];
  const tnor: number[] = [];
  const tbeam: number[] = [];
  beams.forEach(([x0, y0, z0, x1, y1, z1], b) => {
    const face = (nrm: [number, number, number], quad: [number, number, number][]): void => {
      for (const k of [0, 1, 2, 0, 2, 3]) { tpos.push(...quad[k]); tnor.push(...nrm); tbeam.push(b); }
    };
    face([1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]);
    face([-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
    face([0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]);
    face([0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
    face([0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
    face([0, 0, -1], [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]);
  });
  const triGeo = new BufferGeometry();
  triGeo.setAttribute('position', new BufferAttribute(new Float32Array(tpos), 3));
  triGeo.setAttribute('normal', new BufferAttribute(new Float32Array(tnor), 3));
  triGeo.setAttribute('aBeam', new BufferAttribute(new Float32Array(tbeam), 1));
  // the picture's centre: the mean of its three corners
  const hw = w / 2;
  const centre = new Vector3((hw + (L - hw) * 2) / 3, (hw * 2 + (L - hw)) / 3, hw);
  const sentinels = [0, 1].map((m) => {
    const mat = new ShaderMaterial({
      uniforms: {
        uCentre: { value: centre },
        uMirror: { value: m },
        // a hair NARROWER than A: a ray that only grazes A's edge keeps C's
        // fragment, whose face is A's tone there, so the seam closes — a
        // hair wider, the grazing rays missed both and left a line of sky
        uA0: { value: new Vector3(E, E, E) },
        uA1: { value: new Vector3(L - E, w - E, w - E) },
        uTone0: { value: new Color(T.tones[0]) },
        uTone1: { value: new Color(T.tones[1]) },
        uTone2: { value: new Color(T.tones[2]) },
        uKey: { value: key },
        uDim: { value: 0 },
      },
      vertexShader: TRI_VERT, fragmentShader: TRI_FRAG,
      side: m ? BackSide : FrontSide,
    });
    const mesh = new Mesh(triGeo, mat);
    mesh.frustumCulled = false;
    mesh.name = 'beyondSentinel';
    group.add(mesh);
    return { mesh, mat, at: new Vector3(wx(colX[m]), C.top + T.lift, wz(lastY)) };
  });
  let roll = 0;

  const diag = new Vector3(1, 1, 1).normalize();
  const view = new Vector3();
  const q1 = new Quaternion();
  const q2 = new Quaternion();
  const qa = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const one = new Vector3(1, 1, 1);
  /** where the eye was last frame, for a ripple's ray */
  const eye = new Vector3(0, 30, 30);

  return {
    group,
    update(dt, camera, span) {
      time += dt;
      eye.copy(camera.position);
      hazeLaw(span, law);
      keyView.copy(key).transformDirection(camera.matrixWorldInverse);
      press += (pressWant - press) * approach(0.5, dt);
      // the lines: every capital turning about the vertical, Metatron's
      // Cube with them, each gone with the haze up the lane
      for (let i = 0; i < objs.length; i++) {
        const ob = objs[i];
        ob.angle += ob.rate * dt;
        qa.setFromAxisAngle(up, ob.angle);
        objMats[i].compose(ob.at, qa, one);
        objGains[i] = ob.gain * (1 - hazeAt(ob.y, span));
      }
      // the shelf's frontier, drawn in by the siege
      const inward = S.press * press;
      front.set(S.solid - inward, S.wire - inward, S.gone - inward, S.flicker);
      shelfMat.uniforms.uTime.value = time;
      for (let i = 0; i < SCANS; i++) {
        const q = scans[i];
        if (q.z <= 0) continue;
        q.y += S.scan.speed * dt;
        if (q.y > scanEnd[i]) q.z = 0;
      }
      scanWait -= dt;
      if (scanWait <= 0 && rungs.length) {
        scanWait = S.scan.every[0] + Math.random() * (S.scan.every[1] - S.scan.every[0]);
        const at = 1 + Math.floor(Math.random() * (rungs.length - 2));
        for (let r = -1; r <= 1; r++) {
          let i = 0;
          while (i < SCANS && scans[i].z > 0) i++;
          if (i >= SCANS) break;
          // from the lane's edge outward, both shelves at once, the middle
          // rung a step ahead of its neighbours
          scans[i].set(rungs[at + r].id, W / 2 - Math.abs(r) * 0.6, S.scan.gain, 0);
          scanEnd[i] = W / 2 + S.lip + S.width + S.scan.tail * 3;
        }
      }
      colMat.uniforms.uDrop.value = C.press * press;
      gridMat.uniforms.uTime.value = time;
      // the sentinels: the diagonal on the camera's own axis, rolling
      roll += T.roll * dt;
      view.set(0, 0, 1).applyQuaternion(camera.quaternion);
      q1.setFromUnitVectors(diag, view);
      q2.setFromAxisAngle(view, roll);
      for (let i = 0; i < 2; i++) {
        const s = sentinels[i];
        s.mesh.quaternion.copy(q2).multiply(q1);
        s.mesh.position.copy(centre).applyQuaternion(s.mesh.quaternion).negate().add(s.at);
        s.mat.uniforms.uDim.value = hazeAt(lastY, span);
      }
    },
    pressure(k) { pressWant = Math.max(0, Math.min(1, k)); },
    ripple(x, y, z) {
      const dy = y - eye.y;
      if (dy > -1e-3) return;
      const t = (G.h - eye.y) / dy;
      const r = ripples[nextRipple];
      nextRipple = (nextRipple + 1) % RIPPLES;
      r.set(eye.x + (x - eye.x) * t, eye.z + (z - eye.z) * t, time, 1);
    },
  };
}
