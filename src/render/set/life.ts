// THE STREET BREATHES — the set's ambient life (2026-09-17): rats that
// scurry the far pavement, a flight of bats across the far lane, steam off
// the grates. Presentation only and GAMEPLAY-BLIND: nothing here collides
// or writes anything back, and nothing may borrow a drop's motion signature
// (fast spin, stillness, heartbeat — `CONFIG.drops`); a scamper, a flap and
// a slow rise are none of those. The ONE thing life reads from play is the
// balls' own light (`SceneLight.glows`) — a rat bolts from a ball that
// lands near it, which is reading, never influencing. A scene says HOW MUCH
// life it has (`SceneDef.life`); the motion's numbers are `CONFIG.set.life`.
//
// Costs, counted: one InstancedMesh of boxes (three per rat — body, head,
// tail — and three per bat — two wings and a knot; cel material, casting
// the key's shadow so a noon rat is grounded) and one of soft quads for the
// steam — two draws. Decisions roll a Prng seeded per board (`enc.seed`,
// the dresser's), so a seed's street breathes the same way every run and a
// pinned still is the same picture twice.

import { AdditiveBlending, BoxGeometry, Color, Matrix4, MeshBasicMaterial, Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { CONFIG, type SceneDef } from '../../config.ts';
import { Prng } from '../../sim/prng.ts';
import { foliageAttribute, glowAttribute, lampAttribute, makeCelMaterial } from '../cel.ts';
import { glowTexture } from '../glow.ts';
import { hazeAt } from '../fog.ts';
import { f32, instanced } from '../instanced.ts';
import type { Stage } from '../stage.ts';
import { type Lamp, type SceneLight, lampAt } from './light.ts';
import { groundHeightAt } from './dress.ts';
import { clamp } from '../../math.ts';

const L = CONFIG.set.life;
const W = CONFIG.arena.w;
const MAX_RATS = 6;
const MAX_BATS = 5;
/** box instances: body + head + tail per rat, two wings + a knot per bat */
const CAP = MAX_RATS * 3 + MAX_BATS * 3;
const N_STEAM = 6;

export interface Life {
  /** stand this board's life — called from `Scenery.show`, on the dresser's seed */
  show(scene: SceneDef, seed: number): void;
  /** `gust` is the scenery's wind envelope: the steam leans with it */
  update(dt: number, light: SceneLight, gust: number): void;
}

const enum RatMode { Wait, Run }

export function createLife(stage: Stage): Life {
  const { scene, wx, wz } = stage;
  const geo = new BoxGeometry(1, 1, 1);
  const lampA = lampAttribute(geo, CAP); // written per frame for the rats; zero on wings
  glowAttribute(geo, CAP); // zero: the ball lights bodies, not the vermin
  foliageAttribute(geo, CAP); // zero: a rat is no leaf, and the attribute has to exist (see cel.ts)
  const boxes = instanced(scene, geo, makeCelMaterial(), CAP);
  boxes.castShadow = boxes.receiveShadow = true;
  const steam = instanced(
    scene,
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }),
    N_STEAM,
  );

  const dummy = new Object3D();
  const zero = new Object3D();
  zero.scale.setScalar(0);
  zero.updateMatrix();
  const m = new Matrix4();
  const mPart = new Matrix4();
  const q = new Quaternion();
  const qRoll = new Quaternion();
  const v = new Vector3();
  const vs = new Vector3();
  const Z_AXIS = new Vector3(0, 0, 1);
  const Y_AXIS = new Vector3(0, 1, 0);
  const color = new Color();
  const lamp: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };

  let r = new Prng(1);
  let time = 0;
  let here: SceneDef = CONFIG.scenes.street;

  // ── the rats ──────────────────────────────────────────────────────────
  const rat = {
    n: 0,
    mode: new Uint8Array(MAX_RATS),
    x: new Float32Array(MAX_RATS), y: new Float32Array(MAX_RATS),
    from: new Float32Array(MAX_RATS), to: new Float32Array(MAX_RATS),
    t: new Float32Array(MAX_RATS), span: new Float32Array(MAX_RATS),
    home: new Float32Array(MAX_RATS), phase: new Float32Array(MAX_RATS),
    /** fear cooldown: a bolted rat does not re-bolt every frame */
    calm: new Float32Array(MAX_RATS),
    /** 1 while this dash is a BOLT — faster, further, no hitches */
    afraid: new Uint8Array(MAX_RATS),
  };

  function ratRest(i: number): void {
    rat.mode[i] = RatMode.Wait;
    rat.afraid[i] = 0;
    rat.t[i] = 0;
    rat.span[i] = r.range(L.rats.wait[0], L.rats.wait[1]);
  }

  function ratGo(i: number, away = 0, boost = 1): void {
    rat.mode[i] = RatMode.Run;
    rat.t[i] = 0;
    let run = r.range(L.rats.run[0], L.rats.run[1]) * (r.next() < 0.5 ? -1 : 1);
    if (away !== 0) run = Math.abs(run) * away * 1.4;
    rat.from[i] = rat.y[i];
    rat.to[i] = clamp(rat.y[i] + run, 13, 27);
    rat.span[i] = Math.max(0.2, Math.abs(rat.to[i] - rat.from[i]) / (r.range(L.rats.speed[0], L.rats.speed[1]) * boost));
  }

  // ── the bats ──────────────────────────────────────────────────────────
  const bat = {
    n: 0, t: 0, next: 0, dir: 1, speed: 6,
    y: new Float32Array(MAX_BATS), h: new Float32Array(MAX_BATS),
    off: new Float32Array(MAX_BATS), phase: new Float32Array(MAX_BATS),
    /** each bat's own weave: amplitude and frequency of its lateral swing */
    amp: new Float32Array(MAX_BATS), freq: new Float32Array(MAX_BATS),
  };

  // ── the steam ─────────────────────────────────────────────────────────
  const vent = { n: 0, x: new Float32Array(N_STEAM), y: new Float32Array(N_STEAM), phase: new Float32Array(N_STEAM), speed: new Float32Array(N_STEAM) };

  function show(def: SceneDef, seed: number): void {
    r = new Prng((Math.imul(seed, 0x9e3779b1) ^ 0x7f4a7c15) >>> 0);
    time = 0;
    here = def;
    rat.n = Math.min(MAX_RATS, def.life.rats);
    for (let i = 0; i < rat.n; i++) {
      const left = r.next() < 0.5;
      // the INNER PAVEMENT EDGE of the FAR HALF, both measured: the gutter
      // is where the barricade stands (a gutter rat played to sandbags),
      // and the phone's converging frame keeps no near pavement at all
      const out = def.ground.gutter + r.range(0.2, 0.6);
      rat.home[i] = left ? -out : W + out;
      rat.x[i] = rat.home[i];
      rat.y[i] = r.range(14, 26);
      rat.phase[i] = r.next() * Math.PI * 2;
      rat.calm[i] = 0;
      ratRest(i);
    }
    bat.n = 0;
    bat.t = 0;
    bat.next = r.range(L.bats.every[0] * 0.4, L.bats.every[1] * 0.6); // the first flight comes sooner
    vent.n = Math.min(N_STEAM, def.life.steam.length * 3);
    for (let k = 0; k < vent.n; k++) {
      const [x, y] = def.life.steam[Math.floor(k / 3)];
      vent.x[k] = x;
      vent.y[k] = y;
      vent.phase[k] = (k % 3) / 3 + r.next() * 0.1;
      vent.speed[k] = r.range(L.steam.speed[0], L.steam.speed[1]);
    }
    for (let i = 0; i < CAP; i++) boxes.setMatrixAt(i, zero.matrix);
    for (let i = 0; i < N_STEAM; i++) steam.setMatrixAt(i, zero.matrix);
    boxes.instanceMatrix.needsUpdate = true;
    steam.instanceMatrix.needsUpdate = true;
  }

  /** one part: a scaled box hung at an offset inside the frame at (v, yaw) */
  const pSize = new Vector3();
  const pOff = new Vector3();
  function part(slot: number, yaw: number, size: Vector3, off: Vector3): void {
    q.setFromAxisAngle(Y_AXIS, yaw);
    m.compose(v, q, vs.set(1, 1, 1));
    mPart.makeScale(size.x, size.y, size.z);
    mPart.setPosition(off.x, off.y, off.z);
    m.multiply(mPart);
    boxes.setMatrixAt(slot, m);
    boxes.setColorAt(slot, color);
  }

  function update(dt: number, light: SceneLight, gust: number): void {
    time += dt;
    const sky = light.sky;
    const la = f32(lampA.light);
    const ld = f32(lampA.dir);

    // ── rats ────────────────────────────────────────────────────────────
    for (let i = 0; i < rat.n; i++) {
      rat.t[i] += dt;
      rat.calm[i] = Math.max(0, rat.calm[i] - dt);
      // THE BALL IS A PREDATOR'S EYE: a glow landing near a rat BOLTS it —
      // read from the light the ball already throws (`SceneLight.glows`),
      // never from the sim, and it changes nothing but the rat
      if (rat.calm[i] <= 0) {
        const g = light.glows;
        for (let k = 0; k < g.n; k++) {
          const ddx = g.x[k] - rat.x[i];
          const ddy = g.y[k] - rat.y[i];
          const d = Math.sqrt(ddx * ddx + ddy * ddy);
          if (d < L.rats.fear) {
            ratGo(i, rat.y[i] > g.y[k] ? 1 : -1, 1.6);
            rat.afraid[i] = 1;
            rat.calm[i] = 4;
            break;
          }
        }
      }
      if (rat.t[i] >= rat.span[i]) {
        if (rat.mode[i] === RatMode.Wait) ratGo(i);
        else { rat.y[i] = rat.to[i]; ratRest(i); }
      }
      let running = 0;
      if (rat.mode[i] === RatMode.Run) {
        const u = Math.min(1, rat.t[i] / rat.span[i]);
        // the dart-stop-dart: a calm dash hitches twice mid-run; a bolt
        // never does — fear runs flat out
        const hitch = rat.afraid[i] ? 0 : Math.sin(u * Math.PI * 3) * 0.045;
        const uu = clamp(u - hitch, 0, 1);
        rat.y[i] = rat.from[i] + (rat.to[i] - rat.from[i]) * uu;
        running = Math.min(1, Math.min(u, 1 - u) * 6 + 0.25);
      }
      const wob = Math.sin(rat.y[i] * 4.2 + rat.phase[i]) * L.rats.wobble * running;
      rat.x[i] = rat.home[i] + wob;
      const stride = rat.y[i] * 10 + rat.phase[i];
      const bob = Math.abs(Math.sin(stride)) * 0.025 * running;
      const s = L.rats.size;
      const toward = rat.to[i] > rat.from[i] ? 1 : -1;
      const yaw = rat.mode[i] === RatMode.Run ? (toward > 0 ? Math.PI : 0) + wob * 2 : rat.phase[i];
      // at rest it SITS UP — haunches down, head high; running it stretches
      const sit = rat.mode[i] === RatMode.Wait ? 1 : 1 - running;
      // the flank's own height: a rat in the park's sunken garden runs a
      // unit lower than one on the street's kerb (`groundHeightAt`)
      v.set(wx(rat.x[i]), groundHeightAt(here, rat.home[i]) + bob, wz(rat.y[i]));
      const at = i * 3;
      color.set(L.rats.color);
      const vy = v.y;
      v.y = vy + s[1] * 0.5 + sit * 0.015;
      part(at, yaw, pSize.set(s[0], s[1] * (1 + sit * 0.25), s[2] * (1 + 0.4 * running)), pOff.set(0, 0, 0));
      v.y = vy + s[1] * (0.55 + sit * 0.45);
      part(at + 1, yaw, pSize.set(s[0] * 0.7, s[1] * 0.75, s[2] * 0.45), pOff.set(0, 0, -s[2] * (0.62 + 0.25 * running)));
      const swish = Math.sin(stride * 0.5) * 0.35 * (0.3 + running);
      v.y = vy + s[1] * 0.3;
      part(at + 2, yaw + swish, pSize.set(s[0] * 0.22, s[1] * 0.22, s[2] * 0.85), pOff.set(0, 0, s[2] * 0.85));
      lampAt(light.casters, rat.x[i], rat.y[i], lamp);
      const lit = lamp.steady * light.steady + lamp.flicker * light.flicker;
      for (let b = 0; b < 3; b++) {
        la[at + b] = lit;
        ld[(at + b) * 3] = lamp.dx; ld[(at + b) * 3 + 1] = lamp.dh; ld[(at + b) * 3 + 2] = -lamp.dy;
      }
    }

    // ── bats ────────────────────────────────────────────────────────────
    bat.t += dt;
    // bats fly the DARK hours only — the lamps' own gain is the gate, so a
    // flight can cross a night or a dawn board and never a noon practice
    if (bat.n === 0 && bat.t >= bat.next && sky.lamps > 0.3) {
      bat.n = Math.round(r.range(L.bats.count[0], L.bats.count[1]));
      bat.t = 0;
      bat.dir = r.next() < 0.5 ? 1 : -1;
      bat.speed = r.range(L.bats.speed[0], L.bats.speed[1]);
      for (let b = 0; b < bat.n; b++) {
        bat.y[b] = r.range(L.bats.band[0], L.bats.band[1]);
        bat.h[b] = r.range(L.bats.height[0], L.bats.height[1]);
        bat.off[b] = b === 0 ? 0 : r.range(0.6, 2.4) * b;
        bat.phase[b] = r.next() * Math.PI * 2;
        bat.amp[b] = r.range(0.8, 2.2);
        bat.freq[b] = r.range(0.8, 1.6);
      }
    }
    if (bat.n > 0) {
      const span = W + 8;
      let done = true;
      for (let b = 0; b < bat.n; b++) {
        const lead = bat.t * bat.speed - bat.off[b];
        const at = MAX_RATS * 3 + b * 3;
        if (lead < 0 || lead > span) {
          boxes.setMatrixAt(at, zero.matrix);
          boxes.setMatrixAt(at + 1, zero.matrix);
          boxes.setMatrixAt(at + 2, zero.matrix);
          if (lead <= span) done = false;
          continue;
        }
        done = false;
        const sProg = lead / span;
        // the WEAVE: each bat swings across its own line and BANKS into the
        // turn — the swing's derivative is the roll
        const wPh = sProg * Math.PI * 2 * bat.freq[b] + bat.phase[b];
        const weave = Math.sin(wPh);
        const weaveD = Math.cos(wPh);
        const x = bat.dir > 0 ? -4 + lead : W + 4 - lead;
        const y = bat.y[b] + weave * bat.amp[b];
        // the FLAP is asymmetric — a quick downstroke, a slow recover — and
        // the body RIDES the beat: lifted on it, sagging between
        const theta = time * L.bats.flap + bat.phase[b];
        const beat = Math.sin(theta) + 0.35 * Math.sin(2 * theta);
        const h = bat.h[b] - beat * 0.08 + Math.sin(time * 1.7 + bat.phase[b]) * 0.2;
        v.set(wx(x), h, wz(y));
        q.setFromAxisAngle(Y_AXIS, (bat.dir > 0 ? -Math.PI / 2 : Math.PI / 2) + weave * 0.2 * bat.dir);
        qRoll.setFromAxisAngle(Z_AXIS, -weaveD * bat.dir * 0.5);
        q.multiply(qRoll);
        color.set(L.bats.color);
        m.compose(v, q, vs.set(0.1, 0.055, 0.16));
        boxes.setMatrixAt(at + 2, m);
        boxes.setColorAt(at + 2, color);
        for (let side = -1; side <= 1; side += 2) {
          qRoll.setFromAxisAngle(Z_AXIS, (0.2 + beat * 0.8) * side);
          m.compose(v, q, vs.set(1, 1, 1));
          mPart.makeRotationFromQuaternion(qRoll);
          m.multiply(mPart);
          mPart.makeScale(L.bats.wing[0], L.bats.wing[1], L.bats.wing[2]);
          mPart.setPosition(side * L.bats.wing[0] * 0.58, 0, 0);
          m.multiply(mPart);
          const slot = at + (side > 0 ? 1 : 0);
          boxes.setMatrixAt(slot, m);
          boxes.setColorAt(slot, color);
          la[slot] = 0;
        }
        la[at + 2] = 0;
      }
      if (done) {
        bat.n = 0;
        bat.t = 0;
        bat.next = r.range(L.bats.every[0], L.bats.every[1]);
      }
    }

    // ── steam ───────────────────────────────────────────────────────────
    // three puffs a vent, leaning down-wind as they rise — harder in a gust
    // — billboarded about Y, taking the haze by hand like every additive
    for (let k = 0; k < vent.n; k++) {
      const u = (time * vent.speed[k] + vent.phase[k]) % 1;
      const size = L.steam.size[0] + (L.steam.size[1] - L.steam.size[0]) * u;
      const lean = u * u * L.steam.drift * (1 + gust * 2.2);
      dummy.position.set(wx(vent.x[k]) + Math.sin(time * 0.7 + k) * 0.05, 0.22 + u * L.steam.rise, wz(vent.y[k] + lean));
      dummy.rotation.set(0, Math.atan2(stage.camera.position.x - dummy.position.x, stage.camera.position.z - dummy.position.z), 0);
      dummy.scale.set(size * (1 + u * 0.4), size * 0.75, 1);
      dummy.updateMatrix();
      steam.setMatrixAt(k, dummy.matrix);
      const env = Math.min(1, u * 4) * (1 - u) * (1 - u);
      steam.setColorAt(k, color.set(sky.mist).multiplyScalar(L.steam.gain * env * (1 - hazeAt(vent.y[k], sky.fogSpan))));
    }

    boxes.instanceMatrix.needsUpdate = true;
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true;
    lampA.light.needsUpdate = lampA.dir.needsUpdate = true;
    steam.instanceMatrix.needsUpdate = true;
    if (steam.instanceColor) steam.instanceColor.needsUpdate = true;
  }

  return { show, update };
}
