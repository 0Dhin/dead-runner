// THE SOUND SHEET (`sounds.html`) — dev only. Every row rendered OFFLINE on
// the game's own synth (`audio/synth.ts`, an OfflineAudioContext, a seeded
// stream so a render is the same twice), measured, drawn, and playable.
// `npm run sounds` reads the same renders back off `window.__sounds`.
//
// What a tile shows: the waveform over the spectrogram (a 512-point STFT,
// log magnitude), and the numbers the harness holds a row to — the peak
// (no clipping), the RMS (not silent), how long it is to −60 dB (not a
// runaway), and its DC (an oscillator that never crossed zero). What a
// tile cannot show is whether it sounds right: that is the button.

import { BALL_KINDS, CONFIG, PLACES, SOUND_KEYS, UI_KEYS, ZOMBIE_TYPES, type SoundLayer, type SceneKind, type SoundDef, type WakeDef } from '../config.ts';
import { createWake } from '../audio/wake.ts';
import { AMBIENCE, BALL_VOICES, KILL, KILLS, SOUNDS, UI } from '../config/audio.ts';
import { noise, wobble } from '../audio/bake.ts';
import { createBed } from '../audio/beds.ts';
import { keyFor } from '../audio/key.ts';
import { eighths, playBox, playPizz, playTheremin } from '../audio/score.ts';
import { createFinale } from '../audio/finale.ts';
import { playLayers, type SynthEnv } from '../audio/synth.ts';
import { Prng } from '../sim/prng.ts';
import { el } from '../ui/el.ts';

export interface SoundSitter {
  id: string;
  label: string;
  group: 'sound' | 'ui' | 'kill' | 'ball' | 'ballkill' | 'wake' | 'bed' | 'score' | 'finale';
  /** seconds rendered */
  seconds: number;
}
export interface SoundReport {
  id: string;
  peakDb: number;
  rmsDb: number;
  /** seconds from the start to the last sample above −60 dB of the peak */
  seconds: number;
  dc: number;
  /** HOW MUCH OF IT IS STATIC: the spectral flatness over 300 Hz – 9.6 kHz
   *  (the band the ear is sharpest in), 0 for a tone and 1 for white
   *  noise, weighted by each frame's energy in the band. What every listen
   *  had named — the wind's whistle, the leaves, the lamps' square, the
   *  first wakes — measures high here; a chord, a hum, a chime low. */
  flat: number;
  /** 16-bit stereo WAV, base64 */
  wav: string;
}
export interface SoundSheet {
  list(): SoundSitter[];
  render(id: string): Promise<SoundReport>;
  close(): void;
}
declare global {
  interface Window { __sounds?: SoundSheet }
}

const RATE = 48000;
const SEED = 1234;
/** every tuned row is rendered in the Street's night key, centred */
const KEY = keyFor('street', 1);

// ── the sitters ───────────────────────────────────────────────────────────

interface Sitter extends SoundSitter {
  play(env: SynthEnv, out: AudioNode, t: number): void;
}

const oneShot = (id: string, label: string, group: Sitter['group'], def: SoundDef, layers: readonly SoundLayer[], pitch = 0): Sitter => ({
  id, label, group, seconds: Math.min(6, 0.3 + layers.reduce((m, l) => Math.max(m, (l.delay ?? 0) + (l.attack ?? 0) + (l.kind === 'pings' ? l.each + l.spread : l.decay) * 1.2 + ('notes' in l && l.notes ? l.notes.length * (l.every ?? 0) : 0)), 0)),
  play(env, out, t) {
    const g = env.ctx.createGain();
    g.gain.value = def.gain;
    g.connect(out);
    playLayers(env, layers, t, g, { pitch, decay: 1, gain: 1, key: KEY, degree: 0, tune: 0 });
  },
});

/** the wake as the engine builds it, steered from a crawl to over the cap
 *  and back across the lane, so the crackle's rate and the whistle's pitch
 *  are heard doing what speed does to them — and STRUCK every `every`
 *  seconds, so the tile is a rally's flourishes and rests and not a drone
 *  the game no longer plays */
