// The day is a table of frames and a blend between them. Two things are
// the game's: the run is authored to walk from night into morning, and the
// blend must never jump — a sky that snaps is a lighting bug the player
// sees every board. `render/sky.ts` imports no three so both hold here.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { type SkyState, createSkyState, mixAngle, mixHex, skyAt, wrapHour } from '../src/render/sky.ts';

const FRAMES = CONFIG.sky.frames;

describe('the sky', () => {
  it('is a day: frames in order, each inside it', () => {
    for (let i = 0; i < FRAMES.length; i++) {
      expect(FRAMES[i].hour).toBeGreaterThanOrEqual(0);
      expect(FRAMES[i].hour).toBeLessThan(24);
      if (i) expect(FRAMES[i].hour).toBeGreaterThan(FRAMES[i - 1].hour);
    }
  });

  it('rests on each authored frame at its own hour', () => {
    const s = createSkyState();
    for (const f of FRAMES) {
      skyAt(f.hour, s);
      expect(s.keyColor).toBe(f.key.color);
      expect(s.keyIntensity).toBe(f.key.intensity);
      expect(s.elevation).toBe(f.key.elevation);
      expect(s.azimuth).toBeCloseTo(f.key.azimuth, 9);
      expect(s.fog).toBe(f.fog);
      expect(s.haze).toBe(f.haze);
      expect(s.shade).toBe(f.shade);
      expect(s.lamps).toBe(f.lamps);
      expect(s.bodyTint).toBe(f.bodies.tint);
      expect(s.shadow).toBe(f.shadow);
      expect(s.cloud).toBe(f.cloud);
    }
  });

  it('keeps the haze at or above the murk, at every hour of the day', () => {
    // THE TWO FOG COLOURS have an order to them and it is load-bearing: the
    // haze is the sky and the murk is the air down in the street, so the
    // street is the darker of the two at every hour. Swap them and the far
    // end of the road comes out BRIGHTER than the sky above it, which reads
    // as a light box at the end of the lane. `render/fog.ts` mixes toward
    // the haze with height and with distance, so the relation has to hold
    // through the blends and not only on the authored frames.
    const s = createSkyState();
    const lum = (c: number): number => 0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);
    for (let h = 0; h < 24; h += 0.1) {
      skyAt(h, s);
      expect(lum(s.haze), `hour ${h.toFixed(1)}`).toBeGreaterThanOrEqual(lum(s.fog) - 1e-9);
    }
  });

  it('wraps at midnight', () => {
    expect(wrapHour(24.5)).toBeCloseTo(0.5, 9);
    expect(wrapHour(-1)).toBe(23);
    const a = createSkyState();
    const b = createSkyState();
    skyAt(23.7, a);
    skyAt(-0.3, b);
    expect(a).toEqual(b);
    // …and the last frame blends INTO the first across it, not back to zero
    skyAt(23.99, a);
    skyAt(0.01, b);
    expect(Math.abs(a.keyIntensity - b.keyIntensity)).toBeLessThan(0.01);
  });

  it('never jumps: every field moves a little at a time round the whole clock', () => {
    const prev = createSkyState();
    const next = createSkyState();
    skyAt(0, prev);
    const step = 0.01;
    for (let h = step; h <= 24 + step; h += step) {
      skyAt(h, next);
      expect(Math.abs(next.keyIntensity - prev.keyIntensity), `key intensity at ${h}`).toBeLessThan(0.1);
      expect(Math.abs(next.elevation - prev.elevation), `elevation at ${h}`).toBeLessThan(1.5);
      const dAz = Math.abs(((next.azimuth - prev.azimuth + 540) % 360) - 180);
      expect(dAz, `azimuth at ${h}`).toBeLessThan(2);
      expect(Math.abs(next.lamps - prev.lamps), `lamps at ${h}`).toBeLessThan(0.05);
      expect(Math.abs(next.shade - prev.shade), `shade at ${h}`).toBeLessThan(0.02);
      for (const k of ['fog', 'keyColor', 'fillSky', 'bodyTint', 'shadow'] as (keyof SkyState)[]) {
        const a = prev[k] as number;
        const b = next[k] as number;
        for (const sh of [16, 8, 0]) expect(Math.abs(((a >> sh) & 255) - ((b >> sh) & 255)), `${k} at ${h}`).toBeLessThan(6);
      }
      Object.assign(prev, next);
    }
  });

  it('blends a colour by channel and an angle the short way round', () => {
    expect(mixHex(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mixHex(0xff0000, 0x0000ff, 1)).toBe(0x0000ff);
    expect(mixAngle(350, 10, 0.5)).toBeCloseTo(0, 9);
    expect(mixAngle(10, 350, 0.5)).toBeCloseTo(0, 9);
    expect(mixAngle(90, 180, 0.5)).toBeCloseTo(135, 9);
    expect(mixAngle(300, 60, 0.5)).toBeCloseTo(0, 9);
  });

  it('keeps the key off the horizon, so shadows never flip through it', () => {
    const s = createSkyState();
    for (let h = 0; h < 24; h += 0.05) {
      skyAt(h, s);
      expect(s.elevation, `at ${h}`).toBeGreaterThan(3);
    }
  });

  it('the run walks from night into day', () => {
    const s = createSkyState();
    const encs = CONFIG.run.encounters;
    skyAt(encs[0].hour, s);
    expect(s.lamps, 'the first board is played by lamplight').toBe(1);
    expect(s.keyIntensity).toBeGreaterThan(2);
    skyAt(encs[encs.length - 1].hour, s);
    expect(s.lamps, 'the last board is played by daylight').toBe(0);
    // dawn is somewhere in the middle: a board opens with the lamps on and
    // would see them go out if it ran long enough
    const mid = encs[Math.floor(encs.length / 2)];
    skyAt(mid.hour, s);
    expect(s.lamps).toBeGreaterThan(0.5);
    skyAt(mid.hour + 2, s);
    expect(s.lamps).toBeLessThan(0.5);
  });
});
