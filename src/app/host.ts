// The host the game runs under: Wavedash, or none (docs/systems/host-wavedash.md).
// A host injects its SDK before the game's own script runs and keeps the game
// behind its loading screen until `ready`; it knows who is playing, proves
// it with a token, and keeps a cloud the save lives in. The npm package is
// types only: its default export throws where the global is missing, so it
// is never imported as a value, and nothing but this file knows which host
// there is.

import type { WavedashSDK } from '@wvdsh/sdk-js/runtime';

export interface HostUser {
  id: string;
  name: string;
  /** their picture, a URL on the host's image host; null when they have none */
  avatar: string | null;
}

export interface Host {
  /** under a host, or the game's own page */
  readonly on: boolean;
  /** the game is up and playable: the host lifts its loading screen. Once. */
  ready(): void;
  /** fullscreen is the host's to enter, asked from inside a gesture, so its
   *  chrome stays over the game; null where there is no host and the page
   *  asks the browser itself */
  fullscreen(): Promise<boolean> | null;
  /** who is playing, as the host says; null on the game's own page */
  user(): HostUser | null;
  /** a short-lived token that proves them to the standings' server */
  token(): Promise<string | null>;
  /** the host's cloud, a text file at a time: `pull` is null for a file not
   *  there and THROWS for a host that cannot be reached, which is not the
   *  same thing; `push` answers whether it took */
  pull(path: string): Promise<string | null>;
  push(path: string, text: string): Promise<boolean>;
  /** a score on one of the host's own boards, the best kept, `extra` riding
   *  with it (a few flat values); the board is made the first time */
  score(board: string, value: number, extra: Record<string, string | number | boolean>): Promise<boolean>;
  /** the player's counters as the host keeps them (`CONFIG.hostStats`);
   *  the host unlocks a feat from them */
  stats(values: Record<string, number>): void;
  /** how far the game is through its load, 0 to 1, for the host's loading
   *  screen; `ready` is the end of it */
  loading(fraction: number): void;
  /** the host's fullscreen came or went (its chrome has a button for it and
   *  Escape leaves it); false where there is no host and the page's own
   *  `fullscreenchange` is the thing to hear */
  onFullscreen(cb: (on: boolean) => void): boolean;
  /** what friends see this player doing, a line and a detail */
  presence(status: string, details?: string): void;
  /** the player's friends on the host, as it names them; empty where there
   *  is no host or it could not be asked */
  friends(): Promise<HostUser[]>;
}

/** whether a token's `exp` is within `s` seconds, read off its payload;
 *  a token that cannot be read counts as expiring, so it is fetched anew */
function expiresWithin(token: string, s: number): boolean {
  try {
    const part = token.split('.')[1] ?? '';
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp !== 'number' || exp - Date.now() / 1000 < s;
  } catch {
    return true;
  }
}

const NONE: Host = {
  on: false,
  ready() {},
  fullscreen: () => null,
  user: () => null,
  token: () => Promise.resolve(null),
  pull: () => Promise.resolve(null),
  push: () => Promise.resolve(false),
  score: () => Promise.resolve(false),
  stats() {},
  loading() {},
  onFullscreen: () => false,
  presence() {},
  friends: () => Promise.resolve([]),
};

/** a picture's URL as the host hands it, or null for none or for nonsense */
const pictureOf = (raw: unknown): string | null => (typeof raw === 'string' && /^https:\/\//.test(raw) ? raw : null);

/** the host built over the SDK a platform injects; exported for a test's fake */
export function hostOf(sdk: WavedashSDK): Host {
  /** a board's id by its name, asked once */
  const boards = new Map<string, Promise<string>>();
  const boardId = (name: string): Promise<string> => {
    let p = boards.get(name);
    if (!p) {
      // highest first, shown as a number
      p = sdk.getOrCreateLeaderboard(name, sdk.LeaderboardSortOrder.DESC, sdk.LeaderboardDisplayType.NUMERIC)
        .then((r) => {
          if (!r.success) throw new Error(r.message);
          return String(r.data.id);
        });
      p.catch(() => boards.delete(name));
      boards.set(name, p);
    }
    return p;
  };
  return {
    on: true,
    ready() {
      sdk.init();
      // the counters as the host last had them, so a set lands on them
      sdk.requestStats().catch(() => {});
    },
    fullscreen: () => sdk.requestFullscreen(true).catch(() => false),
    user() {
      try {
        const u = sdk.getUser();
        return u && typeof u.id === 'string' && typeof u.username === 'string' ? { id: u.id, name: u.username, avatar: pictureOf(u.avatarUrl) } : null;
      } catch {
        return null;
      }
    },
    async token() {
      try {
        const r = await sdk.getUserJwt();
        if (!r.success) return null;
        // a token lasts about an hour and the host hands back the one it
        // has: one about to run out is fetched anew, so a long night's last
        // run is not refused for a stale bearer
        return expiresWithin(r.data, 120) ? await sdk.ensureGameplayJwt(true) : r.data;
      } catch {
        return null;
      }
    },
    // the SDK never throws from a call of its own: a host it could not reach
    // comes back as `success: false` with a message, so every answer is read
    // for that, and a file not there is `success: true` with `false` in it
    async pull(path) {
      const there = await sdk.remoteFileExists(path);
      if (!there.success) throw new Error(there.message);
      if (!there.data) return null;
      const got = await sdk.downloadRemoteFile(path);
      if (!got.success) throw new Error(got.message);
      const bytes = await sdk.readLocalFile(path);
      return bytes ? new TextDecoder().decode(bytes) : null;
    },
    async push(path, text) {
      try {
        if (!(await sdk.writeLocalFile(path, new TextEncoder().encode(text)))) return false;
        return (await sdk.uploadRemoteFile(path)).success;
      } catch {
        return false;
      }
    },
    async score(board, value, extra) {
      try {
        const id = await boardId(board);
        const r = await sdk.uploadLeaderboardScore(id as Parameters<WavedashSDK['uploadLeaderboardScore']>[0], value, true, undefined, extra);
        return r.success;
      } catch {
        return false;
      }
    },
    stats(values) {
      try {
        for (const [id, n] of Object.entries(values)) sdk.setStat(id, n);
        // the host syncs a set within a second and flushes nothing when the
        // page goes, so the batch is stored now: a night banked at the tab's
        // last moment still lands
        sdk.storeStats();
      } catch { /* a host that will not take them keeps its own */ }
    },
    loading(fraction) {
      try { sdk.updateLoadProgressZeroToOne(Math.min(1, Math.max(0, fraction))); } catch { /* a host without a bar */ }
    },
    onFullscreen(cb) {
      try {
        sdk.on(sdk.Events.FULLSCREEN_CHANGED, (e) => cb(e.isFullscreen));
        return true;
      } catch {
        return false;
      }
    },
    presence(status, details) {
      sdk.updateUserPresence({ status, details: details ?? null }).catch(() => {});
    },
    async friends() {
      try {
        const r = await sdk.listFriends();
        if (!r.success) return [];
        return r.data.flatMap((f) => {
          const u = f as { userId?: unknown; username?: unknown; avatarUrl?: unknown };
          return typeof u.userId === 'string' && typeof u.username === 'string' ? [{ id: u.userId, name: u.username, avatar: pictureOf(u.avatarUrl) }] : [];
        });
      } catch {
        return [];
      }
    },
  };
}

const sdk = (globalThis as unknown as { Wavedash?: WavedashSDK }).Wavedash;
export const host: Host = sdk ? hostOf(sdk) : NONE;
