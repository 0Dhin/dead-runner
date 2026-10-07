// The standings from the game's side (docs/systems/standings.md), behind an
// interface so a native build may add a second backend. One server
// (`VITE_STANDINGS`, speaking `meta/protocol.ts`); with none, `on` is false
// and every screen leaves the standings out.
//
// A player is made silently on first need (`zb.player`). A run that cannot
// be sent waits (`zb.outbox`) and goes when it can; one the server refuses is
// dropped. A sealed session reads and writes nothing; with posting off
// (`Settings.standings`) no run is sent. No call waits past `TIMEOUT`, so an
// ending never sits on "Checking your run…".

import type { LodgeRun } from '../meta/lodge.ts';
import { NAME_WHY, type NameRefusal } from '../meta/names.ts';
import { FRIENDS_MAX, type DayStandings, type FriendsAsk, type LodgeWire, type Platform, type PlayerCard, type PlayerKey, type Standing, toWire } from '../meta/protocol.ts';
import { clearPlaced, clearPlayer, loadOutbox, loadPlaced, loadPlayer, saveOutbox, savePlaced, savePlayer } from './save.ts';

/** what sending a run came to: placed, waiting, an older version, or refused */
export type Placed =
  | { kind: 'placed'; rank: number; total: number; best: number; improved: boolean; was: number | null }
  | { kind: 'waiting' }
  | { kind: 'stale' }
  | { kind: 'refused' };

export type Renamed =
  | { ok: true; name: string }
  | { ok: false; why: NameRefusal | 'offline' };

/** who is playing, as a host says (`app/host.ts`): their name for the first
 *  join, a token that proves them to the server on every call, and what to
 *  call the build on a run. With none, this device is its own player, by a
 *  key it keeps. */
export interface Identity {
  name(): string;
  /** their picture on the host, sent with the join so the standings can
   *  show it; null for none */
  avatar(): string | null;
  token(): Promise<string | null>;
  platform: Platform;
  /** the player's friends on the host, by the host's own ids */
  friends(): Promise<{ id: string; name: string; avatar: string | null }[]>;
  /** a run the server has ranked, said to the host's own board as well:
   *  the day's best as the replay scored it, never the client's number */
  mirror(score: number, wave: number, day: number): void;
}

export interface Standings {
  readonly on: boolean;
  /** …and may this session write to it — not a sealed one */
  readonly writes: boolean;
  /** who this device is, as last known — null before it is anyone */
  card(): PlayerCard | null;
  /** the day's standings as deep as `top` (the server's ten when unsaid), or
   *  null when the server cannot be reached */
  day(day: number, top?: number): Promise<DayStandings | null>;
  /** the last read of a day, without asking again — dropped when something
   *  that would change it is sent, stale after `FRESH` */
  cached(day: number): DayStandings | null;
  /** the place this device's last run of `day` went in at (`meta/podium.ts`) */
  placedAt(day: number): number | null;
  send(run: LodgeRun): Promise<Placed>;
  rename(name: string): Promise<Renamed>;
  report(player: string): Promise<boolean>;
  /** leave the standings: the player and every run of theirs deleted */
  leave(): Promise<boolean>;
  /** send whatever waits */
  flush(): Promise<void>;
  /** under a host: the standings know who this player's friends are */
  readonly social: boolean;
  /** the day among the host's friends (every friend on it and you, each at
   *  their place among everyone), and how many friends the host named; null
   *  without a host, or when the server cannot be reached */
  friendsDay(day: number): Promise<{ d: DayStandings; friends: number } | null>;
}

/** how many runs may wait — the newest win */
const OUTBOX = 6;
/** how long a call is given before the server counts as unreachable */
const TIMEOUT = 10_000;
/** how long a day read stays the answer */
const FRESH = 5 * 60_000;
/** how long the host's friends list stays the answer */
const FRIENDS_FRESH = 5 * 60_000;

interface Answer { status: number; json: Record<string, unknown> }

