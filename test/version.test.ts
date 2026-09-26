// The sim's version (`sim/version.ts`): the standings' server refuses a run
// from another version, so the number must move whenever the sim plays
// differently. The Lodge played by the scripted player on every ball, shield
// and role is folded into one fingerprint, held to the one recorded here.
//
// When this fails, the sim or a table it reads plays differently (a tuning
// change counts). Bump `SIM_VERSION` and record the new fingerprint under the
// new number. Never re-record an old number's.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, PADDLE_KINDS, ROLE_KINDS } from '../src/config.ts';
import { hashSim } from '../src/sim/replay.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import { scriptedLodge } from './helpers.ts';

/** the fingerprint each version played to */
const RECORDED: Record<number, number> = {
  1: 0x7c028378,
  2: 0xbe81b3fe,
  3: 0x4160eb10,
  4: 0x3a120650,
  5: 0xa809d2e8,
  6: 0x47a298d1,
  7: 0x792dbd12,
};

function fingerprint(): number {
  let h = 0x811c9dc5;
  const fold = (v: number): void => { h = Math.imul(h ^ v, 0x01000193) >>> 0; };
  for (const ball of BALL_KINDS) fold(hashSim(scriptedLodge({ ball, paddle: 'cordon', role: 'sentry' }, 20)));
  for (const paddle of PADDLE_KINDS) fold(hashSim(scriptedLodge({ ball: 'standard', paddle, role: 'sentry' }, 20)));
  for (const role of ROLE_KINDS) fold(hashSim(scriptedLodge({ ball: 'standard', paddle: 'cordon', role }, 20)));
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
