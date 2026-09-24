// THE BALL IS A RIG (2026-09-16), the way the paddle is: everything drawn
// for a ball lives here and reads the sim — the sphere, its halo and trail,
// the shadow it throws, the pool it lights on the road, and the light
// it lands on the bodies it passes. `view.ts` calls it once a frame.
//
// WHY IT LOOKED FLAT. The core was a flat-shaded icosahedron with its own
// colour as emissive at three quarters, so the lit side and the shade side
// came out the same value and Neutral tone mapping clipped the cream to
// white; an additive halo three radii wide then blurred the silhouette into
// the road. No terminator, no highlight, no shadow that separated from the
// road, and it rifled about its own path where a ball on a road rolls. A
// bright round smear, next to a horde that threw two shadows each. So:
//
//   · ONE MATERIAL FOR THE SET (`ballMaterial`). The row's core colour is
//     banded against the hour's key the way the cel world is, with a shade
//     floor so the dark side is the glow's colour and never black — the
//     ball is its own light, and the ball test has to pass at 22:00 — a
//     fresnel rim in the glow colour so the edge reads round, one hot
//     specular dot toward the key, and a seam band in the glow colour so a
//     rolling ball reads as rolling. Rows differ by attributes, never by
//     shader. The Frost is CUT — flat-shaded off screen-space derivatives —
//     and everything else is smooth.
//   · IT ROLLS, about the axis across its path, and the stretch is applied
//     in WORLD space (T · A·S·A⁻¹ · R) so the roll never tumbles the
//     ellipsoid. The orientation is accumulated as a quaternion, so a
//     rebound starts it rolling the other way rather than snapping.
//   · IT THROWS THE KEY'S REAL SHADOW AND ONLY THAT, cast by an invisible
//     proxy at the UNLIFTED position so the lift never displaces it. The
//     horde's second shadow — the lamps' sprite — was dropped from the ball
//     (2026-09-16): it exists only while the lamps are on, which is exactly
//     when the glow is brightest, and a ball that lights the road cannot
//     also lay a dark smear inside its own pool. The one real shadow is
//     what grounds it.
//   · THE ENERGY GOES INTO THE WORLD. The halo hugs the ball; the glow is
//     spent as a pool on the road under it and as light on the bodies
//     within reach (`SceneLight.glows`, read by every cel material the way
//     lamp light is). Both fade with the hour's `lamps`, because light on a
//     noon road is nothing and ought to cost nothing.
//   · A WAITING BALL IS DRAWN AT ITS TRUE DEPTH. `render.chromeLift` is
//     what lets a ball in flight win the depth test over a corpse it passes
//     over; at rest it pasted the ball over the shield's panel. So the lift
//     ramps in over `ballFx.liftIn` after the serve, and a waiting ball is
//     held up in the bearer's hand (`render.paddle.shield.hold`), where
//     this camera can see it — leaning the shield back was tried and
//     changed nothing; the panel was never the occluder.
//
// Nothing here writes to the sim. `CONFIG.ball.r` is the hit shape and the
// drawn sphere is that radius: the stretch, the squash and the roll are
// presentation (plan §2).

import {
  AdditiveBlending, Color, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, type InstancedMesh, Matrix4,
  MeshBasicMaterial, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { BALL_KINDS, CONFIG, type BallDef } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { approach, lerp } from '../math.ts';
import { glowQuad, glowTexture } from './glow.ts';
import { groundPool } from './groundlight.ts';
import { f32, instanced } from './instanced.ts';
import { liftAt } from './lift.ts';
import { type Glows, type SceneLight } from './set/light.ts';
import { keyDirection } from './sky.ts';
import type { Stage } from './stage.ts';
import type { Sprites } from './vfx.ts';

const FX = CONFIG.ballFx;
const V = CONFIG.vfx;
const BALL_R = CONFIG.ball.r;
const N = CONFIG.ball.maxBalls;
const TRAIL = Math.max(...BALL_KINDS.map((k) => CONFIG.balls[k].trail));

export interface BallRig {
  /** per frame. `stateColor` is the drop state the ball is in, or null —
   *  it tints the glow and never the core; `held` is the paddle rig's: where
   *  a waiting ball is drawn, and how far it is held there */
  update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null, held: (out: Vector3) => number, emit?: boolean): void;
  chrome(on: boolean): void;
  reset(): void;
}

