// WHAT THE SOUND BAKES AT BOOT — noise, and each place's room — as plain
// arrays, the way `render/paint.ts` bakes the atlas: nothing binary ships,
// and everything here is a function of a seed so the offline sheet renders
// the same bytes twice and a test can hold the shape (`test/audio.test.ts`).
// No DOM in this file: `audio/audio.ts` wraps these in AudioBuffers.

import { Prng } from '../sim/prng.ts';
import type { NoiseColor, RoomDef } from '../config.ts';

/** a few seconds of coloured noise, peak-normalised. Pink is Paul Kellet's
 *  seven-pole approximation (the one every synth uses, ±0.05 dB over the
 *  band that matters); brown is a leaky integral of white, which is what
 *  wind and a rumble are made of. */
export function noise(color: NoiseColor, n: number, seed: number): Float32Array<ArrayBuffer> {
  const r = new Prng(seed);
  const out = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let brown = 0;
  for (let i = 0; i < n; i++) {
    const w = r.next() * 2 - 1;
    if (color === 'white') out[i] = w;
    else if (color === 'pink') {
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
    } else {
      brown = (brown + 0.02 * w) / 1.02;
      out[i] = brown;
    }
  }
  return normalise(out, 0.95);
}

/** A ROOM'S IMPULSE RESPONSE: a cluster of early reflections — the taps a
 *  canyon of facades hands back in the first few hundredths — then a tail
 *  of noise decaying to −60 dB at `tail.seconds`, darkening as it goes (a
 *  one-pole lowpass whose reach falls from open to `bright`), the two
 *  channels decorrelated by `width` so the room has a breadth the sources
 *  do not. Stereo, peak-normalised: the return's level is the row's `wet`. */
export function impulse(room: RoomDef, seconds: number, rate: number, seed: number): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const r = new Prng(seed);
  const n = Math.max(1, Math.round(seconds * rate));
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  // the direct sound is not in here: the dry path is the source's own
  const e = room.early;
  for (let k = 0; k < e.taps; k++) {
    const t = (k === 0 ? 0.004 : r.range(0.004, e.span));
    const g = e.gain * Math.pow(1 - t / e.span, 1.2) * r.range(0.5, 1) * (r.next() < 0.5 ? -1 : 1);
    const i = Math.min(n - 1, Math.round(t * rate));
    const j = Math.min(n - 1, i + Math.round(r.range(-0.0012, 0.0012) * rate * room.width));
    L[i] += g;
    R[Math.max(0, j)] += g * r.range(0.7, 1);
  }
  const tl = room.tail;
  const from = Math.round(e.span * 0.6 * rate);
  let yl = 0;
  let yr = 0;
  for (let i = from; i < n; i++) {
    const t = (i - from) / rate;
    const u = Math.min(1, t / tl.seconds);
    const env = Math.exp(-6.9 * u) * tl.gain;
    // the lowpass closes over the tail: open at the start, `bright` at the end
    const a = 1 - (1 - tl.bright) * u;
    const wl = r.next() * 2 - 1;
    const wr = r.next() * 2 - 1;
    yl += a * (wl - yl);
    yr += a * (wr - yr);
    const mixed = yl * (1 - room.width) + yr * room.width;
    L[i] += yl * env;
    R[i] += mixed * env;
  }
  const peak = Math.max(peakOf(L), peakOf(R)) || 1;
  for (let i = 0; i < n; i++) { L[i] /= peak; R[i] /= peak; }
  return [L, R];
}

/** SLOW NOISE, for modulating things: random values `hz` times a second,
 *  cosine-interpolated between them, in −1..1. A roughness on a throat, the
 *  unevenness of a roar, a lamp's stutter, leaves fluttering — every one of
 *  these used to be brown noise through a biquad at 8–14 Hz, which at that
 *  cutoff leaks hiss into whatever it modulates. This has no filter and no
 *  hiss: it is the shape wanted, baked. Played through `playbackRate` for
 *  any other speed. */
export function wobble(n: number, hz: number, rate: number, seed: number): Float32Array<ArrayBuffer> {
  const r = new Prng(seed);
  const out = new Float32Array(n);
  const per = rate / hz;
  let a = r.next() * 2 - 1;
  let b = r.next() * 2 - 1;
  let edge = 0;
  for (let i = 0; i < n; i++) {
    if (i >= edge + per) { edge += per; a = b; b = r.next() * 2 - 1; }
    const u = (i - edge) / per;
    const k = 0.5 - 0.5 * Math.cos(Math.PI * u);
    out[i] = a + (b - a) * k;
  }
  return out;
}

/** the effects bus's soft clip: a tanh-shaped curve, `drive` deciding how
 *  early it bends. At 0 it is a straight line. */
export function softClip(drive: number, n = 1024): Float32Array<ArrayBuffer> {
  const out = new Float32Array(n);
  const k = 1 + drive * 4;
  const top = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    out[i] = Math.tanh(k * x) / top;
  }
  return out;
}

export function peakOf(a: Float32Array): number {
  let p = 0;
  for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > p) p = v; }
  return p;
}

function normalise(a: Float32Array<ArrayBuffer>, to: number): Float32Array<ArrayBuffer> {
  const p = peakOf(a) || 1;
  const k = to / p;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return a;
}
