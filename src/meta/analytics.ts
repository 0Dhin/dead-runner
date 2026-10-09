// The game's anonymous events (docs/systems/analytics.md): what the game
// (`app/analytics.ts`) sends, what the server (`api/events.ts`) checks and
// writes, and the columns `npm run analytics` reads back — stated once. An
// event names no player and no device; it is a count with its context.

import { CONFIG, TIERS, type Tier } from '../config.ts';
import { PLATFORMS, type Platform } from './protocol.ts';
import { isObj, isRow } from './salvage.ts';

/** the game came up · a night begun · a night banked · the page went out of sight */
export const EVENT_KINDS = ['open', 'night', 'end', 'hide'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** how a banked night ended (`Outcome` less `running`) */
const ENDINGS = ['dawn', 'overrun', 'left'] as const;
type Ending = (typeof ENDINGS)[number];

/** one event as it travels; a field that does not apply to its kind is `''`
 *  or 0, so every event is the same row */
export interface EventWire {
  kind: EventKind;
  platform: Platform;
  /** the `SIM_VERSION` it was played on, so a change can be read before and after */
  sim: number;
  /** nights finished on this save, lifetime */
  nights: number;
  /** open: calendar days since the save was last written; -1 for a save never written */
  away: number;
  /** night, end: the place and the difficulty */
  place: string;
  tier: string;
  /** end: how the night ended, the boards it reached, a siege's wave */
  outcome: string;
  boards: number;
  wave: number;
  /** end: seconds on boards tonight; hide: seconds the page was in sight since it last came into sight */
  seconds: number;
}

/** a number from anyone, as a whole number inside [lo, hi], or null */
function whole(v: unknown, lo: number, hi: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.min(hi, Math.max(lo, Math.round(v)));
}

/** an event read from anyone: every field checked, a number clamped, and
 *  anything else is null — the server writes only what this answers */
export function fromEventWire(raw: unknown): EventWire | null {
  if (!isObj(raw)) return null;
  const { kind, platform, place, tier, outcome } = raw;
  if (!EVENT_KINDS.includes(kind as EventKind) || !PLATFORMS.includes(platform as Platform)) return null;
  if (place !== '' && !isRow(CONFIG.scenes, place)) return null;
  if (tier !== '' && !TIERS.includes(tier as Tier)) return null;
  if (outcome !== '' && !ENDINGS.includes(outcome as Ending)) return null;
  const sim = whole(raw.sim, 0, 1e6);
  const nights = whole(raw.nights, 0, 1e5);
  const away = whole(raw.away, -1, 3650);
  const boards = whole(raw.boards, 0, 100);
  const wave = whole(raw.wave, 0, 1e4);
  const seconds = whole(raw.seconds, 0, 86_400);
  if (sim === null || nights === null || away === null || boards === null || wave === null || seconds === null) return null;
  return { kind: kind as EventKind, platform: platform as Platform, sim, nights, away, place: place as string, tier: tier as string, outcome: outcome as string, boards, wave, seconds };
}

/** the columns, in the order they are written: `blob1` is `kind`, `double1`
 *  is `sim`. Analytics Engine stores them by position, so a new one goes on
 *  the end and none is ever reordered */
export const EVENT_BLOBS = ['kind', 'platform', 'country', 'place', 'tier', 'outcome'] as const;
export const EVENT_DOUBLES = ['sim', 'nights', 'away', 'boards', 'wave', 'seconds'] as const;

/** one data point: the kind is the index (Analytics Engine samples within
 *  one), the country the edge's two letters for the caller, never more */
export function eventPoint(e: EventWire, country: string): { indexes: string[]; blobs: string[]; doubles: number[] } {
  const blob: Record<(typeof EVENT_BLOBS)[number], string> = { kind: e.kind, platform: e.platform, country: /^[A-Z0-9]{2}$/.test(country) ? country : '', place: e.place, tier: e.tier, outcome: e.outcome };
  return { indexes: [e.kind], blobs: EVENT_BLOBS.map((k) => blob[k]), doubles: EVENT_DOUBLES.map((k) => e[k]) };
}
