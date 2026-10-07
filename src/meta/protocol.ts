// The standings' protocol: every shape the game (`app/standings.ts`), the
// server (`api/`) and `scripts/api-smoke.ts` exchange, stated once. `fromWire`
// checks every field, since the server reads from anyone; the game reads the
// answers defensively all the same.

import { SIM_VERSION } from '../sim/version.ts';
import type { LodgeRun } from './lodge.ts';
import type { NameRefusal } from './names.ts';

export const PLATFORMS = ['web', 'ios', 'android', 'wavedash'] as const;
export type Platform = (typeof PLATFORMS)[number];

/** a run as it travels: the log in base64, the sim it was played on (a run
 *  from another version is refused as that, not as a forgery), and what
 *  sent it */
export interface LodgeWire {
  sim: number;
  platform: Platform;
  day: number;
  startedAt: number;
  ticks: number;
  hash: number;
  log: string;
}

export function toWire(r: LodgeRun, platform: Platform): LodgeWire {
  let s = '';
  // in pieces: spreading a whole log into one call can pass an engine's
  // argument limit
  for (let i = 0; i < r.log.length; i += 0x8000) s += String.fromCharCode(...r.log.subarray(i, i + 0x8000));
  return { sim: SIM_VERSION, platform, day: r.day, startedAt: r.startedAt, ticks: r.ticks, hash: r.hash >>> 0, log: btoa(s) };
}

/** a run off the wire, every field checked, or null */
export function fromWire(raw: unknown): { sim: number; platform: Platform; run: LodgeRun } | null {
  if (!raw || typeof raw !== 'object') return null;
  const w = raw as Record<string, unknown>;
  const whole = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
  if (!whole(w.sim) || !whole(w.day) || !whole(w.startedAt) || !whole(w.ticks) || !whole(w.hash) || typeof w.log !== 'string') return null;
  if (!PLATFORMS.includes(w.platform as Platform)) return null;
  let log: Uint8Array;
  try { log = Uint8Array.from(atob(w.log), (c) => c.charCodeAt(0)); } catch { return null; }
  return { sim: w.sim, platform: w.platform as Platform, run: { day: w.day, startedAt: w.startedAt, ticks: w.ticks, hash: w.hash >>> 0, log } };
}

export interface PlayerCard {
  id: string;
  name: string;
  /** chosen by the player, rather than given */
  named: boolean;
  /** a host's player's picture, as the host's SDK hands it; null for a
   *  player of ours */
  avatar?: string | null;
}

/** the credential, answered once when the player is made; the server keeps
 *  only its hash */
export interface PlayerKey extends PlayerCard {
  key: string;
}

/** how much of a day is read by default, and the most a request may ask
 *  for (`GET /v1/lodge/:day?top=`) */
export const TOP = 10;
export const TOP_MAX = 100;

export interface Standing {
  rank: number;
  id: string;
  /** null once the name has been hidden by reports */
  name: string | null;
  /** a host's player's picture; null for a player of ours, and for a hidden
   *  name */
  avatar?: string | null;
  score: number;
  wave: number;
  /** the asker's own */
  you: boolean;
}

/** the standings among a host's friends: `POST /v1/lodge/:day/friends`
 *  with the friends' subjects as the host names them (at most `FRIENDS_MAX`);
 *  the answer is a `DayStandings` whose `top` is every friend on the day and
 *  the asker, each at their place among everyone, and whose `total` counts
 *  them */
export interface FriendsAsk {
  subjects: string[];
}
export const FRIENDS_MAX = 200;

/** `around` is your neighbours when you stand below the top */
export interface DayStandings {
  day: number;
  total: number;
  top: Standing[];
  around?: Standing[];
  you?: { rank: number; score: number; wave: number };
  me?: PlayerCard;
}

export interface NameAnswer {
  name: string;
  named: boolean;
}

/** the answer to a run: your best of the day, and whether this run was it */
export interface Placement {
  best: { score: number; wave: number; rank: number };
  total: number;
  improved: boolean;
}

/** the `error` of every answer that is not 2xx */
export type Refusal =
  | 'auth' | 'limit' | 'bad' | 'notfound' | 'busy' | 'server' | 'https' | 'banned'
  // a run: played on another sim, not a log, a day that is shut, a replay
  // that does not land, a score of nothing
  | 'version' | 'log' | 'day' | 'replay' | 'empty'
  // a name, in `meta/names.ts`'s words
  | NameRefusal;
