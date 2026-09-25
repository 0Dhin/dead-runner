// A row's layers realized as a Web Audio subgraph: a tone, a filtered
// noise, a struck material (a burst exciting resonators), a throat (a saw
// through three formants) and pings. Scheduled on the context's clock; every
// node disconnects when its source ends. Envelopes are exponential (a time
// constant of `decay / 6.9` reaches −60 dB at `decay`); linear ramps are for
// attacks only. Start and stop every source through `startAt`/`stopAt`.

import { CONFIG, type Key, type SoundLayer, type MaterialKind, type ModalLayer, type NoiseColor, type PingsLayer, type VoiceLayer } from '../config.ts';
import { quantize, step } from './key.ts';

export interface SynthEnv {
  ctx: BaseAudioContext;
  noise: Record<NoiseColor, AudioBuffer>;
  /** slow noise for modulating things (`bake.wobble`, at `mix.wobbleHz`) */
  slow: AudioBuffer;
  /** uniform in [0, 1): `Math.random` live, seeded on the sheet */
  rng: () => number;
}

export interface Played {
  /** context time the last layer has decayed by */
  until: number;
  /** stop every source at `at` (after the caller has faded `out`) */
  stop(at: number): void;
}

/** what a batch shares: semitones (a tuned layer takes `tune`, the key and
 *  the lane's degree instead), and multipliers on decay and gain */
export interface Shape {
  pitch: number; decay: number; gain: number; tune?: number; degree?: number; key?: Key | null;
  /** every layer after the first takes its level within ± this */
  vary?: number;
}

/** a tuned layer's semitones: the key's nearest note, then the lane's degree,
 *  then the explicit `tune` */
function tunedPitch(base: number, l: SoundLayer, shape: Shape): number {
  const own = l.pitch ?? 0;
  if (!l.tuned || !shape.key) return shape.pitch + own;
  return own + quantize(base * SEMI(own), shape.key) + step(shape.key, shape.degree ?? 0) + (shape.tune ?? 0);
}

const SEMI = (n: number): number => Math.pow(2, n / 12);
/** a bandpass rings 0.455·Q/f s to −60 dB; past `MAX_Q` a mode is a sine */
const MAX_Q = 40;
const qFor = (decay: number, f: number): number => 0.455 * decay * f;

export function playLayers(env: SynthEnv, layers: readonly SoundLayer[], t0: number, out: AudioNode, shape: Shape): Played {
  const sources: AudioScheduledSourceNode[] = [];
  let until = t0;
  const vary = shape.vary ?? 0;
  for (let li = 0; li < layers.length; li++) {
    const l = layers[li];
    const t = t0 + (l.delay ?? 0);
    const decay = (l.kind === 'pings' ? l.each : l.decay) * shape.decay;
    const pitch = l.kind === 'tone' ? tunedPitch(l.freq, l, shape)
      : l.kind === 'modal' ? tunedPitch(CONFIG.audio.materials[l.material].modes[0].f, l, shape)
      : shape.pitch + (l.pitch ?? 0);
    const gain = l.gain * shape.gain * (li > 0 && vary > 0 ? 1 + (env.rng() * 2 - 1) * vary : 1);
    const attack = l.attack ?? 0;
    const end = t + attack + decay;
    switch (l.kind) {
      case 'tone': {
        const osc = env.ctx.createOscillator();
        osc.type = l.wave;
        const f = l.freq * SEMI(pitch);
        osc.frequency.setValueAtTime(f, t);
        if (l.to !== undefined) osc.frequency.exponentialRampToValueAtTime(l.to * SEMI(pitch), t + (l.glide ?? decay));
        const g = envelope(env.ctx, t, attack, gain, decay);
        osc.connect(g).connect(out);
        run(osc, t, end, sources);
        break;
      }
      case 'noise': {
        const src = noiseSource(env, l.color, t);
        const bq = env.ctx.createBiquadFilter();
        bq.type = l.filter;
        bq.Q.value = l.q ?? 1;
        bq.frequency.setValueAtTime(l.freq * SEMI(pitch), t);
        if (l.to !== undefined) bq.frequency.exponentialRampToValueAtTime(l.to * SEMI(pitch), t + (l.glide ?? decay));
        const g = envelope(env.ctx, t, attack, gain, decay);
        src.connect(bq).connect(g).connect(out);
        run(src, t, end, sources, true);
        break;
      }
      case 'modal': {
        const notes = l.notes ?? [0];
        const every = l.every ?? 0;
        let last = end;
        notes.forEach((note, k) => {
          const tn = t + k * every;
          last = Math.max(last, strike(env, l, tn, pitch + note, gain, decay, out, sources));
        });
        until = Math.max(until, last);
        continue;
      }
      case 'voice':
        throat(env, l, t, pitch, gain, attack, decay, out, sources);
        break;
      case 'pings':
        pings(env, l, t, l.tuned && shape.key ? shape.key : null, (shape.tune ?? 0) + (l.pitch ?? 0), gain, decay, out, sources);
        until = Math.max(until, t + l.spread + decay);
        continue;
    }
    until = Math.max(until, end);
  }
  return {
    until,
    stop(at) { for (const s of sources) stopAt(s, at); },
  };
}

