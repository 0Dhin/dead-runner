// How often the game draws (docs/systems/performance.md). At most
// `render.perf.fps`: over the cap only every Nth display frame runs, the rest
// skipped whole, their time landing in the next frame's dt. N is the rate
// over the cap, FLOORED — rounding put a 90 Hz panel on its own threshold and
// flipped N frame by frame. Floored, a display under twice the cap keeps its
// rate and none lands below the cap; `test/pace.test.ts` holds the table.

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

      // the whole Hz, so a panel a hair either side of a boundary always lands
      // on the same N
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
