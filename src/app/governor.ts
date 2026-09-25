// The pixel ratio follows the frames drawn in play (`render.perf.adapt`;
// docs/systems/performance.md). A phone feels fill, and the ratio moves all of
// it, but the screen says nothing about the GPU behind it — so it steps down
// after `settle` s under `low` of the cap and back up after `hold` s at `high`.
//
// - A miss has to be the GPU's: a frame whose own work is most of its budget
//   was missed by the CPU, and counts as neither.
// - A step up undone inside its hold doubles the next hold (to `holdMax`), so
//   a phone at the edge does not flip between two ratios.
// - The first `quiet` seconds back from a screen, a pause or a step are not
//   judged: the first dt carries the gap and the canvas was reallocated.
//
// Pure and headless like `pace.ts`.

import { CONFIG } from '../config.ts';

type Adapt = typeof CONFIG.render.perf.adapt;

export interface Governor {
  /** a frame drawn in play: its dt in s and its own work in ms. Answers the
   *  pixel ratio to draw at. */
  frame(dt: number, workMs: number): number;
  /** a frame not in play: the window forgets, the ratio and backoff stay */
  idle(): void;
  /** the ratio it is drawing at now */
  readonly ratio: number;
}

export function createGovernor(A: Adapt = CONFIG.render.perf.adapt, fps: number = CONFIG.render.perf.fps): Governor {
  const budget = 1000 / fps;
  let at = 0;
  /** the drawn frame time and the frame's own work, smoothed, in ms */
  let ms = budget;
  let work = 0;
  /** seconds of missed frames, of clean frames, of play since `idle` */
  let under = 0;
  let over = 0;
  let quiet = 0;
  let hold = A.hold;
  /** seconds since the last step up, to know when one was undone */
  let sinceUp = Infinity;
  /** start judging afresh: after play stopped, and after every step */
  const forget = (): void => {
    under = over = quiet = 0;
    ms = budget;
    work = 0;
  };

  return {
    get ratio() { return A.steps[at]; },
    frame(dt, workMs) {
      if (quiet < A.quiet) { quiet += dt; return A.steps[at]; }
      const k = Math.min(1, dt / A.window);
      ms += (dt * 1000 - ms) * k;
      work += (workMs - work) * k;
      sinceUp += dt;
      const rate = 1000 / ms;
      if (rate < A.low * fps && work < A.work * budget) { under += dt; over = 0; }
      else if (rate >= A.high * fps) { over += dt; under = 0; }
      else { under = 0; over = 0; }
      if (under >= A.settle && at < A.steps.length - 1) {
        at++;
        if (sinceUp < hold) hold = Math.min(A.holdMax, hold * 2);
        forget();
      } else if (over >= hold && at > 0) {
        at--;
        sinceUp = 0;
        forget();
      }
      return A.steps[at];
    },
    idle: forget,
  };
}