/** `start` throws on a negative or non-finite time or offset; here a bad
 *  time is now and a bad offset is 0. Every source starts through this. */
export function startAt(src: AudioScheduledSourceNode, t: number, offset?: number): void {
  const now = src.context.currentTime;
  const when = Number.isFinite(t) ? Math.max(now, t) : now;
  if (offset === undefined) src.start(when);
  else (src as AudioBufferSourceNode).start(when, Number.isFinite(offset) ? Math.max(0, offset) : 0);
}

/** `stop`, made safe the same way */
export function stopAt(src: AudioScheduledSourceNode, t: number): void {
  const now = src.context.currentTime;
  try { src.stop(Number.isFinite(t) ? Math.max(now, t) : now); } catch { /* already stopped */ }
}

/** the baked wobble played at `hz`, scaled by `depth`, added to a param;
 *  never a low biquad, which leaks hiss. `until` Infinity: the caller stops it. */
export function modulate(env: SynthEnv, t: number, until: number, hz: number, depth: number, param: AudioParam): AudioBufferSourceNode {
  const ctx = env.ctx;
  const src = ctx.createBufferSource();
  src.buffer = env.slow;
  src.loop = true;
  src.playbackRate.value = hz / CONFIG.audio.mix.wobbleHz;
  const g = ctx.createGain();
  g.gain.value = depth;
  src.connect(g).connect(param);
  startAt(src, t, env.rng() * (env.slow.duration - 0.1));
  if (Number.isFinite(until)) { stopAt(src, until + 0.05); src.onended = () => src.disconnect(); }
  return src;
}

function envelope(ctx: BaseAudioContext, t: number, attack: number, peak: number, decay: number): GainNode {
  const g = ctx.createGain();
  const p = g.gain;
  p.setValueAtTime(0, t);
  if (attack > 0) p.linearRampToValueAtTime(peak, t + attack);
  else p.setValueAtTime(peak, t);
  p.setTargetAtTime(0, t + attack, Math.max(0.001, decay / 6.9));
  return g;
}

/** stop and free a source; a noise one is already started by `noiseSource` */
function run(src: AudioScheduledSourceNode, t: number, end: number, sources: AudioScheduledSourceNode[], started = false): void {
  if (!started) startAt(src, t);
  stopAt(src, end + 0.03);
  src.onended = () => src.disconnect();
  sources.push(src);
}

function noiseSource(env: SynthEnv, color: NoiseColor, t: number): AudioBufferSourceNode {
  const src = env.ctx.createBufferSource();
  const buf = env.noise[color];
  src.buffer = buf;
  src.loop = true;
  // a random offset, or two noises a frame apart are the same bytes
  src.loopStart = 0;
  src.loopEnd = buf.duration;
  const offset = env.rng() * (buf.duration - 0.05);
  startAt(src, t, offset);
  return src;
}

/** a material struck once: a burst feeding every mode short enough to be a
 *  bandpass (longer ones are sines), heard directly at `click`; returns when
 *  the last mode has rung down */
