// THE VOICES: a row's layers turned into a Web Audio subgraph at a time, and
// nothing else. Five shapes (`SoundLayer`): a tone with a pitch envelope, a
// noise through a filter with its own envelope, a MATERIAL struck (a burst
// exciting a bank of resonators — the thing that makes a shield a shield
// and a wall a wall), a THROAT (a sawtooth through three formants, wandering
// and trembling), and a handful of pings. Everything is scheduled on the
// context's clock, so a batch of sim steps lands sample-accurately in the
// order it happened; every node disconnects itself when its source ends.
//
// AN ENVELOPE IS EXPONENTIAL. `setTargetAtTime` with a time constant of
// `decay / 6.9` reaches −60 dB at `decay`; a linear ramp is the tell of a
// synthesized sound and is used only for an attack.
//
// A MODE IS A FILTER OR A SINE, by its ring. A second-order bandpass rings
// for 0.455 · Q / f seconds to −60 dB, so a short mode (a knock, a tok) is
// a bandpass with its Q derived from the decay the row states and the burst
// gives it grit; a long one (steel, ice, the chime) would want a Q in the
// hundreds, which is not a filter any more, so it is a sine with the decay
// as its envelope. Additive above a bar, subtractive below it — the row
// never knows which.

import { CONFIG, type Key, type SoundLayer, type MaterialKind, type ModalLayer, type NoiseColor, type PingsLayer, type VoiceLayer } from '../config.ts';
import { clamp } from '../math.ts';
import { quantize, step } from './key.ts';

export interface SynthEnv {
  ctx: BaseAudioContext;
  noise: Record<NoiseColor, AudioBuffer>;
  /** slow noise for modulating things (`bake.wobble`, at `mix.wobbleHz`) */
  slow: AudioBuffer;
  /** uniform in [0, 1): the live game's is `Math.random`, the sheet's a
   *  seeded stream so a render is the same twice */
  rng: () => number;
}

export interface Played {
  /** context time the last layer has decayed by */
  until: number;
  /** stop every source at `at` (after the caller has faded `out`) */
  stop(at: number): void;
}

/** how much of a sound the batch shares: semitones (a TUNED layer ignores
 *  these and takes `tune` instead), multipliers on every layer's decay and
 *  gain, and the KEY with the scale degree across the lane a tuned layer
 *  lands on (`audio/key.ts`) */
export interface Shape { pitch: number; decay: number; gain: number; tune?: number; degree?: number; key?: Key | null }

/** a tuned layer's semitones: onto the key's nearest note from where the
 *  row states it, then a scale step per zone across the lane, then what the
 *  caller asked for explicitly */
function tunedPitch(base: number, l: SoundLayer, shape: Shape): number {
  const own = l.pitch ?? 0;
  if (!l.tuned || !shape.key) return shape.pitch + own;
  return own + quantize(base * SEMI(own), shape.key) + step(shape.key, shape.degree ?? 0) + (shape.tune ?? 0);
}

const SEMI = (n: number): number => Math.pow(2, n / 12);
/** the Q that rings for `decay` seconds at `f`; past `MAX_Q` a sine takes over */
const MAX_Q = 40;
const qFor = (decay: number, f: number): number => 0.455 * decay * f;

export function playLayers(env: SynthEnv, layers: readonly SoundLayer[], t0: number, out: AudioNode, shape: Shape): Played {
  const sources: AudioScheduledSourceNode[] = [];
  let until = t0;
  for (const l of layers) {
    const t = t0 + (l.delay ?? 0);
    const decay = (l.kind === 'pings' ? l.each : l.decay) * shape.decay;
    const pitch = l.kind === 'tone' ? tunedPitch(l.freq, l, shape)
      : l.kind === 'modal' ? tunedPitch(CONFIG.audio.materials[l.material].modes[0].f, l, shape)
      : shape.pitch + (l.pitch ?? 0);
    const gain = l.gain * shape.gain;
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
    stop(at) { for (const s of sources) { try { s.stop(at); } catch { /* already stopping */ } } },
  };
}

