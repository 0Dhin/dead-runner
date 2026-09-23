// THE SCORE (the seventh pass, 2026-09-22): the only music a board plays
// of its own, and mostly it plays nothing. `BED.score` has the numbers and
// the tunes; this is the three instruments and the one who decides when.
//
// Breath of the Wild's field is SILENCE with a few notes in it, and
// Goosebumps and Are You Afraid of the Dark? are a MUSIC BOX, a THEREMIN
// and a creeping PIZZICATO — the three sounds of a children's ghost story,
// and the three a synth can play honestly, because the originals were half
// electronic already. So a CUE lands on the bar every half-minute or so —
// a written motif on the box, a phrase on the theremin, or the one
// answering the other — and when the crowd on the board is thick a low
// pizzicato walks under it a bar at a time, louder as the threat rises.
// That is the board's combat music, entering as a system and leaving the
// same way, never a track.
//
// It replaced a PAD (a held chord of beating triangles), the lamps' HUM,
// the CRICKETS, the leaves' SHIMMER and a FIELD PIANO that was a random
// walk on the scale: four sustained tonal beds under every second of a
// board, and a walk has no tune. The listen called it "not pleasant".
//
// THE LINES ARE THE KEY'S. A place's root (`MUSIC.roots`) is folded into
// each instrument's REGISTER, so the Temple in A plays the same tunes where
// they sit rather than an octave low; a line is minor under the lamps and
// the dawn set is major, when the theremin stops. The pitches are exact
// semitones over that root, never quantized to the pentatonic the contacts
// land on — a lullaby needs its sixth and its raised seventh — and they
// sit far enough under and over the contacts, and far enough apart in
// time, that nothing is heard against them for long.

import { CONFIG, type Key, type Motif, type SoundLayer } from '../config.ts';
import { playLayers, semitones, startAt, type SynthEnv } from './synth.ts';

const S = CONFIG.audio.bed.score;
const MATERIALS = CONFIG.audio.materials;

/** what the score reads of the world, every frame */
export interface ScoreWorld {
  key: Key | null;
  /** the board is played and no track of the player's is */
  playing: boolean;
  /** bodies alive on the board */
  crowd: number;
  /** how close the nearest body is to the line, 0..1 */
  threat: number;
}

export interface Score {
  tick(w: ScoreWorld, t: number): void;
  stop(at: number): void;
}

/** what the score has played since it was built — cues and pizzicato bars.
 *  That it plays on a live board and not over a screen is a real-time
 *  claim, so `scripts/smoke.mjs` reads it off `__zb.audio()`. */
export interface ScoreTally { cues: number; bars: number }

/** the key's root folded into a register, [lo, hi) Hz */
export function registerRoot(key: Key, [lo, hi]: readonly [number, number]): number {
  let f = key.root;
  while (f < lo) f *= 2;
  while (f >= hi) f /= 2;
  return f;
}

/** how many eighths a line lasts */
export const eighths = (m: Motif): number => m.reduce((n, [, e]) => n + e, 0);

const TINE: readonly SoundLayer[] = [{ kind: 'modal', material: 'tine', excite: 0.002, gain: 1, decay: MATERIALS.tine.modes[0].decay }];
const PLUCK: readonly SoundLayer[] = [{ kind: 'modal', material: 'pluck', excite: 0.004, gain: 1, decay: MATERIALS.pluck.modes[0].decay }];
const BELL: readonly SoundLayer[] = [{ kind: 'modal', material: 'chime', excite: 0.004, gain: 1, decay: MATERIALS.chime.modes[0].decay }];

/** the semitones that move a material authored at `base` Hz to `hz` */
const pitchTo = (hz: number, base: number): number => 12 * Math.log2(hz / base);

// THE INSTRUMENTS AS SINGLE NOTES (the finale's too, `audio/finale.ts`): a
// note at an exact frequency, `decay` scaling how long it rings (under 1 is
// damped — a muted pluck)
export const tineAt = (env: SynthEnv, out: AudioNode, t: number, hz: number, gain: number, decay = 1): void =>
  void playLayers(env, TINE, t, out, { pitch: pitchTo(hz, MATERIALS.tine.modes[0].f), decay, gain });
