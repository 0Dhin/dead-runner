// THE SOUND ENGINE: one AudioContext, its buses and its room, and the four
// things that play through them — the sim's events (`plan.ts` decides,
// this realizes), each ball's wake, the bearer's feet, and the place's air
// (`beds.ts`). Presentation, like `render/`: it reads the sim and never
// writes back, never imports three, and rolls its variation off
// `Math.random` the way `fx.ts`'s debris does. Every number is
// `CONFIG.audio`'s.
//
// THE GRAPH. Three buses — effects, air, shell — into a master, into a
// limiter, into the speaker; the effects bus through a soft clip first, for
// weight. One convolver is the ROOM, fed by a send every voice puts a share
// into; its impulse response is `bake.ts`'s for the place, swapped when the
// place changes. A DUCK before the air and before the wakes is how the
// world steps back for a breach, a life, a blast.
//
// A VOICE IS BUDGETED the way the floor is (`render.corpseKeep`): a row may
// have `voices` of itself at once and the oldest is stolen; the whole thing
// has a cap by tier, and past it the lowest priority goes — a wall tap
// never costs a kill. Stealing is a 10 ms fade, never a cut.
//
// THE UNLOCK. A context may only start inside a gesture, so the first tap,
// click or key anywhere on the page builds the graph and resumes it, and
// the listeners come off once it runs. iOS also INTERRUPTS a running
// context (a call, the mute switch) and hands it back suspended, so a
// state change that was not this module's own re-arms them. Nothing here
// is proved by a still: the unlock, the pause and the air under the
// screens are `scripts/smoke.mjs`'s.

import {
  CONFIG, type AudioBus, type BallKind, type FinaleCue, type Key, type SceneKind, type SoundKey, type SurvivorKind, type UiKey,
} from '../config.ts';
import { AMBIENCE, BALL_VOICES, FINALE, MIX, MUSIC, ROOMS, SOUNDS, STEPS, UI } from '../config/audio.ts';
import { keyFor } from './key.ts';
import { PLACES, SOUND_KEYS, UI_KEYS } from '../config/rows.ts';
import { clamp } from '../math.ts';
import type { Sim } from '../sim/sim.ts';
import { impulse, noise, softClip, wobble } from './bake.ts';
import { createBed, type Bed } from './beds.ts';
import { createPlanner, layersOf, type Cue, type Planner, type Surfaces } from './plan.ts';
import { glide, playLayers, type Played, type SynthEnv } from './synth.ts';
import { createWake, type Wake } from './wake.ts';
import { createMusic, TRACKS, type MusicPlayer } from './music.ts';
import { createFinale, type Finale } from './finale.ts';

export type AudioTier = keyof typeof MIX.tiers;

export interface AudioWorld {
  /** how far on the lamps are, 0..1 */
  lamps: number;
  gust: number;
  /** how present the street is: 1 on a board, `mix.menus` under a screen
   *  over it, 0 where it is not seen at all (the title) */
  air: number;
  /** the board is ticking */
  live: boolean;
  survivor: SurvivorKind;
  /** the music plays under a live board too (`Settings.musicInPlay`) */
  musicInPlay: boolean;
}

export interface AudioStats {
  state: string;
  unlocked: boolean;
  voices: number;
  wakes: number;
  bed: boolean;
  /** the master the air is being steered at — `mix.air` on the road, a
   *  trace under a screen, 0 under the title. The air standing down
   *  between boards is a real-time claim, so `scripts/smoke.mjs` reads it. */
  air: number;
  levels: Record<AudioBus, number>;
  music: string | null;
  musicPlaying: boolean;
  tracks: number;
  scene: SceneKind | null;
  key: { root: number; scale: number[] } | null;
  /** what the place's score has played (`audio/score.ts`) */
  score: { cues: number; bars: number };
}

