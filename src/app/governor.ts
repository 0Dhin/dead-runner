// THE PIXEL RATIO FOLLOWS THE FRAMES (`render.perf.adapt`, 2026-09-23).
//
// What a phone feels is FILL, and the device pixel ratio is the one lever
// that moves all of it. Measured on a frozen busy street frame (the
// performance pass): 1.5 in place of 2 took a third off the GPU's time and 1
// took half — more than any single part of the scene costs. A tier chosen at
// boot cannot use that, because the screen says nothing about the GPU behind
// it: every phone would pay the lower ratio for the sake of the slowest.
//
// So the ratio is a GOVERNOR over frames drawn IN PLAY. It steps down one
// step when the drawn rate has sat under `low` of the cap for `settle`
// seconds, and back up after `hold` seconds at or over `high`. Three rules
// keep it honest:
//
// - A MISS HAS TO BE THE GPU'S. A frame whose own work (the sim's steps,
//   the posing, the draw calls) is most of its budget was missed by the CPU,
//   and fewer pixels cannot help it — so those frames count as neither.
// - A STEP UP UNDONE IS REMEMBERED. A phone right at the edge of the higher
//   ratio would otherwise flip between two every `hold` seconds; each step up
//   that is undone inside its own hold doubles the next hold, to `holdMax`.
// - THE FIRST FRAMES BACK ARE NOT JUDGED. After a screen, a pause or a boot
//   the first frame's dt carries the gap and the first uploads land; `quiet`
//   seconds pass before anything counts. A STEP IS A FRESH START for the same
//   reason: the canvas is reallocated at the new ratio, and the rate smoothed
//   at the old one would otherwise count against the new.
//
// Pure and headless like `pace.ts`: the loop hands it each frame in play and
// says when play stopped, and it answers the ratio to draw at.

import { CONFIG } from '../config.ts';

type Adapt = typeof CONFIG.render.perf.adapt;

export interface Governor {
  /** a frame drawn IN PLAY: its dt in seconds and its own work in ms.
   *  Answers the pixel ratio to draw at, which changes rarely. */
  frame(dt: number, workMs: number): number;
  /** a frame NOT in play (a screen is up, the board is paused): the window
   *  forgets what it saw, the ratio and the backoff stay */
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
  /** seconds since the last step UP, to know when one was undone */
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