export function createStandings(base: string | null, sealed: boolean, posting: () => boolean = () => true, identity: Identity | null = null): Standings {
  const url = base ? base.replace(/\/+$/, '') : null;
  const writes = url !== null && !sealed;
  // a host's player is found again by the token at every boot, never kept
  let me = identity ? null : readPlayer(loadPlayer());
  const days = new Map<number, { d: DayStandings; at: number }>();
  /** a day already being read: a second ask waits on the same answer */
  const reading = new Map<string, Promise<DayStandings | null>>();

  /** a call to the server, or null when it could not be reached. A 401 forgets
   *  only the key it was sent with: a player made meanwhile was not refused. */
  async function call(method: string, path: string, body?: unknown, auth = true): Promise<Answer | null> {
    if (!url) return null;
    const used = auth ? me : null;
    const headers: Record<string, string> = {};
    if (identity) {
      // a host's player is proved by its token, never a key of ours
      if (auth) {
        const t = await identity.token();
        if (!t) return null;
        headers.Authorization = `Bearer ${t}`;
      }
    } else if (used) headers.Authorization = `Bearer ${used.id}.${used.key}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    // a timer rather than `AbortSignal.timeout`, which iOS has only since 16
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT);
    try {
      const r = await fetch(`${url}${path}`, { method, headers, body: body === undefined ? null : JSON.stringify(body), signal: stop.signal });
      const raw: unknown = await r.json().catch(() => null);
      const json = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
      if (r.status === 401 && used && me === used) { me = null; if (!identity) clearPlayer(); }
      return { status: r.status, json };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** this device's player, made on first need — once, however many ask at once */
  let joining: Promise<PlayerKey | null> | null = null;
  function join(): Promise<PlayerKey | null> {
    if (me || !writes) return Promise.resolve(me);
    joining ??= (async () => {
      // a host's player is made, or found, by the token and takes the host's
      // name; ours is made by nothing at all and answers with its key
      const r = identity
        ? await call('POST', '/v1/players', { name: identity.name(), avatar: identity.avatar() })
        : await call('POST', '/v1/players', undefined, false);
      const made = r && (r.status === 200 || r.status === 201) ? (identity ? hostedKey(readCard(r.json)) : readPlayer(r.json)) : null;
      if (made) { me = made; if (!identity) savePlayer(made); }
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
    const best = r.json.best as { score?: unknown; rank?: unknown; wave?: unknown } | undefined;
    if (r.status !== 200 || typeof best?.rank !== 'number' || typeof best.score !== 'number') return { kind: 'refused' };
    // where the day last said this player stood, so an ending can say the move
    const was = days.get(w.day)?.d.you?.rank ?? null;
    days.delete(w.day);
    savePlaced({ day: w.day, rank: best.rank });
    identity?.mirror(best.score, Number(best.wave) || 0, w.day);
    return { kind: 'placed', rank: best.rank, best: best.score, total: Number(r.json.total) || 0, improved: r.json.improved === true, was };
  }

  /** The outbox is read and written at the moment it changes, never across an
   *  await: a flush takes out only what it sent. */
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

  // whatever waits goes when the connection or the app comes back
  if (writes && typeof window !== 'undefined') {
    window.addEventListener('online', () => void flush());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void flush(); });
  }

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
    // the server's word on who this is (a name changed on another device)
    if (me && card?.id === me.id && (card.name !== me.name || card.named !== me.named || (card.avatar ?? null) !== (me.avatar ?? null))) {
      me = { ...me, name: card.name, named: card.named, avatar: card.avatar ?? null };
      if (!identity) savePlayer(me);
    }
    days.set(day, { d, at: Date.now() });
    return d;
  }

  /** the host's friends, asked once in a while */
  let friends: { at: number; list: { id: string; name: string; avatar: string | null }[] } | null = null;
  async function friendsOf(): Promise<{ id: string; name: string; avatar: string | null }[]> {
    if (!identity) return [];
    if (friends && Date.now() - friends.at < FRIENDS_FRESH) return friends.list;
    const list = await identity.friends();
    friends = { at: Date.now(), list };
    return list;
  }

  return {
    on: url !== null,
    writes,
    social: identity !== null && url !== null,
    card: () => (me ? { id: me.id, name: me.name, named: me.named, avatar: me.avatar ?? null } : null),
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
        const w = toWire(run, identity?.platform ?? 'web');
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
      if (!identity) savePlayer(me);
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

    async friendsDay(day) {
      if (!identity || !url) return null;
      const list = await friendsOf();
      if (!(await join())) return null;
      const ask: FriendsAsk = { subjects: list.map((f) => f.id).slice(0, FRIENDS_MAX) };
      const r = await call('POST', `/v1/lodge/${day}/friends`, ask);
      if (!r || r.status !== 200) return null;
      const you = r.json.you as DayStandings['you'];
      const d: DayStandings = {
        day,
        total: Number(r.json.total) || 0,
        top: readStandings(r.json.top),
        ...(you && typeof you.rank === 'number' ? { you } : {}),
      };
      return { d, friends: list.length };
    },
  };
}

/** a player as the server or the save states them, checked field by field */
function readCard(raw: unknown): PlayerCard | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  return { id: r.id, name: r.name, named: r.named === true, avatar: typeof r.avatar === 'string' ? r.avatar : null };
}

/** …and the credential: a card with its key, or nothing */
function readPlayer(raw: unknown): PlayerKey | null {
  const card = readCard(raw);
  const key = (raw as Record<string, unknown> | null)?.key;
  return card && typeof key === 'string' && key.length > 0 ? { ...card, key } : null;
}

/** a host's player has no key: the token is the credential */
const hostedKey = (card: PlayerCard | null): PlayerKey | null => (card ? { ...card, key: '' } : null);

function readStandings(raw: unknown): Standing[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r: Record<string, unknown>) => (
    typeof r?.rank === 'number' && typeof r.id === 'string' && typeof r.score === 'number'
      ? [{ rank: r.rank, id: r.id, name: typeof r.name === 'string' ? r.name : null, avatar: typeof r.avatar === 'string' ? r.avatar : null, score: r.score, wave: Number(r.wave) || 0, you: r.you === true }]
      : []
  ));
}

function isWire(w: unknown): w is LodgeWire {
  const r = w as Record<string, unknown> | null;
  return !!r && typeof r.day === 'number' && typeof r.startedAt === 'number' && typeof r.ticks === 'number'
    && typeof r.hash === 'number' && typeof r.log === 'string';
}
