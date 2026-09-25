// The Last Lodge's daily standings — the rules the game and the server share.
// Everyone plays the same waves with the same kit on the same day. A score is
// never taken on trust: the server replays the run's input log here and ranks
// what the replay reached. See docs/systems/standings.md.

import type { SceneKind } from '../config.ts';
import { daySeed } from './daily.ts';
import { dailyKit } from './kit.ts';
import { Run, plainBearer, type RunOpts } from './run.ts';
import { decodeFrames, rebuild } from '../sim/replay.ts';

/** the Lodge's key: the code's word, never the player's */
export const LODGE: SceneKind = 'illuminati';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * Which days a run may still be sent for, at `now` (ms). The day is the
 * player's local date, so a date is "today" somewhere for about fifty hours
 * (UTC+14 to UTC−12). `grace` lets a run begun before a player's midnight
 * arrive after it.
 */
export function openDays(now: number, grace = 2 * HOUR): { first: number; last: number } {
  return { first: Math.floor((now - 12 * HOUR - grace) / DAY), last: Math.floor((now + 14 * HOUR) / DAY) };
}

export function dayOpen(day: number, now: number): boolean {
  const { first, last } = openDays(now);
  return Number.isInteger(day) && day >= first && day <= last;
}

/**
 * A siege's options for a day: the day's seed, the day's kit, Easy. The app
 * makes every siege night from these and the server replays on exactly
 * these, so the two cannot drift.
 */
export function siegeOpts(place: SceneKind, day: number): RunOpts {
  const kit = dailyKit(day);
  return { place, tier: 'easy', seed: daySeed(day), paddle: kit.paddle, ball: kit.ball, bearer: plainBearer(kit.role), day };
}

export const lodgeRun = (day: number): Run => new Run(siegeOpts(LODGE, day));

/** a run as it is sent: the day, the log in bytes (`encodeFrames`), the
 *  ticks it opened and ended at, and the hash the player's sim reached */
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
 * Replay a run and say what it scored, through `rebuild`. A log that is not
 * one, or whose frames fall outside the run it claims, is refused before a
 * tick is played; an impossible length or an unreached hash by `rebuild`.
 */
export function verifyLodge(r: LodgeRun): Verdict {
  const frames = decodeFrames(r.log);
  if (!frames || !Number.isSafeInteger(r.startedAt) || !Number.isSafeInteger(r.ticks) || r.startedAt < 0) return { ok: false, why: 'log' };
  if (frames.length > 0 && (frames[0].tick < r.startedAt || frames[frames.length - 1].tick > r.ticks)) return { ok: false, why: 'log' };
  const run = lodgeRun(r.day);
  const sim = rebuild(run.seed, run.board(), { startedAt: r.startedAt, ledger: run.ledger(), frames, ticks: r.ticks, hash: r.hash });
  return sim ? { ok: true, score: sim.score, wave: Math.max(0, sim.waveOn) } : { ok: false, why: 'replay' };
}
