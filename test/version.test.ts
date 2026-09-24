// The sim's version (`sim/version.ts`) — the number a run on the wire says it
// was played on. The standings' server refuses a run from another version, so
// the number must move whenever the sim plays differently, and this is what
// makes it: the Lodge played by the scripted player on every ball, shield and
// survivor, folded into one fingerprint, held to the one RECORDED for this
// version.
//
// WHEN THIS FAILS the sim, or a table it reads, now plays differently — a
// tuning change counts, since an old client's run no longer replays on it.
// Bump `SIM_VERSION` and record the new fingerprint under the new number.
// Never re-record an old number's: that is the one lie this can be told.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, PADDLE_KINDS, SURVIVOR_KINDS } from '../src/config.ts';
import { hashSim } from '../src/sim/replay.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import { scriptedLodge } from './helpers.ts';

/** the fingerprint each version played to */
const RECORDED: Record<number, number> = {
  1: 0x7c028378,
  // the roguelike (2026-09-24): the fallen, a marked body the hash folds;
  // and the counters pass — the Ember's four is a brute's alone
  // (`BallDef.vs`), the Void pulls at 2.5, the Comet's charge is one blow
  // a flight of 20, and Medium's budget is 1.3
  2: 0xbe81b3fe,
  // the second counters pass (2026-09-24): a board is what it is called
  // (`board.lean`), the Frost's kill shatters (`chill.burst`), the Arc's
  // chain puts a runner down (`arc.vs`), and the ball table retuned into
  // counters on the reference that can miss
  3: 0x4160eb10,
  // bare hands (2026-09-24): a row with no pips, and the marks' three shield dials
  4: 0x3a120650,
  // the hands are sticky (2026-09-24, later): a bare catch holds the ball
  // and throws it again on a tap, the Net's rule
  5: 0xa809d2e8,
};

function fingerprint(): number {
  let h = 0x811c9dc5;
  const fold = (v: number): void => { h = Math.imul(h ^ v, 0x01000193) >>> 0; };
  for (const ball of BALL_KINDS) fold(hashSim(scriptedLodge({ ball, paddle: 'cordon', survivor: 'sentry' }, 20)));
  for (const paddle of PADDLE_KINDS) fold(hashSim(scriptedLodge({ ball: 'standard', paddle, survivor: 'sentry' }, 20)));
  for (const survivor of SURVIVOR_KINDS) fold(hashSim(scriptedLodge({ ball: 'standard', paddle: 'cordon', survivor }, 20)));
  return h;
}

describe('the sim\'s version', () => {
  it('names the sim that plays today — bump it when the sim plays differently', () => {
    const now = fingerprint();
    expect(now, `the sim plays differently: bump SIM_VERSION to ${Math.max(...Object.keys(RECORDED).map(Number)) + 1} and record 0x${now.toString(16)} for it`).toBe(RECORDED[SIM_VERSION]);
  });

  it('two versions never share a fingerprint', () => {
    const seen = Object.values(RECORDED);
    expect(new Set(seen).size).toBe(seen.length);
  });
});
