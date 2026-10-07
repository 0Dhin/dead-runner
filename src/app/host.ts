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
};

/** the host's own numbers for a board: highest first, shown as a number */
const HIGHEST_FIRST = 1;
const AS_NUMBER = 0;

function wavedash(sdk: WavedashSDK): Host {
  /** a board's id by its name, asked once */
  const boards = new Map<string, Promise<string>>();
  const boardId = (name: string): Promise<string> => {
    let p = boards.get(name);
    if (!p) {
      p = sdk.getOrCreateLeaderboard(name, HIGHEST_FIRST as Parameters<WavedashSDK['getOrCreateLeaderboard']>[1], AS_NUMBER as Parameters<WavedashSDK['getOrCreateLeaderboard']>[2])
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
        return u && typeof u.id === 'string' && typeof u.username === 'string' ? { id: u.id, name: u.username } : null;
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
    async pull(path) {
      if (!(await sdk.remoteFileExists(path))) return null;
      await sdk.downloadRemoteFile(path);
      const bytes = await sdk.readLocalFile(path);
      return bytes ? new TextDecoder().decode(bytes) : null;
    },
    async push(path, text) {
      try {
        if (!(await sdk.writeLocalFile(path, new TextEncoder().encode(text)))) return false;
        await sdk.uploadRemoteFile(path);
        return true;
      } catch {
        return false;
      }
    },
    async score(board, value, extra) {
      try {
        const id = await boardId(board);
        await sdk.uploadLeaderboardScore(id as Parameters<WavedashSDK['uploadLeaderboardScore']>[0], value, true, undefined, extra);
        return true;
      } catch {
        return false;
      }
    },
    stats(values) {
      try {
        for (const [id, n] of Object.entries(values)) sdk.setStat(id, n);
      } catch { /* a host that will not take them keeps its own */ }
    },
  };
}

const sdk = (globalThis as unknown as { Wavedash?: WavedashSDK }).Wavedash;
export const host: Host = sdk ? wavedash(sdk) : NONE;
