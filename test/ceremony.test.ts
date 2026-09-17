// The clear ceremony's table, held headless. The choreography itself is
// wall-clock and GPU (smoke.mjs proves it lands); what a test can hold is
// the numbers' one hard constraint and the verdicts' shape.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';

const C = CONFIG.render.ceremony;

describe('the clear ceremony', () => {
  it('a verdict answers every star the sim can award', () => {
    // `resolveOutcome` awards 1..3; a verdict is looked up at stars − 1
    expect(CONFIG.score.verdicts.length).toBe(3);
    for (const v of CONFIG.score.verdicts) {
      expect(typeof v).toBe('string');
      expect(v.length).toBeGreaterThan(0);
    }
  });

  it('the recall finishes inside the 900 ms window', () => {
    // the recall runs in SLOWED presentation time (`slow`), and the chrome
    // hides the moment the screen shows — a ball still mid-recall at 900 ms
    // of wall time would pop out of the air. Wall seconds = recall / slow.
    expect(C.recall / C.slow).toBeLessThanOrEqual(0.9);
    expect(C.slow).toBeGreaterThan(0);
    expect(C.slow).toBeLessThanOrEqual(1);
  });

  it('the dawn sweep is a forward morning', () => {
    expect(C.dawn.to).toBeGreaterThan(6);
    expect(C.dawn.to).toBeLessThan(12);
    expect(C.dawn.rise).toBeGreaterThan(0);
    expect(C.dawn.seconds).toBeGreaterThan(1);
    expect(C.redOut).toBeGreaterThan(0);
  });
});
