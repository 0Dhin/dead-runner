// Handheld display niceties that the game must never DEPEND on (plan §3):
// fullscreen and a portrait lock are requested from inside the Play tap and
// every failure is swallowed. iPhone Safari implements neither; it gets the
// viewport-fit=cover meta and a visible rotate prompt (CSS) instead.

export const isHandheld = (): boolean =>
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

export function onHidden(cb: () => void): void {
  document.addEventListener('visibilitychange', () => { if (document.hidden) cb(); });
  window.addEventListener('blur', cb);
}