export interface Audio {
  /** the frame's start: the step offset goes back to zero */
  frame(): void;
  /** once per sim step, after it: this step's events, scheduled in order */
  consume(sim: Sim): void;
  /** once per frame: the wakes, the feet, the air */
  update(sim: Sim, dt: number, w: AudioWorld): void;
  /** `pitch` in semitones, `degree` a step of the lane's keyboard — the tally's climb */
  ui(key: UiKey, pitch?: number, degree?: number): void;
  place(scene: SceneKind): void;
  /** a fresh board: the wakes go, the planner forgets */
  reset(): void;
  /** each bus's gain — the settings' levels resolved through `mix.levels` */
  setLevels(levels: Record<AudioBus, number>): void;
  /** the track playing, by name */
  music(): string | null;
  /** on to the next track */
  skip(): void;
  /** the page is hidden — nothing plays, nothing is scheduled */
  hidden(on: boolean): void;
  stats(): AudioStats;
  /** the dev key: step through every row and play it centred; the name */
  audition(dir: number): string;
  /** what the board is in, for anything the app plays itself */
  key(): Key | null;
  /** WHAT THE BALL STRUCK (2026-09-22): the set's answer, handed in once
   *  by the app — a wall's piece and a hazard's prop, for their materials */
  surfaces(s: Surfaces): void;
  /** the SET says a row at (x, y) in the lane — a lamp's crackle, a crow */
  say(key: SoundKey, x: number, y: number): void;
  /** THE ENDINGS (`audio/finale.ts`): a cue of a board's end — `begin`
   *  steps the air back for `n` seconds; the rest are the ceremony's */
  finale(cue: FinaleCue, n?: number): void;
}

interface Graph {
  ctx: AudioContext;
  env: SynthEnv;
  master: GainNode;
  buses: Record<AudioBus, GainNode>;
  wakeBus: GainNode;
  duckAir: GainNode;
  duckWake: GainNode;
  duckMusic: GainNode;
  /** the music's own gain under the level: `mix.music.gain`, and the
   *  road's share of it — the duck is a node of its own so the two never
   *  fight over one param */
  musicIn: GainNode;
  reverbIn: GainNode;
  convolver: ConvolverNode;
  music: MusicPlayer;
  /** the endings, into the shell's bus and the room */
  finale: Finale;
}

interface Active {
  name: string;
  priority: number;
  until: number;
  out: GainNode;
  played: Played;
}

interface BallWake { kind: BallKind; wake: Wake }

const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const;
const SP = MIX.spatial;
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

