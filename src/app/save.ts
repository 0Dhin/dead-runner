// Where the save lives: the only file that touches localStorage
// (docs/systems/profile-and-save.md). `meta/profile.ts` is pure and knows
// nothing of storage; this knows nothing of what a profile means.
//
// Every call is wrapped (localStorage throws in some privacy modes), a
// half-written save reads as a fresh profile, and the legacy `zb.best` is
// folded in once. Being the only door is what lets `sandbox()` seal a dev
// session off from the player's save.

import { emptyProfile, read, type Profile } from '../meta/profile.ts';
import { readSettings, type Settings } from '../meta/settings.ts';
import type { SavedRun } from '../meta/run.ts';
import type { SiegeNote } from '../meta/siege.ts';

const KEY = 'zb.profile';
/** what the game kept before there was a profile: a bare number */
const LEGACY_BEST = 'zb.best';
/** the night left for now, if there is one */
const RUN_KEY = 'zb.run';
/** the player's switches (`meta/settings.ts`) */
const SETTINGS_KEY = 'zb.settings';
/** a siege in progress (`meta/siege.ts`): its score and wave, so a run the
 *  phone killed still counts. Never the run key. */
const SIEGE_KEY = 'zb.siege';
/** who this device is on the standings. Not progress (Start over keeps it);
 *  a sandboxed session neither reads nor writes it. */
const PLAYER_KEY = 'zb.player';
/** Lodge runs finished while the server could not be reached */
const OUTBOX_KEY = 'zb.outbox';
/** the place the last run went in at, on its day (Tonight's "down so many places") */
const PLACED_KEY = 'zb.placed';

function item(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/**
 * The sandbox (`?unlock`, `?free`; dev only). A profile handed in becomes the
 * session's and nothing is written from then on. The profile and the run read
 * from memory (progress: a sealed session must neither inherit a night nor
 * delete one, so `clearRun` is guarded too); the settings are read live, being
 * preferences.
 */
let sandboxed: Profile | null = null;

export function sandbox(p: Profile): void {
  sandboxed = p;
}

/** a new game's seed (`Profile.seed`): its own people, never another's */
export function freshSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] || 1;
}

/** Load, salvaging whatever is there. Never throws, never returns null. A
 *  new game is written at once, so a reload meets the same people — unless
 *  `keep` is false, for a session about to be sealed (`?free`). */
export function load(keep = true): Profile {
  if (sandboxed) return sandboxed;
  const raw = item(KEY);
  if (raw !== null) return read(raw, freshSeed());

  // no profile yet: fold the legacy best in as a v0 save
  const best = item(LEGACY_BEST);
  const fresh = best === null ? emptyProfile(freshSeed()) : read({ v: 0, best: Number(best), seed: freshSeed() });
  if (keep) save(fresh);
  return fresh;
}

/** …and store it. Silent on failure: a private window is a session that will
 *  not be remembered, not an error. Stamped as it is written, so two copies
 *  can say which is newer. */
export function save(p: Profile): void {
  if (sandboxed) { sandboxed = p; return; }
  if (elsewhere) return;
  const raw = JSON.stringify({ ...p, savedAt: Date.now() });
  try { localStorage.setItem(KEY, raw); } catch { /* private mode, or full */ }
  watcher?.('profile', raw);
}

// ── a copy elsewhere ─────────────────────────────────────────────────────
// A host keeps the save in its cloud (`app/cloud.ts`): it is told of every
// write as text, reads the disk unread to compare, and writes a newer copy
// over it before `load`. Still this file's door, still guarded like a write.

export type Saved = 'profile' | 'settings';
let watcher: ((key: Saved, raw: string) => void) | null = null;

/** told of every write of the profile or the settings, with the text written */
export function onSaved(cb: (key: Saved, raw: string) => void): void {
  watcher = cb;
}

/** the profile as the disk holds it, unread; null for none, or a sealed session */
export const peek = (): string | null => (sandboxed ? null : item(KEY));

