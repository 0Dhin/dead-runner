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

import { emptyProfile, read, type Profile } from '../meta/profile.ts';

const KEY = 'zb.profile';
/** what the game kept before there was a profile: a bare number */
const LEGACY_BEST = 'zb.best';

function item(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** Load, salvaging whatever is there. Never throws, never returns null. */
export function load(): Profile {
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
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode, or full */ }
}

/** Wipe it. Nothing in the game calls this yet; the settings screen that
 *  will is P7's, and it is the one button that has to be Destructive. */
export function wipe(): void {
  try { localStorage.removeItem(KEY); } catch { /* fine */ }
}
