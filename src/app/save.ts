// WHERE THE PROFILE LIVES. The only part of the save that touches a browser,
// which is why it is here and not in `src/meta/` (plan §8 P6).
//
// `meta/profile.ts` is a pure function of its input and knows nothing about
// storage; this knows nothing about what a profile means. Between them they
// have one job, and it is not losing anybody's collection:
//
//   - localStorage throws outright in some privacy modes, so every call is
//     wrapped. A player in a private window gets a profile that works for the
//     session and is not saved, rather than a game that will not boot.
//   - A write is the whole profile, so a half-written save is a JSON parse
//     error and `read` answers a parse error with a fresh profile rather than
//     an exception.
//   - The LEGACY key is read once and folded in. `zb.best` is what the game
//     kept before there was a profile, and a player who has been here since
//     then keeps their best score (`MIGRATIONS[0]`).
//
// THE NIGHT UNDER WAY lives under its own key (2026-09-17). A profile is
// forever and a run is a day or two, so they are not one record: the run is
// written whenever it changes hands and erased when the night ends, and a
// run that will not read (`Run.restore` says) costs the run, never the
// profile beside it.
//
// AND BECAUSE THIS IS THE ONLY FILE THAT TOUCHES STORAGE, it is where a dev
// session can be sealed off from the player's save: `sandbox()` (`?unlock`,
// dev only) makes every read answer from memory and every write stop here.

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
/** A SIEGE IN PROGRESS (`meta/siege.ts`, 2026-09-22): the score and the
 *  wave as they stand, so a run the phone killed still counts. Not the run
 *  key — a siege is a sitting, never a night to come back to. */
const SIEGE_KEY = 'zb.siege';
/** WHO THIS DEVICE IS ON THE STANDINGS (`app/standings.ts`, 2026-09-23): the
 *  id and secret key the server made and the name as it last said it. Not
 *  progress — Start over keeps it, as it keeps the settings — and a sandboxed
 *  session neither reads nor writes it, so a dev session cannot post as the
 *  player. */
const PLAYER_KEY = 'zb.player';
/** …and the Lodge runs finished while the server could not be reached, to
 *  be sent when it can */
const OUTBOX_KEY = 'zb.outbox';
/** …and the place the last run went in at, on its day — what Tonight's
 *  Lodge card counts "down so many places since your run" from */
const PLACED_KEY = 'zb.placed';

function item(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/**
 * THE SANDBOX (`?unlock`, dev only — `app/unlock.ts` says why it exists).
 *
 * A profile handed in here becomes the session's, and NOTHING is written down
 * from then on: every write below stops at this file, which is the whole point
 * of this file being the only one that touches localStorage. The player's own
 * save cannot be changed by a dev session — the rule `shaped()` keeps for
 * runs, applied to the other half of the save.
 *
 * READS are not all sealed, and the difference is deliberate. The PROFILE and
 * the RUN answer from memory: they are progress, and an unlocked session must
 * neither inherit a real night nor be able to delete one (`clearRun` is
 * guarded for that reason, not just `saveRun` — a normal boot really does
 * remove a run it cannot read). The SETTINGS are read live, because they are
 * preferences and not progress: a dev session should run at the quality and
 * the drag feel you actually use. Throwing a switch in one still works for the
 * session — the live record is `main.ts`'s — it just does not survive a
 * reload, which is the safe direction.
 *
 * It is a variable rather than a parameter on `load()` because the sink has
 * to change for every write that follows, and those are scattered across the
 * app by nature: a shelf equipping a row, a contract claimed, a night ending.
 */
let sandboxed: Profile | null = null;

export function sandbox(p: Profile): void {
  sandboxed = p;
}

/** Load, salvaging whatever is there. Never throws, never returns null. */
export function load(): Profile {
  if (sandboxed) return sandboxed;
  const raw = item(KEY);
  if (raw !== null) return read(raw);

  // no profile yet: fold the legacy best in as a v0 save, so the first thing
  // the profile ever does to a returning player is not to forget them
  const best = item(LEGACY_BEST);
  if (best === null) return emptyProfile();
  return read({ v: 0, best: Number(best) });
}

/** …and store it. A failure here is silent on purpose: a private window is
 *  not an error state, it is a session that will not be remembered. */
export function save(p: Profile): void {
  if (sandboxed) { sandboxed = p; return; }
  if (elsewhere) return;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode, or full */ }
}

