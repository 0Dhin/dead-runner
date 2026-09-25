// A ball's sound in flight, one per live ball, steered every frame. Nothing
// held may be static: a crackle is scheduled pops, never a held noise. The
// body swells after each contact and falls back to `rest` over `tail`, so it
// is a flourish, not a drone; the pops and glints tick throughout. The engine
// and the sound sheet share this code, so what is measured is what plays.

import { CONFIG, type Key, type WakeDef } from '../config.ts';
import { clamp } from '../math.ts';
import { quantize } from './key.ts';
import { glide, modulate, playLayers, semitones, startAt, stopAt, sustain, type SynthEnv } from './synth.ts';

export interface Wake {
  /** steer it: speed as a fraction of the cap, place, the key, the time,
   *  seconds since its last contact, and the level the engine wants it at */
  update(speed: number, pan: number, depth: number, key: Key | null, t: number, since?: number, mul?: number): void;
  stop(at: number): void;
  /** silence it and leave it built — the ball is caught, not gone */
  rest(t: number): void;
}

const SP = CONFIG.audio.mix.spatial;
const WK = CONFIG.audio.mix.wake;
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
/** the most pops or glints one frame may schedule */
const MAX_TICKS = 12;

/** how much of the body sounds and how thick the ticking is, `since` s after
 *  a contact. Clamped: a contact is stamped `mix.lookahead` ahead of the
 *  clock, so `since` is negative for a frame after every hit. */
export function flourish(since: number, rest: number, tail: number): { fresh: number; body: number; thick: number } {
  const s = Number.isFinite(since) ? Math.max(0, since) : Infinity;
  const fresh = clamp(s < WK.attack ? s / WK.attack : Math.exp(-(s - WK.attack) / tail), 0, 1);
  const floor = Math.max(0.25, rest);
  return { fresh, body: rest + (1 - rest) * fresh, thick: floor + (1 - floor) * fresh };
}

