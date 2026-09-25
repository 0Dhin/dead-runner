// How a body comes to rest: `corpsePose` draws a sprawl, `flattenCorpse`
// presses it into the ground plane. The pose is `npm run shots`' to judge;
// what is held here is the bound on how far off the road a limb may stay.
import { describe, expect, it } from 'vitest';
import { B, BONE_COUNT, BONE_NAMES, PARENT } from '../src/render/body.ts';
import { corpsePose, flattenCorpse, gaitSigOf, makePose } from '../src/render/gait.ts';

/** the summed X from the root down to each bone, after the press */
function chainRise(t: Float32Array): Float32Array {
  const rise = new Float32Array(BONE_COUNT);
  for (let i = 0; i < BONE_COUNT; i++) {
    const p = PARENT[i];
    rise[i] = (p < 0 ? 0 : rise[p]) + t[i * 3];
  }
  return rise;
}

describe('a corpse pressed flat', () => {
  it('never lets a whole LIMB rise more than the cap, however the joints stack', () => {
    // X accumulates down a chain, so joints each inside `CORPSE_RISE` can
    // still sum to a raised arm; the press has to clamp the chain. 2000
    // signatures cover every sprawl row against the per-body variation.
    let worst = 0;
    let worstAt = '';
    const t = makePose();
    for (let id = 0; id < 2000; id++) {
      for (const away of [1, -1]) {
        corpsePose(t, gaitSigOf(id));
        flattenCorpse(t, away);
        const rise = chainRise(t);
        for (let i = 0; i < BONE_COUNT; i++) {
          const up = rise[i] * away;
          if (up > worst) { worst = up; worstAt = `${BONE_NAMES[i]} (sig ${id}, away ${away})`; }
        }
      }
    }
    expect(worst, `worst chain was ${worst.toFixed(3)} at ${worstAt}`).toBeLessThanOrEqual(0.45 + 1e-6);
  });

  it('still lets a limb off the road at all — a corpse is not a plank', () => {
    // Why the cap is 0.45 and not 0: a body pressed perfectly flat reads as
    // a plank, so some body in the space must still be lifting an arm.
    let best = 0;
    const t = makePose();
    for (let id = 0; id < 2000; id++) {
      corpsePose(t, gaitSigOf(id));
      flattenCorpse(t, 1);
      const rise = chainRise(t);
      for (let i = 0; i < BONE_COUNT; i++) best = Math.max(best, rise[i]);
    }
    expect(best).toBeGreaterThan(0.3);
  });

  it('digs a limb in rather than clamping it, so a sag still reads as limp', () => {
    const t = makePose();
    corpsePose(t, gaitSigOf(3));
    const beforeShin = t[B.shinL * 3];
    flattenCorpse(t, 1);
    // the rows bend shins BACK (negative X); the press keeps a fraction of it
    expect(beforeShin).toBeLessThan(0);
    expect(t[B.shinL * 3]).toBeLessThan(0);
    expect(t[B.shinL * 3]).toBeGreaterThan(beforeShin);
  });
});
