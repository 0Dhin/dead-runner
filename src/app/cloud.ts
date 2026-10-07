// The save in a host's cloud (docs/systems/host-wavedash.md): the disk first,
// the newer of the two copies at boot, and a push a moment after each write.
// Nothing here knows what a profile means beyond its stamp; `app/save.ts` is
// the disk and this is the copy of it.

import { read } from '../meta/profile.ts';
import type { Host } from './host.ts';
import { onSaved, peek, restore, type Saved } from './save.ts';

const FILES: Record<Saved, string> = { profile: 'saves/profile.json', settings: 'saves/settings.json' };
/** how long after the last write the push goes, so a burst of writes is one
 *  upload (a host allows thirty a minute); the first write after a quiet
 *  spell goes at once, since a night banked is the write most often
 *  followed by the tab closing, and an upload cut by that is lost */
const SETTLE = 3000;

/** The cloud has been read this session, so the disk may be pushed over it.
 *  A host that could not be reached leaves this off: the disk under a new
 *  build is a fresh game, and pushing that over the cloud would lose the
 *  real one. */
let safe = false;

/** At boot, before anything reads the disk: the cloud's copy written over
 *  the disk's where it is newer, the disk kept where the cloud has none. The
 *  settings follow the profile's verdict. */
export async function adoptCloud(host: Host): Promise<void> {
  try {
    const [profile, settings] = await Promise.all([host.pull(FILES.profile), host.pull(FILES.settings)]);
    safe = true;
    if (profile === null) return;
    const local = peek();
    if (local !== null && read(local).savedAt >= read(profile).savedAt) return;
    restore('profile', profile);
    if (settings !== null) restore('settings', settings);
  } catch {
    safe = false;
  }
}

/** every write of the disk pushed in order: the first of a spell at once,
 *  the rest settled, and whatever is left at once when the page goes */
export function watchCloud(host: Host): void {
  const pending = new Map<Saved, string>();
  let chain = Promise.resolve();
  let timer = 0;
  let last = -Infinity;
  const push = (): void => {
    window.clearTimeout(timer);
    timer = 0;
    if (!safe) return;
    last = performance.now();
    for (const [key, raw] of pending) {
      pending.delete(key);
      chain = chain.then(() => host.push(FILES[key], raw)).then(() => undefined, () => undefined);
    }
  };
  onSaved((key, raw) => {
    pending.set(key, raw);
    if (!timer && performance.now() - last >= SETTLE) { push(); return; }
    window.clearTimeout(timer);
    timer = window.setTimeout(push, SETTLE);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
  window.addEventListener('pagehide', push);
}
