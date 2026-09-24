// A PLAYER'S NAME ON THE STANDINGS (2026-09-23) — one rule for both ends.
//
// Anyone may post to the Lodge's standings, and a player who never names
// themselves is given a name: two words and a number, "Quiet Warden 482",
// drawn from lists that avoid every word the game already means something by
// (a ball, a shield, a survivor, a body). A player may choose their own, and
// a chosen name is what the stores call user-generated content — so it is
// held to a shape (3–16 characters: letters, digits, a space, `. _ - '`), a
// filter, and a few words that would pass for the game speaking. The game
// checks as the player types, so the field can say why; the server checks
// again, because it takes names from anyone. Uniqueness is the server's —
// by `nameKey`, so "Pale Crow" and "palecrow" are one name.
//
// Headless and pure like all of `src/meta/`.

const NAME_MIN = 3;
export const NAME_MAX = 16;

const ADJECTIVES = [
  'Pale', 'Grey', 'Late', 'Lone', 'Still', 'Cold', 'Dusk', 'Ashen', 'Rusty', 'Iron', 'Salt', 'Stone',
  'Quiet', 'Last', 'Night', 'Wry', 'Dim', 'Faint', 'Sly', 'Calm', 'Brave', 'Numb', 'Tired', 'Stray',
];
const NOUNS = [
  'Crow', 'Moth', 'Fox', 'Heron', 'Hound', 'Owl', 'Wren', 'Hare', 'Scout', 'Warden', 'Porter', 'Tinker',
  'Drover', 'Pilot', 'Medic', 'Ranger', 'Rook', 'Stoat', 'Otter', 'Badger', 'Magpie', 'Jay', 'Lark', 'Finch',
];

/** a name for a player who has not chosen one — `rand` in [0, 1) */
export function generatedName(rand: () => number): string {
  const pick = (words: readonly string[]): string => words[Math.floor(rand() * words.length) % words.length];
  return `${pick(ADJECTIVES)} ${pick(NOUNS)} ${100 + Math.floor(rand() * 900) % 900}`;
}

/** the name as it will be shown: trimmed, one space between words */
function tidyName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** the Latin letters that have no decomposition, spelled as what they read as */
const FOLD: Record<string, string> = {
  ı: 'i', ſ: 's', ł: 'l', Ł: 'L', ø: 'o', Ø: 'O', ß: 'ss', ẞ: 'SS', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE',
  đ: 'd', Đ: 'D', ð: 'd', Ð: 'D', þ: 'th', Þ: 'TH', ħ: 'h', Ħ: 'H', ŧ: 't', Ŧ: 'T', ŋ: 'n', Ŋ: 'N',
};

/**
 * A NAME AS THE RULES READ IT: every letter reduced to the ASCII it looks like
 * — its accents off (`é` is an `e` and a mark), its compatibility form
 * unfolded (a fullwidth `Ａ` is an `A`), and the few Latin letters with no
 * decomposition spelled out (`ß` is `ss`, `ø` an `o`). Whatever survives all
 * of that — a small capital, a letter of another script, a symbol — is a
 * look-alike this filter cannot read, and a name holding one is refused.
 * Without this, "Shıt" passed with a dotless i and "ꜱʜɪᴛ" as small capitals.
 */
function ascii(name: string): string {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\x00-\x7f]/g, (c) => FOLD[c] ?? c);
}