/** a copy from elsewhere written over the disk's; `load` then reads it */
export function restore(key: Saved, raw: string): void {
  if (sandboxed || elsewhere) return;
  try { localStorage.setItem(key === 'profile' ? KEY : SETTINGS_KEY, raw); } catch { /* private mode, or full */ }
}

// ── the keys beside the profile ──────────────────────────────────────────
// JSON under a key, read back as `unknown` for its own module to salvage; a
// sealed session reads and writes none of them.

function readKey(key: string): unknown {
  if (sandboxed) return null;
  const raw = item(key);
  if (raw === null) return null;
  try { return JSON.parse(raw) as unknown; } catch { return null; }
}

function writeKey(key: string, value: unknown): void {
  if (sandboxed || elsewhere) return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode, or full */ }
}

function removeKey(key: string): void {
  if (sandboxed || elsewhere) return;
  try { localStorage.removeItem(key); } catch { /* nothing to clear */ }
}

/** the saved night as JSON left it, or null; `Run.restore` decides what it is */
export const loadRun = (): unknown => readKey(RUN_KEY);
export const saveRun = (s: SavedRun): void => writeKey(RUN_KEY, s);
export const clearRun = (): void => removeKey(RUN_KEY);

/** the siege note, or null; `readNote` in `meta/siege.ts` decides */
export const loadSiege = (): unknown => readKey(SIEGE_KEY);
export const saveSiege = (note: SiegeNote): void => writeKey(SIEGE_KEY, note);
export const clearSiege = (): void => removeKey(SIEGE_KEY);

/** sealed off from the save — and so from the standings */
export const isSandboxed = (): boolean => sandboxed !== null;

/** One tab at a time: two tabs share one disk and the last write wins, which
 *  would spend a stash twice. The newest tab takes the save on a channel every
 *  tab hears, and any other stops writing and says why (`onLost`). A sealed
 *  session neither claims nor yields. */
let elsewhere = false;
export function claimTab(onLost: () => void): void {
  if (sandboxed || typeof BroadcastChannel === 'undefined') return;
  const id = `${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}`;
  const ch = new BroadcastChannel('zb.tab');
  ch.onmessage = (e: MessageEvent) => {
    const d = e.data as { hello?: unknown } | null;
    if (elsewhere || !d || typeof d.hello !== 'string' || d.hello === id) return;
    elsewhere = true;
    onLost();
  };
  ch.postMessage({ hello: id });
}

/** who this device is on the standings; `app/standings.ts` salvages it */
export const loadPlayer = (): unknown => readKey(PLAYER_KEY);
export const savePlayer = (p: unknown): void => writeKey(PLAYER_KEY, p);
export const clearPlayer = (): void => removeKey(PLAYER_KEY);

/** the runs waiting to be sent; none is no key at all */
export const loadOutbox = (): unknown => readKey(OUTBOX_KEY);
export const saveOutbox = (list: readonly unknown[]): void => (list.length ? writeKey(OUTBOX_KEY, list) : removeKey(OUTBOX_KEY));

/** where the last run was placed; `app/standings.ts` salvages it */
export const loadPlaced = (): unknown => readKey(PLACED_KEY);
export const savePlaced = (p: { day: number; rank: number }): void => writeKey(PLACED_KEY, p);
export const clearPlaced = (): void => removeKey(PLACED_KEY);

/** Start over: every key of progress removed, the legacy best included (`load`
 *  would fold it back in). The settings are kept. Guarded like every write. */
export function clearAll(): void {
  for (const key of [KEY, RUN_KEY, SIEGE_KEY, LEGACY_BEST]) removeKey(key);
}

/** the settings, salvaged; the defaults when there are none. Never throws. */
export function loadSettings(): Settings {
  return readSettings(item(SETTINGS_KEY));
}

export function saveSettings(s: Settings): void {
  if (sandboxed || elsewhere) return;
  const raw = JSON.stringify(s);
  try { localStorage.setItem(SETTINGS_KEY, raw); } catch { /* private mode, or full */ }
  watcher?.('settings', raw);
}
