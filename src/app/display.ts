// Handheld display niceties the game never depends on: fullscreen and a
// portrait lock, requested inside the Play tap, every failure swallowed.
// iPhone Safari has neither and gets a rotate prompt (CSS) instead.

import { host } from './host.ts';

const isHandheld = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

interface OrientationLock { lock?: (o: 'portrait') => Promise<void> }

/** Call SYNCHRONOUSLY inside a user gesture — an await before it discards the activation. */
export function enterDisplayNow(): void {
  if (!isHandheld()) return;
  try {
    // a host owns the fullscreen target, so it is asked; the lock is tried either way
    const p = host.fullscreen() ?? document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    Promise.resolve(p).then(() => {
      try {
        void (screen.orientation as ScreenOrientation & OrientationLock).lock?.('portrait')?.catch(() => {});
      } catch { /* no lock here */ }
    }).catch(() => {});
  } catch { /* no fullscreen here */ }
}

/** the page went away: hidden, or only blurred — told apart because the
 *  Relief keeps the watch through a blur (`main.ts`) */
export function onHidden(cb: (why: 'hidden' | 'blur') => void): void {
  document.addEventListener('visibilitychange', () => { if (document.hidden) cb('hidden'); });
  window.addEventListener('blur', () => cb('blur'));
}


/** fullscreen was left — by the host's button, by Escape, which the browser
 *  spends on leaving before any key handler hears it, or by the system —
 *  heard from the host where there is one and from the page otherwise */
export function onFullscreenLeft(cb: () => void): void {
  if (host.onFullscreen((on) => { if (!on) cb(); })) return;
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) cb(); });
}