// ── the keys beside the profile ──────────────────────────────────────────
// Every one is JSON under a key, read back as `unknown` for its own module to
// salvage, and every one stops at the sandbox: a sealed session reads none of
// them and writes none of them. One way to do that, not six copies of it.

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

/** The saved night as JSON left it, or null. `Run.restore` is what decides
 *  whether it is a night at all; this only fetches it. */
export const loadRun = (): unknown => readKey(RUN_KEY);
export const saveRun = (s: SavedRun): void => writeKey(RUN_KEY, s);
/** the night is over, or was never one worth keeping */
export const clearRun = (): void => removeKey(RUN_KEY);

/** the siege note as JSON left it, or null; `readNote` in `meta/siege.ts`
 *  decides whether it is one */
export const loadSiege = (): unknown => readKey(SIEGE_KEY);
export const saveSiege = (note: SiegeNote): void => writeKey(SIEGE_KEY, note);
export const clearSiege = (): void => removeKey(SIEGE_KEY);

/** is this session sealed off from the save (`sandbox`) — and so from the
 *  standings, which are the player's too */
export const isSandboxed = (): boolean => sandboxed !== null;

/**
 * ONE TAB AT A TIME (2026-09-24). Two tabs of the game on one origin share
 * one disk, and the last to write wins: harmless while scrap was the only
 * thing a night changed, and a way to DUPLICATE the stash the day balls
 * became a thing spent — play a pack to its end in one tab and the other,
 * still holding the old stash, writes it back. So the newest tab to open
 * takes the save: it says so on a channel every tab of the origin hears,
 * and any other tab stops writing on the spot and says why (`onLost`). A
 * sealed session (`sandbox`) writes nothing and takes nothing, so it
 * neither claims nor yields.
 */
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

/** the runs waiting to be sent — none is no key at all */
export const loadOutbox = (): unknown => readKey(OUTBOX_KEY);
export const saveOutbox = (list: readonly unknown[]): void => (list.length ? writeKey(OUTBOX_KEY, list) : removeKey(OUTBOX_KEY));

/** where the last run was placed; `app/standings.ts` salvages it */
export const loadPlaced = (): unknown => readKey(PLACED_KEY);
export const savePlaced = (p: { day: number; rank: number }): void => writeKey(PLACED_KEY, p);
export const clearPlaced = (): void => removeKey(PLACED_KEY);

/**
 * START OVER: every key of progress removed, so the next boot is a new
 * player's (2026-09-21). THE LEGACY KEY GOES WITH THEM — `load()` folds
 * `zb.best` in when there is no profile, so a reset that left it behind
 * would hand the "new" player their old best score back on the next boot,
 * which is the one thing a reset must not do.
 *
 * THE SETTINGS ARE NOT TOUCHED, and that is the promise the sheet makes:
 * they are preferences, not progress — a player who starts over still
 * wants the drag feel and the quality they chose.
 *
 * Guarded like every write here: a dev session (`?unlock`) may reset its
 * own in-memory profile and may not empty the player's disk.
 */
export function clearAll(): void {
  for (const key of [KEY, RUN_KEY, SIEGE_KEY, LEGACY_BEST]) removeKey(key);
}

/** the settings, salvaged; the defaults when there are none or they will
 *  not read. Never throws. */
export function loadSettings(): Settings {
  return readSettings(item(SETTINGS_KEY));
}

export const saveSettings = (s: Settings): void => writeKey(SETTINGS_KEY, s);
