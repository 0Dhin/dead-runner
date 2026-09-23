// THE SET ANSWERS THE BALL (2026-09-22). A car the ball struck rocked on
// nothing and said nothing; neither did a dumpster, a lamp, a tree or a
// temple's rail. Now every piece the dresser stood with a `PropReact`
// answers — and all of it is PRESENTATION, the life module's law applied
// to the furniture: it reads the sim's events and the balls' light, and
// never writes back. The one piece of this that PLAYS is the wreck's alarm,
// and that is the sim's (`board.hazard.alarm`); what is here is the car's
// lights blinking while it wails.
//
// What answers, and how (the rows are `PropReact`, on the props):
//   · the SPRING — a struck piece tips away from the blow and hops, ringing
//     down (a car on its springs, a dumpster on its wheels, a pile of cases
//     jumping, plywood shivering, iron railings buzzing);
//   · the THROW — glass, cloth, paper, leaves, sparks, chips, grit
//     (`vfx.debris`), from the set's own sprite pool;
//   · the LIGHT — a lamp beside the blow STUTTERS, a torchère a ball passes
//     FLARES, the warning lamps by a barrier RACE, a car's indicators BLINK
//     (two blinks on a blow, all the while its alarm wails, with amber on
//     the road under each corner and white ahead of it), and the temple's
//     marble takes a ring of light where the rail was struck;
//   · the LIFE — crows put up off the barricade and out of a shaken tree,
//     rats out of a dumpster (`set/life.ts`);
//   · a VOICE, through the ear (`say`), for what the sim does not already
//     sound: a lamp's crackle, a flare's whoomph. The contact's own sound —
//     what the ball struck — is the planner's (`PROP_VOICES`), and it asks
//     this module what that was (`hazardProp`, `wallAt`).
//
// Costs: nothing while nothing answers. A spring rewrites its own boxes'
// matrices (a car is some thirty) for the second it rings; a blink, a
// flare and a pulse are a few floats and a ground light or two; the throws
// are a handful of sprites. The props mesh is re-uploaded whole while a
// spring rings — it already is, every frame, for the pieces on the wind.

import { Color, Matrix4, type InstancedMesh } from 'three';
import { CONFIG, type EncounterDef, type PropKind, type SoundKey } from '../../config.ts';
import { clamp, qAxisAngleTo, qMulTo, qRotate, type Quat } from '../../math.ts';
import type { SimEvent } from '../../sim/types.ts';
import { groundPool } from '../groundlight.ts';
import type { Sprites } from '../vfx.ts';
import type { Dressing } from './dress.ts';
import type { Glows } from './light.ts';
import type { Life } from './life.ts';
import { INDICATOR, PROPS, type PropReact } from './props.ts';

const W = CONFIG.arena.w;
/** the most answers ringing at once — past this a new one takes the oldest */
const MAX_ANSWERS = 16;
/** a lens's slot in the scenery's `lit` mesh is stated as −1 − n; anything
 *  else not a box (a cylinder) is this, and is never moved */
export const NO_SLOT = 0x7fffffff;
/** the warning lamps a barrier's `race` wakes (`dress.ts`'s `HAZARD_WARN`) */
const WARN = 0xffa53c;

/** what a reaction needs of the scenery, which owns every mesh it touches */
export interface ReactHost {
  D: Dressing;
  /** each dressed box's instance: ≥ 0 in the props mesh, −1 − n the nth
   *  lens, `NO_SLOT` a cylinder */
  slot: Int32Array;
  boxes: InstancedMesh;
  lit: InstancedMesh;
  /** a box's or a lens's matrix was written: the scenery sends what a frame
   *  touched as one range (`instanced.ts` `Dirty`), never the whole mesh */
  markBox(i: number): void;
  markLit(i: number): void;
  /** the leaf attribute of the props mesh: [blend, phase, amp] a box */
  leaf: Float32Array;
  markLeaf(): void;
  /** added to each lens's colour this frame, rgb a lens */
  lensAdd: Float32Array;
  /** multiplied into each glow's level this frame */
  glowMul: Float32Array;
  weather: Sprites;
  life: Life;
  wx(x: number): number;
  wz(y: number): number;
}

