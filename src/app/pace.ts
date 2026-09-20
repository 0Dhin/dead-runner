// HOW OFTEN THE GAME DRAWS, and it is not "every animation frame".
//
// THE PHONE IS THE BUDGET and what a phone feels is pixels per second
// (`render.perf`), so a 120 Hz display is twice the GPU work of a 60 Hz one
// for a game whose sim is fixed-step and indifferent to either. The loop
// therefore runs at most `render.perf.fps`: when the display is well over the
// cap, only every Nth frame runs — the rest are skipped WHOLE, no dt, no
// step, no draw — and the time they covered lands in the next frame's dt.
//
// N IS THE RATE OVER THE CAP, FLOORED — and the floor is the whole of the
// rule, not a rounding taste. It was `hz > cap * 1.5 ? round(hz / cap) : 1`
// until this was pulled out and tested (2026-09-20), and that had a 90 Hz
// panel sitting EXACTLY on its threshold: the measured rate wobbles either
// side of 90 with any jitter at all, so `every` flipped between 1 and 2 frame
// by frame and the display drew ~69 fps in an alternating stutter — the exact
// judder the threshold was there to prevent. Measured, not reasoned: ±0.02 ms
// of jitter, less than any real display has, was enough.
//
// Flooring removes the threshold rather than moving it. A display under twice
// the cap keeps its own rate (90 -> 90), and the result can never land BELOW
// the cap, which rounding could: a 150 Hz panel rounded to every-3 and drew
// 50. The table it produces is the one the cap was authored against —
// 60 -> 60, 90 -> 90, 120 -> 60, 144 -> 72, 240 -> 60 — and
// `test/pace.test.ts` holds it there.

/** the state a frame needs, or null when this frame is skipped whole */
export interface Frame {
  /** seconds since the last frame that was NOT skipped, clamped */
  dt: number;
  /** the display's measured rate */
  hz: number;
  /** a smoothed count of the frames actually rendered */
  fps: number;
}

export interface Pace {
  /** Ask whether to draw. `cap` is the ceiling in frames per second, or
   *  Infinity when the player has lifted it (`Settings.frameRate`). */
  frame(now: number, cap: number): Frame | null;
}

/** a tab-out is not a physics event: the longest dt the game will ever see */
const MAX_DT = 0.1;
export function createPace(now: number, assumedHz = 60): Pace {
  let rafMs = 1000 / assumedHz;
  let lastRaf = now;
  let last = now;
  let count = 0;
  let fps = assumedHz;

  return {
    frame(t, cap) {
      const raw = t - lastRaf;
      lastRaf = t;
      // a frame either side of a stall says nothing about the display
      if (raw > 0 && raw < 100) rafMs += (raw - rafMs) * 0.1;
      const hz = 1000 / rafMs;

      // the whole Hz, because the decision must not wobble with the
      // measurement: a panel a hundredth of a frame either side of a
      // boundary has to land on the same N every time
      const every = Math.max(1, Math.floor(Math.round(hz) / cap));
      if (++count % every !== 0) return null;

      let dt = (t - last) / 1000;
      last = t;
      if (dt > MAX_DT) dt = MAX_DT;
      fps += (1 / Math.max(1e-3, dt) - fps) * 0.05;
      return { dt, hz, fps };
    },
  };
}