function strike(env: SynthEnv, l: ModalLayer, t: number, pitch: number, gain: number, decay: number, out: AudioNode, sources: AudioScheduledSourceNode[]): number {
  const m = CONFIG.audio.materials[l.material as MaterialKind];
  const ctx = env.ctx;
  // built only if a bandpass mode or a click hears it
  let bg: GainNode | null = null;
  const burst = (): GainNode => {
    if (bg) return bg;
    const src = noiseSource(env, m.excite.color, t);
    const ex = ctx.createBiquadFilter();
    ex.type = m.excite.filter;
    ex.frequency.value = m.excite.freq;
    ex.Q.value = m.excite.q ?? 1;
    bg = envelope(ctx, t, 0, 1, l.excite);
    src.connect(ex).connect(bg);
    stopAt(src, t + l.excite * 4 + 0.02);
    src.onended = () => src.disconnect();
    sources.push(src);
    return bg;
  };
  let last = t;
  const scale = decay / l.decay;
  for (const mode of m.modes) {
    // a hair of detune per strike, so two of the same material are two objects
    const f = mode.f * SEMI(pitch) * (1 + (env.rng() - 0.5) * 0.006);
    const md = mode.decay * scale;
    const q = qFor(md, f);
    if (!m.sine && q <= MAX_Q) {
      const bq = ctx.createBiquadFilter();
      bq.type = 'bandpass';
      bq.frequency.value = f;
      bq.Q.value = Math.max(0.5, q);
      const g = envelope(ctx, t, 0, mode.gain * gain * CONFIG.audio.mix.modalBoost, md * 1.3);
      burst().connect(bq).connect(g).connect(out);
      last = Math.max(last, t + md * 1.3);
    } else {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = envelope(ctx, t, Math.max(0.002, l.excite), mode.gain * gain * 0.6, md);
      osc.connect(g).connect(out);
      run(osc, t, t + md, sources);
      last = Math.max(last, t + md);
    }
  }
  if (m.click) {
    const cg = ctx.createGain();
    cg.gain.value = m.click * gain;
    burst().connect(cg).connect(out);
  }
  return last;
}

/** A throat: a saw along an arched pitch line, tilted by a lowpass, through
 *  three formants gliding to `vowelTo`. Fry swings the saw's level with a
 *  sine an octave under it. The breath goes into the same formants, so it
 *  is a whisper of the vowel and never a hiss beside it. Every modulation
 *  sits on a stage before the envelope, so it dies with the sound. */
function throat(env: SynthEnv, l: VoiceLayer, t: number, pitch: number, gain: number, attack: number, decay: number, out: AudioNode, sources: AudioScheduledSourceNode[]): void {
  const ctx = env.ctx;
  const M = CONFIG.audio.mix;
  const v0 = CONFIG.audio.vowels[l.vowel];
  const v1 = CONFIG.audio.vowels[l.vowelTo ?? l.vowel];
  const len = attack + decay;
  const f0 = l.freq * SEMI(pitch);
  const f1 = (l.to ?? l.freq) * SEMI(pitch);
  const arch = l.arch ?? 0;
  const fry = l.fry ?? 0;
  // the arch peaks at 0.35 and is gone by 0.7; the ends do not wander
  const line: number[] = [];
  for (let i = 0; i < LINE.length; i++) {
    const u = LINE[i];
    const bump = arch * Math.sin(Math.PI * Math.min(1, u / 0.7));
    const wander = i === 0 || i === LINE.length - 1 ? 0 : (env.rng() * 2 - 1) * l.wobble;
    line.push(Math.max(20, (f0 + (f1 - f0) * u) * SEMI(bump + wander)));
  }
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  const sub = fry > 0 ? ctx.createOscillator() : null;
  for (const [o, k] of [[osc, 1], [sub, 0.5]] as const) {
    if (!o) continue;
    o.frequency.setValueAtTime(line[0] * k, t);
    for (let i = 1; i < LINE.length; i++) o.frequency.exponentialRampToValueAtTime(line[i] * k, t + len * LINE[i]);
  }
  const tilt = ctx.createBiquadFilter();
  tilt.type = 'lowpass';
  tilt.frequency.value = l.tilt ?? M.tilt;
  tilt.Q.value = 0.5;
  const source = ctx.createGain();
  source.gain.value = M.voiceBoost;
  if (sub) {
    const am = ctx.createGain();
    am.gain.value = 1 - fry / 2;
    const sg = ctx.createGain();
    sg.gain.value = fry / 2;
    sub.type = 'sine';
    sub.connect(sg).connect(am.gain);
    osc.connect(tilt).connect(am).connect(source);
    run(sub, t, t + len, sources);
  } else {
    osc.connect(tilt).connect(source);
  }
  if (l.breath > 0) {
    const n = noiseSource(env, 'pink', t);
    const bg = ctx.createGain();
    bg.gain.value = l.breath * M.breath;
    n.connect(bg).connect(source);
    run(n, t, t + len, sources, true);
  }
  const sum = ctx.createGain();
  const weights = [1, 0.5, 0.25];
  const moved = t + len * 0.85;
  for (let i = 0; i < 3; i++) {
    const bq = ctx.createBiquadFilter();
    bq.type = 'bandpass';
    const fa = v0.f[i] * l.throat;
    const fb = v1.f[i] * l.throat;
    bq.frequency.setValueAtTime(fa, t);
    bq.Q.setValueAtTime(fa / v0.bw[i], t);
    if (v1 !== v0) {
      bq.frequency.linearRampToValueAtTime(fb, moved);
      bq.Q.linearRampToValueAtTime(fb / v1.bw[i], moved);
    }
    const g = ctx.createGain();
    g.gain.value = weights[i];
    source.connect(bq).connect(g).connect(sum);
  }
  const mod = ctx.createGain();
  mod.gain.value = 1;
  const env0 = envelope(ctx, t, attack, gain, decay);
  sum.connect(mod).connect(env0).connect(out);
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = l.tremor;
  const vg = ctx.createGain();
  vg.gain.value = M.vibrato;
  lfo.connect(vg).connect(osc.detune);
  const tg = ctx.createGain();
  tg.gain.value = M.tremolo;
  lfo.connect(tg).connect(mod.gain);
  run(lfo, t, t + len, sources);
  const rough = modulate(env, t, t + len, 11, M.voiceRough, mod.gain);
  const rp = ctx.createGain();
  rp.gain.value = 18;
  rough.connect(rp).connect(osc.detune);
  sources.push(rough);
  // the sub rides the same detune, or the creak drifts into a slow beat
  if (sub) { vg.connect(sub.detune); rp.connect(sub.detune); }
  if (l.growl) sources.push(modulate(env, t, t + len, M.growlHz, l.growl, mod.gain));
  run(osc, t, t + len, sources);
}

