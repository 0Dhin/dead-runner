// THE STANDINGS, FROM THE GAME'S SIDE (2026-09-23) — behind an interface,
// the way the store is (`app/store.ts`), because the native builds may add a
// second backend (Game Center, Play Games) and the screens must not care.
//
// ONE BACKEND: the standings' own server (`api/`), at the address the build is
// given (`VITE_STANDINGS`), speaking `meta/protocol.ts`. With none the
// standings are OFF — `on` is false and every screen leaves them out — which
// is how the game ships before the server does, and how every harness
// photographs the game the same whatever is running on the machine.
//
// A PLAYER IS MADE SILENTLY, the first time the game needs one (a run to
// send, a name to choose) and never before: the key lives in the save
// (`zb.player`), and a player who never plays the Lodge never becomes one.
// A RUN THAT CANNOT BE SENT WAITS (`zb.outbox`) and goes the next time it
// can — the game starting, the connection coming back, the app coming back
// to the front, another run going through; one the server REFUSES is
// dropped, because it will never be anything but refused (and one played on
// another version of the sim says so: the player is told to update). A
// SEALED session (`?unlock`, dev only) reads the standings and writes
// nothing — no player, no run, no name. A player who has turned POSTING off
// (`Settings.standings`, which leaving the standings does) sends no run and
// lets none that waited go; the standings are still read. NO CALL WAITS FOREVER: a server that
// does not answer inside `TIMEOUT` is one that cannot be reached, so an
// ending never sits on "Checking your run…".

import type { LodgeRun } from '../meta/lodge.ts';
import { NAME_WHY, type NameRefusal } from '../meta/names.ts';
import { type DayStandings, type LodgeWire, type Platform, type PlayerCard, type PlayerKey, type Standing, toWire } from '../meta/protocol.ts';
import { clearPlaced, clearPlayer, loadOutbox, loadPlaced, loadPlayer, saveOutbox, savePlaced, savePlayer } from './save.ts';

/** what sending a run came to, as the ending says it: placed, waiting to be
 *  sent, played on an older version of the game, or refused */
export type Placed =
  | { kind: 'placed'; rank: number; total: number; best: number; improved: boolean; was: number | null }
  | { kind: 'waiting' }
  | { kind: 'stale' }
  | { kind: 'refused' };

export type Renamed =
  | { ok: true; name: string }
  | { ok: false; why: NameRefusal | 'offline' };

export interface Standings {
  /** is there a server at all */
  readonly on: boolean;
  /** …and may this session write to it — not a sealed one */
  readonly writes: boolean;
  /** who this device is, as last known — null before it is anyone */
  card(): PlayerCard | null;
  /** the day's standings (you in them, if you are anyone) as deep as `top`
   *  (the server's ten when unsaid), or null when the server cannot be reached */
  day(day: number, top?: number): Promise<DayStandings | null>;
  /** the last read of a day, without asking again — dropped whenever
   *  something that would change it is sent, and stale after `FRESH` */
  cached(day: number): DayStandings | null;
  /** the place this device's last run of `day` went in at, or null — what
   *  the day says now is measured against it (`meta/podium.ts`) */
  placedAt(day: number): number | null;
  send(run: LodgeRun): Promise<Placed>;
  rename(name: string): Promise<Renamed>;
  report(player: string): Promise<boolean>;
  /** leave the standings: the player and every run of theirs deleted */
  leave(): Promise<boolean>;
  /** send whatever waits */
  flush(): Promise<void>;
}

/** how many runs may wait — the newest win */
const OUTBOX = 6;
/** what this build is, on every run it sends — a native build says its own */
const PLATFORM: Platform = 'web';
/** how long a call is given before the server counts as unreachable */
const TIMEOUT = 10_000;
/** how long a day read stays the answer — a Tonight card drawn in the
 *  evening must not say the morning's count */
const FRESH = 5 * 60_000;

interface Answer { status: number; json: Record<string, unknown> }

