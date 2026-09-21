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
  CONFIG, type AudioBus, type BallKind, type Key, type SceneKind, type SoundLevel, type SurvivorKind, type UiKey, type WakeDef,
} from '../config.ts';
import { AMBIENCE, BALL_VOICES, MIX, ROOMS, SOUNDS, STEPS, UI } from '../config/audio.ts';
import { keyFor } from './key.ts';
import { SOUND_KEYS, UI_KEYS } from '../config/rows.ts';
import { clamp } from '../math.ts';
import type { Sim } from '../sim/sim.ts';
import { impulse, noise, softClip } from './bake.ts';
import { createBed, type Bed } from './beds.ts';
import { createPlanner, type Cue, type Planner } from './plan.ts';
import { glide, playLayers, semitones, sustain, type Played, type SynthEnv } from './synth.ts';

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
}

export interface AudioStats {
  state: string;
  unlocked: boolean;
  voices: number;
  wakes: number;
  bed: boolean;
  level: SoundLevel;
  scene: SceneKind | null;
  key: { root: number; scale: number[] } | null;
}

export interface Audio {
  /** the frame's start: the step offset goes back to zero */
  frame(): void;
  /** once per sim step, after it: this step's events, scheduled in order */
  consume(sim: Sim): void;
  /** once per frame: the wakes, the feet, the air */
  update(sim: Sim, dt: number, w: AudioWorld): void;
  ui(key: UiKey, pitch?: number): void;
  place(scene: SceneKind): void;
  /** a fresh board: the wakes go, the planner forgets */
  reset(): void;
  setLevel(level: SoundLevel): void;
  /** the page is hidden — nothing plays, nothing is scheduled */
  hidden(on: boolean): void;
  stats(): AudioStats;
  /** the dev key: step through every row and play it centred; the name */
  audition(dir: number): string;
  /** what the board is in, for anything the app plays itself */
  key(): Key | null;
}

interface Graph {
  ctx: AudioContext;
  env: SynthEnv;
  master: GainNode;
  buses: Record<AudioBus, GainNode>;
  wakeBus: GainNode;
  duckAir: GainNode;
  duckWake: GainNode;
  reverbIn: GainNode;
  convolver: ConvolverNode;
}

interface Active {
  name: string;
  priority: number;
  until: number;
  out: GainNode;
  played: Played;
}

interface Wake {
  kind: BallKind;
  def: WakeDef;
  gain: GainNode;
  pan: StereoPannerNode;
  lp: BiquadFilterNode;
  tones: { osc: OscillatorNode; base: number }[];
  sources: AudioScheduledSourceNode[];
  mod: GainNode | null;
}

const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const;
const SP = MIX.spatial;
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