export function createWake(env: SynthEnv, def: WakeDef, out: AudioNode, send: AudioNode | null, t: number, key: Key | null): Wake {
  const ctx = env.ctx;
  // the body (tones, roar) takes the flourish; the sparks (pops, glints) do not
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const spark = ctx.createGain();
  spark.gain.value = 0;
  const bus = ctx.createGain();
  bus.gain.value = 1;
  const pan = ctx.createStereoPanner();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = SP.nearCut;
  gain.connect(bus);
  spark.connect(bus);
  bus.connect(pan).connect(lp).connect(out);
  if (send) {
    const sg = ctx.createGain();
    sg.gain.value = 0.15;
    bus.connect(sg).connect(send);
  }
  const tones: { osc: OscillatorNode; base: number; tuned: boolean }[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  let keyRoot = key?.root ?? 0;
  let keyScale = key?.scale ?? null;
  const tunedHz = (base: number): number => (key ? base * semitones(quantize(base, key)) : base);
  for (const l of def.layers) {
    const lg = ctx.createGain();
    lg.gain.value = l.gain;
    lg.connect(gain);
    if (l.kind === 'noise') {
      const s = sustain(env, 'noise', t, lg, { color: l.color, filter: l.filter, freq: l.freq, q: l.q });
      sources.push(s.src);
    } else {
      const f = l.tuned ? tunedHz(l.freq) : l.freq;
      const s = sustain(env, 'tone', t, lg, { wave: l.wave, freq: f });
      tones.push({ osc: s.osc!, base: l.freq, tuned: !!l.tuned });
      sources.push(s.src);
      if (l.detune) {
        const d = sustain(env, 'tone', t, lg, { wave: l.wave, freq: f + l.detune });
        tones.push({ osc: d.osc!, base: l.freq + l.detune, tuned: !!l.tuned });
        sources.push(d.src);
      }
    }
  }
  let mod: GainNode | null = null;
  if (def.flicker) {
    // a roar's unevenness; its depth is the level, set each frame
    mod = ctx.createGain();
    mod.gain.value = 0;
    sources.push(modulate(env, t, Infinity, 9, 1, mod.gain as unknown as AudioParam));
    mod.connect(gain.gain);
  } else if (def.lfo) {
    mod = ctx.createGain();
    mod.gain.value = 0;
    const o = ctx.createOscillator();
    o.frequency.value = def.lfo;
    o.connect(mod).connect(gain.gain);
    startAt(o, t);
    sources.push(o);
  }
  let nextPop = t;
  let nextGlint = t;
  let level = 0;
  const glintNotes: number[] = [];
  const noteBand = (): void => {
    glintNotes.length = 0;
    const g = def.glints;
    if (!g) return;
    const root = key?.root ?? 440;
    const scale = key?.scale ?? [0, 3, 5, 7, 10];
    for (let o = -2; o <= 6; o++) for (const sd of scale) {
      const f = root * semitones(sd + 12 * o);
      if (f >= g.lo && f <= g.hi) glintNotes.push(f);
    }
  };
  noteBand();

  return {
    update(speed, panAt, depth, k, tt, since = 0, mul = 1) {
      const sp = clamp(speed, 0.2, 1.5);
      level = def.gain * Math.pow(sp, def.bySpeed);
      const f = flourish(since, def.rest, def.tail);
      const body = f.body;
      glide(gain.gain, level * body, tt, 0.04);
      glide(spark.gain, level, tt, 0.06);
      glide(bus.gain, mul, tt, 0.08);
      glide(pan.pan, panAt, tt, 0.06);
      glide(lp.frequency, lerp(SP.nearCut, SP.farCut, depth), tt, 0.08);
      // a new key: tuned tones slide
      if (k && (k.root !== keyRoot || k.scale !== keyScale)) {
        key = k;
        keyRoot = k.root;
        keyScale = k.scale;
        noteBand();
        for (const tn of tones) if (tn.tuned) glide(tn.osc.frequency, tunedHz(tn.base) * (def.pitchBySpeed ? semitones(def.pitchBySpeed * (sp - 0.5)) : 1), tt, 0.4);
      }
      if (def.pitchBySpeed) {
        for (const tn of tones) glide(tn.osc.frequency, (tn.tuned ? tunedHz(tn.base) : tn.base) * semitones(def.pitchBySpeed * (sp - 0.5)), tt, 0.06);
      }
      if (mod) glide(mod.gain, level * body * (def.flicker ?? 0.4), tt, 0.1);
      const thick = Math.max(0.3, sp) * f.thick;
      const pops = def.pops;
      if (pops) {
        if (!(nextPop >= tt - 0.5)) nextPop = tt;
        for (let n = 0; nextPop <= tt && n < MAX_TICKS; n++) {
          const f = pops.lo + env.rng() * (pops.hi - pops.lo);
          playLayers(env, [{ kind: 'noise', color: 'white', filter: 'bandpass', freq: f, q: pops.q, gain: pops.gain * (0.5 + env.rng() * 0.5), decay: pops.decay }], nextPop, spark, { pitch: 0, decay: 1, gain: 1 });
          nextPop += (1 / (pops.rate * thick)) * (0.3 + env.rng() * 1.4);
        }
      }
      const gl = def.glints;
      if (gl && glintNotes.length) {
        if (!(nextGlint >= tt - 0.5)) nextGlint = tt;
        for (let n = 0; nextGlint <= tt && n < MAX_TICKS; n++) {
          const f = glintNotes[Math.floor(env.rng() * glintNotes.length)];
          playLayers(env, [{ kind: 'tone', wave: 'sine', freq: f, attack: 0.002, gain: gl.gain * (0.5 + env.rng() * 0.5), decay: gl.each }], nextGlint, spark, { pitch: 0, decay: 1, gain: 1 });
          nextGlint += (1 / (gl.rate * thick)) * (0.4 + env.rng() * 1.2);
        }
      }
    },
    rest(tt) { glide(gain.gain, 0, tt, 0.08); glide(spark.gain, 0, tt, 0.08); },
    stop(at) {
      glide(gain.gain, 0, at, 0.05);
      glide(spark.gain, 0, at, 0.05);
      for (const s of sources) stopAt(s, at + 0.4);
    },
  };
}
