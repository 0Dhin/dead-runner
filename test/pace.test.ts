// The frame pacing (`app/pace.ts`) — the rule that keeps a 120 Hz phone from
// doing twice the GPU work for nothing.
//
// Three lines of arithmetic with four ways to be subtly wrong, and every one
// of them shows up as a frame rate rather than an error: too eager and a
// 90 Hz display judders at 45, too shy and the cap does nothing. The table
// `render.perf` is authored against is the one in the header there, so it is
// the one checked here.

import { describe, expect, it } from 'vitest';
import { createPace } from '../src/app/pace.ts';
import { CONFIG } from '../src/config.ts';

const CAP = CONFIG.render.perf.fps;

/** run a display of `hz` for `frames` animation frames, counting the draws */
function run(hz: number, frames: number, cap = CAP): { drawn: number; seconds: number } {
  const step = 1000 / hz;
  const pace = createPace(0, hz);
  let drawn = 0;
  let t = 0;
  for (let i = 0; i < frames; i++) {
    t += step;
    if (pace.frame(t, cap)) drawn++;
  }
  return { drawn, seconds: t / 1000 };
}

describe('the cap skips whole frames, never halves a rate it need not', () => {
  // the table the rule was written against
  const TABLE: [number, number][] = [
    [60, 60],   // at the cap: every frame
    [90, 90],   // the 1.5x threshold — 90 keeps its own rather than judder at 45
    [120, 60],
    [144, 72],
    [240, 60],
  ];
  for (const [hz, want] of TABLE) {
    it(`a ${hz} Hz display draws about ${want} fps`, () => {
      const { drawn, seconds } = run(hz, hz * 4);
      expect(drawn / seconds, `${hz} Hz`).toBeGreaterThan(want - 2);
      expect(drawn / seconds, `${hz} Hz`).toBeLessThan(want + 2);
    });
  }

  it('lifting the cap runs every frame the display offers', () => {
    const { drawn } = run(240, 240, Infinity);
    expect(drawn).toBe(240);
  });
});

describe('a skipped frame is skipped WHOLE', () => {
  it('the time it covered lands in the next frame that draws', () => {
    const pace = createPace(0, 120);
    let total = 0;
    let t = 0;
    for (let i = 0; i < 120; i++) {
      t += 1000 / 120;
      const beat = pace.frame(t, 60);
      if (beat) total += beat.dt;
    }
    // a second of animation frames is a second of dt however many drew
    expect(total).toBeGreaterThan(0.95);
    expect(total).toBeLessThan(1.05);
  });
});

describe('the decision does not wobble with the measurement', () => {
  // the regression this module was extracted for: a 90 Hz panel sits exactly
  // on the old 1.5x threshold, so any jitter at all flipped `every` between
  // 1 and 2 frame by frame and the display drew ~69 fps in an alternating
  // stutter. Measured at ±0.02 ms, which is less than any real display has.
  for (const jitter of [0, 0.02, 0.2, 1]) {
    it(`a 90 Hz display with ±${jitter} ms of jitter still draws 90`, () => {
      const pace = createPace(0, 60);
      let t = 0;
      let drawn = 0;
      for (let i = 1; i <= 900; i++) {
        t += 1000 / 90 + Math.sin(i * 1.7) * jitter;
        if (pace.frame(t, CAP)) drawn++;
      }
      expect(drawn / (t / 1000), `±${jitter} ms`).toBeGreaterThan(88);
    });
  }

  it('never draws BELOW the cap — flooring is what guarantees that', () => {
    // 150 Hz rounded to every-3 and drew 50, under a cap of 60
    for (const hz of [61, 90, 100, 119, 150, 165, 200]) {
      const { drawn, seconds } = run(hz, hz * 3);
      expect(drawn / seconds, `${hz} Hz`).toBeGreaterThan(CAP - 2);
    }
  });
});

describe('a tab-out is not a physics event', () => {
  it('clamps a long gap rather than handing the sim a huge dt', () => {
    const pace = createPace(0, 60);
    const beat = pace.frame(30_000, CAP);
    expect(beat).not.toBeNull();
    expect(beat!.dt).toBeLessThanOrEqual(0.1);
  });

  it('…and the stall does not become the display\'s measured rate', () => {
    const pace = createPace(0, 60);
    for (let i = 1; i <= 30; i++) pace.frame(i * (1000 / 60), CAP);
    const before = pace.frame(31 * (1000 / 60), CAP)!.hz;
    pace.frame(31 * (1000 / 60) + 30_000, CAP);
    const after = pace.frame(31 * (1000 / 60) + 30_000 + 1000 / 60, CAP)!.hz;
    expect(Math.abs(after - before)).toBeLessThan(1);
  });
});
