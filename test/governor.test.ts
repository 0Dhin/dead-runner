// The pixel ratio's governor (`app/governor.ts`) — the rule that draws a
// struggling phone at fewer pixels and a healthy one at every pixel it has.
//
// Every way it can be wrong is a picture rather than an error: too eager and
// a phone that holds 60 is drawn soft for a hitch, too shy and a phone that
// cannot is left juddering, and a governor that does not remember flips its
// resolution every few seconds on a phone at the edge.

import { describe, expect, it } from 'vitest';
import { createGovernor } from '../src/app/governor.ts';
import { CONFIG } from '../src/config.ts';

const A = CONFIG.render.perf.adapt;
const FPS = CONFIG.render.perf.fps;
const TOP = A.steps[0];
const FLOOR = A.steps[A.steps.length - 1];

/** play `seconds` at `rate` frames a second, each with `work` ms of its own */
function play(g: ReturnType<typeof createGovernor>, seconds: number, rate: number, work = 4): number {
  let r = g.ratio;
  for (let t = 0; t < seconds; t += 1 / rate) r = g.frame(1 / rate, work);
  return r;
}

describe('a phone that holds the cap is drawn at every pixel', () => {
  it('sixty clean frames a second never step down', () => {
    const g = createGovernor();
    expect(play(g, 120, FPS)).toBe(TOP);
  });

  it('a hitch is not a trend: a tenth of a second lost every few is not a missed rate', () => {
    // a collection, an upload, a board dressed behind the page — counted
    // as the GPU's here, the worst case, since its work says little
    const g = createGovernor();
    let r = g.ratio;
    for (let s = 0; s < 40; s++) {
      r = g.frame(0.1, 4);
      r = play(g, 3, FPS);
    }
    expect(r).toBe(TOP);
  });
});

describe('a phone that misses frames on the GPU steps down, one step at a time', () => {
  it('forty-five frames a second steps down after `settle`, not before', () => {
    const g = createGovernor();
    expect(play(g, A.quiet + A.settle * 0.5, 45)).toBe(TOP);
    expect(play(g, A.settle + A.window, 45)).toBe(A.steps[1]);
  });

  it('…and on down to the floor, never past it', () => {
    const g = createGovernor();
    expect(play(g, 60, 30)).toBe(FLOOR);
  });

  it('frames missed by the CPU cost the picture nothing', () => {
    // a frame whose own work is most of its budget: fewer pixels cannot help it
    const g = createGovernor();
    expect(play(g, 60, 45, (1000 / FPS) * 0.9)).toBe(TOP);
  });
});

describe('a step back up is earned, and remembered when it fails', () => {
  it('clean frames step back up after `hold`', () => {
    const g = createGovernor();
    play(g, A.quiet + A.settle + A.window + 1, 45);
    expect(g.ratio).toBe(A.steps[1]);
    expect(play(g, A.hold * 0.5, FPS)).toBe(A.steps[1]);
    expect(play(g, A.hold, FPS)).toBe(TOP);
  });

  it('a step up undone doubles the next wait, so a phone at the edge does not flip', () => {
    // the edge: at the top ratio it misses, one step down it holds
    const g = createGovernor();
    let changes = 0;
    let last = g.ratio;
    for (let t = 0; t < 300;) {
      const dt = g.ratio === TOP ? 1 / 45 : 1 / FPS;
      t += dt;
      const r = g.frame(dt, 4);
      if (r !== last) { changes++; last = r; }
    }
    // without the backoff a flip there and back every `hold` + `settle`
    // seconds, fifty over five minutes; with it the waits run 8, 16, 32, 64
    expect(changes).toBeLessThan(16);
  });
});

describe('the first frames back are not judged', () => {
  it('a burst of long frames right after a screen costs nothing', () => {
    const g = createGovernor();
    play(g, 10, FPS);
    g.idle();
    // the uploads and the gap land in the first frames back
    for (let i = 0; i < 4; i++) g.frame(0.1, 4);
    expect(play(g, 1, FPS)).toBe(TOP);
  });

  it('idle forgets a window that was about to step', () => {
    const g = createGovernor();
    play(g, A.quiet + A.settle * 0.9, 40);
    g.idle();
    expect(play(g, A.quiet + A.settle * 0.9, 40)).toBe(TOP);
  });
});
