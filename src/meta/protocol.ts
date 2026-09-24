// THE STANDINGS' PROTOCOL (2026-09-23) — what the game and the server say to
// each other, stated once. The server (`api/`) builds these answers, the game
// (`app/standings.ts`) reads them, and `scripts/api-smoke.ts` speaks both
// sides; a shape written three times is three shapes that drift.
//
// A run travels as JSON with its log in base64 and the version of the sim
// that played it (`toWire`), and the server takes it back with `fromWire`,
// which checks every field — it reads from anyone. The answers are typed here
// and read defensively by the game all the same: a server on another version,
// or a proxy's error page, is not trusted either.

import { SIM_VERSION } from '../sim/version.ts';
import type { LodgeRun } from './lodge.ts';
import type { NameRefusal } from './names.ts';

/** what sends a run: the web build, or one of the native apps */
export const PLATFORMS = ['web', 'ios', 'android'] as const;
export type Platform = (typeof PLATFORMS)[number];

/** a run as it travels: the log's bytes in base64, the sim it was played on
 *  (`sim/version.ts`) — a run from another version will not replay here, and
 *  is refused as that rather than as a forgery — and what sent it */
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
  // in pieces, because spreading forty thousand bytes into one call is past
  // what some engines allow a call's arguments
  for (let i = 0; i < r.log.length; i += 0x8000) s += String.fromCharCode(...r.log.subarray(i, i + 0x8000));
  return { sim: SIM_VERSION, platform, day: r.day, startedAt: r.startedAt, ticks: r.ticks, hash: r.hash >>> 0, log: btoa(s) };
}

/** a run off the wire, the sim it says it was played on and what sent it,
 *  every field checked — or null */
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

/** a player as anyone may see them */
export interface PlayerCard {
  id: string;
  name: string;
  /** chosen by the player, rather than given */
  named: boolean;
}

/** …and the credential that is the player, answered ONCE, when they are
 *  made; the device keeps it and the server keeps only its hash */
export interface PlayerKey extends PlayerCard {
  key: string;
}

/** HOW MUCH OF A DAY is read: the top a place's page shows, and the most
 *  a request may ask for (`GET /v1/lodge/:day?top=`) — the whole-day page */
export const TOP = 10;
export const TOP_MAX = 100;

/** one place on a day's standings */
export interface Standing {
  rank: number;
  id: string;
  /** null once the name has been hidden by reports */
  name: string | null;
  score: number;
  wave: number;
  /** the asker's own */
  you: boolean;
}

/** a day's standings: the top, your neighbours when you stand below it,
 *  your place, and who the server says you are */
export interface DayStandings {
  day: number;
  total: number;
  top: Standing[];
  around?: Standing[];
  you?: { rank: number; score: number; wave: number };
  me?: PlayerCard;
}

/** the answer to a name chosen */
export interface NameAnswer {
  name: string;
  named: boolean;
}

/** the answer to a run: the player's best of the day where it now stands,
 *  how many are on the day, and whether this run was the new best */
export interface Placement {
  best: { score: number; wave: number; rank: number };
  total: number;
  improved: boolean;
}

/** why a request was refused — the `error` of every answer that is not 2xx */
export type Refusal =
  | 'auth' | 'limit' | 'bad' | 'notfound' | 'busy' | 'server' | 'https' | 'banned'
  // a run: played on another sim, not a log, a day that is shut, a replay
  // that does not land, a score of nothing
  | 'version' | 'log' | 'day' | 'replay' | 'empty'
  // a name, in `meta/names.ts`'s words
  | NameRefusal;
