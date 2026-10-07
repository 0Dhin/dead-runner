// A player's counters as a host keeps them (`CONFIG.hostStats`): read off
// the profile the way a contract's are, so they are as far along as the save
// says and never incremented. The host unlocks a feat from a stat alone.

import { CONFIG, HOST_STAT_IDS, type HostStat } from '../config.ts';
import { statOf, type Profile } from './profile.ts';

export function hostStats(p: Profile): Record<HostStat, number> {
  const out = {} as Record<HostStat, number>;
  for (const id of HOST_STAT_IDS) {
    const d = CONFIG.hostStats[id];
    out[id] = d.stat === 'bestNight' ? p.stats.best : d.stat === 'lodgeBest' ? p.siege.best : statOf(p, d.stat, d.of);
  }
  return out;
}
