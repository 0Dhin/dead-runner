// The host's stats and feats (`config/host.ts`): every stat reads a count
// off any profile, every feat names a stat that exists at a threshold that
// can be reached, and a save that has played is further along than a new one.

import { describe, expect, it } from 'vitest';
import { CONFIG, HOST_FEAT_IDS, HOST_STAT_IDS } from '../src/config.ts';
import { hostStats } from '../src/meta/hoststats.ts';
import { emptyProfile } from '../src/meta/profile.ts';
import { unlockedProfile } from '../src/app/unlock.ts';

describe('the host\'s stats', () => {
  it('read a count off a new game and off a played one, and the played one is further', () => {
    const fresh = hostStats(emptyProfile(7));
    const played = hostStats(unlockedProfile());
    for (const id of HOST_STAT_IDS) {
      expect(Number.isInteger(fresh[id]) && fresh[id] >= 0, id).toBe(true);
      expect(Number.isInteger(played[id]) && played[id] >= fresh[id], id).toBe(true);
    }
    expect(Object.values(played).some((n) => n > 0)).toBe(true);
  });

  it('every feat names a stat that exists, at a threshold above nothing, with its own words', () => {
    const titles = new Set<string>();
    for (const id of HOST_FEAT_IDS) {
      const f = CONFIG.hostFeats[id];
      expect(HOST_STAT_IDS.includes(f.stat), id).toBe(true);
      expect(Number.isInteger(f.n) && f.n > 0, id).toBe(true);
      expect(f.title.length > 0 && f.line.endsWith('.'), id).toBe(true);
      titles.add(f.title);
    }
    expect(titles.size).toBe(HOST_FEAT_IDS.length);
    // every difficulty of every place is what the ladder has
    expect(CONFIG.hostFeats.EVERY_TIER.n).toBe(hostStats(unlockedProfile()).TIERS);
  });
});