function wakeSitter(id: string, label: string, def: WakeDef, seconds: number): Sitter {
  const every = 0.9;
  return {
    id, label, group: 'wake', seconds,
    play(env, out, t) {
      const w = createWake(env, def, out, null, t, KEY);
      for (let tt = 0; tt < seconds - 0.25; tt += 0.05) {
        const u = tt / seconds;
        w.update(0.3 + 1.0 * Math.sin(u * Math.PI), Math.sin(u * Math.PI * 2) * 0.6, 0.3, KEY, t + tt, tt % every, 1);
      }
      w.stop(t + seconds - 0.25);
    },
  };
}

/** THE ARC'S CHAIN AS THE PLANNER SENDS IT: three hops, a scale step and
 *  `mix.arcStep` apart */
function arcChainSitter(): Sitter {
  const d = SOUNDS.arc;
  return {
    id: 'sound:arc:chain', label: 'arc · a chain of three', group: 'sound', seconds: 0.9,
    play(env, out, t) {
      const g = env.ctx.createGain();
      g.gain.value = d.gain;
      g.connect(out);
      for (let hop = 0; hop < 3; hop++) playLayers(env, d.layers, t + hop * CONFIG.audio.mix.arcStep, g, { pitch: 0, decay: 1, gain: 1, key: KEY, degree: hop, tune: 0 });
    },
  };
}

/** a bed layer AT ITS IN-GAME LEVEL (`mix.air` × the row's gain, its `by`
 *  at full): the first sheet rendered every layer at 1 and was heard as a
 *  wall of static that the game never plays — the sheet has to be the mix.
 *  The score's first cue lands five to ten seconds in, so its tile is long. */
function bedSitter(place: SceneKind, kind: string, seconds: number): Sitter {
  return {
    id: `bed:${place}:${kind}`, label: `${place} · ${kind}`, group: 'bed', seconds,
    play(env, out, t) {
      const layers = AMBIENCE[place].layers.filter((l) => l.kind === kind);
      const send = env.ctx.createGain();
      send.gain.value = 0;
      const bed = createBed(env, { layers }, out, send);
      // lamps on and off both heard, the horde queued, the threat up, and a
      // GUST in the middle shaped as the scenery's are — a swell over a
      // second and a half, not a step — so the whistle is heard emerging
      const gustAt = (u: number): number => (u > 0.35 && u < 0.75 ? Math.sin(((u - 0.35) / 0.4) * Math.PI) : 0);
      for (let tt = 0; tt < seconds; tt += 0.05) {
        const u = tt / seconds;
        // the lamps stay on through a score's tile: its key is the night's,
        // and a mode change mid-motif is not what the tile is for
        // …and the birds are heard in the morning they belong to
        const lamps = kind === 'birds' ? 0 : kind === 'score' || u < 0.5 ? 1 : 0;
        bed.update({ lamps, queued: 1, threat: 0.7, gust: gustAt(u), crowd: 16, key: KEY, playing: true }, t + tt, CONFIG.audio.mix.air);
      }
      bed.stop(t + seconds - 0.3);
    },
  };
}

/** one line of the score on its own instrument, at the level the score
 *  plays it (`mix.air` × the layer's gain × the instrument's) */
function scoreSitter(id: string, label: string, seconds: number, play: (env: SynthEnv, out: AudioNode, t: number) => void): Sitter {
  const level = CONFIG.audio.mix.air * (AMBIENCE.street.layers.find((l) => l.kind === 'score')?.gain ?? 0);
  return {
    id, label, group: 'score', seconds,
    play(env, out, t) {
      const g = env.ctx.createGain();
      g.gain.value = level;
      g.connect(out);
      play(env, g, t);
    },
  };
}

/** AN ENDING AS THE CEREMONY CUES IT (`FINALE`, `ui/screens/run.ts`): the
 *  count, the stars and the verdict at the cleared card's own beats, the
 *  loss, the dawn — on the ui bus's level, which is where they play */
