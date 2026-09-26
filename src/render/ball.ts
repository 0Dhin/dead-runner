// The ball is a rig: the sphere, its halo and trail, the key's shadow, its pool in
// the road and its light on bodies, read off the sim once a frame. One material
// for every row (`energyMaterial`): the core banded against the key with its shade
// side in the glow's hue (the ball is its own light), a fresnel rim, one hot dot
// and a seam; rows differ by attributes, never by shader. The stretch is applied
// in world space so the roll never tumbles it. `CONFIG.ball.r` is the hit shape;
// the rest is presentation. See docs/systems/render-ball-and-vfx.md.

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
import { liftAt, shieldLift } from './lift.ts';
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
  /** per frame; `stateColor` (a drop state) tints the glow, never the core; `held`
   *  is the paddle rig's hand, where a waiting ball is drawn */
  update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null, held: (out: Vector3) => number, emit?: boolean): void;
  /** per tick, the sim's events: a catch flares a ball's halo and clears its
   *  sidespin, and a cut after it spins it */
  consume(sim: Sim): void;
  chrome(on: boolean): void;
  reset(): void;
}

// ── the material ──
// The key and its tint are shared uniforms: one write a frame reaches every row.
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

function additiveSprite(opacity = 1): MeshBasicMaterial {
  return new MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity, depthWrite: false, blending: AdditiveBlending });
}

/** the material of anything that is energy — the ball's and the drops' — whose key
 *  uniforms the ball rig writes once a frame for all of them */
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
    // never fogged: this is what you track
    fog: false,
  });
}

const ballMaterial = (def: BallDef): ShaderMaterial => energyMaterial(def.core, def.cut === true, def.seam);