export const pluckAt = (env: SynthEnv, out: AudioNode, t: number, hz: number, gain: number, decay = 1): void =>
  void playLayers(env, PLUCK, t, out, { pitch: pitchTo(hz, MATERIALS.pluck.modes[0].f), decay, gain });
export const bellAt = (env: SynthEnv, out: AudioNode, t: number, hz: number, gain: number, decay = 1): void =>
  void playLayers(env, BELL, t, out, { pitch: pitchTo(hz, MATERIALS.chime.modes[0].f), decay, gain });

/** A MOTIF ON THE BOX, from `t`; returns when its last note is struck */
export function playBox(env: SynthEnv, out: AudioNode, t: number, key: Key, motif: Motif, gain: number, beat = S.beat): number {
  const root = registerRoot(key, S.box.register);
  let at = t;
  for (const [n, e] of motif) {
    // a comb is plucked evenly; the pins are not all the same, so the
    // levels are, a little, not
    if (n !== null) tineAt(env, out, at, root * semitones(n), gain * (0.85 + env.rng() * 0.15));
    at += e * beat;
  }
  return at;
}

/** A PHRASE ON THE THEREMIN: one voice for the whole line — a sine with a
 *  triangle under it for the reed, sliding between notes (a theremin
 *  cannot do otherwise), the first scooped up into, the vibrato arriving
 *  late on every note, a swell on each re-articulation, and a long release.
 *  A rest lets the voice go and the next note comes in fresh. Returns when
 *  the line ends. */
export function playTheremin(env: SynthEnv, out: AudioNode, t: number, key: Key, phrase: Motif, gain: number, beat = S.beat): number {
  const T = S.theremin;
  const ctx = env.ctx;
  const root = registerRoot(key, T.register);
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = T.lowpass;
  lp.Q.value = 0.5;
  amp.connect(lp).connect(out);
  const sine = ctx.createOscillator();
  sine.type = 'sine';
  const reed = ctx.createOscillator();
  reed.type = 'triangle';
  const rg = ctx.createGain();
  rg.gain.value = T.body;
  sine.connect(amp);
  reed.connect(rg).connect(amp);
  const vib = ctx.createOscillator();
  vib.type = 'sine';
  vib.frequency.value = T.vibrato.hz;
  const vg = ctx.createGain();
  vg.gain.value = 0;
  vib.connect(vg);
  vg.connect(sine.detune);
  vg.connect(reed.detune);
  const p = amp.gain;
  p.setValueAtTime(0, t);
  let at = t;
  let sounding = false;
  for (const [n, e] of phrase) {
    const dur = e * beat;
    if (n === null) {
      if (sounding) p.setTargetAtTime(0, at, T.release / 6);
      sounding = false;
      at += dur;
      continue;
    }
    const f = root * semitones(n);
    for (const o of [sine, reed]) {
      if (!sounding) {
        o.frequency.setValueAtTime(f * Math.pow(2, T.scoop / 1200), at);
        o.frequency.setTargetAtTime(f, at, T.glide * 1.5);
      } else {
        o.frequency.setTargetAtTime(f, at, T.glide);
      }
    }
    if (!sounding) {
      p.setValueAtTime(0, at);
      p.linearRampToValueAtTime(gain, at + T.attack);
    } else {
      p.setTargetAtTime(gain * 0.8, at, 0.04);
      p.setTargetAtTime(gain, at + 0.1, 0.25);
    }
    vg.gain.setTargetAtTime(0, at, 0.04);
    vg.gain.setTargetAtTime(T.vibrato.cents, at + T.vibrato.delay, 0.25);
    sounding = true;
    at += dur;
  }
  p.setTargetAtTime(0, at, T.release / 6);
  const end = at + T.release + 0.1;
  for (const o of [sine, reed, vib]) {
    startAt(o, t);
    o.stop(end);
  }
  // the last source to end frees the subgraph
  vib.onended = () => { for (const n of [sine, reed, rg, vib, vg, amp, lp]) n.disconnect(); };
  return at;
}

/** A BAR OF PIZZICATO: four quarter notes from `t`, the downbeat leaning */
export function playPizz(env: SynthEnv, out: AudioNode, t: number, key: Key, pattern: readonly number[], gain: number): void {
  const root = registerRoot(key, S.pizz.register);
  pattern.forEach((n, k) => pluckAt(env, out, t + k * 2 * S.beat, root * semitones(n), gain * (k === 0 ? 1 : 0.78)));
}

