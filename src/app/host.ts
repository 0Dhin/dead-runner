// The host the game runs under: Wavedash, or none (docs/systems/host-wavedash.md).
// A host injects its SDK before the game's own script runs and keeps the game
// behind its loading screen until `ready`. The npm package is types only:
// its default export throws where the global is missing, so it is never
// imported as a value, and nothing but this file knows which host there is.

import type { WavedashSDK } from '@wvdsh/sdk-js/runtime';

export interface Host {
  /** under a host, or the game's own page */
  readonly on: boolean;
  /** the game is up and playable: the host lifts its loading screen. Once. */
  ready(): void;
  /** fullscreen is the host's to enter, asked from inside a gesture, so its
   *  chrome stays over the game; null where there is no host and the page
   *  asks the browser itself */
  fullscreen(): Promise<boolean> | null;
}

const NONE: Host = { on: false, ready() {}, fullscreen: () => null };

function wavedash(sdk: WavedashSDK): Host {
  return {
    on: true,
    ready() { sdk.init(); },
    fullscreen: () => sdk.requestFullscreen(true).catch(() => false),
  };
}

const sdk = (globalThis as unknown as { Wavedash?: WavedashSDK }).Wavedash;
export const host: Host = sdk ? wavedash(sdk) : NONE;
