// A sheet let go (docs/systems/shell-and-kit.md): where it sits under the
// finger and what a release does are pure, so they are held here. The feel
// in a real browser is `scripts/smoke.mjs`'s.

import { describe, expect, it } from 'vitest';
import { CLOSE_AT, FLICK, GIVE, follow, letGo } from '../src/ui/sheet-drag.ts';

describe('a sheet under the finger', () => {
  it('follows it down one to one', () => {
    for (const dy of [0, 1, 40, 300]) expect(follow(dy)).toBe(dy);
  });

  it('gives when pulled up, less and less, and never past its give', () => {
    let last = 0;
    for (const dy of [-1, -10, -40, -200]) {
      const at = follow(dy);
      expect(at).toBeLessThan(last);
      expect(Math.abs(at)).toBeLessThan(Math.abs(dy));
      last = at;
    }
    expect(follow(-100000)).toBeGreaterThanOrEqual(-GIVE);
  });
});

describe('a sheet let go', () => {
  const h = 600;

  it('goes past its line, and springs back short of it', () => {
    expect(letGo(h * CLOSE_AT, h, 0)).toBe('close');
    expect(letGo(h * CLOSE_AT - 1, h, 0)).toBe('stay');
    expect(letGo(h, h, 0)).toBe('close');
  });

  it('goes on a flick down however short the pull, and stays on a flick back up however long', () => {
    expect(letGo(8, h, FLICK)).toBe('close');
    expect(letGo(h * 0.9, h, -FLICK)).toBe('stay');
  });

  it('never goes from where it rose to, or from above it', () => {
    expect(letGo(0, h, FLICK * 4)).toBe('stay');
    expect(letGo(-10, h, FLICK * 4)).toBe('stay');
  });
});