export function createAudio(tier: AudioTier): Audio {
  const supported = typeof AudioContext !== 'undefined';
  let graph: Graph | null = null;
  let level: SoundLevel = 'full';
  let scene: SceneKind | null = null;
  let bed: Bed | null = null;
  let isHidden = false;
  let armed = false;
  let unlocked = false;
  let stepOffset = 0;
  const planner: Planner = createPlanner(Math.random);
  const active: Active[] = [];
  const wakes: (Wake | null)[] = [];
  const rooms = new Map<SceneKind, AudioBuffer>();
  let walked = 0;
  let lastX = NaN;
  let auditionAt = -1;
  /** what the board is in (`audio/key.ts`): the place's root, the hour's scale */
  let key: Key | null = null;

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
    const env: SynthEnv = { ctx, noise: { white: buf('white', 11), pink: buf('pink', 12), brown: buf('brown', 13) }, rng: Math.random };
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
    const buses: Record<AudioBus, GainNode> = { sfx: bus(), ambience: bus(), ui: bus() };
    const sat = ctx.createWaveShaper();
    sat.curve = softClip(MIX.saturate);
    sat.oversample = '2x';
    buses.sfx.connect(sat).connect(master);
    const duckAir = bus();
    buses.ambience.connect(duckAir).connect(master);
    buses.ui.connect(master);
    const wakeBus = bus();
    const duckWake = bus();
    wakeBus.connect(duckWake).connect(buses.sfx);
    const reverbIn = bus();
    const convolver = ctx.createConvolver();
    convolver.normalize = false;
    const wet = bus();
    wet.gain.value = 0;
    reverbIn.connect(convolver).connect(wet).connect(master);
    const g: Graph = { ctx, env, master, buses, wakeBus, duckAir, duckWake, reverbIn, convolver };
    applyLevel(g, 0);
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running') { unlocked = true; disarm(); if (scene && !bed) dress(g, scene, wet); }
      else if (!isHidden && level !== 'off') arm();
    });
    // the room's return is the only thing built after the scene is known
    roomReturn = wet;
    return g;
  }
  let roomReturn: GainNode | null = null;

  function dress(g: Graph, s: SceneKind, wet: GainNode): void {
    const now = g.ctx.currentTime;
    bed?.stop(now);
    bed = createBed(g.env, AMBIENCE[s], g.buses.ambience, g.reverbIn);
    let ir = rooms.get(s);
    if (!ir) {
      const room = ROOMS[s];
      const seconds = Math.min(room.tail.seconds + room.early.span, MIX.tiers[tier].ir);
      const [L, R] = impulse(room, seconds, g.ctx.sampleRate, 7);
      ir = g.ctx.createBuffer(2, L.length, g.ctx.sampleRate);
      ir.copyToChannel(L, 0);
      ir.copyToChannel(R, 1);
      rooms.set(s, ir);
    }
    g.convolver.buffer = ir;
    glide(wet.gain, ROOMS[s].wet, now, 0.2);
  }

  function applyLevel(g: Graph, tau: number): void {
    const L = MIX.levels[level];
    for (const b of Object.keys(g.buses) as AudioBus[]) {
      if (tau === 0) g.buses[b].gain.value = L[b];
      else glide(g.buses[b].gain, L[b], g.ctx.currentTime, tau);
    }
  }

  // ── the unlock ─────────────────────────────────────────────────────────

  function unlock(): void {
    if (!supported) return;
    graph ??= build();
    if (!isHidden && level !== 'off' && graph.ctx.state !== 'running') void graph.ctx.resume().catch(() => { /* not yet */ });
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
    const want = !isHidden && level !== 'off';
    if (!want && graph.ctx.state === 'running') void graph.ctx.suspend().catch(() => {});
    else if (want && graph.ctx.state !== 'running') { void graph.ctx.resume().catch(() => {}); arm(); }
  }
  arm();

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
    if (cue.def.spatial) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = cue.pan;
      node = node.connect(pan);
      if (cue.depth > 0.05) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = lerp(SP.nearCut, SP.farCut, cue.depth);
        node = node.connect(lp);
      }
    }
    node.connect(bus);
    const send = clamp(cue.def.send * (cue.def.spatial ? lerp(SP.nearSend, SP.farSend, cue.depth) / SP.nearSend : 1), 0, 1);
    if (send > 0) {
      const sg = ctx.createGain();
      sg.gain.value = send;
      out.connect(sg).connect(g.reverbIn);
    }
    const played = playLayers(g.env, cue.layers, t, out, { pitch: cue.pitch, decay: cue.decay, gain: 1, tune: cue.tune, degree: cue.degree, key: cue.key });
    active.push({ name: cue.name, priority: cue.def.priority, until: played.until + 0.1, out, played });
    if (cue.duck) duck(g, t);
  }

  function duck(g: Graph, t: number): void {
    const D = MIX.duck;
    for (const [node, amount] of [[g.duckAir, D.ambience], [g.duckWake, D.sfx]] as const) {
      node.gain.cancelScheduledValues(t);
      node.gain.setTargetAtTime(1 - amount, t, D.attack);
      node.gain.setTargetAtTime(1, t + D.hold, D.release);
    }
  }

  // ── the wakes ──────────────────────────────────────────────────────────

  function makeWake(g: Graph, kind: BallKind, def: WakeDef, t: number): Wake {
    const ctx = g.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = SP.nearCut;
    gain.connect(pan).connect(lp).connect(g.wakeBus);
    const sg = ctx.createGain();
    sg.gain.value = 0.15;
    gain.connect(sg).connect(g.reverbIn);
    const tones: Wake['tones'] = [];
    const sources: AudioScheduledSourceNode[] = [];
    for (const l of def.layers) {
      const lg = ctx.createGain();
      lg.gain.value = l.gain;
      lg.connect(gain);
      if (l.kind === 'noise') {
        const s = sustain(g.env, 'noise', t, lg, { color: l.color, filter: l.filter, freq: l.freq, q: l.q });
        sources.push(s.src);
      } else {
        const s = sustain(g.env, 'tone', t, lg, { wave: l.wave, freq: l.freq });
        tones.push({ osc: s.osc!, base: l.freq });
        sources.push(s.src);
      }
    }
    let mod: GainNode | null = null;
    if (def.flicker) {
      // slow noise on the gain: a crackle, a rumble's unevenness
      mod = ctx.createGain();
      mod.gain.value = 0;
      const s = sustain(g.env, 'noise', t, mod, { color: 'brown', filter: 'lowpass', freq: 9 });
      mod.connect(gain.gain);
      sources.push(s.src);
    } else if (def.lfo) {
      mod = ctx.createGain();
      mod.gain.value = 0;
      const o = ctx.createOscillator();
      o.frequency.value = def.lfo;
      o.connect(mod).connect(gain.gain);
      o.start(t);
      sources.push(o);
    }
    return { kind, def, gain, pan, lp, tones, sources, mod };
  }

  function dropWake(i: number, now: number): void {
    const w = wakes[i];
    if (!w) return;
    glide(w.gain.gain, 0, now, 0.05);
    for (const s of w.sources) { try { s.stop(now + 0.4); } catch { /* stopped */ } }
    wakes[i] = null;
  }

  function updateWakes(g: Graph, sim: Sim, live: boolean): void {
    const now = g.ctx.currentTime;
    const voice = BALL_VOICES[sim.ballKind];
    const cap = CONFIG.balls[sim.ballKind].cap;
    for (let i = 0; i < sim.balls.length; i++) {
      const b = sim.balls[i];
      const on = live && b.alive && !b.attached && voice.wake !== null;
      let w = wakes[i] ?? null;
      if (w && w.kind !== sim.ballKind) { dropWake(i, now); w = null; }
      if (!on) { if (w) glide(w.gain.gain, 0, now, 0.08); continue; }
      if (!w) { w = makeWake(g, sim.ballKind, voice.wake!, now); wakes[i] = w; }
      const d = w.def;
      const speed = clamp(Math.hypot(b.vx, b.vy) / cap, 0.2, 1.5);
      const level = d.gain * Math.pow(speed, d.bySpeed);
      glide(w.gain.gain, level, now, 0.06);
      glide(w.pan.pan, clamp(((b.x / CONFIG.arena.w) * 2 - 1) * SP.width, -1, 1), now, 0.06);
      const depth = clamp((b.y - sim.paddle.y) / (CONFIG.arena.h - sim.paddle.y), 0, 1);
      glide(w.lp.frequency, lerp(SP.nearCut, SP.farCut, depth), now, 0.08);
      if (d.pitchBySpeed) for (const tn of w.tones) glide(tn.osc.frequency, tn.base * semitones(d.pitchBySpeed * (speed - 0.5)), now, 0.06);
      if (w.mod) glide(w.mod.gain, level * (d.flicker ?? 0.4), now, 0.1);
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

  return {
    frame() { stepOffset = 0; },
    consume(sim) {
      if (!graph || graph.ctx.state !== 'running') return;
      const t = graph.ctx.currentTime + MIX.lookahead + stepOffset;
      stepOffset += sim.dt;
      for (const cue of planner.consume(sim, t, key)) play(graph, cue, t + cue.at, graph.buses[cue.def.bus]);
    },
    update(sim, _dt, w) {
      key = scene ? keyFor(scene, w.lamps) : null;
      if (!graph || graph.ctx.state !== 'running') return;
      updateWakes(graph, sim, w.live);
      updateFeet(graph, sim, w);
      if (bed) {
        const coming = sim.remaining() - sim.aliveZombies();
        const queued = coming > 0 ? clamp(0.15 + coming / 40, 0, 1) : 0;
        bed.update({ lamps: w.lamps, queued, threat: sim.threat, gust: w.gust, key }, graph.ctx.currentTime, w.air * MIX.air);
      }
    },
    ui(key, pitch = 0) {
      if (!graph || graph.ctx.state !== 'running') return;
      const def = UI[key];
      const cue: Cue = { name: `ui:${key}`, def, layers: def.layers, gain: def.gain, pitch: 0, decay: 1, pan: 0, depth: 0, at: 0, duck: false, key: this.key(), degree: 0, tune: pitch };
      play(graph, cue, graph.ctx.currentTime + MIX.lookahead, graph.buses.ui);
    },
    place(s) {
      scene = s;
      if (graph && roomReturn && graph.ctx.state === 'running') dress(graph, s, roomReturn);
      else bed = null;
    },
    reset() {
      planner.reset();
      walked = 0;
      lastX = NaN;
      if (!graph) return;
      const now = graph.ctx.currentTime;
      for (let i = 0; i < wakes.length; i++) dropWake(i, now);
    },
    setLevel(l) {
      const was = level;
      level = l;
      if (graph) applyLevel(graph, 0.05);
      if (was === 'off' || l === 'off') settle();
    },
    hidden(on) {
      isHidden = on;
      settle();
    },
    key: () => key,
    audition(dir) {
      const all = [...SOUND_KEYS, ...UI_KEYS];
      auditionAt = (auditionAt + dir + all.length) % all.length;
      const key = all[auditionAt];
      if (graph && graph.ctx.state === 'running') {
        const def = auditionAt < SOUND_KEYS.length ? SOUNDS[key as keyof typeof SOUNDS] : UI[key as keyof typeof UI];
        const cue: Cue = { name: `audition:${key}`, def, layers: def.layers, gain: def.gain, pitch: 0, decay: 1, pan: 0, depth: 0, at: 0, duck: false, key: this.key(), degree: 0, tune: 0 };
        play(graph, cue, graph.ctx.currentTime + MIX.lookahead, graph.buses[def.bus]);
      }
      return key;
    },
    stats() {
      return {
        state: graph ? graph.ctx.state : supported ? 'none' : 'unsupported',
        unlocked, voices: active.length, wakes: wakes.filter((w) => w !== null).length,
        bed: bed !== null, level, scene, key: key ? { root: key.root, scale: key.scale.slice() } : null,
      };
    },
  };
}
