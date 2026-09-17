// Dismemberment's table, held headless. The flight is render-side and the
// GPU harness looks at it; what a test can hold is the anatomy: a detached
// part must be a CLOSED subtree of the bone table — a part that leaves a
// child behind hangs a hand in the air where the wrist was — and the split
// between what the living give up and what only a kill takes is a rule
// (`PARTS[..].live`), not a habit.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { B, BONES, BONE_NAMES, PARENT, PARTS, PART_BONES_MAX } from '../src/render/body.ts';
import { breakSigOf } from '../src/render/gait.ts';

const D = CONFIG.render.dismember;

describe('the detachable parts', () => {
  it('every part is a closed subtree: nothing leaves without its parent, nothing stays under what left', () => {
    for (const p of PARTS) {
      const inPart = new Set(p.bones);
      expect(p.bones[0]).toBe(p.root);
      for (const b of p.bones) {
        if (b === p.root) continue;
        expect(inPart.has(PARENT[b]), `${BONE_NAMES[b]} of ${p.key} leaves without its parent`).toBe(true);
      }
      // the closure the other way: no bone OUTSIDE the part hangs off one inside
      for (let b = 0; b < BONE_NAMES.length; b++) {
        if (inPart.has(b) || PARENT[b] < 0) continue;
        expect(inPart.has(PARENT[b]), `${BONE_NAMES[b]} stays behind under ${p.key}`).toBe(false);
      }
    }
  });

  it('masks say exactly what the bone lists say, and no two parts share a bone', () => {
    let all = 0;
    for (const p of PARTS) {
      const m = p.bones.reduce((acc, b) => acc | (1 << b), 0);
      expect(p.mask).toBe(m);
      expect(all & p.mask).toBe(0);
      all |= p.mask;
      expect(p.bones.length).toBeLessThanOrEqual(PART_BONES_MAX);
    }
  });

  it('the living give up forearms; the head, and the eyes with it, is a kill\'s alone', () => {
    for (const p of PARTS) {
      const hasEye = p.bones.some((b) => BONES[BONE_NAMES[b]].color === 'eye');
      if (p.live) expect(hasEye, `${p.key} may leave a living body and carries an eye`).toBe(false);
    }
    const head = PARTS.find((p) => p.key === 'head')!;
    expect(head.live).toBe(false);
    expect(head.bones).toContain(B.eyeL);
    expect(head.bones).toContain(B.eyeR);
    expect(PARTS.filter((p) => p.live).length).toBeGreaterThanOrEqual(2);
  });

  it('the break rolls are pure in (id, gen) and land in range', () => {
    for (const [id, gen] of [[0, 0], [7, 3], [31, 12], [12, 99]]) {
      const a = breakSigOf(id, gen);
      expect(a).toEqual(breakSigOf(id, gen));
      for (const k of ['head', 'extra', 'toss', 'spin'] as const) {
        expect(a[k]).toBeGreaterThanOrEqual(0);
        expect(a[k]).toBeLessThan(1);
      }
    }
    // …and gen matters: the same slot killed twice does not break the same way
    expect(breakSigOf(5, 1).head).not.toBe(breakSigOf(5, 2).head);
  });

  it('the dismember row is sane', () => {
    expect(D.pool).toBeGreaterThan(0);
    expect(Number.isInteger(D.pool)).toBe(true);
    for (const k of ['launch', 'launchPerKnock', 'up', 'upVary', 'gravity', 'spin', 'bounce', 'settle', 'eyeFade'] as const) {
      expect(Number.isFinite(D[k]), k).toBe(true);
    }
    expect(D.headChance).toBeGreaterThanOrEqual(0);
    expect(D.headChance).toBeLessThanOrEqual(1);
    expect(D.extra).toBeGreaterThanOrEqual(0);
    expect(D.extra).toBeLessThanOrEqual(1);
  });
});