export function createBallRig(stage: Stage, sprites: Sprites): BallRig {
  const { scene, wx, wz } = stage;
  // its facing is read each frame, since a dev key can re-pitch the camera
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
  // the key's shadow comes from an invisible twin at the unlifted position (one cast
  // from the lifted sphere lands a unit off under a low key)
  const caster = instanced(scene, new IcosahedronGeometry(BALL_R, 1), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), N);
  caster.castShadow = true;
  const halo = instanced(scene, glowQuad(), additiveSprite(), N);
  const trail = instanced(scene, glowQuad(), additiveSprite(0.8), N * TRAIL);
  trail.name = 'ballTrail';
  halo.name = 'ballHalo';
  const flat = [halo, caster, trail];
  const counts: Record<string, number> = {};
  // no lamp sprite shadow: its lamps are on exactly when the ball's glow would fill it

  // ── per ball, carried between frames ──
  const squash = new Float32Array(N);
  const flash = new Float32Array(N);
  /** a catch's flare, the halo's alone: the sphere keeps a contact's `flash` */
  const bloom = new Float32Array(N);
  const lastVx = new Float32Array(N);
  const lastVy = new Float32Array(N);
  /** 0 at rest, 1 in flight: how much of the lift it is drawn with */
  const lift = new Float32Array(N);
  /** 1 in the bearer's hand, 0 on the sim's spot: the serve's throw */
  const rest = new Float32Array(N);
  const spin: Quaternion[] = [];
  /** turns a second about the upright, signed: a cut's (`ballFx.cut`) */
  const side = new Float32Array(N);
  for (let i = 0; i < N; i++) spin.push(new Quaternion());
  // the wake: by distance in flight (the same density at any frame rate) and by time
  // at rest (a waiting fireball burns in the hand); `wakeN` for every nth spark
  const wakeAcc = new Float32Array(N);
  const restAcc = new Float32Array(N);
  const wakeN = new Int32Array(N);
  const lastWx = new Float32Array(N);
  const lastWz = new Float32Array(N);
  const hadLast = new Uint8Array(N);
  let clock = 0;
  // the trail's history, sampled on a clock so it is a length of time, not of frames
  const trailX = new Float32Array(N * TRAIL);
  const trailZ = new Float32Array(N * TRAIL);
  const trailHead = new Int32Array(N);
  const trailFill = new Int32Array(N);
  let trailClock = 0;

  const color = new Color();
  const tint = new Color();
  const glowTint = new Color();
  const travel = new Vector3(1, 0, 0);
  const axis = new Vector3();
  const pos = new Vector3();
  const hand = new Vector3();
  const X = new Vector3(1, 0, 0);
  const Y = new Vector3(0, 1, 0);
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
    squash[id] = flash[id] = bloom[id] = 0;
    lastVx[id] = lastVy[id] = 0;
    lift[id] = 0;
    rest[id] = 0;
    spin[id].identity();
    side[id] = 0;
    wakeAcc[id] = restAcc[id] = 0;
    wakeN[id] = 0;
    hadLast[id] = 0;
  }

  /** a wake's rate into `rate` (per unit flown, per second at rest), the Comet's
   *  climbing with its charge `q`; scratch, as it is asked per ball per frame */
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
    const { perUnit, rest: perSecond } = wakeRate(kind, q);
    let byTime = 0;
    restAcc[id] += dt * perSecond;
    while (restAcc[id] >= 1) { restAcc[id] -= 1; byTime++; }
    if (!resting && hadLast[id]) {
      const mx = x - lastWx[id];
      const mz = z - lastWz[id];
      const moved = Math.sqrt(mx * mx + mz * mz);
      // a jump across the lane is the Rift's door, not flight: nothing is laid across it
      if (moved < 4) wakeAcc[id] += moved * perUnit;
    }
    const byDist = Math.floor(wakeAcc[id]);
    wakeAcc[id] -= byDist;
    for (let k = 0; k < byTime + byDist; k++) {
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
        case 'arc': sprites.puff(V.arc.spark, px, y, pz); break;
        case 'void': sprites.ring(V.void.mote, px, y, pz, 1, V.void.wake.radius, true); break;
        case 'comet': sprites.puff(V.comet.ember, px, y, pz); break;
        case 'rift': sprites.puff(V.rift.glint, px, y, pz); break;
      }
    }
    lastWx[id] = x;
    lastWz[id] = z;
    hadLast[id] = 1;
  }

  /** the fire's breath on a halo, or the Arc's crackle: −1..1 × the row's `flicker` */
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
    const handX = hand.x + CONFIG.arena.w / 2;
    const handY = CONFIG.arena.h / 2 - hand.z;
    keyDirection(sky.elevation, sky.azimuth, KEY_DIR.value);
    // the key's colour normalised: the lit side takes its hue, the core its brightness
    color.set(sky.keyColor);
    KEY_TINT.value.copy(color).multiplyScalar(1 / Math.max(1e-4, (color.r + color.g + color.b) / 3));
    // a ball's light shows by the hour's dark (`SkyState.night`): a blackout's ball is its light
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

      // a rebound is a change of direction, whoever caused it (hit events carry the zombie's id)
      if (!b.attached && speed > 0) {
        const lvx = lastVx[b.id];
        const lvy = lastVy[b.id];
        const dot = (b.vx * lvx + b.vy * lvy) / Math.max(1e-6, speed * Math.sqrt(lvx * lvx + lvy * lvy));
        // both components: a dead-centre paddle catch leaves vx exactly 0
        const hadLast = lastVx[b.id] !== 0 || lastVy[b.id] !== 0;
        if (hadLast && dot < 0.93) { squash[b.id] = 1; flash[b.id] = 1; }
      }
      lastVx[b.id] = b.vx;
      lastVy[b.id] = b.vy;
      squash[b.id] *= 1 - approach(FX.squashEase, dt);
      flash[b.id] *= 1 - approach(FX.flashEase, dt);
      bloom[b.id] *= 1 - approach(FX.flashEase, dt);
      // the lift ramps in after a serve and out on a catch; the serve throws a held ball
      // from the hand onto the sim's over `serveBlend`
      if (b.attached) {
        lift[b.id] *= 1 - approach(20, dt);
        rest[b.id] += (inHand - rest[b.id]) * approach(25, dt);
      } else if (sim.phase === 'cleared') {
        // the recall: a won board's drawn ball flies home, the serve's blend run backwards
        lift[b.id] *= 1 - approach(10, dt);
        rest[b.id] = Math.min(1, rest[b.id] + dt / CONFIG.render.ceremony.recall);
      } else {
        lift[b.id] = Math.min(1, lift[b.id] + dt / FX.liftIn);
        rest[b.id] = Math.max(0, rest[b.id] - dt / FX.serveBlend);
      }
      const inHandNow = rest[b.id];
      // the Comet's charge, 0..1: its tail, embers and halo climb with it
      const q = def.charge ? Math.min(1, b.charge / (def.charge.per * def.charge.max)) : 0;

      // stretched with speed, squashed on a hit, volume kept; round in the hand
      const k = Math.min(1, speed / FX.stretchAt) * (1 - inHandNow);
      const long = Math.max(0.35, 1 + (FX.stretch - 1) * k - FX.squash * squash[b.id]);
      const cross = 1 / Math.sqrt(long);
      if (!b.attached && speed > 1e-4) {
        travel.set(b.vx / speed, 0, -b.vy / speed);
        // it rolls about the axis across its path, carried, so a rebound reverses it
        axis.set(travel.z, 0, -travel.x);
        qRoll.setFromAxisAngle(axis, def.spin * k * dt * Math.PI * 2);
        spin[b.id].premultiply(qRoll);
        // …and a cut spins it about the upright, its near face carried the
        // way it was swung, as the shield's face dragged it
        if (side[b.id] !== 0) {
          qRoll.setFromAxisAngle(Y, side[b.id] * dt * Math.PI * 2);
          spin[b.id].premultiply(qRoll);
          side[b.id] *= 1 - approach(FX.cut.ease, dt);
        }
        spin[b.id].normalize();
      }
      qAim.setFromUnitVectors(X, travel);
      // T · A·S·A⁻¹ · R — the stretch in world space, then the roll
      mA.makeRotationFromQuaternion(qAim);
      mAi.copy(mA).transpose();
      mS.makeScale(long, cross, cross);
      mR.makeRotationFromQuaternion(spin[b.id]);
      m.copy(mA).multiply(mS).multiply(mAi).multiply(mR);
      // the lift the neighbourhood allows (`lift.ts`), along this ball's own
      // ray, and never through the shield's face
      pos.set(x, BALL_R, z);
      toCamera.copy(eye).sub(pos).normalize();
      const lifted = shieldLift(sim, liftAt(sim, bx, by), bx, by, BALL_R, toCamera.y, toCamera.z) * lift[b.id];
      pos.addScaledVector(toCamera, lifted).lerp(hand, inHandNow);
      m.setPosition(pos);
      const slot = counts[b.kind]++;
      const c = core[b.kind];
      c.mesh.setMatrixAt(slot, m);
      f32(c.flash)[slot] = flash[b.id];
      // the wake off the drawn position
      if (def.wake && on && emit) wake(b.id, def, pos.x, pos.y, pos.z, dt, b.attached || inHandNow > 0.5, q);

      // the glow: toward a drop state, flared by a contact, breathing if the row burns
      const breath = flickerOf(def, b.id);
      glowTint.set(def.glow);
      if (stateColor !== null) glowTint.lerp(tint.set(stateColor), 0.75);
      const flare = Math.max(flash[b.id], bloom[b.id]);
      glowTint.multiplyScalar((1 + FX.flash * flare) * (1 + breath));
      c.mesh.setColorAt(slot, glowTint);

      m.compose(pos, faceCamera, scale.setScalar(BALL_R * def.halo * (1 + 0.25 * flare) * (1 + breath) * (1 + 0.3 * q)));
      halo.setMatrixAt(nb, m);
      halo.setColorAt(nb, color.copy(glowTint).multiplyScalar(def.glowOpacity));

      // the key's shadow from where the ball is: the road or the hand
      pos.set(x, BALL_R, z).lerp(hand, inHandNow);
      m.makeTranslation(pos.x, pos.y, pos.z);
      caster.setMatrixAt(nb, m);
      const gx = lerp(bx, handX, inHandNow);
      const gy = lerp(by, handY, inHandNow);

      // its pool in the road; the balls write first, so theirs are never dropped…
      groundPool(pos.x, pos.z, FX.light.pool * def.light, glowTint, FX.light.poolGain * dark);
      // the Void's sigil: a mark, not a light, so it keeps a floor by day
      if (def.pull && on) {
        const S = V.void.sigil;
        const g = S.gain * (0.3 + 0.7 * dark) * (1 + 0.5 * FX.flash * flash[b.id]);
        sprites.sigil(pos.x, pos.z, BALL_R * S.size, def.glow, g, clock * S.spin[0] + b.id);
        sprites.sigil(pos.x, pos.z, BALL_R * S.size * S.inner, def.glow, g, clock * S.spin[1] + b.id * 2);
      }
      // …and its light on the bodies within reach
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
          // a jump across the lane (the Rift) restarts the ribbon, or it would cross the road
          if (trailFill[b.id] > 0 && Math.abs(trailX[b.id * TRAIL + trailHead[b.id]] - x) > 4) trailFill[b.id] = 0;
          const h = trailHead[b.id] = (trailHead[b.id] + 1) % TRAIL;
          trailX[b.id * TRAIL + h] = x;
          trailZ[b.id * TRAIL + h] = z;
          if (trailFill[b.id] < TRAIL) trailFill[b.id]++;
        }
        // a ribbon, not beads: each quad stretched along its segment in the camera plane,
        // tapering in width and brightness; the Comet's grows with its charge
        const length = def.charge ? Math.max(2, Math.round(def.trail * (V.comet.tail + (1 - V.comet.tail) * q))) : def.trail;
        const fill = Math.min(trailFill[b.id], length);
        for (let j = 1; j < fill; j++) {
          const u = 1 - j / length;
          const idx = b.id * TRAIL + ((trailHead[b.id] - j + TRAIL) % TRAIL);
          const prev = b.id * TRAIL + ((trailHead[b.id] - j + 1 + TRAIL) % TRAIL);
          const dx = trailX[prev] - trailX[idx];
          const dz = trailZ[prev] - trailZ[idx];
          // the segment as the camera sees it (dy is 0)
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
    consume(sim) {
      for (let i = 0; i < sim.eventCount; i++) {
        const e = sim.events[i];
        // a catch clears the last swing's spin and flares the halo over the
        // rim — a held one, which takes the ball's pace, only as a contact
        // does; a cut, after it, sets its own spin
        if (e.kind === 'paddle') { side[e.id] = 0; bloom[e.id] = e.nx === 0 && e.ny === 0 ? 1 : FX.caught; }
        else if (e.kind === 'cut') side[e.id] = e.nx * e.value * FX.cut.spin;
      }
    },
    chrome(visible) {
      on = visible;
      for (const k of BALL_KINDS) core[k].mesh.visible = visible;
      halo.visible = caster.visible = trail.visible = visible;
    },
    reset() {
      // a stale lastV would read as a rebound on the next run's first frame
      for (let i = 0; i < N; i++) clear(i);
      clock = 0;
    },
  };
}