/** SLOW NOISE ONTO A PARAM: the baked wobble played at `hz`, scaled by
 *  `depth`, added to whatever the param is doing. A roughness, a flutter,
 *  a stutter, a roar's unevenness — none of them a filter any more (a
 *  biquad at 8–14 Hz leaks hiss into the thing it modulates; this cannot).
 *  `until` Infinity leaves it running for the caller to stop. */
export function modulate(env: SynthEnv, t: number, until: number, hz: number, depth: number, param: AudioParam): AudioBufferSourceNode {
  const ctx = env.ctx;
  const src = ctx.createBufferSource();
  src.buffer = env.slow;
  src.loop = true;
  src.playbackRate.value = hz / CONFIG.audio.mix.wobbleHz;
  const g = ctx.createGain();
  g.gain.value = depth;
  src.connect(g).connect(param);
  src.start(t, env.rng() * (env.slow.duration - 0.1));
  if (Number.isFinite(until)) { src.stop(until + 0.05); src.onended = () => src.disconnect(); }
  return src;
}

/** a gain that rises over `attack` and falls exponentially to −60 dB at `decay` */
function envelope(ctx: BaseAudioContext, t: number, attack: number, peak: number, decay: number): GainNode {
  const g = ctx.createGain();
  const p = g.gain;
  p.setValueAtTime(0, t);
  if (attack > 0) p.linearRampToValueAtTime(peak, t + attack);
  else p.setValueAtTime(peak, t);
  p.setTargetAtTime(0, t + attack, Math.max(0.001, decay / 6.9));
  return g;
}

/** a noise source is started by `noiseSource` (it needs its offset); everything else here */
function run(src: AudioScheduledSourceNode, t: number, end: number, sources: AudioScheduledSourceNode[], started = false): void {
  if (!started) src.start(t);
  src.stop(end + 0.03);
  // free the subgraph: everything downstream of a source is its own
  src.onended = () => src.disconnect();
  sources.push(src);
}

function noiseSource(env: SynthEnv, color: NoiseColor, t: number): AudioBufferSourceNode {
  const src = env.ctx.createBufferSource();
  const buf = env.noise[color];
  src.buffer = buf;
  src.loop = true;
  // a random way into the buffer so two noises a frame apart are not the
  // same bytes — the ear hears that as a machine
  src.loopStart = 0;
  src.loopEnd = buf.duration;
  const offset = env.rng() * (buf.duration - 0.05);
  src.start(t, offset);
  return src;
}

/** the material struck once: a burst through its excitation filter feeding
 *  every mode; returns when the last mode has rung down */