function finaleSitter(id: string, label: string, seconds: number, cues: (play: (cue: Parameters<ReturnType<typeof createFinale>['play']>[0], n: number, at: number, dawn?: boolean) => void) => void): Sitter {
  return {
    id, label, group: 'finale', seconds,
    play(env, out, t) {
      const g = env.ctx.createGain();
      g.gain.value = CONFIG.audio.finale.gain;
      g.connect(out);
      const fin = createFinale(env, g);
      const DAWN = keyFor('street', 0);
      cues((cue, n, at, dawn) => fin.play(cue, n, dawn ? DAWN : KEY, t + at));
    },
  };
}

function finales(): Sitter[] {
  const out: Sitter[] = [];
  // the count: a roll of the bonus, landing, a second roll, the total
  out.push(finaleSitter('finale:count', 'the count · two rolls and the total', 2.6, (play) => {
    play('begin', 0, 0);
    for (let k = 0; k <= 20; k++) play('tick', k / 21, 0.045 * k);
    play('land', 0, 1.0);
    for (let k = 0; k <= 10; k++) play('tick', 0.5 + k / 21, 1.25 + 0.045 * k);
    play('total', 1, 1.8);
  }));
  // the stars and the verdict, at the card's beats (1500 + i·260, 2180)
  for (const stars of [1, 2, 3]) {
    out.push(finaleSitter(`finale:stars:${stars}`, `${stars} star${stars > 1 ? 's' : ''} and the verdict`, stars === 3 ? 4.6 : 3.2, (play) => {
      for (let i = 0; i < 3; i++) play(i < stars ? 'star' : 'nostar', i, i * 0.26);
      play('verdict', stars, 0.68);
    }));
  }
  out.push(finaleSitter('finale:overrun', 'overrun · the box winds down', 3.6, (play) => play('overrun', 0, 0)));
  out.push(finaleSitter('finale:dawn', 'dawn', 5.5, (play) => play('dawn', 0, 0, true)));
  return out;
}

function sitters(): Sitter[] {
  const out: Sitter[] = [];
  const S = CONFIG.audio.bed.score;
  for (const k of SOUND_KEYS) {
    const d = SOUNDS[k];
    if (d.variants) d.variants.forEach((v, i) => out.push(oneShot(`sound:${k}:${i + 1}`, `${k} · ${i + 1}`, 'sound', d, v)));
    else out.push(oneShot(`sound:${k}`, k, 'sound', d, d.layers));
  }
  out.push(arcChainSitter());
  out.push(...finales());
  for (const k of UI_KEYS) out.push(oneShot(`ui:${k}`, k, 'ui', UI[k], UI[k].layers));
  for (const t of ZOMBIE_TYPES) out.push(oneShot(`kill:${t}`, `${t} put down`, 'kill', KILL, [...KILLS[t].layers, ...BALL_VOICES.standard.tone]));
  for (const b of BALL_KINDS) {
    const v = BALL_VOICES[b];
    out.push(oneShot(`ball:${b}`, `${b} on the shield`, 'ball', SOUNDS.shieldCatch, [...SOUNDS.shieldCatch.layers, ...v.tone]));
    if (v.kill.length) out.push(oneShot(`ballkill:${b}`, `${b} puts a walker down`, 'ballkill', KILL, [...KILLS.walker.layers, ...v.tone, ...v.kill]));
    if (v.wake) out.push(wakeSitter(`wake:${b}`, `${b} in flight`, v.wake, 2.7));
  }
  for (const p of PLACES) for (const l of AMBIENCE[p].layers) out.push(bedSitter(p, l.kind, l.kind === 'score' ? 22 : l.kind === 'murmur' || l.kind === 'birds' ? 6 : 3));
  // the score's lines, each on its instrument: every motif at night and at
  // dawn, every theremin phrase, and a bar of the pizzicato each way
  const DAWN = keyFor('street', 0);
  for (const mode of ['night', 'dawn'] as const) {
    S.box.motifs[mode].forEach((m, i) => out.push(scoreSitter(`score:box:${mode}:${i + 1}`, `box · ${mode} ${i + 1}`, eighths(m) * S.beat + 2.4, (env, o, t) => { playBox(env, o, t, mode === 'dawn' ? DAWN : KEY, m, S.box.gain); })));
  }
  S.theremin.phrases.forEach((m, i) => out.push(scoreSitter(`score:theremin:${i + 1}`, `theremin · ${i + 1}`, eighths(m) * S.beat + S.theremin.release + 0.6, (env, o, t) => { playTheremin(env, o, t, KEY, m, S.theremin.gain); })));
  for (const mode of ['night', 'dawn'] as const) {
    out.push(scoreSitter(`score:pizz:${mode}`, `pizzicato · ${mode}`, 8 * S.beat * 2 + 1, (env, o, t) => {
      const pats = S.pizz.patterns[mode];
      for (let b = 0; b < 2; b++) playPizz(env, o, t + b * 8 * S.beat, mode === 'dawn' ? DAWN : KEY, pats[b % pats.length], S.pizz.gain);
    }));
  }
  return out;
}

