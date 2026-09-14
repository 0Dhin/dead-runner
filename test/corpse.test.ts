// HOW A BODY COMES TO REST. `corpsePose` draws a sprawl and varies it;
// `flattenCorpse` presses the result into the ground plane. The pose itself
// is a picture and only `npm run shots` can judge it — what IS testable, and
// what went wrong, is the BOUND: how far off the road the press may leave a
// limb.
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
    // The bug: the press clamped each joint on its own, and X accumulates
    // down a chain — an upper arm at 0.35, a forearm at 0.8 and a finger at
    // 0.35 are each inside `CORPSE_RISE` and sum to 1.5 radians of raised
    // arm. Measured over 87 settled corpses on ten boards, the worst reached
    // 56 % of its body's standing height: propped on one elbow.
    //
    // 2000 signatures is every sprawl row against the whole spread of the
    // per-body variation, which is the space a real board draws from.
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
    // The other failure, and the reason the cap is 0.45 and not 0. A body
    // pressed perfectly flat reads as a plank; `CORPSE_DIG` exists for the
    // same reason at the other end. Some body, somewhere in the space, must
    // still be lifting an arm.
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
