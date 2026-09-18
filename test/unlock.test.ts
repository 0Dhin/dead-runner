// `?unlock` HAS TO ACTUALLY UNLOCK EVERYTHING (2026-09-18).
//
// The profile it builds (`app/unlock.ts`) clears gates by NUMBER — so many
// dawns, so many kills — and a row added later with a steeper feat would slip
// past it silently: the switch would still boot, the shelf would still draw,
// and the one row you wanted to look at would be the one still locked. This is
// the word for that.
//
// It asks through the app's own lookups (`unlockedIn`, `contractDone`), which
// is what the screens ask, rather than reading the fields back.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { unlockedProfile } from '../src/app/unlock.ts';
import { contractDone, unlockedBalls, unlockedPaddles, unlockedPlaces, unlockedSurvivors } from '../src/meta/profile.ts';

const p = unlockedProfile();

describe('?unlock opens everything', () => {
  it.each([
    ['shields', () => unlockedPaddles(p), () => Object.keys(CONFIG.paddles)],
    ['balls', () => unlockedBalls(p), () => Object.keys(CONFIG.balls)],
    ['survivors', () => unlockedSurvivors(p), () => Object.keys(CONFIG.survivors)],
    ['places', () => unlockedPlaces(p), () => Object.keys(CONFIG.scenes)],
  ])('every %s row is open', (_what, open, all) => {
    expect(open().slice().sort()).toEqual(all().slice().sort());
  });

  it('affords the priced rows several times over', () => {
    const bill = [...Object.values(CONFIG.paddles), ...Object.values(CONFIG.balls), ...Object.values(CONFIG.survivors)]
      .reduce((sum, row) => sum + (row.cost ?? 0), 0);
    expect(p.scrap).toBeGreaterThan(bill * 2);
  });

  it('has every contract done and none of them claimed', () => {
    for (const id of Object.keys(CONFIG.contracts)) expect(contractDone(p, id), id).toBe(true);
    // not claimed, on purpose: claiming is the thing there is to look at, and
    // a profile with them already banked shows none of it
    expect(p.claimed).toEqual([]);
  });

  it('holds every hour card and every watch, in every place', () => {
    const all = (1 << CONFIG.night.bands.length) - 1;
    for (const place of Object.keys(CONFIG.scenes)) {
      expect(p.cards[place as keyof typeof p.cards], place).toBe(all);
      expect(p.held[place as keyof typeof p.held], place).toBe(all);
    }
  });

  it('leaves the daily unspent, so Tonight still offers Play', () => {
    expect(p.daily.day).toBe(0);
  });
});
