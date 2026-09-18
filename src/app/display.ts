// Handheld display niceties that the game must never DEPEND on (plan §3):
// fullscreen and a portrait lock are requested from inside the Play tap and
// every failure is swallowed. iPhone Safari implements neither; it gets the
// viewport-fit=cover meta and a visible rotate prompt (CSS) instead.

const isHandheld = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

interface OrientationLock { lock?: (o: 'portrait') => Promise<void> }

/** Call SYNCHRONOUSLY inside a user gesture — an await before it discards the activation. */
export function enterDisplayNow(): void {
  if (!isHandheld()) return;
  const el = document.documentElement;
  try {
    const p = el.requestFullscreen?.({ navigationUI: 'hide' });
    Promise.resolve(p).then(() => {
      try {
        void (screen.orientation as ScreenOrientation & OrientationLock).lock?.('portrait')?.catch(() => {});
      } catch { /* no lock here */ }
    }).catch(() => {});
  } catch { /* no fullscreen here */ }
}

/** the page went away — the tab hidden, or the window merely losing focus
 *  (a click elsewhere, the mouse leaving a pane). The two are told apart
 *  because the Relief keeps the watch through a blur (`main.ts`). */
export function onHidden(cb: (why: 'hidden' | 'blur') => void): void {
  document.addEventListener('visibilitychange', () => { if (document.hidden) cb('hidden'); });
  window.addEventListener('blur', () => cb('blur'));
}
