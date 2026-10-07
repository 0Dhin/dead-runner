// The sim's version (`sim/version.ts`): the standings' server refuses a run
// from another version, so the number must move whenever the sim plays
// differently. The Lodge played by the scripted player on every ball, shield
// and role, every ball and shield again at its last mark, and a board spent
// from a bag (switched, lost down to the Standard, on a plain shield and a
// sticky one), are folded into one fingerprint, held to the one recorded here.
//
// When this fails, the sim or a table it reads plays differently (a tuning
// change counts). Bump `SIM_VERSION` and record the new fingerprint under the
// new number. Never re-record an old number's.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, PADDLE_KINDS, ROLE_KINDS } from '../src/config.ts';
import { hashSim } from '../src/sim/replay.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import type { SimInput } from '../src/sim/types.ts';
import { SWAP, bagged, follow, loseRally, scriptedLodge, ticks } from './helpers.ts';

/** the fingerprint each version played to */
const RECORDED: Record<number, number> = {
  1: 0x7c028378,
  2: 0xbe81b3fe,
  3: 0x4160eb10,
  4: 0x3a120650,
  5: 0xa809d2e8,
  6: 0x47a298d1,
  7: 0x792dbd12,
  8: 0x7c35d4ce,
  9: 0xafbad8cb,
  10: 0x753fcb9b,
  11: 0xd6460fa6,
};

/** a bag played through: switched at the serve, a rally played by `follow`
 *  with the switch pressed now and then (mid-rally it must do nothing), then
 *  every rally lost until the bag is down to the Standard */
function spentBag(paddle: 'cordon' | 'net'): number {
  const sim = bagged('frost', { frost: 2, wildfire: 1, void: 1 }, 7, paddle);
  sim.step(SWAP);
  const input: SimInput = { move: 0, target: NaN, launch: false };
  for (let t = 0; t < ticks(12) && sim.phase !== 'over'; t++) {
    follow(sim, input);
    input.swap = t % 97 === 0;
    sim.step(input);
  }
  for (let i = 0; i < 5 && sim.phase !== 'over'; i++) loseRally(sim);
  return hashSim(sim);
}

function fingerprint(): number {
  let h = 0x811c9dc5;
  const fold = (v: number): void => { h = Math.imul(h ^ v, 0x01000193) >>> 0; };
  for (const ball of BALL_KINDS) fold(hashSim(scriptedLodge({ ball, paddle: 'cordon', role: 'sentry' }, 20)));
  for (const paddle of PADDLE_KINDS) fold(hashSim(scriptedLodge({ ball: 'standard', paddle, role: 'sentry' }, 20)));
  for (const role of ROLE_KINDS) fold(hashSim(scriptedLodge({ ball: 'standard', paddle: 'cordon', role }, 20)));
  // the marks are a table the sim reads through the run's mods
  for (const ball of BALL_KINDS) fold(hashSim(scriptedLodge({ ball, paddle: 'cordon', role: 'sentry', marks: { [ball]: 2 } }, 20)));
  for (const paddle of PADDLE_KINDS) fold(hashSim(scriptedLodge({ ball: 'standard', paddle, role: 'sentry', marks: { [paddle]: 2 } }, 20)));
  fold(spentBag('cordon'));
  fold(spentBag('net'));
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
