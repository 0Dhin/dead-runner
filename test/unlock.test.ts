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
import { CONFIG, type SceneKind } from '../src/config.ts';
import { unlockedProfile } from '../src/app/unlock.ts';
import { nightFor } from '../src/meta/night.ts';
import { TIERS, beaten, bestOf, contractDone, tierOpen, unlockedBalls, unlockedPaddles, unlockedPlaces, unlockedSurvivors } from '../src/meta/profile.ts';

const p = unlockedProfile();
const PLACES = Object.keys(CONFIG.scenes) as SceneKind[];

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

  it('holds every difficulty beaten and every level held, in every place', () => {
    for (const place of PLACES) {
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
    for (const place of PLACES) for (const tier of TIERS) expect(tierOpen(p, place, tier), `${place} ${tier}`).toBe(true);
  });
});
