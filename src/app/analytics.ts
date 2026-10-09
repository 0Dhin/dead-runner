// The game's anonymous events from its side (docs/systems/analytics.md): each
// one POST to the standings' server, never awaited and never retried. Off
// with no server (`VITE_STANDINGS`), in a sealed session, and where the
// browser says its player opts out (Global Privacy Control, Do Not Track).
// Nothing is written to the device: an event names no player and no device,
// and one that cannot be sent is gone.

import type { EventKind, EventWire } from '../meta/analytics.ts';
import type { Platform } from '../meta/protocol.ts';
import { SIM_VERSION } from '../sim/version.ts';

/** what a call site knows; the rest is filled in, or `''` and 0 */
export type Said = Partial<Pick<EventWire, 'place' | 'tier' | 'outcome' | 'boards' | 'wave' | 'seconds'>>;

export interface Analytics {
  readonly on: boolean;
  /** the game is up: `open`, with the calendar days since the save was last
   *  written (-1 for none), and from now on `hide` each time the page goes
   *  out of sight, with the seconds it was in sight */
  open(away: number): void;
  say(kind: Exclude<EventKind, 'open' | 'hide'>, said: Said): void;
}

/** the browser's word that its player is not to be counted */
export function optedOut(nav: Navigator): boolean {
  return (nav as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true || nav.doNotTrack === '1';
}

export function createAnalytics(base: string | null, sealed: boolean, platform: Platform, nights: () => number, nav: Navigator = navigator): Analytics {
  const url = base && !sealed && !optedOut(nav) ? `${base.replace(/\/+$/, '')}/v1/events` : null;

  function send(kind: EventKind, said: Said & { away?: number } = {}): void {
    if (!url) return;
    const e: EventWire = { kind, platform, sim: SIM_VERSION, nights: nights(), away: 0, place: '', tier: '', outcome: '', boards: 0, wave: 0, seconds: 0, ...said };
    try {
      // a string body is `text/plain`, a request with no preflight; `keepalive`
      // lets the one sent as the page goes outlive it, and no cookie rides along
      fetch(url, { method: 'POST', body: JSON.stringify(e), keepalive: true, credentials: 'omit' }).catch(() => {});
    } catch { /* a browser that refuses the call loses the count, never the game */ }
  }

  return {
    on: url !== null,
    open(away) {
      if (!url) return;
      send('open', { away });
      // seen since: the clock runs while the page is in sight, and a hide
      // says what it ran to. `pagehide` as well, since a frame taken away
      // (a host closing the game) may go without a visibility change
      let since: number | null = document.visibilityState === 'visible' ? performance.now() : null;
      const hide = (): void => {
        if (since === null) return;
        send('hide', { seconds: (performance.now() - since) / 1000 });
        since = null;
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') since ??= performance.now();
        else hide();
      });
      window.addEventListener('pagehide', hide);
    },
    say: send,
  };
}