type CueKind = keyof typeof S.cues;
const range = (rng: () => number, [lo, hi]: readonly [number, number]): number => lo + rng() * (hi - lo);

/** THE CONDUCTOR: a score for one place's air, writing into `out` (the
 *  layer's own gain, which the bed steers). Everything lands on the BAR of
 *  a grid started when the score was, so a cue and the pizzicato under it
 *  agree about where the beat is. */
export function createScore(env: SynthEnv, out: AudioNode, t0: number, tally: ScoreTally): Score {
  const ctx = env.ctx;
  const bar = S.beat * 8;
  /** a lookahead: a bar is scheduled this long before it lands */
  const LOOK = 0.25;
  const onBar = (tt: number): number => t0 + Math.ceil((tt - t0) / bar - 1e-6) * bar;
  let next = t0 + range(env.rng, S.first);
  let busy = 0;
  let lastBox = -1;
  let lastPhrase = -1;
  /** bars left in the pizzicato's phrase (0: not playing), where the next
   *  lands, which bar of the phrase it is, and when it may come in again */
  let pizzLeft = 0;
  let pizzAt = 0;
  let pizzBar = 0;
  let pizzRest = 0;
  let stopped = false;
  const pan = (spread: number): StereoPannerNode => {
    const p = ctx.createStereoPanner();
    p.pan.value = (env.rng() * 2 - 1) * spread;
    p.connect(out);
    return p;
  };
  /** one of `n`, never the one before it */
  const fresh = (n: number, last: number): number => {
    if (last < 0 || n <= 1) return Math.floor(env.rng() * n);
    const k = Math.floor(env.rng() * (n - 1));
    return k >= last ? k + 1 : k;
  };
  const pick = (): CueKind => {
    const w = S.cues;
    let r = env.rng() * (w.box + w.theremin + w.answer);
    if ((r -= w.box) < 0) return 'box';
    if ((r -= w.theremin) < 0) return 'theremin';
    return 'answer';
  };

  return {
    tick(w, tt) {
      if (stopped) return;
      if (!w.playing || !w.key) {
        // nothing is scheduled over a screen: the next board opens with
        // its own quiet before the first cue
        next = Math.max(next, tt + range(env.rng, S.first));
        pizzLeft = 0;
        return;
      }
      const key = w.key;
      const mode = key.scale === CONFIG.audio.music.dawn ? 'dawn' : 'night';
      // THE PIZZICATO: a phrase on a thick crowd, cut short if it thins,
      // and a rest after it whatever the crowd does
      const P = S.pizz;
      if (pizzLeft === 0 && w.crowd >= P.on && tt >= pizzRest) {
        pizzLeft = P.bars;
        pizzAt = onBar(tt + LOOK);
        pizzBar = 0;
      }
      if (pizzLeft > 0 && tt >= pizzAt - LOOK) {
        if (w.crowd < P.off) pizzLeft = 0;
        else {
          const pats = P.patterns[mode];
          playPizz(env, pan(P.pan), pizzAt, key, pats[(pizzBar >> 1) % pats.length], P.gain * (0.55 + 0.45 * w.threat));
          pizzAt += bar;
          pizzBar++;
          pizzLeft--;
          tally.bars++;
        }
        if (pizzLeft === 0) pizzRest = pizzAt + Math.round(range(env.rng, P.rest)) * bar;
      }
      // THE CUE
      if (tt < next - LOOK || tt < busy) return;
      const at = onBar(next);
      const kind: CueKind = mode === 'dawn' ? 'box' : pick();
      let end = at;
      if (kind !== 'theremin') {
        const motifs = S.box.motifs[mode];
        lastBox = fresh(motifs.length, lastBox);
        end = playBox(env, pan(S.box.pan), at, key, motifs[lastBox], S.box.gain);
      }
      if (kind !== 'box') {
        const phrases = S.theremin.phrases;
        lastPhrase = fresh(phrases.length, lastPhrase);
        end = playTheremin(env, pan(S.theremin.pan), kind === 'answer' ? onBar(end) : at, key, phrases[lastPhrase], S.theremin.gain);
      }
      busy = end;
      next = end + range(env.rng, S.every);
      tally.cues++;
    },
    stop() { stopped = true; },
  };
}
