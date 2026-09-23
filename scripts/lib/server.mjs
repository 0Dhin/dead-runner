import { spawn } from 'node:child_process';

/**
 * Start a Vite dev server on a free port and return { url, stop }. The URL is
 * parsed from Vite's output rather than assumed, so a server left behind by a
 * killed run can never block this one. `detached` puts Vite in its own process
 * group so the whole tree stops together (npx spawns a child; killing only npx
 * would orphan it).
 */
export async function startServer(existingUrl = '') {
  if (existingUrl) return { url: existingUrl, stop: () => {} };
  const proc = spawn('npx', ['vite', '--host', '127.0.0.1'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
    detached: true,
  });
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try { process.kill(-proc.pid, 'SIGTERM'); } catch { /* gone */ }
  };
  process.once('exit', stop);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(sig, () => { stop(); process.exit(1); });
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('vite did not start in 30s')), 30_000);
    proc.stdout.on('data', (buf) => {
      const m = String(buf).match(/(http:\/\/(?:localhost|127\.0\.0\.1):\d+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.stderr.on('data', (buf) => process.stderr.write(buf));
    proc.on('exit', (code) => reject(new Error(`vite exited with ${code}`)));
  });
  return { url, stop };
}

/** Chromium on the real GPU. HEADLESS IS ON IT TOO since Chromium's new
 *  headless (measured 2026-09-23, Chromium 152: ANGLE on the RTX 3070, the
 *  smoke all clean and the Tonight stills 8/8) — and a headless run opens no
 *  window to steal the desktop's focus, so `--headless` is the way to run a
 *  harness beside someone working. Headed stays the default. */
export function browserOptions(exec = process.env.ZB_CHROME ?? '/usr/bin/chromium', headless = false) {
  return {
    executablePath: exec,
    headless,
    chromiumSandbox: false,
    args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'],
  };
}
