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
}

const NONE: Host = {
  on: false,
  ready() {},
  fullscreen: () => null,
  user: () => null,
  token: () => Promise.resolve(null),
  pull: () => Promise.resolve(null),
  push: () => Promise.resolve(false),
};

function wavedash(sdk: WavedashSDK): Host {
  return {
    on: true,
    ready() { sdk.init(); },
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
        return r.success ? r.data : null;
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
  };
}

const sdk = (globalThis as unknown as { Wavedash?: WavedashSDK }).Wavedash;
export const host: Host = sdk ? wavedash(sdk) : NONE;