// ── the render and the measure ────────────────────────────────────────────

async function render(s: Sitter): Promise<{ buffer: AudioBuffer; report: SoundReport }> {
  const n = Math.ceil(s.seconds * RATE);
  const ctx = new OfflineAudioContext(2, n, RATE);
  const r = new Prng(SEED);
  const seconds = 2.5;
  const buf = (color: 'white' | 'pink' | 'brown', seed: number): AudioBuffer => {
    const b = ctx.createBuffer(1, Math.round(RATE * seconds), RATE);
    b.copyToChannel(noise(color, Math.round(RATE * seconds), seed), 0);
    return b;
  };
  const slow = ctx.createBuffer(1, Math.round(RATE * seconds), RATE);
  slow.copyToChannel(wobble(Math.round(RATE * seconds), CONFIG.audio.mix.wobbleHz, RATE, 14), 0);
  const env: SynthEnv = { ctx, noise: { white: buf('white', 11), pink: buf('pink', 12), brown: buf('brown', 13) }, slow, rng: () => r.next() };
  const master = ctx.createGain();
  master.gain.value = CONFIG.audio.mix.master;
  master.connect(ctx.destination);
  s.play(env, master, 0.01);
  const buffer = await ctx.startRendering();
  const L = buffer.getChannelData(0);
  const R = buffer.getChannelData(1);
  let peak = 0;
  let sum = 0;
  let dc = 0;
  for (let i = 0; i < n; i++) {
    const v = (L[i] + R[i]) * 0.5;
    const a = Math.abs(v);
    if (a > peak) peak = a;
    sum += v * v;
    dc += v;
  }
  const floor = peak * 0.001;
  let last = 0;
  for (let i = n - 1; i >= 0; i--) if (Math.abs((L[i] + R[i]) * 0.5) > floor) { last = i; break; }
  const db = (x: number): number => (x > 0 ? 20 * Math.log10(x) : -120);
  // the RMS is the sound's own, over the span it is there, not the render's
  return {
    buffer,
    report: { id: s.id, peakDb: db(peak), rmsDb: db(Math.sqrt(sum / Math.max(1, last))), seconds: last / RATE, dc: dc / n, flat: flatness(L, R), wav: wav(L, R) },
  };
}

/** HOW MUCH OF A ROW IS STATIC. Per 8192-point Hann frame, the spectral
 *  flatness (the geometric mean of the power over its arithmetic mean: ~0
 *  for a tone, 1 for white noise) is taken INSIDE EACH OCTAVE from 300 Hz
 *  to 9.6 kHz — the band the ear is sharpest in, an octave at a time so a
 *  slope is not read as a peak — and each octave's flatness is weighted by
 *  that octave's share of the row's WHOLE energy from 40 Hz up. So a rumble
 *  under the chest says ~0 however noisy it is, a chord or a chime says
 *  ~0, and a held hiss says what fraction of the sound it is. The first
 *  cut took one flatness over the whole band, and a brown noise's tilt
 *  read as 0.00 while the ear called it static. */
