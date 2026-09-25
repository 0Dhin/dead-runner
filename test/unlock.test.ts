// `?unlock` has to unlock everything. The profile it builds (`app/unlock.ts`)
// clears gates by number, so a row added later with a steeper feat would stay
// locked without a word. Asked through the app's own lookups (`unlockedIn`,
// `contractDone`), which is what the screens ask.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, CONTRACT_IDS, KINDS, PADDLE_KINDS, PLACES, ROLE_KINDS, TIERS } from '../src/config.ts';
import { unlockedProfile } from '../src/app/unlock.ts';
import { isSiege } from '../src/meta/night.ts';
import { nightFor } from '../src/meta/night.ts';
import { dailyDone, dailyIds, streakToday } from '../src/meta/dailies.ts';
import { beaten, bestOf, bunkFree, contractDone, read, tierOpen, unlockedBalls, unlockedPaddles, unlockedPlaces } from '../src/meta/profile.ts';

const p = unlockedProfile();

describe('?unlock opens everything', () => {
  it.each([
    ['shields', () => unlockedPaddles(p), () => PADDLE_KINDS],
    ['balls', () => unlockedBalls(p), () => BALL_KINDS],
    ['places', () => unlockedPlaces(p), () => PLACES],
  ])('every %s row is open', (_what, open, all) => {
    expect(open().slice().sort()).toEqual(all().slice().sort());
  });

  it('affords the priced rows several times over', () => {
    const bill = [...Object.values(CONFIG.paddles), ...Object.values(CONFIG.balls)]
      .reduce((sum, row) => sum + (row.cost ?? 0), 0);
    expect(p.scrap).toBeGreaterThan(bill * 2);
  });

  it('has a roster of one of everything, a memorial and a bunk to spare, and survives a save', () => {
    for (const kind of KINDS) expect(p.roster.some((x) => x.kind === kind), kind).toBe(true);
    for (const role of ROLE_KINDS) expect(p.roster.some((x) => x.role === role), role).toBe(true);
    expect(p.roster.some((x) => x.wounds > 0)).toBe(true);
    expect(p.memorial.map((m) => m.end).sort()).toEqual(['lost', 'rest', 'scrapped']);
    expect(bunkFree(p)).toBe(true);
    const back = read(JSON.parse(JSON.stringify(p)));
    expect(back.roster).toEqual(p.roster);
    expect(back.memorial).toEqual(p.memorial);
  });

  it('has every contract done and none of them claimed', () => {
    for (const id of CONTRACT_IDS) expect(contractDone(p, id), id).toBe(true);
    // not claimed, on purpose: claiming is the thing there is to look at, and
    // a profile with them already banked shows none of it
    expect(p.claimed).toEqual([]);
  });

  it("has the day's three drawn and done, and a week's streak to show", () => {
    const ids = dailyIds(p);
    expect(ids).toHaveLength(CONFIG.daily.pick);
    for (const id of ids) expect(dailyDone(p, id), id).toBe(true);
    expect(p.daily.claimed).toEqual([]);
    expect(streakToday(p)).toBe(CONFIG.daily.bonusCap);
  });

  it('holds every difficulty beaten and every level held, in every place — a siege is never beaten', () => {
    for (const place of PLACES) {
      if (isSiege(place)) {
        for (const tier of TIERS) expect(beaten(p, place, tier), `${place} ${tier}`).toBe(false);
        expect(bestOf(p, place, 'easy')).toBeGreaterThan(0);
        continue;
      }
      for (const tier of TIERS) {
        expect(beaten(p, place, tier), `${place} ${tier}`).toBe(true);
        // a best on each, so the picker and the place's page have a number
        // to draw rather than "Not yet beaten"
        expect(bestOf(p, place, tier), `${place} ${tier}`).toBeGreaterThan(0);
        // …and every LEVEL of that campaign held by hand, by node id, so the
        // Relief may take any watch there is
        const watch = p.held[place]?.[tier] ?? 0;
        for (const node of nightFor(place, tier).nodes) {
          expect((watch >>> node.id) & 1, `${place} ${tier}: level ${node.id}`).toBe(1);
        }
      }
    }
  });

  it('opens every place and every difficulty, so Tonight can offer any of them', () => {
    // the chain end to end (`CONFIG.unlocks`), and the ladder inside each
    // place — the two gates Tonight's picker asks about
    expect(unlockedPlaces(p).slice().sort()).toEqual(PLACES.slice().sort());
    // …a siege at its one difficulty, and never at another
    for (const place of PLACES) for (const tier of TIERS) expect(tierOpen(p, place, tier), `${place} ${tier}`).toBe(!isSiege(place) || tier === 'easy');
  });
});