/** what the events are read off: the sim's pooled events and its balls */
export interface ReactSim {
  events: readonly SimEvent[];
  eventCount: number;
  balls: readonly { vx: number; vy: number }[];
  ballKind: keyof typeof CONFIG.balls;
}

export type Say = (key: SoundKey, x: number, y: number) => void;

export interface React {
  /** a new dressing: nothing is ringing, and the board's hazards are these */
  show(enc: EncounterDef): void;
  /** one sim step's events */
  consume(sim: ReactSim): void;
  /** the frame: springs, lights, and a ball passing the pieces that answer
   *  one (`near`); `glows` is where the balls are */
  update(dt: number, glows: Glows): void;
  /** the frame's ground lights — after the ball rig has written its own */
  lights(): void;
  /** what the board's hazard `i` is (its blocks, then its bars) */
  hazardProp(i: number): PropKind | null;
  /** what stands in the lane's line at (x, y) — the thing a wall hit struck */
  wallAt(x: number, y: number): PropKind | null;
}

export function createReact(host: ReactHost, say: Say): React {
  const { D, slot } = host;
  const P = D.pieces;
  let time = 0;
  /** per piece: when its light, flush and voice may answer again, and the
   *  last time it threw anything */
  const restUntil = new Float32Array(256);
  const threwAt = new Float32Array(256);
  /** per piece: an alarm blinking until (−1 none) and a chirp until */
  const alarmUntil = new Float32Array(256);
  const chirpUntil = new Float32Array(256);
  /** per glow: what its light is doing and until when */
  const lightMode = new Uint8Array(CONFIG.pools.practicals);
  const lightAt = new Float32Array(CONFIG.pools.practicals);
  const lightUntil = new Float32Array(CONFIG.pools.practicals);
  /** per piece: a crown shaking until, and how hard */
  const rustleUntil = new Float32Array(256);
  const rustleK = new Float32Array(256);
  /** the board's hazards, as the dresser stood them: which piece each is */
  const hazardPiece = new Int16Array(CONFIG.board.hazard.maxBlocks + CONFIG.board.hazard.maxBars);

  // THE SPRINGS: a ring of answers, each a piece, an axis, an amplitude
  const A = {
    n: 0,
    piece: new Int16Array(MAX_ANSWERS), t: new Float32Array(MAX_ANSWERS), amp: new Float32Array(MAX_ANSWERS),
    ax: new Float32Array(MAX_ANSWERS), az: new Float32Array(MAX_ANSWERS),
  };
  // THE PULSES: a light on the floor, growing as it fades
  const MAX_PULSES = 6;
  const U = {
    n: 0,
    x: new Float32Array(MAX_PULSES), y: new Float32Array(MAX_PULSES), t: new Float32Array(MAX_PULSES),
    piece: new Int16Array(MAX_PULSES),
  };
  const q: Quat = [0, 0, 0, 1];
  const qs: Quat = [0, 0, 0, 1];
  const qr: Quat = [0, 0, 0, 1];
  const v: [number, number, number] = [0, 0, 0];
  const axis: [number, number, number] = [1, 0, 0];
  const col = new Color();

  const reactOf = (k: number): PropReact | undefined => PROPS[P.kind[k]].react;

  function show(enc: EncounterDef): void {
    A.n = 0;
    U.n = 0;
    time = 0;
    restUntil.fill(0);
    threwAt.fill(-1);
    alarmUntil.fill(-1);
    chirpUntil.fill(-1);
    rustleUntil.fill(-1);
    lightUntil.fill(-1);
    // each hazard's piece: its own, or — a long prop's extra circle — the
    // nearest of the board's drawn hazards
    const blocks = enc.blocks ?? [];
    hazardPiece.fill(-1);
    for (let k = 0; k < P.n; k++) if (P.hz[k] >= 0 && hazardPiece[P.hz[k]] < 0) hazardPiece[P.hz[k]] = k;
    for (let i = 0; i < blocks.length; i++) {
      if (hazardPiece[i] >= 0) continue;
      let best = -1;
      let bestD = 2.6 * 2.6;
      for (let k = 0; k < P.n; k++) {
        if (P.hz[k] < 0) continue;
        const dx = P.x[k] - blocks[i].x;
        const dy = P.y[k] - blocks[i].y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = k; }
      }
      hazardPiece[i] = best;
    }
  }

  /** the piece of hazard `i` nearest (x, y): a bar is several jerseys */
  function pieceOfHazard(i: number, x: number, y: number): number {
    let best = hazardPiece[i] ?? -1;
    if (best < 0) return -1;
    let bestD = Infinity;
    for (let k = 0; k < P.n; k++) {
      if (P.hz[k] !== i) continue;
      const dx = P.x[k] - x;
      const dy = P.y[k] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = k; }
    }
    return best;
  }

  /** the line's piece on the side (x) of the lane covering y */
  function lineAt(x: number, y: number): number {
    const side = x < W / 2 ? 0 : 1;
    for (let k = 0; k < P.n; k++) {
      if (P.side[k] !== side) continue;
      if (Math.abs(P.y[k] - y) <= P.span[k] / 2 + 0.05) return k;
    }
    return -1;
  }

  /** a piece answers: `x, y` where, `(nx, ny)` the blow's normal off it
   *  (0, 0 for no direction), `force` 0..1 */
  function answer(k: number, x: number, y: number, nx: number, ny: number, force: number): void {
    const R = reactOf(k);
    if (!R) return;
    // THE SPRING, every blow
    if (R.shake) {
      let a = -1;
      for (let i = 0; i < A.n; i++) if (A.piece[i] === k) { a = i; break; }
      if (a < 0) {
        if (A.n < MAX_ANSWERS) a = A.n++;
        else { let old = 0; for (let i = 1; i < A.n; i++) if (A.t[i] > A.t[old]) old = i; a = old; }
      }
      // tipped AWAY from the blow: the push is into the piece, −normal in
      // sim, and the axis is up × that push in world (sim y is world −z)
      let px = -nx;
      let pz = ny;
      if (px === 0 && pz === 0) { const t = Math.random() * Math.PI * 2; px = Math.cos(t); pz = Math.sin(t); }
      const m = Math.sqrt(px * px + pz * pz) || 1;
      // a piece struck while it still rings keeps the harder of the two
      const ringing = A.piece[a] === k && a < A.n ? A.amp[a] * Math.exp(-R.shake.decay * A.t[a]) : 0;
      A.piece[a] = k;
      A.t[a] = 0;
      A.amp[a] = Math.max(ringing, 0.35 + 0.65 * force);
      A.ax[a] = pz / m;
      A.az[a] = -px / m;
    }
    // THE THROW, every blow, at most a few a second from one piece
    const T = R.throws;
    if (T && time - threwAt[k] > 0.08 && force >= (T.hard ?? 0)) {
      threwAt[k] = time;
      const row = CONFIG.vfx.debris[T.row];
      const g = P.glow[k];
      // a lamp's sparks come off its head; anything else off where it was struck
      const fx = g >= 0 && R.on === 'wall' ? D.gx[g] : x;
      const fy = g >= 0 && R.on === 'wall' ? D.gy[g] : y;
      const fh = g >= 0 && R.on === 'wall' ? D.gh[g] : P.h[k] + T.h;
      const n = Math.max(1, Math.round(T.n * (0.6 + 0.6 * force)));
      for (let i = 0; i < n; i++) host.weather.puff(row, host.wx(fx), fh, host.wz(fy));
    }
    // THE BLINK: two on a blow
    if (R.blink) chirpUntil[k] = Math.max(chirpUntil[k], time + R.blink.chirp);
    // THE PULSE: a ring of light on the floor where it was struck
    if (R.pulse) {
      const i = U.n < MAX_PULSES ? U.n++ : 0;
      U.x[i] = x; U.y[i] = y; U.t[i] = 0; U.piece[i] = k;
    }
    // …and what has to rest between answers
    if (time < restUntil[k]) return;
    restUntil[k] = time + R.rest;
    if (R.light && P.glow[k] >= 0) light(P.glow[k], R.light);
    if (R.light === 'race') race(P.x[k], P.y[k]);
    if (R.rustle) { rustleUntil[k] = time + 1.4; rustleK[k] = R.rustle; }
    if (R.flush?.rats) host.life.flushRats(P.x[k], P.y[k], R.flush.rats);
    if (R.flush?.crows) host.life.flushCrows(P.x[k], P.y[k], P.h[k] + 3.2, R.flush.crows);
    if (R.say) say(R.say, P.glow[k] >= 0 ? D.gx[P.glow[k]] : P.x[k], P.glow[k] >= 0 ? D.gy[P.glow[k]] : P.y[k]);
    if (R.light === 'flare' && P.glow[k] >= 0) flare(P.glow[k]);
  }

  const STUTTER = 1;
  const FLARE = 2;
  const RACE = 3;
  function light(g: number, mode: PropReact['light']): void {
    lightMode[g] = mode === 'stutter' ? STUTTER : mode === 'flare' ? FLARE : RACE;
    lightAt[g] = time;
    lightUntil[g] = time + (mode === 'stutter' ? 0.8 : mode === 'flare' ? 0.9 : 1.6);
  }
  /** every warning lamp within reach of a struck barrier races */
  function race(x: number, y: number): void {
    for (let g = 0; g < D.gn; g++) {
      if (D.gcolor[g] !== WARN) continue;
      const dx = D.gx[g] - x;
      const dy = D.gy[g] - y;
      if (dx * dx + dy * dy < 25) light(g, 'race');
    }
  }
  /** a torchère gutters and flares: the fire's own rows, a burst of them */
  function flare(g: number): void {
    const V = CONFIG.vfx.fire;
    const x = host.wx(D.gx[g]);
    const z = host.wz(D.gy[g]);
    for (let i = 0; i < V.flare.licks; i++) host.weather.puff(V.lick, x, D.gh[g], z);
    for (let i = 0; i < V.flare.sparks; i++) host.weather.puff(V.spark, x, D.gh[g] + 0.1, z);
  }

  function consume(sim: ReactSim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        case 'hazard': {
          const k = pieceOfHazard(e.value, e.x, e.y);
          if (k < 0) break;
          const b = sim.balls[e.id];
          const force = b ? clamp(Math.sqrt(b.vx * b.vx + b.vy * b.vy) / CONFIG.balls[sim.ballKind].cap, 0, 1) : 0.6;
          answer(k, e.x, e.y, e.nx, e.ny, force);
          host.life.startle(e.x, e.y, CONFIG.set.life.crows.startle);
          break;
        }
        case 'wall': {
          // only a SIDE wall has a line beside it; the ceiling is the
          // horde's door
          if (Math.abs(e.nx) < 0.5) break;
          const b = sim.balls[e.id];
          const force = b ? clamp(Math.sqrt(b.vx * b.vx + b.vy * b.vy) / CONFIG.balls[sim.ballKind].cap, 0, 1) : 0.6;
          const k = lineAt(e.x, e.y);
          if (k >= 0 && reactOf(k)?.on === 'hit') answer(k, e.x, e.y, e.nx, e.ny, force);
          // …and what stands beside the blow answers the wall
          for (let j = 0; j < P.n; j++) {
            const R = reactOf(j);
            if (!R || R.on !== 'wall') continue;
            const dx = P.x[j] - e.x;
            const dy = P.y[j] - e.y;
            const reach = R.reach ?? 1.5;
            if (dx * dx + dy * dy < reach * reach) answer(j, e.x, e.y, 0, 0, force);
          }
          host.life.startle(e.x, e.y, CONFIG.set.life.crows.startle);
          break;
        }
        case 'alarm': {
          // THE WRECK WAILS (the sim's): its lights blink for as long
          let best = -1;
          let bestD = 9;
          for (let k = 0; k < P.n; k++) {
            if (P.hz[k] < 0 || !reactOf(k)?.blink) continue;
            const dx = P.x[k] - e.x;
            const dy = P.y[k] - e.y;
            const d = dx * dx + dy * dy;
            if (d < bestD) { bestD = d; best = k; }
          }
          if (best >= 0) alarmUntil[best] = time + e.value / CONFIG.sim.hz;
          host.life.startle(e.x, e.y, 8);
          break;
        }
        case 'blast':
          host.life.startle(e.x, e.y, 7);
          break;
        default:
          break;
      }
    }
  }

  /** a piece's boxes posed by a spring: tipped `angle` about the world
   *  axis (ax, 0, az) through its foot, and lifted `lift` */
  function pose(k: number, angle: number, ax: number, az: number, lift: number): void {
    axis[0] = ax; axis[1] = 0; axis[2] = az;
    qAxisAngleTo(qs, axis, angle);
    const px = host.wx(P.x[k]);
    const py = P.h[k];
    const pz = host.wz(P.y[k]);
    for (let i = P.from[k]; i < P.to[k]; i++) {
      const s = slot[i];
      if (s === NO_SLOT || D.flap[i]) continue;
      // the rest pose, turned about the foot
      qRotate(qs, host.wx(D.x[i]) - px, D.h[i] - py, host.wz(D.y[i]) - pz, v);
      q[0] = D.qx[i]; q[1] = D.qy[i]; q[2] = D.qz[i]; q[3] = D.qw[i];
      qMulTo(qr, qs, q);
      M.compose(px + v[0], py + v[1] + lift, pz + v[2], qr, D.sx[i], D.sy[i], D.sz[i]);
      if (s >= 0) { host.boxes.setMatrixAt(s, M.m); host.markBox(s); }
      else { host.lit.setMatrixAt(-1 - s, M.m); host.markLit(-1 - s); }
    }
  }

  function update(dt: number, glows: Glows): void {
    time += dt;
    // a ball passing the pieces that answer one
    for (let k = 0; k < P.n; k++) {
      const R = reactOf(k);
      if (!R || R.on !== 'near' || time < restUntil[k]) continue;
      const reach = R.reach ?? 1.5;
      for (let i = 0; i < glows.n; i++) {
        const dx = glows.x[i] - P.x[k];
        const dy = glows.y[i] - P.y[k];
        if (dx * dx + dy * dy < reach * reach) { answer(k, glows.x[i], glows.y[i], 0, 0, 0.6); break; }
      }
    }
    // THE SPRINGS
    for (let a = A.n - 1; a >= 0; a--) {
      A.t[a] += dt;
      const k = A.piece[a];
      const S = reactOf(k)?.shake;
      const env = S ? A.amp[a] * Math.exp(-S.decay * A.t[a]) : 0;
      if (!S || env < 0.01) {
        // rung down: back to rest exactly, and the slot freed
        pose(k, 0, 1, 0, 0);
        A.n--;
        A.piece[a] = A.piece[A.n]; A.t[a] = A.t[A.n]; A.amp[a] = A.amp[A.n]; A.ax[a] = A.ax[A.n]; A.az[a] = A.az[A.n];
        continue;
      }
      const sw = Math.sin(Math.PI * 2 * S.hz * A.t[a]) * env;
      pose(k, S.tip * sw, A.ax[a], A.az[a], S.hop * Math.max(0, sw));
    }
    // THE LIGHTS: every glow at its own level unless something is doing
    // something to it
    host.glowMul.fill(1, 0, D.gn);
    for (let g = 0; g < D.gn; g++) {
      if (time >= lightUntil[g]) continue;
      const t = time - lightAt[g];
      const mode = lightMode[g];
      host.glowMul[g] = mode === STUTTER
        ? (Math.sin(t * 57) + Math.sin(t * 91 + 1.3) > 0.2 ? 1.25 : 0.12)
        : mode === FLARE ? 1 + 1.4 * Math.exp(-4 * t)
          : (Math.floor(t * 7) & 1) === 0 ? 1.7 : 0.1;
    }
    // THE RUSTLE: a crown's sway kicked, dying away
    let rustled = false;
    for (let k = 0; k < P.n; k++) {
      if (rustleUntil[k] < 0) continue;
      const u = 1 - (rustleUntil[k] - time) / 1.4;
      const done = u >= 1;
      const boost = done ? 1 : 1 + rustleK[k] * (1 - u) * (1 - u);
      for (let i = P.from[k]; i < P.to[k]; i++) {
        const s = slot[i];
        if (s < 0 || s === NO_SLOT || D.leafK[i] === 0) continue;
        host.leaf[s * 3 + 2] = D.leafAmp[i] * boost;
      }
      if (done) rustleUntil[k] = -1;
      rustled = true;
    }
    if (rustled) host.markLeaf();
    // THE BLINKS: the indicators' lenses
    host.lensAdd.fill(0);
    for (let k = 0; k < P.n; k++) {
      const on = blinking(k);
      if (on <= 0) continue;
      col.setHex(0xffb03c).multiplyScalar(3.2 * on);
      for (let i = P.from[k]; i < P.to[k]; i++) {
        const s = slot[i];
        if (s >= 0 || s === NO_SLOT || D.color[i] !== INDICATOR) continue;
        const n = -1 - s;
        host.lensAdd[n * 3] = col.r;
        host.lensAdd[n * 3 + 1] = col.g;
        host.lensAdd[n * 3 + 2] = col.b;
      }
    }
    // THE PULSES age
    for (let i = U.n - 1; i >= 0; i--) {
      U.t[i] += dt;
      const R = reactOf(U.piece[i])?.pulse;
      if (!R || U.t[i] >= R.seconds) {
        U.n--;
        U.x[i] = U.x[U.n]; U.y[i] = U.y[U.n]; U.t[i] = U.t[U.n]; U.piece[i] = U.piece[U.n];
      }
    }
  }

  /** how lit a piece's indicators are now, 0..1: a square blink at the
   *  row's rate while it wails or chirps */
  function blinking(k: number): number {
    const R = reactOf(k)?.blink;
    if (!R) return 0;
    const wail = time < alarmUntil[k];
    if (!wail && time >= chirpUntil[k]) return 0;
    return (time * R.hz) % 1 < 0.55 ? 1 : 0;
  }

  function lights(): void {
    // the indicators' light on the road: amber under each corner, and the
    // headlights' white thrown ahead while the alarm wails
    for (let k = 0; k < P.n; k++) {
      const on = blinking(k);
      if (on <= 0) continue;
      const R = reactOf(k)!.blink!;
      const c = Math.cos(P.yaw[k]);
      const sn = Math.sin(P.yaw[k]);
      // prop space (x across, z toward the camera = sim −y), yawed
      for (const [cx, cz] of R.corners) {
        const x = P.x[k] + cx * c + cz * sn;
        const y = P.y[k] - (-cx * sn + cz * c);
        groundPool(host.wx(x), host.wz(y), 0.75, 0xffa03a, 0.55, 4);
      }
      if (R.head && time < alarmUntil[k]) {
        const [hx, hz] = R.head;
        const x = P.x[k] + hx * c + hz * sn;
        const y = P.y[k] - (-hx * sn + hz * c);
        groundPool(host.wx(x), host.wz(y), 1.9, 0xe8ecff, 0.45, 4);
      }
    }
    // a flaring torchère lights the floor a moment
    for (let g = 0; g < D.gn; g++) {
      if (time >= lightUntil[g] || lightMode[g] !== FLARE) continue;
      const t = time - lightAt[g];
      groundPool(host.wx(D.gpx[g]), host.wz(D.gpy[g]), 2.2, D.gcolor[g], 0.5 * Math.exp(-4 * t), 4);
    }
    // the marble's ring: growing as it fades
    for (let i = 0; i < U.n; i++) {
      const R = reactOf(U.piece[i])?.pulse;
      if (!R) continue;
      const u = U.t[i] / R.seconds;
      groundPool(host.wx(U.x[i]), host.wz(U.y[i]), R.radius * (0.35 + 0.65 * u), R.color, R.gain * (1 - u) * (1 - u), 4);
    }
  }

  return {
    show,
    consume,
    update,
    lights,
    hazardProp(i) {
      const k = hazardPiece[i] ?? -1;
      return k >= 0 ? P.kind[k] : null;
    },
    wallAt(x, y) {
      const k = lineAt(x, y);
      return k >= 0 ? P.kind[k] : null;
    },
  };
}

/** a matrix composed from a position, a quaternion and a scale, into one
 *  scratch — three's own `compose` wants a Vector3 and a Quaternion, and a
 *  spring writes thirty boxes a frame */
const M = {
  m: new Matrix4(),
  compose(x: number, y: number, z: number, qq: Quat, sx: number, sy: number, sz: number): void {
    const e = M.m.elements;
    const [qx, qy, qz, qw] = qq;
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2;
    const yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    e[0] = (1 - (yy + zz)) * sx; e[1] = (xy + wz) * sx; e[2] = (xz - wy) * sx; e[3] = 0;
    e[4] = (xy - wz) * sy; e[5] = (1 - (xx + zz)) * sy; e[6] = (yz + wx) * sy; e[7] = 0;
    e[8] = (xz + wy) * sz; e[9] = (yz - wx) * sz; e[10] = (1 - (xx + yy)) * sz; e[11] = 0;
    e[12] = x; e[13] = y; e[14] = z; e[15] = 1;
  },
};
