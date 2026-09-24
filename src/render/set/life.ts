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
// THE STREET ANSWERS (2026-09-22): the same life, put up by the ball.
// CROWS perch along the barricade's top and go when a ball comes near or
// strikes the wall beside them, and fly back in later; a shaken tree puts up
// the crows in it (`flushCrows`); a dumpster struck puts out its rats
// (`flushRats`), which dash for the gutter; a grate a ball rolls past gouts
// steam. Still reading, never influencing — the scenery's reactions
// (`set/react.ts`) are what call the two flushes, off the sim's events.
//
// Costs, counted: one InstancedMesh of boxes (three per rat — body, head,
// tail — three per bat — two wings and a knot — four per crow; cel
// material, casting the key's shadow so a noon rat is grounded) and one of
// soft quads for the steam — two draws. Decisions roll a Prng seeded per board (`enc.seed`,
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
const MAX_CROWS = 6;
const MAX_FLEE = 3;
/** box instances: body + head + tail per rat, two wings + a knot per bat,
 *  a body, a head and two wings per crow, and the fleeing rats' three */
const BAT0 = MAX_RATS * 3;
const CROW0 = BAT0 + MAX_BATS * 3;
const FLEE0 = CROW0 + MAX_CROWS * 4;
const CAP = FLEE0 + MAX_FLEE * 3;
const N_STEAM = 6;

export interface Life {
  /** stand this board's life — called from `Scenery.show`, on the dresser's
   *  seed; `perches` are where a crow may sit, as x, y, height triples */
  show(scene: SceneDef, seed: number, perches: readonly number[]): void;
  /** `gust` is the scenery's wind envelope: the steam leans with it */
  update(dt: number, light: SceneLight, gust: number): void;
  /** something struck near (x, y): every perched crow within `reach` goes */
  startle(x: number, y: number, reach: number): void;
  /** up to `n` crows out of a tree at (x, y), `h` up */
  flushCrows(x: number, y: number, h: number, n: number): void;
  /** up to `n` rats out from under something at (x, y) */
  flushRats(x: number, y: number, n: number): void;
}