export function createStandings(base: string | null, sealed: boolean, posting: () => boolean = () => true): Standings {
  const url = base ? base.replace(/\/+$/, '') : null;
  const writes = url !== null && !sealed;
  let me = readPlayer(loadPlayer());
  const days = new Map<number, { d: DayStandings; at: number }>();
  /** a day already being read: a second ask for it waits on the same answer
   *  (Tonight's card and the section under it both want yesterday) */
  const reading = new Map<string, Promise<DayStandings | null>>();

  /** a call to the server — or null when it could not be reached at all.
   *  A 401 forgets the key it was sent with, and only that one: a player
   *  made while this call was out is not the one the server refused */
  async function call(method: string, path: string, body?: unknown, auth = true): Promise<Answer | null> {
    if (!url) return null;
    const used = auth ? me : null;
    const headers: Record<string, string> = {};
    if (used) headers.Authorization = `Bearer ${used.id}.${used.key}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    // a timer rather than `AbortSignal.timeout`, which iOS has only since 16
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT);
    try {
      const r = await fetch(`${url}${path}`, { method, headers, body: body === undefined ? null : JSON.stringify(body), signal: stop.signal });
      const raw: unknown = await r.json().catch(() => null);
      const json = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
      if (r.status === 401 && used && me === used) { me = null; clearPlayer(); }
      return { status: r.status, json };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** this device's player, made on first need — ONCE, however many things
   *  need one at the same moment */
  let joining: Promise<PlayerKey | null> | null = null;
  function join(): Promise<PlayerKey | null> {
    if (me || !writes) return Promise.resolve(me);
    joining ??= (async () => {
      const r = await call('POST', '/v1/players', undefined, false);
      const made = r?.status === 201 ? readPlayer(r.json) : null;
      if (made) { me = made; savePlayer(made); }
      return made;
    })().finally(() => { joining = null; });
    return joining;
  }

  /** send one run; `false` when it should wait and be tried again */
  async function post(w: LodgeWire): Promise<Placed | false> {
    if (!(await join())) return false;
    const r = await call('POST', '/v1/lodge/runs', w);
    if (!r || r.status >= 500 || r.status === 429 || r.status === 401) return false;
    if (r.json.error === 'version') return { kind: 'stale' };
    const best = r.json.best as { score?: unknown; rank?: unknown } | undefined;
    if (r.status !== 200 || typeof best?.rank !== 'number' || typeof best.score !== 'number') return { kind: 'refused' };
    // where the day last said this player stood, so an ending can say how
    // far the run moved them
    const was = days.get(w.day)?.d.you?.rank ?? null;
    days.delete(w.day);
    savePlaced({ day: w.day, rank: best.rank });
    return { kind: 'placed', rank: best.rank, best: best.score, total: Number(r.json.total) || 0, improved: r.json.improved === true, was };
  }

  /** THE OUTBOX is read and written at the moment it changes, never across
   *  an await: a run that fails while others are being sent is added to the
   *  outbox as it stands, and a flush takes out only what it sent */
  const outbox = (): LodgeWire[] => {
    const raw = loadOutbox();
    return Array.isArray(raw) ? raw.filter(isWire).slice(-OUTBOX) : [];
  };
  const same = (a: LodgeWire, b: LodgeWire): boolean => a.day === b.day && a.hash === b.hash && a.ticks === b.ticks && a.log === b.log;

  let flushing: Promise<void> | null = null;
  function flush(): Promise<void> {
    if (!writes || !posting()) return Promise.resolve();
    flushing ??= (async () => {
      const sent: LodgeWire[] = [];
      for (const w of outbox()) if ((await post(w)) !== false) sent.push(w);
      if (sent.length) saveOutbox(outbox().filter((w) => !sent.some((x) => same(w, x))));
    })().finally(() => { flushing = null; });
    return flushing;
  }

  // whatever waits goes when it can: the connection back, the app back
  if (writes && typeof window !== 'undefined') {
    window.addEventListener('online', () => void flush());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void flush(); });
  }

  /** one read of a day, remembered */
  async function readDay(day: number, top?: number): Promise<DayStandings | null> {
    const r = await call('GET', `/v1/lodge/${day}${top ? `?top=${top}` : ''}`);
    if (!r || r.status !== 200) return null;
    const you = r.json.you as DayStandings['you'];
    const card = readCard(r.json.me);
    const d: DayStandings = {
      day,
      total: Number(r.json.total) || 0,
      top: readStandings(r.json.top),
      ...(Array.isArray(r.json.around) ? { around: readStandings(r.json.around) } : {}),
      ...(you && typeof you.rank === 'number' ? { you } : {}),
      ...(card ? { me: card } : {}),
    };
    // the server's word on who this is — a name changed on another device
    if (me && card?.id === me.id && (card.name !== me.name || card.named !== me.named)) {
      me = { ...me, name: card.name, named: card.named };
      savePlayer(me);
    }
    days.set(day, { d, at: Date.now() });
    return d;
  }

  return {
    on: url !== null,
    writes,
    card: () => (me ? { id: me.id, name: me.name, named: me.named } : null),
    cached: (day) => {
      const hit = days.get(day);
      return hit && Date.now() - hit.at < FRESH ? hit.d : null;
    },
    placedAt: (day) => {
      const p = loadPlaced() as { day?: unknown; rank?: unknown } | null;
      return p && p.day === day && typeof p.rank === 'number' && Number.isInteger(p.rank) && p.rank > 0 ? p.rank : null;
    },

    day(day, top) {
      const key = `${day}:${top ?? ''}`;
      let p = reading.get(key);
      if (!p) {
        p = readDay(day, top).finally(() => reading.delete(key));
        reading.set(key, p);
      }
      return p;
    },

    async send(run) {
      if (!writes) return { kind: 'refused' };
      try {
        const w = toWire(run, PLATFORM);
        const placed = await post(w);
        if (placed) {
          // one run through says the server is there: send what waited
          if (placed.kind === 'placed') void flush();
          return placed;
        }
        saveOutbox([...outbox(), w].slice(-OUTBOX));
        return { kind: 'waiting' };
      } catch {
        return { kind: 'refused' };
      }
    },

    async rename(name) {
      const who = await join();
      if (!who) return { ok: false, why: 'offline' };
      const r = await call('PUT', '/v1/players/me/name', { name });
      if (!r || r.status >= 500 || r.status === 429) return { ok: false, why: 'offline' };
      if (r.status !== 200) {
        const why = r.json.error;
        return { ok: false, why: typeof why === 'string' && why in NAME_WHY ? why as NameRefusal : 'offline' };
      }
      const now = String(r.json.name);
      me = { ...who, name: now, named: true };
      savePlayer(me);
      days.clear();
      return { ok: true, name: now };
    },

    async report(player) {
      if (!(await join())) return false;
      return (await call('POST', '/v1/reports', { player }))?.status === 200;
    },

    async leave() {
      if (!me) return true;
      const r = await call('DELETE', '/v1/players/me');
      if (!r || (r.status !== 200 && r.status !== 401)) return false;
      me = null;
      clearPlayer();
      clearPlaced();
      saveOutbox([]);
      days.clear();
      return true;
    },

    flush,
  };
}

/** a player as the server or the save states them, checked field by field */
function readCard(raw: unknown): PlayerCard | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  return { id: r.id, name: r.name, named: r.named === true };
}

/** …and the credential: a card with its key, or nothing */
function readPlayer(raw: unknown): PlayerKey | null {
  const card = readCard(raw);
  const key = (raw as Record<string, unknown> | null)?.key;
  return card && typeof key === 'string' && key.length > 0 ? { ...card, key } : null;
}

function readStandings(raw: unknown): Standing[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r: Record<string, unknown>) => (
    typeof r?.rank === 'number' && typeof r.id === 'string' && typeof r.score === 'number'
      ? [{ rank: r.rank, id: r.id, name: typeof r.name === 'string' ? r.name : null, score: r.score, wave: Number(r.wave) || 0, you: r.you === true }]
      : []
  ));
}

function isWire(w: unknown): w is LodgeWire {
  const r = w as Record<string, unknown> | null;
  return !!r && typeof r.day === 'number' && typeof r.startedAt === 'number' && typeof r.ticks === 'number'
    && typeof r.hash === 'number' && typeof r.log === 'string';
}