/** what makes two names ONE name: case, accents and punctuation ignored */
export function nameKey(name: string): string {
  return ascii(tidyName(name)).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * THE FILTER. Words are stored ROT13 so the source does not read as a list
 * of them; each is matched against the name as it reads (`ascii`) with the
 * common stand-ins undone (0 → o, 1 → i, 3 → e, 4 → a, 5 → s, 7 → t) and
 * everything but letters removed, so "Sh1t", "s.h.i.t" and "Shït" all read
 * the same. SHORT words would catch innocent names inside longer ones
 * ("assassin", "peacock", "therapist", "torpedo"), so those are matched only
 * as a WHOLE word of the name; the rest anywhere in it. A filter always
 * refuses somebody innocent (a player from Scunthorpe); the lists lean that
 * way on purpose, and a refused name is only told to pick another.
 */
const rot13 = (s: string): string => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
const ANYWHERE = [
  'shpx', 'fuvg', 'phag', 'ovgpu', 'juber', 'fyhg', 'avttre', 'avttn', 'snttbg', 'ergneq', 'gjng',
  'jnaxre', 'qvyqb', 'uvgyre', 'anmv', 'xxx', 'puvax', 'jrgonpx', 'genaal', 'chffl', 'qvpxurnq',
  'nffubyr', 'onfgneq', 'wvmm', 'pbpxfhpxre', 'oybjwbo', 'unaqwbo', 'cbea', 'cravf', 'intvan',
].map(rot13);
const WHOLE = [
  'nff', 'snt', 'sntf', 'gvg', 'gvgf', 'qvpx', 'xvxr', 'pbba', 'ubr', 'phz', 'encr', 'encvfg',
  'fcvp', 'qlxr', 'pbpx', 'crqb', 'frk',
].map(rot13);
/** words that would pass for the game, or for someone who runs it — as a
 *  word of the name, and the longer ones as how a name STARTS ("Admin1") */
const RESERVED = ['admin', 'administrator', 'moderator', 'mod', 'official', 'staff', 'support', 'system', 'developer', 'dev', 'dhin', 'zombiebreakout'];
const RESERVED_START = ['admin', 'moderator', 'official', 'developer', 'zombiebreakout'];

/** the stand-ins undone, and only the letters kept */
const letters = (w: string): string => w
  .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't')
  .replace(/[^a-z]/g, '');

export type NameCheck =
  | { ok: true; name: string }
  | { ok: false; why: 'short' | 'long' | 'chars' | 'word' | 'reserved' };

/** every way a name can be refused — by the rules, or by someone having it */
export type NameRefusal = Exclude<NameCheck, { ok: true }>['why'] | 'taken';

export function checkName(raw: string): NameCheck {
  const name = tidyName(raw);
  const n = [...name].length;
  if (n < NAME_MIN) return { ok: false, why: 'short' };
  if (n > NAME_MAX) return { ok: false, why: 'long' };
  // as it reads: letters and 0–9, a space, `. _ - '`, starting with a letter
  // or a digit — and a name, not punctuation: three letters or digits once
  // the rest is set aside
  const read = ascii(name).toLowerCase();
  if (!/^[a-z0-9][a-z0-9 ._'-]*$/.test(read)) return { ok: false, why: 'chars' };
  if (nameKey(name).length < NAME_MIN) return { ok: false, why: 'short' };
  // its words as the filter reads them — all but a NUMBER AT THE END, where
  // every generated name keeps its digits, and "717" is only a number there
  // (with the stand-ins undone it spells a word)
  const parts = read.split(/[^a-z0-9]+/).filter(Boolean);
  if (parts.length > 1 && /^[0-9]+$/.test(parts[parts.length - 1])) parts.pop();
  const words = parts.map(letters).filter(Boolean);
  const flat = words.join('');
  if (ANYWHERE.some((w) => flat.includes(w))) return { ok: false, why: 'word' };
  if (words.some((w) => WHOLE.includes(w))) return { ok: false, why: 'word' };
  // a name kept for the game is SAID to be — "pick another" over a name
  // that is nothing rude reads as the filter being wrong
  const bare = read.replace(/[^a-z]/g, '');
  if (words.some((w) => RESERVED.includes(w)) || RESERVED.includes(bare) || RESERVED_START.some((r) => bare.startsWith(r))) return { ok: false, why: 'reserved' };
  return { ok: true, name };
}

/** what a refused name is told, in the player's words */
export const NAME_WHY: Record<NameRefusal, string> = {
  short: `At least ${NAME_MIN} characters.`,
  long: `At most ${NAME_MAX} characters.`,
  chars: 'Letters, numbers, spaces and . _ - \' only.',
  word: 'Pick another name.',
  reserved: 'That name is kept for the game.',
  taken: 'Someone already has that name.',
};
