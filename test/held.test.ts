// Bare hands holding the ball while the bearer moves, posed by the frame
// loop's own accumulator and alpha at a phone's 30 and 60 Hz and a 144 Hz
// panel against the sim's fixed step (`test/held.ts`): the arms ride the hold
// smoothly, and nothing on them turns further in a frame than the arm it sits
// on (docs/systems/render-bodies.md, the caps).

import { describe, expect, it } from 'vitest';
import { between, driveHeld, THUMBS, type HeldFrame } from './held.ts';

const DEG = Math.PI / 180;
/** past this the hold has come up and the stance has set */
const SETTLE = 1.5;

describe('bare hands holding the ball on the move', () => {
  for (const hz of [30, 60, 144]) {
    for (const [name, thumb] of Object.entries(THUMBS)) {
      it(`${name} at ${hz} Hz: no shoulder cap or arm top pops as the arm sways across a half-turn`, () => {
        const frames = driveHeld({ hz, seconds: 6, thumb, jitterMs: 0.3 }).filter((f) => f.t > SETTLE);
        let crossed = 0;
        for (let i = 1; i < frames.length; i++) {
          for (const side of ['L', 'R'] as const) {
            const a = frames[i][side];
            const b = frames[i - 1][side];
            const at = `${side} at ${frames[i].t.toFixed(3)} s`;
            // the hold carries the arm's turn over 180° and back, the case the short way round flips
            if (Math.sign(a.arm.w) !== Math.sign(b.arm.w)) crossed++;
            const arm = between(a.arm, b.arm);
            expect(between(a.cap, b.cap), `${at}: the cap`).toBeLessThanOrEqual(1.5 * arm + 0.5 * DEG);
            expect(between(a.weld, b.weld), `${at}: the arm's top`).toBeLessThanOrEqual(0.5 * arm + 0.5 * DEG);
          }
        }
        expect(crossed, 'the drive never took an arm across a half-turn').toBeGreaterThan(0);
      });
    }
  }

  it('the hands keep to the ball as smoothly at 144 Hz as at 30: the offset moves with the body, not the frame', () => {
    // the most the hand–ball offset moves in a second, by the frame rate: a
    // time base read wrong (the ball off the tick, the hands off the frame)
    // would move it by a tick's travel every frame, faster the more frames
    const pace = (frames: HeldFrame[]): number => {
      let most = 0;
      for (let i = 1; i < frames.length; i++) {
        if (frames[i].t <= SETTLE) continue;
        for (const side of ['L', 'R'] as const) {
          const d0 = frames[i - 1][side].palm.distanceTo(frames[i - 1].ball);
          const d1 = frames[i][side].palm.distanceTo(frames[i].ball);
          most = Math.max(most, Math.abs(d1 - d0) / frames[i].dt);
        }
      }
      return most;
    };
    for (const thumb of Object.values(THUMBS)) {
      const slow = pace(driveHeld({ hz: 30, seconds: 6, thumb, jitterMs: 0.3 }));
      const fast = pace(driveHeld({ hz: 144, seconds: 6, thumb, jitterMs: 0.3 }));
      expect(fast).toBeLessThan(1.5 * slow);
    }
  });
});