function strike(env: SynthEnv, l: ModalLayer, t: number, pitch: number, gain: number, decay: number, out: AudioNode, sources: AudioScheduledSourceNode[]): number {
  const m = CONFIG.audio.materials[l.material as MaterialKind];
  const ctx = env.ctx;
  const burst = noiseSource(env, m.excite.color, t);
  const ex = ctx.createBiquadFilter();
  ex.type = m.excite.filter;
  ex.frequency.value = m.excite.freq;
  ex.Q.value = m.excite.q ?? 1;
  const bg = envelope(ctx, t, 0, 1, l.excite);
  burst.connect(ex).connect(bg);
  let last = t;
  const scale = decay / l.decay;
  for (const mode of m.modes) {
    // a hair of detune per strike, so two of the same material are two objects
    const f = mode.f * SEMI(pitch) * (1 + (env.rng() - 0.5) * 0.006);
    const md = mode.decay * scale;
    const q = qFor(md, f);
    if (q <= MAX_Q) {
      const bq = ctx.createBiquadFilter();
      bq.type = 'bandpass';
      bq.frequency.value = f;
      bq.Q.value = Math.max(0.5, q);
      const g = envelope(ctx, t, 0, mode.gain * gain * CONFIG.audio.mix.modalBoost, md * 1.3);
      bg.connect(bq).connect(g).connect(out);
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
  // the burst itself is the strike's transient, heard through the modes
  // only: a bandpass at 0.5 Q passes enough of it to read as the contact
  burst.stop(t + l.excite * 4 + 0.02);
  burst.onended = () => burst.disconnect();
  sources.push(burst);
  return last;
}

/** A THROAT. A sawtooth wanders from `freq` toward `to` in four steps of
 *  `wobble` semitones (a groan has no pitch, only a direction), TILTED by a
 *  lowpass before it reaches the vowel's three formants scaled by the
 *  throat; the BREATH is noise into the SAME formants — a whisper of the
 *  same vowel, never a hiss beside it; the TREMOR is mostly pitch (cents of
 *  vibrato at `tremor` Hz) with a little amplitude; and the ROUGHNESS is
 *  baked slow noise on the gain and, a little, on the pitch — a groan is
 *  not a clean vibrato. The first throat had raw white noise through a wide
 *  band for breath and a 14 Hz biquad for roughness, and every voice row
 *  carried static for it (the fourth pass, 2026-09-21). */
function throat(env: SynthEnv, l: VoiceLayer, t: number, pitch: number, gain: number, attack: number, decay: number, out: AudioNode, sources: AudioScheduledSourceNode[]): void {
  const ctx = env.ctx;
  const M = CONFIG.audio.mix;
  const v = CONFIG.audio.vowels[l.vowel];
  const len = attack + decay;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  const f0 = l.freq * SEMI(pitch);
  const f1 = (l.to ?? l.freq) * SEMI(pitch);
  osc.frequency.setValueAtTime(f0, t);
  for (let k = 1; k <= 4; k++) {
    const u = k / 4;
    const wander = k === 4 ? 0 : (env.rng() * 2 - 1) * l.wobble;
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, (f0 + (f1 - f0) * u) * SEMI(wander)), t + len * u);
  }
  // the source: the saw tilted, and the breath beside it, into one bus the
  // formants all read — so the breath is the vowel whispered
  const tilt = ctx.createBiquadFilter();
  tilt.type = 'lowpass';
  tilt.frequency.value = M.tilt;
  tilt.Q.value = 0.5;
  const source = ctx.createGain();
  source.gain.value = M.voiceBoost;
  osc.connect(tilt).connect(source);
  if (l.breath > 0) {
    const n = noiseSource(env, 'pink', t);
    const bg = ctx.createGain();
    bg.gain.value = l.breath * M.breath;
    n.connect(bg).connect(source);
    run(n, t, t + len, sources, true);
  }
  const sum = ctx.createGain();
  const weights = [1, 0.5, 0.25];
  for (let i = 0; i < 3; i++) {
    const bq = ctx.createBiquadFilter();
    bq.type = 'bandpass';
    const f = v.f[i] * l.throat;
    bq.frequency.value = f;
    bq.Q.value = f / v.bw[i];
    const g = ctx.createGain();
    g.gain.value = weights[i];
    source.connect(bq).connect(g).connect(sum);
  }
  const env0 = envelope(ctx, t, attack, gain, decay);
  sum.connect(env0).connect(out);
  // the tremor: vibrato in cents on the oscillator, a little tremolo on the gain
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = l.tremor;
  const vg = ctx.createGain();
  vg.gain.value = M.vibrato;
  lfo.connect(vg).connect(osc.detune);
  const tg = ctx.createGain();
  tg.gain.value = gain * M.tremolo;
  lfo.connect(tg).connect(env0.gain);
  run(lfo, t, t + len, sources);
  // the roughness: slow noise on the gain, and a little on the pitch
  const rough = modulate(env, t, t + len, 11, gain * M.voiceRough, env0.gain);
  const rp = ctx.createGain();
  rp.gain.value = 18;
  rough.connect(rp).connect(osc.detune);
  sources.push(rough);
  run(osc, t, t + len, sources);
}

/** n short tones over `spread` seconds, random within the band (log-uniform,
 *  so a shatter is not top-heavy) or ordered up or down — and IN KEY when
 *  the layer is tuned: the tones are then the scale's notes inside the band,
 *  so a shatter is an arpeggio and a sparkle is a chord */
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

/** a sustained tone or noise for a WAKE or a BED — no envelope of its own;
 *  the caller owns the gain it feeds */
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
  osc.start(t);
  return { src: osc, filter: null, osc };
}

/** the level's smoothing: a target a few hundredths away, never a jump */
export function glide(p: AudioParam, v: number, t: number, tau = 0.05): void {
  p.setTargetAtTime(v, t, tau);
}

export const semitones = SEMI;
export { clamp };