// ── the material ──────────────────────────────────────────────────────────
// Shared by every row: the hour's key and the camera are uniforms every
// instance of it points at, so one write a frame reaches the whole set.
const KEY_DIR = { value: new Vector3(0, 1, 0) };
const KEY_TINT = { value: new Color(1, 1, 1) };
const VERT = /* glsl */ `
attribute float aFlash;
varying vec3 vNormalW;
varying vec3 vNormalL;
varying vec3 vPosW;
varying vec3 vGlow;
varying float vFlash;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  vec4 wp = m * vec4(position, 1.0);
  vPosW = wp.xyz;
  // the stretch is a non-uniform scale, so the normal wants the inverse transpose
  vNormalW = normalize(transpose(inverse(mat3(m))) * normal);
  // the seam lives in the ball's own frame, so it rolls with it
  vNormalL = normal;
  vGlow = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
    vGlow = instanceColor;
  #endif
  vFlash = aFlash;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
uniform vec3 uCore;
uniform vec3 uKeyDir;
uniform vec3 uKeyTint;
uniform float uShade;
uniform float uRim;
uniform float uHighlight;
uniform float uSeam;
uniform float uSeamWidth;
varying vec3 vNormalW;
varying vec3 vNormalL;
varying vec3 vPosW;
varying vec3 vGlow;
varying float vFlash;
void main() {
  #ifdef CUT
    vec3 n = normalize(cross(dFdx(vPosW), dFdy(vPosW)));
  #else
    vec3 n = normalize(vNormalW);
  #endif
  float ndl = dot(n, uKeyDir);
  // the cel's shape: a shade floor, a soft mid step, then full light
  float band = 0.55 * smoothstep(-0.15, 0.15, ndl) + 0.45 * smoothstep(0.3, 0.6, ndl);
  vec3 lit = uCore * mix(vec3(1.0), uKeyTint, 0.3);
  // the shade side is the GLOW's hue, dimmer: the ball is its own light
  vec3 glowHue = vGlow / max(max(vGlow.r, vGlow.g), max(vGlow.b, 1e-4));
  vec3 dark = mix(uCore, glowHue, 0.6) * uShade;
  vec3 col = mix(dark, lit, band);
  // the seam: a band of the glow's hue about the roll's equator
  float seam = (1.0 - smoothstep(uSeamWidth, uSeamWidth + 0.06, abs(vNormalL.y))) * uSeam;
  col = mix(col, col * glowHue * 0.7, seam);
  // the rim: the edge lit by its own glow, which is what reads as round.
  // The view direction is per fragment (three's own cameraPosition): under
  // a converging camera a ball at the lane's edge is seen down a different
  // ray from one in the middle
  vec3 viewDir = normalize(cameraPosition - vPosW);
  float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.0);
  col += vGlow * fres * uRim;
  // the one hot dot toward the key
  vec3 h = normalize(uKeyDir + viewDir);
  col += pow(max(dot(n, h), 0.0), 48.0) * uHighlight * mix(vec3(1.0), uKeyTint, 0.25);
  col *= 1.0 + 0.5 * vFlash;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** the soft sprite, additive: the halo, the trail and the pool are all this */
function additiveSprite(opacity = 1): MeshBasicMaterial {
  return new MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity, depthWrite: false, blending: AdditiveBlending });
}

/**
 * The material of anything that IS energy — the ball's, and since 2026-09-16
 * the drops', so a pickup and the thing you track speak one lighting
 * language: the core banded against the hour's key, the shade side falling
 * to the GLOW's hue (which rides per-instance colour), a fresnel rim, one
 * hot dot. The key/view uniforms are module singletons the ball rig writes
 * once a frame, and every material made here shares them by reference —
 * which is why the drops light correctly without owning an update path.
 */
export function energyMaterial(core: number, cut: boolean, seam = 0): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines: cut ? { CUT: '' } : {},
    uniforms: {
      uCore: { value: new Color(core) },
      uKeyDir: KEY_DIR,
      uKeyTint: KEY_TINT,
      uShade: { value: FX.shade },
      uRim: { value: FX.rim },
      uHighlight: { value: FX.highlight },
      uSeam: { value: seam },
      uSeamWidth: { value: FX.seamWidth },
    },
    // NEVER FOGGED: nothing in play is, and this is what you track
    fog: false,
  });
}

const ballMaterial = (def: BallDef): ShaderMaterial => energyMaterial(def.core, def.cut === true, def.seam);

export function createBallRig(stage: Stage, sprites: Sprites): BallRig {
  const { scene, wx, wz } = stage;
  // the camera never ROTATES, so "facing it" is one quaternion — read each
  // frame all the same, because a dev key can re-pitch it. Its position is
  // the EYE, and the chrome rides the ray to it off the road
  // (`render.chromeLift`): one ray per ball, since the camera slides across
  // with the paddle. Its right and up are what turn a ground step into the
  // direction it takes across the screen (the trail's quads are turned to
  // their segment in the camera plane).
  const faceCamera = new Quaternion();
  const eye = stage.camera.position;
  const toCamera = new Vector3();
  const camRight = new Vector3();
  const camUp = new Vector3();

  // ── the spheres: one mesh per row, since rows differ in geometry ──
  const core: Record<string, { mesh: InstancedMesh; flash: InstancedBufferAttribute }> = {};
  for (const k of BALL_KINDS) {
    const def = CONFIG.balls[k];
    const geo = new IcosahedronGeometry(BALL_R, def.facets);
    const flash = new InstancedBufferAttribute(new Float32Array(N), 1);
    flash.setUsage(DynamicDrawUsage);
    geo.setAttribute('aFlash', flash);
    const mesh = instanced(scene, geo, ballMaterial(def), N);
    mesh.name = `ball-${k}`;
    core[k] = { mesh, flash };
  }
  // the key's shadow is cast by an invisible twin at the UNLIFTED position:
  // the drawn sphere rides the lift, and a shadow cast from up there would
  // land a unit off under a low key. Colour and depth writes off, so the
  // main pass draws nothing; the depth pass swaps in its own material
  const caster = instanced(scene, new IcosahedronGeometry(BALL_R, 1), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), N);
  caster.castShadow = true;
  // the halo: the energy, hugging the ball
  const halo = instanced(scene, glowQuad(), additiveSprite(), N);
  // the trail, the same sprite tapering behind
  const trail = instanced(scene, glowQuad(), additiveSprite(0.8), N * TRAIL);
  trail.name = 'ballTrail';
  halo.name = 'ballHalo';
  /** the rig's flat meshes, listed once for the per-frame upload */
  const flat = [halo, caster, trail];
  /** how many of each row are drawn this frame, zeroed each frame */
  const counts: Record<string, number> = {};
  // NO LAMP SPRITE ANY MORE (2026-09-16). The ball used to throw the horde's
  // second shadow too, and it was a contradiction drawn on the road: the
  // sprite only exists when the lamps are on, the glow is at its brightest
  // exactly then, and a ball that lights the road cannot also lay a dark
  // smear inside its own pool — its own light would fill a lamp's shadow.
  // Measured before removal (the shadow lab, sprites alone at 22:00): the
  // sprite was near-invisible anyway, except directly under a lamp where
  // `set.shadow.minLength` (0.45) smeared it LONGER than the ball. The key's
  // real shadow below is the one that grounds the ball, and it stays.

  // ── per ball, carried between frames ──
  const squash = new Float32Array(N);
  const flash = new Float32Array(N);
  const lastVx = new Float32Array(N);
  const lastVy = new Float32Array(N);
  /** 0 at rest, 1 in flight: how much of the lift the ball is drawn with */
  const lift = new Float32Array(N);
  /** 1 in the bearer's hand, 0 on the sim's own spot: the serve's throw */
  const rest = new Float32Array(N);
  /** its orientation, rolled a little further every frame */
  const spin: Quaternion[] = [];
  for (let i = 0; i < N; i++) spin.push(new Quaternion());
  // THE WAKE (`BallDef.wake`, `CONFIG.vfx`, 2026-09-20): what a row trails,
  // spawned by DISTANCE in flight — the same density at any frame rate and
  // any speed, spread back along the frame's segment — and by TIME at
  // rest, so a waiting fireball still burns in the bearer's hand and a
  // portrait of it has flames. `wakeN` counts licks so every nth brings a
  // spark or a smoke puff. All of it presentation: the sprites read nothing
  // back and the trail sets nothing alight.
  const wakeAcc = new Float32Array(N);
  const restAcc = new Float32Array(N);
  const wakeN = new Int32Array(N);
  const lastWx = new Float32Array(N);
  const lastWz = new Float32Array(N);
  const hadLast = new Uint8Array(N);
  /** the rig's own clock, for the flicker; reset with the rest */
  let clock = 0;
  // a ring of recent positions per ball, sampled on a clock so the trail is
  // a length of history rather than a frame count
  const trailX = new Float32Array(N * TRAIL);
  const trailZ = new Float32Array(N * TRAIL);
  const trailHead = new Int32Array(N);
  const trailFill = new Int32Array(N);
  let trailClock = 0;

  // scratch
  const color = new Color();
  const tint = new Color();
  const glowTint = new Color();
  const travel = new Vector3(1, 0, 0);
  const axis = new Vector3();
  const pos = new Vector3();
  const hand = new Vector3();
  const X = new Vector3(1, 0, 0);
  const qAim = new Quaternion();
  const qRoll = new Quaternion();
  const qSeg = new Quaternion();
  const Z = new Vector3(0, 0, 1);
  const mA = new Matrix4();
  const mAi = new Matrix4();
  const mS = new Matrix4();
  const mR = new Matrix4();
  const m = new Matrix4();
  const scale = new Vector3();
  let on = true;

  function clear(id: number): void {
    trailFill[id] = 0;
    squash[id] = flash[id] = 0;
    lastVx[id] = lastVy[id] = 0;
    lift[id] = 0;
    rest[id] = 0;
    spin[id].identity();
    wakeAcc[id] = restAcc[id] = 0;
    wakeN[id] = 0;
    hadLast[id] = 0;
  }

  /** how densely a row's wake spawns: per unit flown, and per second at
   *  rest. The Comet's climbs with its charge `q` (0..1) — the tail is
   *  the readout — and every other row's is fixed. */
  /** a wake's rate, into `rate` (per unit flown, per second at rest) —
   *  scratch rather than a fresh pair, since it is asked per ball per frame */
  const rate = { perUnit: 0, rest: 0 };
  function wakeRate(kind: NonNullable<BallDef['wake']>, q: number): typeof rate {
    switch (kind) {
      case 'fire': rate.perUnit = V.fire.wake.perUnit; rate.rest = V.fire.wake.rest; break;
      case 'frost': rate.perUnit = V.frost.wake.perUnit; rate.rest = V.frost.wake.rest; break;
      case 'arc': rate.perUnit = V.arc.wake.perUnit; rate.rest = V.arc.wake.rest; break;
      case 'void': rate.perUnit = V.void.wake.perUnit; rate.rest = V.void.wake.rest; break;
      case 'comet': rate.perUnit = lerp(V.comet.wake.perUnit[0], V.comet.wake.perUnit[1], q); rate.rest = V.comet.wake.rest; break;
      case 'rift': rate.perUnit = V.rift.wake.perUnit; rate.rest = V.rift.wake.rest; break;
    }
    return rate;
  }

  function wake(id: number, def: BallDef, x: number, y: number, z: number, dt: number, resting: boolean, q: number): void {
    const kind = def.wake!;
    const { perUnit, rest } = wakeRate(kind, q);
    let byTime = 0;
    restAcc[id] += dt * rest;
    while (restAcc[id] >= 1) { restAcc[id] -= 1; byTime++; }
    if (!resting && hadLast[id]) {
      const mx = x - lastWx[id];
      const mz = z - lastWz[id];
      const moved = Math.sqrt(mx * mx + mz * mz);
      // a JUMP across the lane is the Rift's door, not flight: nothing is
      // laid across it
      if (moved < 4) wakeAcc[id] += moved * perUnit;
    }
    const byDist = Math.floor(wakeAcc[id]);
    wakeAcc[id] -= byDist;
    for (let k = 0; k < byTime + byDist; k++) {
      // the distance-born ones are spread back along the segment
      const t = k < byTime ? 0 : (k - byTime + 1) / (byDist + 1);
      const px = x + (lastWx[id] - x) * t;
      const pz = z + (lastWz[id] - z) * t;
      const i = wakeN[id]++;
      switch (kind) {
        case 'fire':
          sprites.puff(V.fire.lick, px, y, pz);
          if (i % V.fire.wake.sparkEvery === 0) sprites.puff(V.fire.spark, px, y, pz);
          if (i % V.fire.wake.smokeEvery === 0) sprites.puff(V.fire.smoke, px, y, pz);
          break;
        case 'frost':
          sprites.puff(V.frost.crystal, px, y, pz);
          if (i % V.frost.wake.glintEvery === 0) sprites.puff(V.frost.glint, px, y, pz);
          break;
        // static: sparks that jump off it and die at once
        case 'arc': sprites.puff(V.arc.spark, px, y, pz); break;
        // motes falling INTO it from a ring round it
        case 'void': sprites.ring(V.void.mote, px, y, pz, 1, V.void.wake.radius, true); break;
        case 'comet': sprites.puff(V.comet.ember, px, y, pz); break;
        case 'rift': sprites.puff(V.rift.glint, px, y, pz); break;
      }
    }
    lastWx[id] = x;
    lastWz[id] = z;
    hadLast[id] = 1;
  }

  /** the fire's breath on a halo — or the Arc's crackle, faster and
   *  deeper: −1..1, the row's `flicker` scaling it */
  function flickerOf(def: BallDef, id: number): number {
    if (!def.flicker) return 0;
    const fl = def.wake === 'arc' ? V.arc.flicker : V.fire.flicker;
    const w = clock * fl.hz * Math.PI * 2;
    return def.flicker * fl.depth * (0.5 * Math.sin(w + id) + 0.3 * Math.sin(w * 1.71 + id * 2.3) + 0.2 * Math.sin(w * 0.37 + id * 0.7));
  }

  function update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null, held: (out: Vector3) => number, emit = true): void {
    const sky = light.sky;
    clock += dt;
    faceCamera.copy(stage.camera.quaternion);
    camRight.set(1, 0, 0).applyQuaternion(faceCamera);
    camUp.set(0, 1, 0).applyQuaternion(faceCamera);
    const inHand = held(hand);
    // the hand, in sim coordinates, for the light it throws from there
    const handX = hand.x + CONFIG.arena.w / 2;
    const handY = CONFIG.arena.h / 2 - hand.z;
    keyDirection(sky.elevation, sky.azimuth, KEY_DIR.value);
    // the key's colour, normalised, so the lit side takes its warmth or its
    // cool without taking its brightness — the row's core is the brightness
    color.set(sky.keyColor);
    KEY_TINT.value.copy(color).multiplyScalar(1 / Math.max(1e-4, (color.r + color.g + color.b) / 3));
    // how dark the hour is, which is how much a ball's light shows — the
    // HOUR's, not the lamps' (`SkyState.night`): a blackout's ball is its light
    const dark = on ? sky.night : 0;
    const glows: Glows = light.glows;
    glows.n = 0;

    const sampleTrail = (trailClock += dt) >= FX.trailStep;
    if (sampleTrail) trailClock = 0;
    for (const k of BALL_KINDS) counts[k] = 0;
    let nb = 0;
    let nt = 0;
    for (const b of sim.balls) {
      if (!b.alive) { clear(b.id); continue; }
      const def = CONFIG.balls[b.kind];
      const bx = lerp(b.px, b.x, alpha);
      const by = lerp(b.py, b.y, alpha);
      const x = wx(bx);
      const z = wz(by);
      const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);

      // A REBOUND IS A CHANGE OF DIRECTION, whoever caused it. Reading it off
      // the velocity catches walls, the paddle and bodies alike, and needs no
      // ball id on the events — which 'hit' and 'kill' do not carry, since
      // their id is the zombie's.
      if (!b.attached && speed > 0) {
        const lvx = lastVx[b.id];
        const lvy = lastVy[b.id];
        const dot = (b.vx * lvx + b.vy * lvy) / Math.max(1e-6, speed * Math.sqrt(lvx * lvx + lvy * lvy));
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
      // the lift: in over `liftIn` after a serve, out quickly on a catch —
      // and the hand: a waiting ball is drawn where the bearer holds it, and
      // a serve throws it from there onto the sim's own ball over `serveBlend`
      if (b.attached) {
        lift[b.id] *= 1 - approach(20, dt);
        rest[b.id] += (inHand - rest[b.id]) * approach(25, dt);
      } else if (sim.phase === 'cleared') {
        // THE RECALL (`render.ceremony.recall`): the board is won and the
        // ball flies home to the bearer's hand — the same blend the serve
        // spends, run the other way, with the trail following it in. The
        // sim froze the ball where the last body fell; only the DRAWN ball
        // travels.
        lift[b.id] *= 1 - approach(10, dt);
        rest[b.id] = Math.min(1, rest[b.id] + dt / CONFIG.render.ceremony.recall);
      } else {
        lift[b.id] = Math.min(1, lift[b.id] + dt / FX.liftIn);
        rest[b.id] = Math.max(0, rest[b.id] - dt / FX.serveBlend);
      }
      const inHandNow = rest[b.id];
      // THE CHARGE (`BallDef.charge`), 0..1 of full: the Comet's tail, its
      // embers and its halo all climb with it. Nothing for any other row.
      const q = def.charge ? Math.min(1, b.charge / (def.charge.per * def.charge.max)) : 0;

      // Along the direction of travel: longer the faster it goes, shorter the
      // moment it lands a hit. Volume is preserved, so it thins as it
      // stretches. The hit shape never changes — this is presentation.
      // Gated by the hand blend: a ball IN the hand is round whatever the
      // sim's frozen speed says (the recall), and one leaving it takes its
      // stretch up as it goes rather than departing pre-stretched.
      const k = Math.min(1, speed / FX.stretchAt) * (1 - inHandNow);
      const long = Math.max(0.35, 1 + (FX.stretch - 1) * k - FX.squash * squash[b.id]);
      const cross = 1 / Math.sqrt(long);
      if (!b.attached && speed > 1e-4) {
        travel.set(b.vx / speed, 0, -b.vy / speed);
        // it ROLLS: about the axis across its path, at the row's rate, the
        // orientation carried so a rebound reverses the roll rather than
        // snapping the sphere
        axis.set(travel.z, 0, -travel.x);
        qRoll.setFromAxisAngle(axis, def.spin * k * dt * Math.PI * 2);
        spin[b.id].premultiply(qRoll).normalize();
      }
      qAim.setFromUnitVectors(X, travel);
      // T · A·S·A⁻¹ · R — the stretch in world space, then the roll
      mA.makeRotationFromQuaternion(qAim);
      mAi.copy(mA).transpose();
      mS.makeScale(long, cross, cross);
      mR.makeRotationFromQuaternion(spin[b.id]);
      m.copy(mA).multiply(mS).multiply(mAi).multiply(mR);
      // the lift: what the neighbourhood allows (`render/lift.ts`), ramped
      // in after the serve, along this ball's own ray to the eye
      const lifted = liftAt(sim, bx, by) * lift[b.id];
      pos.set(x, BALL_R, z);
      toCamera.copy(eye).sub(pos).normalize();
      pos.addScaledVector(toCamera, lifted).lerp(hand, inHandNow);
      m.setPosition(pos);
      const slot = counts[b.kind]++;
      const c = core[b.kind];
      c.mesh.setMatrixAt(slot, m);
      f32(c.flash)[slot] = flash[b.id];
      // the wake, off the DRAWN position — in the hand, or lifted in flight
      if (def.wake && on && emit) wake(b.id, def, pos.x, pos.y, pos.z, dt, b.attached || inHandNow > 0.5, q);

      // the glow: the row's colour, pulled toward whatever state the ball is
      // in, flared by a fresh contact, and breathing if the row burns — the
      // light it lays on bodies breathes with it. The core is never tinted.
      const breath = flickerOf(def, b.id);
      glowTint.set(def.glow);
      if (stateColor !== null) glowTint.lerp(tint.set(stateColor), 0.75);
      glowTint.multiplyScalar((1 + FX.flash * flash[b.id]) * (1 + breath));
      c.mesh.setColorAt(slot, glowTint);

      // the halo, facing the camera on the same pixel — a charged comet's
      // swells with its charge
      m.compose(pos, faceCamera, scale.setScalar(BALL_R * def.halo * (1 + 0.25 * flash[b.id]) * (1 + breath) * (1 + 0.3 * q)));
      halo.setMatrixAt(nb, m);
      halo.setColorAt(nb, color.copy(glowTint).multiplyScalar(def.glowOpacity));

      // the key's shadow, cast from where the ball IS — on the road, or in
      // the hand
      pos.set(x, BALL_R, z).lerp(hand, inHandNow);
      m.makeTranslation(pos.x, pos.y, pos.z);
      caster.setMatrixAt(nb, m);
      const gx = lerp(bx, handX, inHandNow);
      const gy = lerp(by, handY, inHandNow);

      // the road under it: the pool it lights, IN the road and gone by day
      // (`render/groundlight.ts` — the balls write first, so theirs are
      // never the pools dropped)…
      groundPool(pos.x, pos.z, FX.light.pool * def.light, glowTint, FX.light.poolGain * dark);
      // THE VOID'S SIGIL (`vfx.void.sigil`): two layers of one mark under
      // it, turning against each other, in the glow's own colour — a mark
      // rather than a light, so it keeps a floor by day where the pool
      // goes to nothing
      if (def.pull && on) {
        const S = V.void.sigil;
        const g = S.gain * (0.3 + 0.7 * dark) * (1 + 0.5 * FX.flash * flash[b.id]);
        sprites.sigil(pos.x, pos.z, BALL_R * S.size, def.glow, g, clock * S.spin[0] + b.id);
        sprites.sigil(pos.x, pos.z, BALL_R * S.size * S.inner, def.glow, g, clock * S.spin[1] + b.id * 2);
      }
      // …and its light on the bodies within reach, in its own colour
      if (dark > 0) {
        const g = glows.n++;
        glows.x[g] = gx;
        glows.y[g] = gy;
        glows.h[g] = pos.y;
        glows.reach[g] = FX.light.reach * def.light;
        const gain = FX.light.gain * dark;
        glows.r[g] = glowTint.r * gain;
        glows.g[g] = glowTint.g * gain;
        glows.b[g] = glowTint.b * gain;
      }
      nb++;

      if (!b.attached) {
        if (sampleTrail) {
          // a JUMP across the lane (the Rift's door) starts the ribbon over:
          // a segment drawn across it would be the one thing the row must
          // never say, that the ball crossed the road
          if (trailFill[b.id] > 0 && Math.abs(trailX[b.id * TRAIL + trailHead[b.id]] - x) > 4) trailFill[b.id] = 0;
          const h = trailHead[b.id] = (trailHead[b.id] + 1) % TRAIL;
          trailX[b.id * TRAIL + h] = x;
          trailZ[b.id * TRAIL + h] = z;
          if (trailFill[b.id] < TRAIL) trailFill[b.id]++;
        }
        // A RIBBON, not beads: each quad is stretched along the segment
        // between two samples and turned to it in the camera plane, so the
        // samples join up whatever the speed. It tapers in BOTH width and
        // brightness — a trail that only narrows reads as a string of
        // beads, one that only fades reads as a smear.
        // the Comet's tail is drawn short with no charge and whole at full
        const length = def.charge ? Math.max(2, Math.round(def.trail * (V.comet.tail + (1 - V.comet.tail) * q))) : def.trail;
        const fill = Math.min(trailFill[b.id], length);
        for (let j = 1; j < fill; j++) {
          const u = 1 - j / length;
          const idx = b.id * TRAIL + ((trailHead[b.id] - j + TRAIL) % TRAIL);
          const prev = b.id * TRAIL + ((trailHead[b.id] - j + 1 + TRAIL) % TRAIL);
          const dx = trailX[prev] - trailX[idx];
          const dz = trailZ[prev] - trailZ[idx];
          // the segment as the camera sees it: its parts along the camera's
          // own right and up, which foreshortens a step up the lane by the
          // pitch (dy is 0, so those terms are dropped)
          const sx = dx * camRight.x + dz * camRight.z;
          const sy = dx * camUp.x + dz * camUp.z;
          const len = Math.sqrt(sx * sx + sy * sy);
          const wide = BALL_R * (0.3 + 0.9 * u);
          pos.set((trailX[prev] + trailX[idx]) / 2, BALL_R, (trailZ[prev] + trailZ[idx]) / 2);
          pos.addScaledVector(toCamera.copy(eye).sub(pos).normalize(), lifted);
          qSeg.setFromAxisAngle(Z, Math.atan2(sy, sx));
          m.compose(pos, qRoll.copy(faceCamera).multiply(qSeg), scale.set(len * 0.75 + wide, wide, 1));
          trail.setMatrixAt(nt, m);
          trail.setColorAt(nt, color.copy(glowTint).multiplyScalar(u * u * 0.7));
          nt++;
        }
      } else {
        trailFill[b.id] = 0;
      }
    }
    for (const k of BALL_KINDS) {
      const c = core[k];
      c.mesh.count = counts[k];
      c.mesh.instanceMatrix.needsUpdate = true;
      c.flash.needsUpdate = true;
      if (c.mesh.instanceColor) c.mesh.instanceColor.needsUpdate = true;
    }
    halo.count = caster.count = nb;
    trail.count = nt;
    for (const mesh of flat) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    update,
    chrome(visible) {
      on = visible;
      for (const k of BALL_KINDS) core[k].mesh.visible = visible;
      halo.visible = caster.visible = trail.visible = visible;
    },
    reset() {
      // every per-ball carry-over. A stale lastV reads as a direction change
      // on the first frame of the next run, i.e. a rebound that never
      // happened, complete with its squash and flare.
      for (let i = 0; i < N; i++) clear(i);
      clock = 0;
    },
  };
}
