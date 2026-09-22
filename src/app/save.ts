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
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode, or full */ }
}

/** The saved night as JSON left it, or null. `Run.restore` is what decides
 *  whether it is a night at all; this only fetches it. */
export function loadRun(): unknown {
  if (sandboxed) return null;
  const raw = item(RUN_KEY);
  if (raw === null) return null;
  try { return JSON.parse(raw) as unknown; } catch { return null; }
}

export function saveRun(s: SavedRun): void {
  if (sandboxed) return;
  try { localStorage.setItem(RUN_KEY, JSON.stringify(s)); } catch { /* private mode, or full */ }
}

/** the night is over, or was never one worth keeping */
export function clearRun(): void {
  if (sandboxed) return;
  try { localStorage.removeItem(RUN_KEY); } catch { /* nothing to clear */ }
}

/** the siege note as JSON left it, or null; `readNote` in `meta/siege.ts`
 *  decides whether it is one */
export function loadSiege(): unknown {
  if (sandboxed) return null;
  const raw = item(SIEGE_KEY);
  if (raw === null) return null;
  try { return JSON.parse(raw) as unknown; } catch { return null; }
}

export function saveSiege(note: SiegeNote): void {
  if (sandboxed) return;
  try { localStorage.setItem(SIEGE_KEY, JSON.stringify(note)); } catch { /* private mode, or full */ }
}

export function clearSiege(): void {
  if (sandboxed) return;
  try { localStorage.removeItem(SIEGE_KEY); } catch { /* nothing to clear */ }
}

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
  if (sandboxed) return;
  for (const key of [KEY, RUN_KEY, SIEGE_KEY, LEGACY_BEST]) {
    try { localStorage.removeItem(key); } catch { /* nothing to clear */ }
  }
}

/** the settings, salvaged; the defaults when there are none or they will
 *  not read. Never throws. */
export function loadSettings(): Settings {
  return readSettings(item(SETTINGS_KEY));
}

export function saveSettings(s: Settings): void {
  if (sandboxed) return;
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* private mode, or full */ }
}
