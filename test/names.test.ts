// The names on the standings (`meta/names.ts`) — one rule for the game,
// which checks as the player types, and the server, which checks again.

import { describe, expect, it } from 'vitest';
import { NAME_MAX, checkName, generatedName, nameKey } from '../src/meta/names.ts';

/** why a name is refused, or null when it is not */
const whyOf = (name: string): string | null => { const c = checkName(name); return c.ok ? null : c.why; };

describe('the names on the standings', () => {
  it('every name the game can generate is a name the rules would take, and fits', () => {
    // all of them: the words and the numbers drawn by what `rand` answers.
    // "Lone Scout 717" was refused until a number stopped being read as
    // letters ("717" is "tit" with the stand-ins undone)
    const refused: string[] = [];
    let seen = 0;
    for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) for (let n = 0; n < 900; n++) {
      const draws = [(a + 0.5) / 24, (b + 0.5) / 24, (n + 0.5) / 900];
      let k = 0;
      const name = generatedName(() => draws[k++]);
      seen++;
      if (!checkName(name).ok || [...name].length > NAME_MAX) refused.push(name);
    }
    expect(seen).toBe(24 * 24 * 900);
    expect(refused.slice(0, 5)).toEqual([]);
    // the extremes of the draw
    expect(checkName(generatedName(() => 0)).ok).toBe(true);
    expect(checkName(generatedName(() => 0.999999)).ok).toBe(true);
  });

  it('a chosen name is tidied, and one name whatever its case, accents or dots', () => {
    expect(checkName('  Pale   Crow ')).toEqual({ ok: true, name: 'Pale Crow' });
    expect(nameKey('Pale Crow')).toBe(nameKey('palecrow'));
    expect(nameKey('Zoë')).toBe(nameKey('zoe'));
    expect(nameKey('Mr. Crow')).toBe(nameKey('mr crow'));
    for (const ok of ['Zoë', "O'Brien", 'Mr. Crow', 'x_7-9', 'Night Owl 42', 'Assassin', 'Peacock', 'Therapist', 'Torpedo',
      'Søren', 'Straße 12', 'Łukasz', 'Badminton', 'Staffordshire']) {
      expect(checkName(ok).ok, ok).toBe(true);
    }
  });

  it('refuses a name too short, too long, in characters the filter cannot read, or rude', () => {
    expect(checkName('Al')).toEqual({ ok: false, why: 'short' });
    expect(checkName('A'.repeat(17))).toEqual({ ok: false, why: 'long' });
    for (const bad of ['-Crow', 'Crow!', 'Crów​', 'Кроу', '🙂 Crow', 'Crow٣']) expect(whyOf(bad), bad).toBe('chars');
    for (const bad of ['Shit Crow', 'Sh1t', 's.h.i.t', 'Shït', 'Bad Ass', 'B4d A55']) expect(whyOf(bad), bad).toBe('word');
    // a name that would pass for the game is told so, not called rude
    for (const bad of ['Admin', 'The Moderator', 'mod', 'Zero Dhin']) expect(whyOf(bad), bad).toBe('reserved');
  });

  it('a look-alike is read as the letter it looks like — or refused, never let through', () => {
    // a dotless i, a fullwidth word, letters with no decomposition: each read
    // as the ASCII it looks like, and filtered as that
    for (const bad of ['Shıt Crow', 'S.h.1.t']) expect(whyOf(bad), bad).toBe('word');
    for (const bad of ['Admın', 'Ａｄｍｉｎ', 'Admin1']) expect(whyOf(bad), bad).toBe('reserved');
    // small capitals fold to nothing a filter can read
    expect(whyOf('ꜱʜɪᴛ')).toBe('chars');
    // …and a name is letters or digits, not punctuation around one
    expect(whyOf('a..b')).toBe('short');
    // one name, however it is spelled out
    expect(nameKey('Straße')).toBe(nameKey('STRASSE'));
    expect(nameKey('Søren')).toBe(nameKey('Soren'));
  });
});
