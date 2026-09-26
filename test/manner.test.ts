// How a survivor moves: every role its own way on its feet, on show and at a
// cleared board; a person's build and traits folded into a manner the same way
// every time; each pose a clean overlay that rests at nothing; and a machine's
// footfall a short tuned step, never the static a held hiss reads as.

import { describe, expect, it } from 'vitest';
import { CONFIG, PLAIN_MANNER, type Habit, type Motion, type RoleKind } from '../src/config.ts';
import { SOUNDS, STEP_STRIDE, STEPS } from '../src/config/audio.ts';
import { mannerOf } from '../src/meta/look.ts';
import { cheerPose, habitPose, showIdlePose } from '../src/render/bearer.ts';
import { makePose } from '../src/render/gait.ts';

const ROLES = Object.keys(CONFIG.roles) as RoleKind[];
const HABITS: Habit[] = ['strap', 'shoulder', 'flex', 'yawn'];

describe('a role moves its own way', () => {
  it('every role steps, idles on show and cheers unlike every other', () => {
    for (const field of ['step', 'show', 'cheer'] as const) {
      const seen = new Set(ROLES.map((r) => CONFIG.roles[r].motion[field]));
      expect(seen.size, field).toBe(ROLES.length);
    }
  });

  it('a machine steps in stop-motion and jolts; a person slumps', () => {
    for (const r of ROLES) {
      const m = CONFIG.roles[r].motion;
      const machine = CONFIG.roles[r].kinds.includes('robot');
      expect(m.step === 'tick', r).toBe(machine);
      expect(m.loss, r).toBe(machine ? 'jolt' : 'slump');
    }
  });
});

describe('a person\'s manner', () => {
  it('is their build\'s weight with no traits, and folds each trait the same way every time', () => {
    expect(mannerOf(1)).toEqual(PLAIN_MANNER);
    expect(mannerOf(1.3).weight).toBe(1.3);
    expect(mannerOf(1, ['deadeye', 'broad'])).toEqual(mannerOf(1, ['deadeye', 'broad']));
    // a deadeye is stiller than a person, a scrounger more restless
    expect(mannerOf(1, ['deadeye']).restless).toBeLessThan(1);
    expect(mannerOf(1, ['scrounger']).restless).toBeGreaterThan(1);
    // hard to kill is not bowed by a lost ball; a broad body is heavier on its feet
    expect(mannerOf(1, ['tough']).stoic).toBe(true);
    expect(mannerOf(1.1, ['broad']).weight).toBeGreaterThan(1.1);
    // the night owl is slow before midnight, the early riser after it
    expect(mannerOf(1, ['owl']).drowsy).toBe('before');
    expect(mannerOf(1, ['lark']).drowsy).toBe('after');
  });

  it('every build has a weight, the heavy the heaviest and the lean the lightest', () => {
    const w = Object.values(CONFIG.people.builds).map((b) => b.weight);
    expect(Math.max(...w)).toBe(CONFIG.people.builds.heavy.weight);
    expect(Math.min(...w)).toBe(CONFIG.people.builds.lean.weight);
  });
});

describe('the poses', () => {
  const clean = (p: Float32Array, at: string): void => {
    for (let i = 0; i < p.length; i++) expect(Number.isFinite(p[i]), `${at} [${i}]`).toBe(true);
  };
  const still = (p: Float32Array): boolean => p.every((v) => v === 0);

  it('every idle, habit and cheer is a finite overlay, and nothing at all at rest', () => {
    const kinds = ROLES.map((r) => CONFIG.roles[r].motion);
    for (const u of [0, 0.3, 0.5, 0.8, 1]) {
      for (const m of kinds) {
        const a = makePose();
        showIdlePose(a, m.show as Motion['show'], u, 1, 2.3);
        clean(a, `${m.show} at ${u}`);
        const b = makePose();
        cheerPose(b, m.cheer, u, 1, 2.3);
        clean(b, `${m.cheer} at ${u}`);
        const r = makePose();
        showIdlePose(r, m.show, u, 0, 2.3);
        cheerPose(r, m.cheer, u, 0, 2.3);
        expect(still(r), `${m.show} and ${m.cheer} at rest`).toBe(true);
      }
      for (const h of HABITS) {
        const a = makePose();
        habitPose(a, h, u, 1);
        clean(a, `${h} at ${u}`);
        const r = makePose();
        habitPose(r, h, u, 0);
        expect(still(r), `${h} at rest`).toBe(true);
      }
    }
  });
});

describe('a machine\'s feet', () => {
  it('are a short, low, tuned step heard every other stride, with no hiss', () => {
    const def = SOUNDS[STEPS.relief];
    expect(STEP_STRIDE.relief).toBeGreaterThan(1);
    expect(def.layers.some((l) => l.kind === 'tone' && l.tuned)).toBe(true);
    for (const l of def.layers) {
      expect(l.kind === 'noise' && l.color === 'white', 'a white hiss').toBe(false);
      if (l.kind === 'tone') expect(l.freq, 'a whine').toBeLessThan(1000);
      if (l.kind === 'noise') expect(l.freq, 'a hiss').toBeLessThan(1000);
      if (l.kind !== 'pings') expect(l.decay, 'a ring that outlasts the stride').toBeLessThan(0.15);
    }
  });
});