const LINE = [0, 0.15, 0.35, 0.6, 0.85, 1];

/** n short tones over `spread` seconds, log-uniform in the band or ordered;
 *  a tuned layer picks the scale's notes inside the band */
function pings(env: SynthEnv, l: PingsLayer, t: number, key: Key | null, tune: number, gain: number, decay: number, out: AudioNode, sources: AudioScheduledSourceNode[]): void {
  const ctx = env.ctx;
  const lo = Math.log(l.lo);
  const hi = Math.log(l.hi);
  const each = decay;
  const notes: number[] = [];
  if (key) {
    for (let o = -2; o <= 8 && notes.length < 64; o++) {
      for (const sd of key.scale) {
        const f = key.root * SEMI(sd + 12 * o + tune);
        if (f >= l.lo && f <= l.hi) notes.push(f);
      }
    }
  }
  for (let k = 0; k < l.n; k++) {
    const u = l.order === 'random' ? env.rng() : l.order === 'up' ? k / Math.max(1, l.n - 1) : 1 - k / Math.max(1, l.n - 1);
    const f = notes.length ? notes[Math.min(notes.length - 1, Math.floor(u * notes.length * 0.9999))] : Math.exp(lo + (hi - lo) * u) * SEMI(tune);
    const tk = t + (k / l.n) * l.spread + env.rng() * (l.spread / l.n) * 0.3;
    const osc = ctx.createOscillator();
    osc.type = l.wave;
    osc.frequency.value = f;
    const g = envelope(ctx, tk, 0.002, gain * (0.7 + env.rng() * 0.3), each);
    osc.connect(g).connect(out);
    run(osc, tk, tk + each, sources);
  }
}

/** a sustained tone or noise for a wake or a bed; the caller owns the gain */
export function sustain(env: SynthEnv, kind: 'noise' | 'tone', t: number, out: AudioNode, o: { color?: NoiseColor | undefined; filter?: BiquadFilterType | undefined; freq: number; q?: number | undefined; wave?: OscillatorType | undefined }): { src: AudioScheduledSourceNode; filter: BiquadFilterNode | null; osc: OscillatorNode | null } {
  const ctx = env.ctx;
  if (kind === 'noise') {
    const src = noiseSource(env, o.color ?? 'white', t);
    const bq = ctx.createBiquadFilter();
    bq.type = o.filter ?? 'bandpass';
    bq.frequency.value = o.freq;
    bq.Q.value = o.q ?? 1;
    src.connect(bq).connect(out);
    return { src, filter: bq, osc: null };
  }
  const osc = ctx.createOscillator();
  osc.type = o.wave ?? 'sine';
  osc.frequency.value = o.freq;
  osc.connect(out);
  startAt(osc, t);
  return { src: osc, filter: null, osc };
}

export function glide(p: AudioParam, v: number, t: number, tau = 0.05): void {
  p.setTargetAtTime(v, t, tau);
}

export const semitones = SEMI;