const STATIC_FROM = 300;
const STATIC_TO = 9600;
const STATIC_FLOOR = 40;
function flatness(L: Float32Array, R: Float32Array): number {
  // 8192 points: a mainlobe of ±12 Hz, so a low throat's harmonics resolve
  // into lines — at 2048 the murmur's comb read 0.40, denser than the lobe
  const N = 8192;
  const hop = 4096;
  const n = L.length;
  const frames = Math.floor((n - N) / hop);
  if (frames < 1) return 0;
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  const bin = (hz: number): number => Math.max(1, Math.min(N / 2 - 1, Math.round((hz / RATE) * N)));
  const edges: number[] = [];
  for (let hz = STATIC_FROM; hz <= STATIC_TO; hz *= 2) edges.push(bin(hz));
  const lo = bin(STATIC_FLOOR);
  const hi = edges[edges.length - 1];
  let noisy = 0;
  let total = 0;
  const pw = new Float64Array(N / 2);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < N; i++) { re[i] = (L[f * hop + i] + R[f * hop + i]) * 0.5 * win[i]; im[i] = 0; }
    fft(re, im);
    for (let b = lo; b <= hi; b++) { pw[b] = re[b] * re[b] + im[b] * im[b] + 1e-18; total += pw[b]; }
    for (let e = 0; e + 1 < edges.length; e++) {
      let logs = 0;
      let mean = 0;
      const k = edges[e + 1] - edges[e];
      for (let b = edges[e]; b < edges[e + 1]; b++) { logs += Math.log(pw[b]); mean += pw[b]; }
      noisy += (Math.exp(logs / k) / (mean / k)) * mean;
    }
  }
  return total > 0 ? noisy / total : 0;
}

/** a 16-bit stereo WAV, base64 — for the harness to write beside the sheet */
function wav(L: Float32Array, R: Float32Array): string {
  const n = L.length;
  const bytes = new ArrayBuffer(44 + n * 4);
  const v = new DataView(bytes);
  const str = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 4, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))), true);
    v.setInt16(o + 2, Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767))), true);
    o += 4;
  }
  let s = '';
  const u8 = new Uint8Array(bytes);
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + 0x8000)));
  return btoa(s);
}

// ── the picture ───────────────────────────────────────────────────────────

/** the waveform over a spectrogram: 512-point Hann STFT, hop 256, log
 *  magnitude from −80 dB to 0, drawn in the state teal over soot */
