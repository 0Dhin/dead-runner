// THE AIR: a place's continuous layers, built once when the board is
// dressed and steered every frame (`CONFIG.audio.ambience`, `BED`). Each is
// one sustained synth with a gain the world sets — how far on the lamps are,
// how much horde is still to come, the gust — smoothed, never stepped.
//
// THE WIND IS ONE SIGNAL. The gust here is the scenery's own (`scenery.ts`,
// two incommensurate sines floored), so the wind you hear is the wind the
// litter, the steam and the flaps move to: Breath of the Wild's grass and
// its wind sound are one system, and this is that. THE HORDE IS HEARD
// BEFORE IT IS SEEN: the murmur beyond the ceiling rides what is queued and
// not yet on the board. THE HOURS HAVE THEIR OWN AIR: insects and the lamps'
// hum belong to the dark and fall away with the lamps; birds arrive as they
// go, which is the dawn ending's clock made audible.

import { CONFIG, type AmbienceDef, type BedLayer, type Key } from '../config.ts';
import { clamp } from '../math.ts';
import { glide, playLayers, sustain, type SynthEnv } from './synth.ts';

export interface BedWorld {
  /** how far on the lamps are, 0..1 — the dark hours */
  lamps: number;
  /** the horde not yet on the board, 0..1 */
  queued: number;
  /** how close the nearest body is to the line, 0..1 */
  threat: number;
  gust: number;
  /** what the board is in: the drone sits on its root */
  key: Key | null;
}

export interface Bed {
  update(w: BedWorld, t: number, master: number): void;
  stop(at: number): void;
}

interface Layer {
  def: BedLayer;
  tick(w: BedWorld, t: number, level: number): void;
  stop(at: number): void;
}

const B = CONFIG.audio.bed;
const TAU = Math.PI * 2;