export function createAudio(tier: AudioTier): Audio {
  const supported = typeof AudioContext !== 'undefined';
  let graph: Graph | null = null;
  let levels: Record<AudioBus, number> = { sfx: 1, ambience: 1, ui: 1, music: 1 };
  let scene: SceneKind | null = null;
  let bed: Bed | null = null;
  let isHidden = false;
  let armed = false;
  let unlocked = false;
  let stepOffset = 0;
  const planner: Planner = createPlanner(Math.random);
  const active: Active[] = [];
  const wakes: (BallWake | null)[] = [];
  /** when each ball slot last struck something, on the context's clock —
   *  what a wake's flourish counts from */
  const kickAt = new Float64Array(CONFIG.ball.maxBalls).fill(-Infinity);
  const rooms = new Map<SceneKind, AudioBuffer>();
  let walked = 0;
  let lastX = NaN;
  let auditionAt = -1;
  let airAt = 0;
  /** what the board is in (`audio/key.ts`): the place's root, the hour's scale */
  let key: Key | null = null;
  let surfaces: Surfaces | null = null;

  // ── the graph ──────────────────────────────────────────────────────────

  function build(): Graph {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const rate = ctx.sampleRate;
    const seconds = 2.5;
    const n = Math.round(rate * seconds);
    const buf = (color: 'white' | 'pink' | 'brown', seed: number): AudioBuffer => {
      const b = ctx.createBuffer(1, n, rate);
      b.copyToChannel(noise(color, n, seed), 0);
      return b;
    };
    const slow = ctx.createBuffer(1, n, rate);
    slow.copyToChannel(wobble(n, MIX.wobbleHz, rate, 14), 0);
    const env: SynthEnv = { ctx, noise: { white: buf('white', 11), pink: buf('pink', 12), brown: buf('brown', 13) }, slow, rng: Math.random };
    const master = ctx.createGain();
    master.gain.value = MIX.master;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = MIX.limiter.threshold;
    limiter.knee.value = MIX.limiter.knee;
    limiter.ratio.value = MIX.limiter.ratio;
    limiter.attack.value = MIX.limiter.attack;
    limiter.release.value = MIX.limiter.release;
    master.connect(limiter).connect(ctx.destination);
    const bus = (): GainNode => { const g = ctx.createGain(); g.gain.value = 1; return g; };
    const buses: Record<AudioBus, GainNode> = { sfx: bus(), ambience: bus(), ui: bus(), music: bus() };
    const sat = ctx.createWaveShaper();
    sat.curve = softClip(MIX.saturate);
    sat.oversample = '2x';
    buses.sfx.connect(sat).connect(master);
    const duckAir = bus();
    buses.ambience.connect(duckAir).connect(master);
    buses.ui.connect(master);
    // the music: its own bus, ducked, into the master — through the limiter
    // with everything else, so a loud track cannot ride over a breach
    const duckMusic = bus();
    const musicIn = bus();
    musicIn.gain.value = MIX.music.gain;
    musicIn.connect(buses.music).connect(duckMusic).connect(master);
    const music = createMusic(ctx, musicIn);
    const wakeBus = bus();
    const duckWake = bus();
    wakeBus.connect(duckWake).connect(buses.sfx);
    const reverbIn = bus();
    const convolver = ctx.createConvolver();
    convolver.normalize = false;
    const wet = bus();
    wet.gain.value = 0;
    reverbIn.connect(convolver).connect(wet).connect(master);
    const finOut = bus();
    finOut.gain.value = FINALE.gain;
    finOut.connect(buses.ui);
    const finSend = bus();
    finSend.gain.value = FINALE.send;
    finOut.connect(finSend).connect(reverbIn);
    const g: Graph = { ctx, env, master, buses, wakeBus, duckAir, duckWake, duckMusic, musicIn, reverbIn, convolver, music, finale: createFinale(env, finOut) };
    applyLevel(g, 0);
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running') { unlocked = true; disarm(); if (scene && !bed) dress(g, scene, wet); }
      else if (!isHidden && anyOn()) arm();
    });
    // the room's return is the only thing built after the scene is known
    roomReturn = wet;
    return g;
  }
  let roomReturn: GainNode | null = null;

  /** a place's ROOM, baked once and kept: the impulse its reverb is */
  function room(g: Graph, s: SceneKind): AudioBuffer {
    let ir = rooms.get(s);
    if (!ir) {
      const r = ROOMS[s];
      const seconds = Math.min(r.tail.seconds + r.early.span, MIX.tiers[tier].ir);
      const [L, R] = impulse(r, seconds, g.ctx.sampleRate, 7);
      ir = g.ctx.createBuffer(2, L.length, g.ctx.sampleRate);
      ir.copyToChannel(L, 0);
      ir.copyToChannel(R, 1);
      rooms.set(s, ir);
    }
    return ir;
  }

  function dress(g: Graph, s: SceneKind, wet: GainNode): void {
    const now = g.ctx.currentTime;
    bed?.stop(now);
    bed = createBed(g.env, AMBIENCE[s], g.buses.ambience, g.reverbIn);
    g.convolver.buffer = room(g, s);
    glide(wet.gain, ROOMS[s].wet, now, 0.2);
  }

  const anyOn = (): boolean => Object.values(levels).some((v) => v > 0);
  function applyLevel(g: Graph, tau: number): void {
    for (const b of Object.keys(g.buses) as AudioBus[]) {
      if (tau === 0) g.buses[b].gain.value = levels[b];
      else glide(g.buses[b].gain, levels[b], g.ctx.currentTime, tau);
    }
  }

  // ── the unlock ─────────────────────────────────────────────────────────

  function unlock(): void {
    if (!supported) return;
    graph ??= build();
    // inside the gesture: the decks are blessed here or never
    graph.music.bless();
    if (!isHidden && anyOn() && graph.ctx.state !== 'running') void graph.ctx.resume().catch(() => { /* not yet */ });
  }
  function arm(): void {
    if (armed || !supported) return;
    armed = true;
    for (const ev of GESTURES) window.addEventListener(ev, unlock, { capture: true, passive: true });
  }
  function disarm(): void {
    if (!armed) return;
    armed = false;
    for (const ev of GESTURES) window.removeEventListener(ev, unlock, { capture: true });
  }
  /** the context runs iff the page is seen and sound is on */
  function settle(): void {
    if (!graph) return;
    const want = !isHidden && anyOn();
    if (!want && graph.ctx.state === 'running') void graph.ctx.suspend().catch(() => {});
    else if (want && graph.ctx.state !== 'running') { void graph.ctx.resume().catch(() => {}); arm(); }
  }
  arm();
  // THE GRAPH IS BUILT WHILE NOTHING IS HAPPENING (2026-09-22). It was built
  // inside the first gesture — the three noises, the slow wobble, the
  // context, the buses — and a place's room the moment the context ran:
  // hundreds of milliseconds of baking on the frame the player pressed Play,
  // measured on a throttled CPU as a single long task. An AudioContext may
  // be MADE without a gesture; it only starts suspended, and resuming it is
  // all the gesture has to do (`unlock`, which still blesses the music decks
  // inside it, where iOS insists). So the build and every place's room are
  // baked in idle time at boot, one piece per idle slot.
  const idle = (fn: () => void): void => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 2000 });
    else setTimeout(fn, 250);
  };
  if (supported) {
    idle(() => {
      graph ??= build();
      for (const s of PLACES) idle(() => { if (graph) room(graph, s); });
    });
  }

  // ── the voices ─────────────────────────────────────────────────────────

  function prune(now: number): void {
    for (let i = active.length - 1; i >= 0; i--) {
      if (active[i].until < now) { active[i].out.disconnect(); active.splice(i, 1); }
    }
  }
  function steal(i: number, now: number): void {
    const a = active[i];
    a.out.gain.cancelScheduledValues(now);
    a.out.gain.setTargetAtTime(0, now, 0.01);
    a.played.stop(now + 0.06);
    active.splice(i, 1);
  }

  function play(g: Graph, cue: Cue, t: number, bus: GainNode): void {
    const now = g.ctx.currentTime;
    prune(now);
    let same = 0;
    let oldest = -1;
    let lowest = -1;
    for (let i = 0; i < active.length; i++) {
      const a = active[i];
      if (a.name === cue.name) { same++; if (oldest < 0 || a.until < active[oldest].until) oldest = i; }
      if (lowest < 0 || a.priority < active[lowest].priority) lowest = i;
    }
    if (same >= cue.def.voices && oldest >= 0) { steal(oldest, now); if (lowest === oldest) lowest = -1; }
    if (active.length >= MIX.tiers[tier].voices) {
      if (lowest >= 0 && active[lowest].priority < cue.def.priority) steal(lowest, now);
      else return;
    }
    const ctx = g.ctx;
    const out = ctx.createGain();
    out.gain.value = cue.gain * (cue.def.spatial ? lerp(1, SP.farGain, cue.depth) : 1);
    let node: AudioNode = out;
    // one lowpass for both what darkens a sound: distance up the lane, and
    // a SOFT hit (`mix.contact`, the cue's `bright`) — the darker of the two
    let cut = cue.bright ?? Infinity;
    if (cue.def.spatial) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = cue.pan;
      node = node.connect(pan);
      if (cue.depth > 0.05) cut = Math.min(cut, lerp(SP.nearCut, SP.farCut, cue.depth));
    }
    if (Number.isFinite(cut)) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = cut;
      node = node.connect(lp);
    }
    node.connect(bus);
    const send = clamp(cue.def.send * (cue.def.spatial ? lerp(SP.nearSend, SP.farSend, cue.depth) / SP.nearSend : 1), 0, 1);
    if (send > 0) {
      const sg = ctx.createGain();
      sg.gain.value = send;
      out.connect(sg).connect(g.reverbIn);
    }
    const played = playLayers(g.env, cue.layers, t, out, { pitch: cue.pitch, decay: cue.decay, gain: 1, tune: cue.tune, degree: cue.degree, key: cue.key, ...(cue.vary ? { vary: cue.vary } : {}) });
    active.push({ name: cue.name, priority: cue.def.priority, until: played.until + 0.1, out, played });
    if (cue.duck) duck(g, t);
  }

  /** THE AIR STEPS BACK for an ending: the player's music and the street's
   *  air held down for `seconds`, then let go */
  function hush(g: Graph, t: number, seconds: number): void {
    const H = FINALE.hush;
    for (const [node, to] of [[g.duckMusic, H.music], [g.duckAir, H.air]] as const) {
      node.gain.cancelScheduledValues(t);
      node.gain.setTargetAtTime(to, t, 0.12);
      node.gain.setTargetAtTime(1, t + Math.max(0.5, seconds), H.release / 3);
    }
  }

  function duck(g: Graph, t: number): void {
    const D = MIX.duck;
    for (const [node, amount] of [[g.duckAir, D.ambience], [g.duckWake, D.sfx], [g.duckMusic, D.music]] as const) {
      node.gain.cancelScheduledValues(t);
      node.gain.setTargetAtTime(1 - amount, t, D.attack);
      node.gain.setTargetAtTime(1, t + D.hold, D.release);
    }
  }

  // ── the wakes (`audio/wake.ts`) ────────────────────────────────────────

  function dropWake(i: number, now: number): void {
    wakes[i]?.wake.stop(now);
    wakes[i] = null;
  }

  /** A BALL STRUCK SOMETHING: its wake flourishes. A wall, the shield or a
   *  hazard says which ball; a body does not, so it is the ball nearest it */
  function kick(sim: Sim, t: number): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      switch (e.kind) {
        case 'wall': case 'paddle': case 'hazard': case 'launch':
          if (e.id >= 0 && e.id < kickAt.length) kickAt[e.id] = t;
          break;
        case 'hit': case 'kill': {
          let best = -1;
          let bestD = 4;
          for (let k = 0; k < sim.balls.length; k++) {
            const b = sim.balls[k];
            if (!b.alive || b.attached) continue;
            const d = (b.x - e.x) ** 2 + (b.y - e.y) ** 2;
            if (d < bestD) { bestD = d; best = k; }
          }
          if (best >= 0) kickAt[best] = t;
          break;
        }
        default: break;
      }
    }
  }

  function updateWakes(g: Graph, sim: Sim, live: boolean): void {
    const now = g.ctx.currentTime;
    const voice = BALL_VOICES[sim.ballKind];
    const cap = CONFIG.balls[sim.ballKind].cap;
    const WK = MIX.wake;
    // THE NEAREST THE SHIELD is the one heard in full; the rest behind it
    let near = -1;
    for (let i = 0; i < sim.balls.length; i++) {
      const b = sim.balls[i];
      if (b.alive && !b.attached && (near < 0 || b.y < sim.balls[near].y)) near = i;
    }
    // …and a long rally steps the wakes back for the notes to carry it
    const fatigue = lerp(1, WK.fatigue.floor, clamp(sim.streak / WK.fatigue.at, 0, 1));
    for (let i = 0; i < sim.balls.length; i++) {
      const b = sim.balls[i];
      const on = live && b.alive && !b.attached && voice.wake !== null;
      let w = wakes[i] ?? null;
      if (w && w.kind !== sim.ballKind) { dropWake(i, now); w = null; }
      if (!on) { w?.wake.rest(now); continue; }
      if (!w) { w = { kind: sim.ballKind, wake: createWake(g.env, voice.wake!, g.wakeBus, g.reverbIn, now, key) }; wakes[i] = w; }
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      const speed = v / cap;
      const pan = clamp(((b.x / CONFIG.arena.w) * 2 - 1) * SP.width, -1, 1);
      const depth = clamp((b.y - sim.paddle.y) / (CONFIG.arena.h - sim.paddle.y), 0, 1);
      // −1 straight at the shield, +1 straight away from it
      const heading = v > 1e-6 ? b.vy / v : 0;
      const mul = lerp(1, WK.far, depth)
        * (heading < 0 ? 1 - WK.approach * heading : 1 - WK.recede * heading)
        * (i === near ? 1 : WK.others)
        * fatigue;
      w.wake.update(speed, pan, depth, key, now, now - kickAt[i], mul);
    }
  }

  // ── the feet ───────────────────────────────────────────────────────────

  function updateFeet(g: Graph, sim: Sim, w: AudioWorld): void {
    const x = sim.paddle.x;
    if (!Number.isNaN(lastX) && w.live) walked += Math.abs(x - lastX);
    lastX = x;
    if (walked < MIX.stride) return;
    walked = 0;
    const key = STEPS[w.survivor];
    const def = SOUNDS[key];
    const force = clamp(Math.abs(sim.paddle.vx) / 24, 0.25, 1);
    const j = def.jitter;
    const r = Math.random;
    const cue: Cue = {
      name: key, def, layers: def.layers,
      gain: def.gain * (1 + (r() * 2 - 1) * j.gain) * (1 - def.velocity.gain + def.velocity.gain * force),
      pitch: (r() * 2 - 1) * j.pitch, decay: 1 + (r() * 2 - 1) * j.decay,
      pan: clamp(((x / CONFIG.arena.w) * 2 - 1) * SP.width, -1, 1), depth: 0, at: 0, duck: false, key: null, degree: 0, tune: 0,
    };
    play(g, cue, g.ctx.currentTime + MIX.lookahead, g.buses.sfx);
  }

  // ── the facade ─────────────────────────────────────────────────────────

  return guarded({
    frame() { stepOffset = 0; },
    consume(sim) {
      if (!graph || graph.ctx.state !== 'running') return;
      const t = graph.ctx.currentTime + MIX.lookahead + stepOffset;
      stepOffset += sim.dt;
      for (const cue of planner.consume(sim, t, key, surfaces)) play(graph, cue, t + cue.at, graph.buses[cue.def.bus]);
      kick(sim, t);
    },
    update(sim, _dt, w) {
      key = scene ? keyFor(scene, w.lamps) : null;
      if (!graph || graph.ctx.state !== 'running') return;
      updateWakes(graph, sim, w.live);
      updateFeet(graph, sim, w);
      // the music: wanted whenever its bus is up, unless the board is live
      // and the player keeps it for between boards; quieter on the road
      const musicOn = levels.music > 0 && (!w.live || w.musicInPlay);
      graph.music.update(musicOn, graph.ctx.currentTime);
      glide(graph.musicIn.gain, MIX.music.gain * (w.live ? MIX.music.inPlay : 1), graph.ctx.currentTime, 0.8);
      if (bed) {
        const coming = sim.remaining() - sim.aliveZombies();
        const queued = coming > 0 ? clamp(0.15 + coming / 40, 0, 1) : 0;
        airAt = w.air * MIX.air;
        bed.update({ lamps: w.lamps, queued, threat: sim.threat, gust: w.gust, crowd: sim.aliveZombies(), key, playing: w.live && !graph.music.playing() }, graph.ctx.currentTime, airAt);
      }
    },
    ui(key, pitch = 0, degree = 0) {
      if (!graph || graph.ctx.state !== 'running') return;
      const def = UI[key];
      const cue: Cue = { name: `ui:${key}`, def, layers: def.layers, gain: def.gain, pitch: 0, decay: 1, pan: 0, depth: 0, at: 0, duck: false, key: this.key(), degree, tune: pitch };
      play(graph, cue, graph.ctx.currentTime + MIX.lookahead, graph.buses.ui);
    },
    place(s) {
      // the same place again keeps its bed: rebuilding the air for the board
      // after a board on the same street was a few dozen milliseconds of
      // nodes on the tap that opens it, for the same sound
      if (s === scene && bed) return;
      scene = s;
      if (graph && roomReturn && graph.ctx.state === 'running') dress(graph, s, roomReturn);
      else bed = null;
    },
    reset() {
      planner.reset();
      walked = 0;
      lastX = NaN;
      kickAt.fill(-Infinity);
      if (!graph) return;
      const now = graph.ctx.currentTime;
      for (let i = 0; i < wakes.length; i++) dropWake(i, now);
    },
    setLevels(l) {
      const was = anyOn();
      levels = { ...l };
      if (graph) applyLevel(graph, 0.05);
      if (was !== anyOn()) settle();
    },
    music: () => graph?.music.now() ?? null,
    skip() { graph?.music.skip(); },
    hidden(on) {
      isHidden = on;
      graph?.music.suspend(on);
      settle();
    },
    key: () => key,
    surfaces(s) { surfaces = s; },
    finale(cue, n = 0) {
      if (!graph || graph.ctx.state !== 'running') return;
      const t = graph.ctx.currentTime + MIX.lookahead;
      if (cue === 'begin') hush(graph, t, n);
      // the morning is heard in MAJOR, whatever the sweep's lamps say yet
      const k = key ?? keyFor(scene ?? 'street', 1);
      graph.finale.play(cue, n, cue === 'dawn' ? { root: k.root, scale: MUSIC.dawn } : k, t);
    },
    say(name, x, y) {
      if (!graph || graph.ctx.state !== 'running') return;
      const t = graph.ctx.currentTime + MIX.lookahead;
      const cue = planner.say(name, x, y, t, key, CONFIG.paddle.y);
      if (cue) play(graph, cue, t, graph.buses[cue.def.bus]);
    },
    audition(dir) {
      const all = [...SOUND_KEYS, ...UI_KEYS];
      auditionAt = (auditionAt + dir + all.length) % all.length;
      const key = all[auditionAt];
      if (graph && graph.ctx.state === 'running') {
        const def = auditionAt < SOUND_KEYS.length ? SOUNDS[key as keyof typeof SOUNDS] : UI[key as keyof typeof UI];
        const cue: Cue = { name: `audition:${key}`, def, layers: layersOf(def, Math.random), gain: def.gain, pitch: 0, decay: 1, pan: 0, depth: 0, at: 0, duck: false, key: this.key(), degree: 0, tune: 0 };
        play(graph, cue, graph.ctx.currentTime + MIX.lookahead, graph.buses[def.bus]);
      }
      return key;
    },
    stats() {
      return {
        state: graph ? graph.ctx.state : supported ? 'none' : 'unsupported',
        unlocked, voices: active.length, wakes: wakes.filter((w) => w !== null).length,
        bed: bed !== null, air: airAt, levels: { ...levels }, music: graph?.music.now() ?? null, musicPlaying: graph?.music.playing() ?? false, tracks: TRACKS.length, scene,
        key: key ? { root: key.root, scale: key.scale.slice() } : null,
        score: bed ? { ...bed.score } : { cues: 0, bars: 0 },
      };
    },
  });
}

/**
 * A SOUND NEVER STOPS THE GAME (2026-09-22). A throw inside the engine — a
 * source started at a bad time, once — ran up through the frame loop and
 * put up the fatal screen mid-board. Every entry point of the facade is
 * wrapped: a failure is skipped, said once in the console, and the board
 * plays on in whatever sound is left. Presentation may fail; it may not
 * take the game with it.
 */
function guarded(a: Audio): Audio {
  let said = false;
  const out: Record<string, unknown> = {};
  for (const [name, v] of Object.entries(a)) {
    out[name] = typeof v !== 'function' ? v : (...args: unknown[]): unknown => {
      try {
        return (v as (...x: unknown[]) => unknown).apply(a, args);
      } catch (e) {
        if (!said) { said = true; console.warn(`[audio] ${name} failed and was skipped:`, e); }
        return undefined;
      }
    };
  }
  return out as unknown as Audio;
}