function draw(canvas: HTMLCanvasElement, buffer: AudioBuffer): void {
  const W = 600;
  const H = 192;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#0b0c10';
  g.fillRect(0, 0, W, H);
  const x = buffer.getChannelData(0);
  const n = x.length;
  // the spectrogram, bottom two thirds
  const N = 512;
  const hop = 256;
  const frames = Math.max(1, Math.floor((n - N) / hop));
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  const bins = N / 2;
  const top = H / 3;
  const img = g.createImageData(W, H - top);
  const colW = W / frames;
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < N; i++) { re[i] = x[f * hop + i] * win[i]; im[i] = 0; }
    fft(re, im);
    const x0 = Math.floor(f * colW);
    const x1 = Math.max(x0 + 1, Math.floor((f + 1) * colW));
    for (let py = 0; py < H - top; py++) {
      // log frequency axis: 40 Hz at the bottom, Nyquist at the top
      const u = 1 - py / (H - top);
      const hz = 40 * Math.pow(RATE / 2 / 40, u);
      const b = Math.min(bins - 1, Math.round((hz / (RATE / 2)) * bins));
      const mag = Math.hypot(re[b], im[b]) / (N / 4);
      const db = mag > 0 ? 20 * Math.log10(mag) : -120;
      const v = Math.max(0, Math.min(1, (db + 80) / 80));
      for (let px = x0; px < x1; px++) {
        const o = (py * W + px) * 4;
        img.data[o] = 11 + v * 42;
        img.data[o + 1] = 12 + v * 212;
        img.data[o + 2] = 16 + v * 184;
        img.data[o + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, top);
  // the waveform, top third
  g.strokeStyle = '#f5f5f7';
  g.lineWidth = 1;
  g.beginPath();
  const per = n / W;
  for (let px = 0; px < W; px++) {
    let lo = 1;
    let hi = -1;
    const a = Math.floor(px * per);
    const b = Math.min(n, Math.floor((px + 1) * per) + 1);
    for (let i = a; i < b; i++) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
    if (lo > hi) { lo = 0; hi = 0; }
    g.moveTo(px + 0.5, top / 2 - hi * (top / 2 - 2));
    g.lineTo(px + 0.5, top / 2 - lo * (top / 2 - 2));
  }
  g.stroke();
}

/** in place, radix-2 */
function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const a = i + j;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

// ── the page ──────────────────────────────────────────────────────────────

const ALL = sitters();
const byId = new Map(ALL.map((s) => [s.id, s]));
const reports = new Map<string, Promise<{ buffer: AudioBuffer; report: SoundReport }>>();
const rendered = (id: string) => {
  let p = reports.get(id);
  if (!p) { p = render(byId.get(id)!); reports.set(id, p); }
  return p;
};

let live: AudioContext | null = null;
function playLive(s: Sitter): void {
  live ??= new AudioContext();
  void live.resume();
  const r = new Prng(Date.now() & 0xffff);
  const n = Math.round(live.sampleRate * 2.5);
  const buf = (color: 'white' | 'pink' | 'brown', seed: number): AudioBuffer => {
    const b = live!.createBuffer(1, n, live!.sampleRate);
    b.copyToChannel(noise(color, n, seed), 0);
    return b;
  };
  const slow = live.createBuffer(1, n, live.sampleRate);
  slow.copyToChannel(wobble(n, CONFIG.audio.mix.wobbleHz, live.sampleRate, 14), 0);
  const env: SynthEnv = { ctx: live, noise: { white: buf('white', 11), pink: buf('pink', 12), brown: buf('brown', 13) }, slow, rng: () => r.next() };
  const master = live.createGain();
  master.gain.value = CONFIG.audio.mix.master;
  master.connect(live.destination);
  s.play(env, master, live.currentTime + 0.05);
}

const grid = el('div', 'sn-grid');
document.body.append(
  el('div', 'sn-head', el('b', {}, 'the sounds'), el('span', {}, `${ALL.length} rows · rendered offline at ${RATE} Hz · the button plays it live`)),
  grid,
);
const fmt = (x: number, d = 1): string => x.toFixed(d);
for (const s of ALL) {
  const canvas = el('canvas');
  const nums = el('div', 'sn-tile__nums');
  const tile = el('div', { class: 'sn-tile', 'data-id': s.id },
    el('div', 'sn-tile__name', el('b', {}, s.label), el('span', 'sn-tile__group', s.group)),
    canvas, nums,
    el('button', { onclick: () => playLive(s) }, 'play'),
  );
  grid.append(tile);
  void rendered(s.id).then(({ buffer, report }) => {
    draw(canvas, buffer);
    const bad = report.peakDb > -0.5 || report.rmsDb < -60;
    tile.classList.toggle('is-fail', bad);
    nums.append(
      el('span', { class: report.peakDb > -0.5 ? 'bad' : '' }, `peak ${fmt(report.peakDb)} dB`),
      el('span', { class: report.rmsDb < -60 ? 'bad' : '' }, `rms ${fmt(report.rmsDb)} dB`),
      el('span', {}, `${fmt(report.seconds, 2)} s`),
      el('span', {}, `dc ${fmt(report.dc * 1000, 1)}‰`),
      el('span', {}, `static ${fmt(report.flat, 2)}`),
    );
  });
}

window.__sounds = {
  list: () => ALL.map(({ id, label, group, seconds }) => ({ id, label, group, seconds })),
  render: (id) => rendered(id).then((r) => r.report),
  close() { void live?.close(); live = null; },
};
