// THE LAST LODGE'S DAILY STANDINGS — the rules both ends share (2026-09-23).
//
// Everyone plays the Lodge's siege on the same waves with the same kit on the
// same day (`daySeed`, `dailyKit`), so the day's best runs are a fair
// contest, and each player's BEST RUN OF THE DAY stands on the day's
// standings. A score is never taken on trust: the game sends the run's input
// log and a server replays it here, on this module, and ranks the score the
// REPLAY reached. The sim computes alike on every engine (`sim/exact.ts`), so
// a run played on an iPhone replays to the same hash on a Worker.
//
// Headless, like all of `src/meta/`: the app imports it to know what it may
// send, the Worker (`api/worker.ts`) to check what it was sent, and the tests
// to hold both to one rule.

import type { SceneKind } from '../config.ts';
import { daySeed } from './daily.ts';
import { dailyKit } from './kit.ts';
import { Run, type RunOpts } from './run.ts';
import { decodeFrames, rebuild } from '../sim/replay.ts';

/** the Lodge's key — the code's word, never the player's (`CLAUDE.md`) */
export const LODGE: SceneKind = 'illuminati';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * WHICH DAYS A RUN MAY STILL BE SENT FOR, at a moment (ms since the epoch).
 * The day is the player's LOCAL date (`dayIndex`), as it is for everything
 * daily in the game, so a date is "today" somewhere for about fifty hours —
 * from UTC+14 to UTC−12 — and a board for it takes runs across all of them.
 * `grace` is how long after a player's own midnight a run begun before it may
 * still arrive: a siege can run long, and a phone can be offline for a bit.
 */
export function openDays(now: number, grace = 2 * HOUR): { first: number; last: number } {
  return { first: Math.floor((now - 12 * HOUR - grace) / DAY), last: Math.floor((now + 14 * HOUR) / DAY) };
}

export function dayOpen(day: number, now: number): boolean {
  const { first, last } = openDays(now);
  return Number.isInteger(day) && day >= first && day <= last;
}

/**
 * A SIEGE IS THE DAY'S: its waves drawn from the day's seed, the day's kit
 * (`dailyKit`), its one difficulty — the same for everyone today. The app
 * makes every siege night from these (`newNight`, with its dev switches laid
 * over them) and the server replays a Lodge run on exactly these, so the two
 * cannot drift.
 */
export function siegeOpts(place: SceneKind, day: number): RunOpts {
  const kit = dailyKit(day);
  return { place, tier: 'easy', seed: daySeed(day), paddle: kit.paddle, ball: kit.ball, survivor: kit.survivor, day };
}

/** the Lodge's run on `day` */
export const lodgeRun = (day: number): Run => new Run(siegeOpts(LODGE, day));

/** A RUN AS IT IS SENT: the day, the board's log in bytes (`encodeFrames`),
 *  the tick the board opened at and the tick it ended on, and the hash the
 *  player's own sim reached there (`meta/protocol.ts` is how it travels) */
export interface LodgeRun {
  day: number;
  startedAt: number;
  ticks: number;
  hash: number;
  log: Uint8Array;
}

export type Verdict =
  | { ok: true; score: number; wave: number }
  | { ok: false; why: 'log' | 'replay' };

/**
 * REPLAY A RUN AND SAY WHAT IT SCORED — the way a saved night comes back
 * (`rebuild`): the day's run opened at the tick the log says, the log played
 * into it to its last tick, the hash compared. A log that is not one, or
 * whose frames fall outside the run it claims, is refused before a tick is
 * played; a length no board could have, or a hash the replay does not reach,
 * is refused by `rebuild` — the last is also what a client on another build
 * looks like, refused rather than guessed at.
 */
export function verifyLodge(r: LodgeRun): Verdict {
  const frames = decodeFrames(r.log);
  if (!frames || !Number.isSafeInteger(r.startedAt) || !Number.isSafeInteger(r.ticks) || r.startedAt < 0) return { ok: false, why: 'log' };
  if (frames.length > 0 && (frames[0].tick < r.startedAt || frames[frames.length - 1].tick > r.ticks)) return { ok: false, why: 'log' };
  const run = lodgeRun(r.day);
  const sim = rebuild(run.seed, run.board(), { startedAt: r.startedAt, ledger: run.ledger(), frames, ticks: r.ticks, hash: r.hash });
  return sim ? { ok: true, score: sim.score, wave: Math.max(0, sim.waveOn) } : { ok: false, why: 'replay' };
}
