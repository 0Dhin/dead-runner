// A game that dies silently on a phone looks like a game that never loaded.
// Every uncaught error lands in the #fatal overlay with its message, and the
// last one is kept on window.__DEAD_ERR for the screenshot harness to read.

declare global {
  interface Window { __DEAD_ERR?: string }
}

export function fatal(message: string, err?: unknown): void {
  console.error('[dead]', message, err ?? '');
  window.__DEAD_ERR = message;
  const el = document.getElementById('fatal');
  if (!el) return;
  el.hidden = false;
  const p = el.querySelector('p');
  if (p) p.textContent = message;
}

export function installErrorTraps(): void {
  window.addEventListener('error', (e) => fatal(e.message || 'Unknown error', e.error));
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason as { message?: string } | undefined;
    fatal(r?.message ?? String(e.reason), e.reason);
  });
}