export function createBed(env: SynthEnv, def: AmbienceDef, out: AudioNode, send: AudioNode): Bed {
  const ctx = env.ctx;
  const t0 = ctx.currentTime;
  const layers: Layer[] = def.layers.map((l) => build(l, t0));

  /** a gain into the bus and, quieter, into the room */
  function head(sendLevel: number): GainNode {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(out);
    if (sendLevel > 0) {
      const s = ctx.createGain();
      s.gain.value = sendLevel;
      g.connect(s).connect(send);
    }
    return g;
  }

  function build(l: BedLayer, t: number): Layer {
    switch (l.kind) {
      case 'wind': {
        // two winds, one each side, breathing out of step — a mono wind is a
        // fan; the space between the two is what reads as air
        const g = head(0.2);
        const sides = [-1, 1].map((side, i) => {
          const pan = ctx.createStereoPanner();
          pan.pan.value = side * B.wind.spread;
          pan.connect(g);
          const src = sustain(env, 'noise', t, pan, { color: 'brown', filter: 'lowpass', freq: B.wind.freq, q: B.wind.q });
          return { src, phase: i * 2.1 };
        });
        return {
          def: l,
          tick(w, tt, level) {
            for (const sd of sides) {
              const f = B.wind.freq * (1 + B.wind.depth * Math.sin(TAU * B.wind.lfo * tt + sd.phase)) * (1 + w.gust * (B.wind.gustFreq - 1));
              glide(sd.src.filter!.frequency, f, tt, 0.4);
            }
            glide(g.gain, level * (0.85 + 0.15 * Math.sin(TAU * 0.11 * tt + 1)), tt, 0.5);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const sd of sides) sd.src.src.stop(at + 1.5); },
        };
      }
      case 'hiss': {
        const g = head(0.3);
        const s = sustain(env, 'noise', t, g, { color: 'pink', filter: 'highpass', freq: B.hiss.freq, q: B.hiss.q });
        return { def: l, tick: (_w, tt, level) => glide(g.gain, level, tt, 0.5), stop: (at) => { glide(g.gain, 0, at, 0.3); s.src.stop(at + 1.5); } };
      }
      case 'rustle': {
        // leaves FLUTTER: a fast random amplitude on the noise, deep, so
        // it is never a held hiss; and it lives in the gusts (its row)
        const g = head(0.4);
        const flutter = ctx.createGain();
        flutter.gain.value = 1 - B.rustle.depth;
        flutter.connect(g);
        const s = sustain(env, 'noise', t, flutter, { color: 'pink', filter: 'bandpass', freq: B.rustle.freq, q: B.rustle.q });
        const fm = ctx.createGain();
        fm.gain.value = B.rustle.depth;
        const fn = sustain(env, 'noise', t, fm, { color: 'white', filter: 'lowpass', freq: B.rustle.flutter });
        fm.connect(flutter.gain);
        return { def: l, tick: (_w, tt, level) => glide(g.gain, level, tt, 0.25), stop: (at) => { glide(g.gain, 0, at, 0.3); s.src.stop(at + 1.5); fn.src.stop(at + 1.5); } };
      }
      case 'drone': {
        const g = head(0.15);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = B.drone.lowpass;
        lp.connect(g);
        // on the key's root: D2 until a board says otherwise
        let root = 73.42;
        const oscs = B.drone.ratios.map((r) => sustain(env, 'tone', t, lp, { wave: 'sawtooth', freq: root * r }));
        // THE THIRD SAYS THE MODE: a minor third over the root under the
        // lamps, sliding up to a major one as they go out — the dawn, heard
        // in the drone before the birds (`MUSIC.third`)
        const M = CONFIG.audio.music.third;
        let third = M.night;
        const tg = ctx.createGain();
        tg.gain.value = 0.5;
        tg.connect(lp);
        const thirdOsc = sustain(env, 'tone', t, tg, { wave: 'triangle', freq: root * Math.pow(2, third / 12) });
        return {
          def: l,
          tick(w, tt, level) {
            if (w.key && Math.abs(w.key.root - root) > 0.01) {
              // a change of place: the drone slides to the new root over a
              // couple of seconds rather than stepping
              root = w.key.root;
              oscs.forEach((o, i) => glide(o.osc!.frequency, root * B.drone.ratios[i], tt, 1.5));
              glide(thirdOsc.osc!.frequency, root * Math.pow(2, third / 12), tt, 1.5);
            }
            const want = w.key && w.key.scale === CONFIG.audio.music.dawn ? M.dawn : M.night;
            if (want !== third) {
              third = want;
              glide(thirdOsc.osc!.frequency, root * Math.pow(2, third / 12), tt, M.slide / 4);
            }
            glide(lp.frequency, B.drone.lowpass * (1 + B.drone.depth * Math.sin(TAU * B.drone.lfo * tt)), tt, 0.5);
            glide(g.gain, level * 0.5, tt, 0.6);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const o of oscs) o.src.stop(at + 1.5); thirdOsc.src.stop(at + 1.5); },
        };
      }
      case 'murmur': {
        const g = head(0.6);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = B.murmur.lowpass;
        lp.connect(g);
        const v = CONFIG.audio.vowels[B.murmur.vowel];
        const throats = B.murmur.freqs.map((f) => {
          const sum = ctx.createGain();
          sum.gain.value = 0.5;
          const osc = sustain(env, 'tone', t, sum, { wave: 'sawtooth', freq: f });
          // the oscillator into the formants, not straight into the sum
          osc.osc!.disconnect();
          const weights = [1, 0.5, 0.25];
          for (let i = 0; i < 3; i++) {
            const bq = ctx.createBiquadFilter();
            bq.type = 'bandpass';
            const ff = v.f[i] * B.murmur.throat;
            bq.frequency.value = ff;
            bq.Q.value = ff / v.bw[i];
            const fg = ctx.createGain();
            fg.gain.value = weights[i];
            osc.osc!.connect(bq).connect(fg).connect(sum);
          }
          sum.connect(lp);
          return { osc: osc.osc!, f, next: t + env.rng() * 2 };
        });
        // the tremor rides the head's own gain
        const lfo = ctx.createOscillator();
        lfo.frequency.value = B.murmur.tremor;
        const lg = ctx.createGain();
        lg.gain.value = 0;
        lfo.connect(lg).connect(g.gain);
        lfo.start(t);
        return {
          def: l,
          tick(_w, tt, level) {
            for (const th of throats) {
              if (tt >= th.next) {
                th.next = tt + 1.2 + env.rng() * 2.5;
                glide(th.osc.frequency, th.f * Math.pow(2, ((env.rng() * 2 - 1) * B.murmur.wobble) / 12), tt, 0.8);
              }
            }
            glide(g.gain, level * 0.35, tt, 0.8);
            glide(lg.gain, level * 0.12, tt, 0.8);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const th of throats) th.osc.stop(at + 1.5); lfo.stop(at + 1.5); },
        };
      }
      case 'buzz': {
        // a HUM: the mains fundamental and two harmonics as sines, the
        // stutter a slow noise on the gain — never a square through a band
        const g = head(0.1);
        const oscs = B.buzz.harmonics.map((h, i) => {
          const hg = ctx.createGain();
          hg.gain.value = h;
          hg.connect(g);
          return sustain(env, 'tone', t, hg, { wave: 'sine', freq: B.buzz.freq * (i + 1) });
        });
        const rg = ctx.createGain();
        rg.gain.value = 0;
        const rough = sustain(env, 'noise', t, rg, { color: 'brown', filter: 'lowpass', freq: 8 });
        rg.connect(g.gain);
        return {
          def: l,
          tick(_w, tt, level) {
            glide(g.gain, level * 0.3, tt, 0.4);
            glide(rg.gain, level * 0.3 * B.buzz.flicker, tt, 0.4);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); for (const o of oscs) o.src.stop(at + 1.5); rough.src.stop(at + 1.5); },
        };
      }
      case 'insects': {
        const g = head(0.2);
        const gate = ctx.createGain();
        gate.gain.value = 0;
        gate.connect(g);
        const pulse = ctx.createGain();
        pulse.gain.value = 0.5;
        pulse.connect(gate);
        const chirp = sustain(env, 'tone', t, pulse, { wave: 'sine', freq: B.insects.freq });
        const lfo = ctx.createOscillator();
        lfo.type = 'square';
        lfo.frequency.value = B.insects.pulse;
        const lg = ctx.createGain();
        lg.gain.value = 0.5;
        lfo.connect(lg).connect(pulse.gain);
        lfo.start(t);
        let on = false;
        let next = t + env.rng();
        return {
          def: l,
          tick(_w, tt, level) {
            if (tt >= next) {
              on = !on;
              const [lo, hi] = on ? B.insects.burst : B.insects.rest;
              next = tt + lo + env.rng() * (hi - lo);
              glide(gate.gain, on ? 1 : 0, tt, 0.03);
            }
            glide(g.gain, level * 0.12, tt, 0.4);
          },
          stop: (at) => { glide(g.gain, 0, at, 0.3); chirp.src.stop(at + 1.5); lfo.stop(at + 1.5); },
        };
      }
      case 'shuffle': {
        // feet dragging toward the line: steps at an uneven rate, louder and
        // closer as the threat rises, from either side of the lane
        let next = t + 0.3;
        return {
          def: l,
          tick(_w, tt, level) {
            if (level < 0.02) { next = Math.max(next, tt + 0.3); return; }
            if (tt < next) return;
            const sh = B.shuffle;
            const pan = ctx.createStereoPanner();
            pan.pan.value = (env.rng() * 2 - 1) * sh.spread;
            pan.connect(out);
            const s = ctx.createGain();
            s.gain.value = 0.3;
            pan.connect(s).connect(send);
            playLayers(env, [
              { kind: 'noise', color: 'brown', filter: 'bandpass', freq: sh.freq * (0.85 + env.rng() * 0.3), q: sh.q, attack: 0.01, gain: level * 0.6, decay: sh.decay },
              { kind: 'tone', wave: 'sine', freq: 70, to: 45, glide: 0.06, gain: level * 0.25, decay: 0.08 },
            ], tt, pan, { pitch: 0, decay: 1, gain: 1 });
            next = tt + (1 / sh.rate) * (0.7 + env.rng() * 0.8);
          },
          stop: () => { next = Infinity; },
        };
      }
      case 'birds': {
        // no sustained voice: phrases scheduled as they come, each from its
        // own place across the lane
        let next = t + 0.5;
        return {
          def: l,
          tick(_w, tt, level) {
            if (level < 0.02) { next = Math.max(next, tt + 0.5); return; }
            if (tt < next) return;
            const bd = B.birds;
            const n = bd.n[0] + Math.floor(env.rng() * (bd.n[1] - bd.n[0] + 1));
            const f = bd.freq[0] + env.rng() * (bd.freq[1] - bd.freq[0]);
            const pan = ctx.createStereoPanner();
            pan.pan.value = env.rng() * 2 - 1;
            pan.connect(out);
            const s = ctx.createGain();
            s.gain.value = 0.5;
            pan.connect(s).connect(send);
            for (let k = 0; k < n; k++) {
              const fk = f * (1 + (env.rng() - 0.5) * 0.12);
              playLayers(env, [{ kind: 'tone', wave: 'sine', freq: fk, to: fk * 1.35, glide: bd.glide, attack: 0.008, gain: level * 0.5, decay: bd.each }], tt + k * bd.gap, pan, { pitch: 0, decay: 1, gain: 1 });
            }
            next = tt + bd.every[0] + env.rng() * (bd.every[1] - bd.every[0]);
          },
          stop: () => { next = Infinity; },
        };
      }
    }
  }

  const by = (l: BedLayer, w: BedWorld): number => {
    switch (l.by) {
      case 'always': return 1;
      case 'lamps': return w.lamps;
      case 'dawn': return 1 - w.lamps;
      case 'queued': return w.queued;
      case 'threat': return w.threat;
    }
  };

  return {
    update(w, t, master) {
      for (const l of layers) l.tick(w, t, clamp(l.def.gain * by(l.def, w) * (1 + l.def.gust * w.gust) * master, 0, 1.5));
    },
    stop(at) { for (const l of layers) l.stop(at); },
  };
}