const enum RatMode { Wait, Run }
const enum CrowMode { Away, Perched, Leaving, Arriving }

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
  const vent = { n: 0, x: new Float32Array(N_STEAM), y: new Float32Array(N_STEAM), phase: new Float32Array(N_STEAM), speed: new Float32Array(N_STEAM), stir: new Float32Array(N_STEAM) };

  // ── the crows ─────────────────────────────────────────────────────────
  const C = L.crows;
  const crow = {
    n: 0,
    mode: new Uint8Array(MAX_CROWS),
    x: new Float32Array(MAX_CROWS), y: new Float32Array(MAX_CROWS), h: new Float32Array(MAX_CROWS),
    fx: new Float32Array(MAX_CROWS), fy: new Float32Array(MAX_CROWS), fh: new Float32Array(MAX_CROWS),
    tx: new Float32Array(MAX_CROWS), ty: new Float32Array(MAX_CROWS), th: new Float32Array(MAX_CROWS),
    t: new Float32Array(MAX_CROWS), span: new Float32Array(MAX_CROWS),
    /** the perch it sits on or is flying to (−1: none), and when it comes back */
    perch: new Int8Array(MAX_CROWS), back: new Float32Array(MAX_CROWS),
    yaw: new Float32Array(MAX_CROWS), phase: new Float32Array(MAX_CROWS),
  };
  /** where a crow may sit: x, y, height — the barricade's top, far half */
  let perch: readonly number[] = [];

  /** a free perch, or −1 */
  function freePerch(): number {
    const n = perch.length / 3;
    if (n === 0) return -1;
    const start = Math.floor(r.next() * n);
    for (let k = 0; k < n; k++) {
      const p = (start + k) % n;
      let taken = false;
      for (let i = 0; i < crow.n; i++) if (crow.perch[i] === p && crow.mode[i] !== CrowMode.Away && crow.mode[i] !== CrowMode.Leaving) { taken = true; break; }
      if (!taken) return p;
    }
    return -1;
  }

  /** put crow `i` up, away from (ax, ay) — off over its own flank, or,
   *  `across`, over the lane (a crow put out of a tree on a lawn the
   *  camera barely shows has to cross the frame to be seen going) */
  function leave(i: number, ax: number, ay: number, across = false): void {
    let dx = crow.x[i] - ax;
    let dy = crow.y[i] - ay;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1e-3) { dx = crow.x[i] < W / 2 ? -1 : 1; dy = 0.4; } else { dx /= d; dy /= d; }
    // out over the flank and up the lane, whichever way it was scared
    dx += across ? 0 : crow.x[i] < W / 2 ? -0.6 : 0.6;
    dy += 0.5;
    const m = Math.sqrt(dx * dx + dy * dy);
    const run = r.range(C.speed[0], C.speed[1]) * C.gone;
    crow.mode[i] = CrowMode.Leaving;
    crow.fx[i] = crow.x[i]; crow.fy[i] = crow.y[i]; crow.fh[i] = crow.h[i];
    crow.tx[i] = crow.x[i] + (dx / m) * run;
    crow.ty[i] = crow.y[i] + (dy / m) * run;
    crow.th[i] = crow.h[i] + r.range(C.climb[0], C.climb[1]);
    crow.t[i] = 0;
    crow.span[i] = C.gone;
    crow.perch[i] = -1;
  }

  // ── the rats put out of something ─────────────────────────────────────
  const flee = {
    on: new Uint8Array(MAX_FLEE),
    fx: new Float32Array(MAX_FLEE), fy: new Float32Array(MAX_FLEE), tx: new Float32Array(MAX_FLEE), ty: new Float32Array(MAX_FLEE),
    t: new Float32Array(MAX_FLEE), span: new Float32Array(MAX_FLEE), phase: new Float32Array(MAX_FLEE),
  };

  function show(def: SceneDef, seed: number, perches: readonly number[]): void {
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
      vent.stir[k] = 0;
    }
    // the crows start on their perches, one a perch
    perch = perches;
    crow.n = Math.min(MAX_CROWS, def.life.crows, perches.length / 3);
    for (let i = 0; i < crow.n; i++) {
      crow.mode[i] = CrowMode.Away;
      crow.perch[i] = -1;
    }
    for (let i = 0; i < crow.n; i++) {
      const p = freePerch();
      crow.phase[i] = r.next() * Math.PI * 2;
      if (p < 0) { crow.back[i] = r.range(C.back[0], C.back[1]); continue; }
      crow.mode[i] = CrowMode.Perched;
      crow.perch[i] = p;
      crow.x[i] = perches[p * 3];
      crow.y[i] = perches[p * 3 + 1];
      crow.h[i] = perches[p * 3 + 2];
      crow.yaw[i] = r.next() * Math.PI * 2;
    }
    flee.on.fill(0);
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

  /** a rat's three boxes at (x, y) on the flank's ground, `running` 0..1 */
  function drawRat(at: number, x: number, y: number, ground: number, yaw: number, running: number, sit: number, stride: number, light: SceneLight, la: Float32Array, ld: Float32Array): void {
    const s = L.rats.size;
    const bob = Math.abs(Math.sin(stride)) * 0.025 * running;
    v.set(wx(x), ground + bob, wz(y));
    color.set(L.rats.color);
    const vy = v.y;
    v.y = vy + s[1] * 0.5 + sit * 0.015;
    part(at, yaw, pSize.set(s[0], s[1] * (1 + sit * 0.25), s[2] * (1 + 0.4 * running)), pOff.set(0, 0, 0));
    v.y = vy + s[1] * (0.55 + sit * 0.45);
    part(at + 1, yaw, pSize.set(s[0] * 0.7, s[1] * 0.75, s[2] * 0.45), pOff.set(0, 0, -s[2] * (0.62 + 0.25 * running)));
    const swish = Math.sin(stride * 0.5) * 0.35 * (0.3 + running);
    v.y = vy + s[1] * 0.3;
    part(at + 2, yaw + swish, pSize.set(s[0] * 0.22, s[1] * 0.22, s[2] * 0.85), pOff.set(0, 0, s[2] * 0.85));
    lampAt(light.casters, x, y, lamp);
    const lit = lamp.steady * light.steady + lamp.flicker * light.flicker;
    for (let b = 0; b < 3; b++) {
      la[at + b] = lit;
      ld[(at + b) * 3] = lamp.dx; ld[(at + b) * 3 + 1] = lamp.dh; ld[(at + b) * 3 + 2] = -lamp.dy;
    }
  }

  function hide(at: number, n: number): void {
    for (let b = 0; b < n; b++) boxes.setMatrixAt(at + b, zero.matrix);
  }

  /** a crow's four boxes: a body, a head forward and up, and two wings —
   *  folded along its sides while it sits, beating like a bat's in flight */
  function drawCrow(at: number, i: number, flying: number, light: SceneLight, la: Float32Array, ld: Float32Array): void {
    color.set(C.color);
    const theta = time * C.flap + crow.phase[i];
    const beat = (Math.sin(theta) + 0.35 * Math.sin(2 * theta)) * flying;
    v.set(wx(crow.x[i]), crow.h[i] + C.body[1] * 0.5 - beat * 0.04, wz(crow.y[i]));
    q.setFromAxisAngle(Y_AXIS, crow.yaw[i]);
    m.compose(v, q, vs.set(C.body[0], C.body[1], C.body[2]));
    boxes.setMatrixAt(at, m);
    boxes.setColorAt(at, color);
    part(at + 1, crow.yaw[i], pSize.set(C.head[0], C.head[1], C.head[2]), pOff.set(0, C.body[1] * 0.55, -C.body[2] * 0.5));
    for (let side = -1; side <= 1; side += 2) {
      const slot = at + (side > 0 ? 3 : 2);
      if (flying < 0.05) {
        // folded: a dark blade down each side
        part(slot, crow.yaw[i], pSize.set(0.03, C.body[1] * 0.8, C.body[2] * 0.9), pOff.set(side * C.body[0] * 0.55, 0, 0.02));
        continue;
      }
      qRoll.setFromAxisAngle(Z_AXIS, (0.15 + beat * 0.9) * side);
      m.compose(v, q, vs.set(1, 1, 1));
      mPart.makeRotationFromQuaternion(qRoll);
      m.multiply(mPart);
      mPart.makeScale(C.wing[0], C.wing[1], C.wing[2]);
      mPart.setPosition(side * C.wing[0] * 0.55, 0, 0);
      m.multiply(mPart);
      boxes.setMatrixAt(slot, m);
      boxes.setColorAt(slot, color);
    }
    lampAt(light.casters, crow.x[i], crow.y[i], lamp);
    const lit = (lamp.steady * light.steady + lamp.flicker * light.flicker) * (1 - 0.6 * flying);
    for (let b = 0; b < 4; b++) {
      la[at + b] = lit;
      ld[(at + b) * 3] = lamp.dx; ld[(at + b) * 3 + 1] = lamp.dh; ld[(at + b) * 3 + 2] = -lamp.dy;
    }
  }

  function startle(x: number, y: number, reach: number): void {
    for (let i = 0; i < crow.n; i++) {
      if (crow.mode[i] !== CrowMode.Perched) continue;
      const dx = crow.x[i] - x;
      const dy = crow.y[i] - y;
      if (dx * dx + dy * dy < reach * reach) leave(i, x, y);
    }
  }

  function flushCrows(x: number, y: number, h: number, n: number): void {
    for (let i = 0; i < crow.n && n > 0; i++) {
      if (crow.mode[i] !== CrowMode.Away) continue;
      crow.x[i] = x + (r.next() - 0.5) * 1.2;
      crow.y[i] = y + (r.next() - 0.5) * 1.2;
      crow.h[i] = h + (r.next() - 0.5) * 0.8;
      // out of the crown and ACROSS the lane, up it
      leave(i, x + (x < W / 2 ? -4 : 4), y - 3, true);
      n--;
    }
  }

  function flushRats(x: number, y: number, n: number): void {
    for (let i = 0; i < MAX_FLEE && n > 0; i++) {
      if (flee.on[i]) continue;
      flee.on[i] = 1;
      flee.fx[i] = x + (r.next() - 0.5) * 0.6;
      flee.fy[i] = y + (r.next() - 0.5) * 0.6;
      flee.tx[i] = flee.fx[i] < W / 2 ? -0.4 : W + 0.4;
      flee.ty[i] = flee.fy[i] + r.range(-1.8, 1.8);
      const d = Math.hypot(flee.tx[i] - flee.fx[i], flee.ty[i] - flee.fy[i]);
      flee.span[i] = d / r.range(L.flee.speed[0], L.flee.speed[1]);
      flee.t[i] = 0;
      flee.phase[i] = r.next() * 6;
      n--;
    }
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
      const toward = rat.to[i] > rat.from[i] ? 1 : -1;
      const yaw = rat.mode[i] === RatMode.Run ? (toward > 0 ? Math.PI : 0) + wob * 2 : rat.phase[i];
      // at rest it SITS UP — haunches down, head high; running it stretches
      const sit = rat.mode[i] === RatMode.Wait ? 1 : 1 - running;
      // the flank's own height: a rat in the park's sunken garden runs a
      // unit lower than one on the street's kerb (`groundHeightAt`)
      drawRat(i * 3, rat.x[i], rat.y[i], groundHeightAt(here, rat.home[i]), yaw, running, sit, stride, light, la, ld);
    }

    // ── the rats put out of something: flat out for the nearer gutter ──
    for (let i = 0; i < MAX_FLEE; i++) {
      const at = FLEE0 + i * 3;
      if (!flee.on[i]) { hide(at, 3); continue; }
      flee.t[i] += dt;
      const u = Math.min(1, flee.t[i] / flee.span[i]);
      if (u >= 1) { flee.on[i] = 0; hide(at, 3); continue; }
      const x = flee.fx[i] + (flee.tx[i] - flee.fx[i]) * u;
      const y = flee.fy[i] + (flee.ty[i] - flee.fy[i]) * u;
      const yaw = Math.atan2(flee.tx[i] - flee.fx[i], flee.fy[i] - flee.ty[i]) + Math.PI;
      drawRat(at, x, y, 0, yaw, 1, 0, (flee.t[i] * 26) + flee.phase[i], light, la, ld);
    }

    // ── crows ───────────────────────────────────────────────────────────
    for (let i = 0; i < crow.n; i++) {
      const at = CROW0 + i * 4;
      const mode = crow.mode[i];
      if (mode === CrowMode.Away) {
        hide(at, 4);
        crow.back[i] -= dt;
        if (crow.back[i] <= 0) {
          // back in, to a free perch, from out over the flank and up
          const p = freePerch();
          if (p < 0) { crow.back[i] = r.range(C.back[0], C.back[1]) * 0.5; continue; }
          const px = perch[p * 3];
          crow.mode[i] = CrowMode.Arriving;
          crow.perch[i] = p;
          crow.tx[i] = px; crow.ty[i] = perch[p * 3 + 1]; crow.th[i] = perch[p * 3 + 2];
          crow.fx[i] = px + (px < W / 2 ? -7 : 7);
          crow.fy[i] = crow.ty[i] + r.range(3, 7);
          crow.fh[i] = crow.th[i] + r.range(3, 5);
          crow.t[i] = 0;
          crow.span[i] = C.land;
        }
        continue;
      }
      if (mode === CrowMode.Perched) {
        // THE BALL IS STILL A PREDATOR'S EYE: its light near a crow puts it up
        const g = light.glows;
        for (let k = 0; k < g.n; k++) {
          const ddx = g.x[k] - crow.x[i];
          const ddy = g.y[k] - crow.y[i];
          if (ddx * ddx + ddy * ddy < C.fear * C.fear) { leave(i, g.x[k], g.y[k]); break; }
        }
      }
      let flying = 0;
      if (crow.mode[i] === CrowMode.Leaving || crow.mode[i] === CrowMode.Arriving) {
        crow.t[i] += dt;
        const u = Math.min(1, crow.t[i] / crow.span[i]);
        // a burst off the perch (it accelerates away) and a glide in (it
        // slows to land) — the same curve, run the two ways
        const e = crow.mode[i] === CrowMode.Leaving ? u * u * (0.6 + 0.4 * u) : 1 - (1 - u) * (1 - u);
        const nx = crow.fx[i] + (crow.tx[i] - crow.fx[i]) * e;
        const ny = crow.fy[i] + (crow.ty[i] - crow.fy[i]) * e;
        crow.yaw[i] = Math.atan2(nx - crow.x[i], crow.y[i] - ny) + Math.PI;
        crow.x[i] = nx;
        crow.y[i] = ny;
        crow.h[i] = crow.fh[i] + (crow.th[i] - crow.fh[i]) * (crow.mode[i] === CrowMode.Leaving ? Math.sqrt(u) : e);
        flying = crow.mode[i] === CrowMode.Arriving ? Math.min(1, (1 - u) * 5) : 1;
        if (u >= 1) {
          if (crow.mode[i] === CrowMode.Leaving) { crow.mode[i] = CrowMode.Away; crow.back[i] = r.range(C.back[0], C.back[1]); hide(at, 4); continue; }
          crow.mode[i] = CrowMode.Perched;
          crow.yaw[i] = r.next() * Math.PI * 2;
        }
      } else if (Math.sin(time * 0.7 + crow.phase[i]) > 0.985) {
        // perched, it looks about now and then
        crow.yaw[i] += (r.next() - 0.5) * 1.6;
      }
      drawCrow(at, i, flying, light, la, ld);
    }

    // ── bats ────────────────────────────────────────────────────────────
    bat.t += dt;
    // bats fly the DARK hours only — the lamps' own gain is the gate, so a
    // flight can cross a night or a dawn board and never a noon practice
    // …and only where the place HAS bats (`SceneDef.life.bats`): the flag
    // was never read, and bats flew over the Last Lodge's void (2026-09-24)
    if (here.life.bats && bat.n === 0 && bat.t >= bat.next && sky.lamps > 0.3) {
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
        const at = BAT0 + b * 3;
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
      // STIRRED: a ball rolling past the grate gouts steam
      const g = light.glows;
      for (let j = 0; j < g.n; j++) {
        const ddx = g.x[j] - vent.x[k];
        const ddy = g.y[j] - vent.y[k];
        if (ddx * ddx + ddy * ddy < L.steam.stir * L.steam.stir) vent.stir[k] = 1;
      }
      const stir = vent.stir[k];
      vent.stir[k] = Math.max(0, stir - L.steam.settle * dt);
      const u = (time * vent.speed[k] * (1 + stir) + vent.phase[k]) % 1;
      const size = (L.steam.size[0] + (L.steam.size[1] - L.steam.size[0]) * u) * (1 + 0.5 * stir);
      const lean = u * u * L.steam.drift * (1 + gust * 2.2);
      dummy.position.set(wx(vent.x[k]) + Math.sin(time * 0.7 + k) * 0.05, 0.22 + u * L.steam.rise * (1 + 0.6 * stir), wz(vent.y[k] + lean));
      dummy.rotation.set(0, Math.atan2(stage.camera.position.x - dummy.position.x, stage.camera.position.z - dummy.position.z), 0);
      dummy.scale.set(size * (1 + u * 0.4), size * 0.75, 1);
      dummy.updateMatrix();
      steam.setMatrixAt(k, dummy.matrix);
      const env = Math.min(1, u * 4) * (1 - u) * (1 - u);
      steam.setColorAt(k, color.set(sky.mist).multiplyScalar(L.steam.gain * (1 + (L.steam.boost - 1) * stir) * env * (1 - hazeAt(vent.y[k], sky.fogSpan))));
    }

    boxes.instanceMatrix.needsUpdate = true;
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true;
    lampA.light.needsUpdate = lampA.dir.needsUpdate = true;
    steam.instanceMatrix.needsUpdate = true;
    if (steam.instanceColor) steam.instanceColor.needsUpdate = true;
  }

  return { show, update, startle, flushCrows, flushRats };
}
