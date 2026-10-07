// What the game tells a host about a player (docs/systems/host-wavedash.md).
// A STAT is a counter the profile already keeps, named by the words a
// contract uses (`ContractStat`, read by `statOf`) or one of the profile's
// own; a FEAT is a stat at a threshold, which the host unlocks from the stat
// alone, so the game never says "unlocked". Both are made on the host by
// `npm run wavedash:setup`, which keeps the host's ids in `wavedash.stats.json`.
// Derived, never incremented, like a contract: a player who played before
// the host existed is as far along as their save says.

import { CAMPAIGNS, DIFFICULTY } from './night.ts';
import type { ContractOf, ContractStat } from './perks.ts';

/** a counter of the profile a contract cannot name */
export type OwnStat = 'bestNight' | 'lodgeBest';

export interface HostStatDef {
  /** the host's display name */
  name: string;
  /** the counter: a contract's word, or one of the profile's own */
  stat: ContractStat | OwnStat;
  of?: ContractOf;
}

export const HOST_STAT_IDS = [
  'NIGHTS', 'DAWNS', 'BOARDS', 'KILLS', 'PERFECT', 'DEEPEST', 'NESTS', 'RECOVERED', 'WALKED',
  'TIERS', 'BALLS', 'SHIELDS', 'BEST_NIGHT', 'LODGE_BEST',
] as const;
export type HostStat = (typeof HOST_STAT_IDS)[number];

export const HOST_STATS: Record<HostStat, HostStatDef> = {
  NIGHTS: { name: 'Nights out', stat: 'nights' },
  DAWNS: { name: 'Dawns reached', stat: 'dawns' },
  BOARDS: { name: 'Boards cleared', stat: 'boards' },
  KILLS: { name: 'Zombies put down', stat: 'kills' },
  PERFECT: { name: 'Boards cleared at three stars', stat: 'perfect' },
  /** hours past dusk the deepest night reached */
  DEEPEST: { name: 'Deepest hour', stat: 'deepest' },
  NESTS: { name: 'Nests cleared', stat: 'nests' },
  /** a turned fallen put down, what they carried brought home */
  RECOVERED: { name: 'Fallen put down', stat: 'recovered' },
  /** the most places one walk reached dawn in */
  WALKED: { name: 'Places in one walk', stat: 'walked' },
  /** difficulties beaten, over every place */
  TIERS: { name: 'Difficulties beaten', stat: 'cleared' },
  BALLS: { name: 'Balls found', stat: 'balls' },
  SHIELDS: { name: 'Shields found', stat: 'shields' },
  BEST_NIGHT: { name: 'Best night', stat: 'bestNight' },
  LODGE_BEST: { name: 'Best Lodge run', stat: 'lodgeBest' },
};

export interface HostFeatDef {
  title: string;
  /** how it is earned, in a line */
  line: string;
  stat: HostStat;
  /** the stat at which the host unlocks it */
  n: number;
  /** hidden until unlocked */
  secret?: boolean;
}

export const HOST_FEAT_IDS = [
  'FIRST_NIGHT', 'FIRST_DAWN', 'TEN_DAWNS', 'HUNDRED_DOWN', 'THOUSAND_DOWN', 'THREE_STARS', 'THE_NEST',
  'BROUGHT_BACK', 'WALKED_ON', 'THREE_TIERS', 'EVERY_TIER', 'BAG_FULL', 'FIVE_THOUSAND',
] as const;
export type HostFeat = (typeof HOST_FEAT_IDS)[number];

/** every difficulty of every route: a siege never ends, so it is never beaten */
const EVERY_TIER = Object.values(CAMPAIGNS).filter((c) => c.kind === 'route').length * Object.keys(DIFFICULTY).length;

export const HOST_FEATS: Record<HostFeat, HostFeatDef> = {
  FIRST_NIGHT: { title: 'Out after dark', line: 'Go out for a night.', stat: 'NIGHTS', n: 1 },
  FIRST_DAWN: { title: 'Dawn', line: 'Hold the line till dawn.', stat: 'DAWNS', n: 1 },
  TEN_DAWNS: { title: 'Ten dawns', line: 'Reach dawn ten times.', stat: 'DAWNS', n: 10 },
  HUNDRED_DOWN: { title: 'A hundred down', line: 'Put down a hundred of the horde.', stat: 'KILLS', n: 100 },
  THOUSAND_DOWN: { title: 'A thousand down', line: 'Put down a thousand of the horde.', stat: 'KILLS', n: 1000 },
  THREE_STARS: { title: 'Three stars', line: 'Clear a board at three stars.', stat: 'PERFECT', n: 1 },
  THE_NEST: { title: 'The nest', line: 'Clear a nest.', stat: 'NESTS', n: 1 },
  BROUGHT_BACK: { title: 'Brought back', line: 'Put down a fallen survivor and bring home what they carried.', stat: 'RECOVERED', n: 1 },
  WALKED_ON: { title: 'Walked on', line: 'Walk on from a dawn into the next place, and reach its dawn too.', stat: 'WALKED', n: 2 },
  THREE_TIERS: { title: 'Three difficulties', line: 'Beat three difficulties, in any places.', stat: 'TIERS', n: 3 },
  EVERY_TIER: { title: 'Every difficulty', line: 'Beat every place on every difficulty.', stat: 'TIERS', n: EVERY_TIER },
  BAG_FULL: { title: 'The bag is full', line: 'Find ten balls.', stat: 'BALLS', n: 10 },
  FIVE_THOUSAND: { title: 'Five thousand', line: 'Score 5,000 in one Lodge run.', stat: 'LODGE_BEST', n: 5000 },
};
