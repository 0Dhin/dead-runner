// A player's name on the standings — one rule for the game and the server.
// An unnamed player is given one ("Quiet Warden 482", from words the game
// does not already use). A chosen name is held to a shape, a filter and a
// reserved list; the game checks as the player types, the server again.
// Uniqueness is the server's, by `nameKey`.

export const NAME_MIN = 3;
export const NAME_MAX = 16;

const ADJECTIVES = [
  'Pale', 'Grey', 'Late', 'Lone', 'Still', 'Cold', 'Dusk', 'Ashen', 'Rusty', 'Iron', 'Salt', 'Stone',
  'Quiet', 'Last', 'Night', 'Wry', 'Dim', 'Faint', 'Sly', 'Calm', 'Brave', 'Numb', 'Tired', 'Stray',
];
const NOUNS = [
  'Crow', 'Moth', 'Fox', 'Heron', 'Hound', 'Owl', 'Wren', 'Hare', 'Scout', 'Warden', 'Porter', 'Tinker',
  'Drover', 'Pilot', 'Medic', 'Ranger', 'Rook', 'Stoat', 'Otter', 'Badger', 'Magpie', 'Jay', 'Lark', 'Finch',
];

/** `rand` in [0, 1) */
export function generatedName(rand: () => number): string {
  const pick = (words: readonly string[]): string => words[Math.floor(rand() * words.length) % words.length];
  return `${pick(ADJECTIVES)} ${pick(NOUNS)} ${100 + Math.floor(rand() * 900) % 900}`;
}

function tidyName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** the Latin letters that have no decomposition, spelled as what they read as */
const FOLD: Record<string, string> = {
  ı: 'i', ſ: 's', ł: 'l', Ł: 'L', ø: 'o', Ø: 'O', ß: 'ss', ẞ: 'SS', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE',
  đ: 'd', Đ: 'D', ð: 'd', Ð: 'D', þ: 'th', Þ: 'TH', ħ: 'h', Ħ: 'H', ŧ: 't', Ŧ: 'T', ŋ: 'n', Ŋ: 'N',
};

/**
 * A name as the rules read it: every letter reduced to the ASCII it looks like
 * (accents off, compatibility forms unfolded, `ß` as `ss`). Whatever is still
 * not ASCII is a look-alike the filter cannot read, and is refused — or a
 * dotless i or small capitals would slip a word past it.
 */
function ascii(name: string): string {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\x00-\x7f]/g, (c) => FOLD[c] ?? c);
}

/** what makes two names one name: case, accents and punctuation ignored */
export function nameKey(name: string): string {
  return ascii(tidyName(name)).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * The filter. Words are stored ROT13 so the source does not read as a list;
 * each is matched against the name as it reads, stand-in digits undone and
 * all but letters removed. Short words would catch innocent longer ones
 * ("assassin", "peacock"), so they match only as a whole word. The lists lean
 * toward refusing; a refused name is only told to pick another.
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
/** words that would pass for the game or its staff — as a word of the
 *  name, and the longer ones as how a name starts ("Admin1") */
const RESERVED = ['admin', 'administrator', 'moderator', 'mod', 'official', 'staff', 'support', 'system', 'developer', 'dev', 'dhin', 'zombiebreakout'];
const RESERVED_START = ['admin', 'moderator', 'official', 'developer', 'zombiebreakout'];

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
  // letters, digits, a space and `. _ - '`, starting with a letter or digit,
  // and at least three letters or digits
  const read = ascii(name).toLowerCase();
  if (!/^[a-z0-9][a-z0-9 ._'-]*$/.test(read)) return { ok: false, why: 'chars' };
  if (nameKey(name).length < NAME_MIN) return { ok: false, why: 'short' };
  // all but a trailing number, where a generated name keeps its digits
  // ("717" would otherwise spell a word)
  const parts = read.split(/[^a-z0-9]+/).filter(Boolean);
  if (parts.length > 1 && /^[0-9]+$/.test(parts[parts.length - 1])) parts.pop();
  const words = parts.map(letters).filter(Boolean);
  const flat = words.join('');
  if (ANYWHERE.some((w) => flat.includes(w))) return { ok: false, why: 'word' };
  if (words.some((w) => WHOLE.includes(w))) return { ok: false, why: 'word' };
  // a reserved name is said to be, or "pick another" reads as the filter
  // being wrong
  const bare = read.replace(/[^a-z]/g, '');
  if (words.some((w) => RESERVED.includes(w)) || RESERVED.includes(bare) || RESERVED_START.some((r) => bare.startsWith(r))) return { ok: false, why: 'reserved' };
  return { ok: true, name };
}

export const NAME_WHY: Record<NameRefusal, string> = {
  short: `At least ${NAME_MIN} characters.`,
  long: `At most ${NAME_MAX} characters.`,
  chars: 'Letters, numbers, spaces and . _ - \' only.',
  word: 'Pick another name.',
  reserved: 'That name is kept for the game.',
  taken: 'Someone already has that name.',
};
