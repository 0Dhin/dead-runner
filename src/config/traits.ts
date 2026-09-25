/**
 * The traits (docs/systems/survivors.md): what makes one person play unlike
 * another in the same role. Every trait is a SIDEGRADE, a plus paid for by a
 * minus, measured like a row (`npm run levels -- --trait <id>`), never
 * reasoned. A trait writes `RunMods` the run folds where the perks' are, so
 * the sim never learns it exists; a trait of the ROSTER changes a rule the
 * profile keeps instead. A ranked siege plays with none. Only dials that
 * fold without a ceiling are used — width, knock and drops multiply, blast
 * adds, pierce is a floor — never the pips, which a perk sets outright.
 */
import type { RunMods } from './perks.ts';
import type { Augment, Kind } from './people.ts';

export type TraitId =
  | 'broad' | 'scrounger' | 'sapper' | 'deadeye' | 'owl' | 'lark'
  | 'mender' | 'tough'
  | 'arm' | 'optic' | 'core';

export interface TraitDef {
  name: string;
  /** what it does, in one sentence: the plus, then its price */
  line: string;
  /** on every board */
  mods?: Partial<RunMods>;
  /** …or by the hour: `after` past midnight, `before` it */
  hours?: { before: Partial<RunMods>; after: Partial<RunMods> };
  /** a rule of the roster: wounds healed a night rested, nights held out on
   *  the road */
  roster?: { heal?: number; hold?: number };
  /** who may draw it; absent, anyone */
  kinds?: Kind[];
  /** a cyborg's augment carries it, and nothing else does */
  augment?: Augment;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  // ── the board: a plus and its price ─────────────────────────────────
  broad: { name: 'Broad', line: 'A wider shield; softer hits.', mods: { paddle: 1.1, knock: 0.82 } },
  scrounger: { name: 'Scrounger', line: 'More kills leave something behind; softer hits.', mods: { drops: 1.35, knock: 0.85 } },
  sapper: { name: 'Sapper', line: 'A blast charge on every board; fewer kills leave something behind.', mods: { blast: 1, drops: 0.85 } },
  deadeye: { name: 'Deadeye', line: 'Three seconds of pierce on every board; a narrower shield.', mods: { pierce: 3, paddle: 0.96 } },
  owl: {
    name: 'Night owl',
    line: 'A wider shield after midnight, and a narrower one before it.',
    hours: { before: { paddle: 0.93 }, after: { paddle: 1.08 } },
  },
  lark: {
    name: 'Early riser',
    line: 'A wider shield before midnight, and a narrower one after it.',
    hours: { before: { paddle: 1.08 }, after: { paddle: 0.93 } },
  },
  // ── the roster ──────────────────────────────────────────────────────
  // a rule of the roster is still a plus with a price, paid on the board
  mender: { name: 'Quick to mend', line: 'Two wounds heal a night rested; softer hits.', roster: { heal: 2 }, mods: { knock: 0.94 }, kinds: ['human', 'cyborg'] },
  tough: { name: 'Hard to kill', line: 'Holds out on the road a night longer; a narrower shield.', roster: { hold: 1 }, mods: { paddle: 0.98 } },
  // ── a cyborg's augment ──────────────────────────────────────────────
  arm: { name: 'Steel arm', line: 'A replaced arm: hits shove them back much harder; a narrower shield.', mods: { knock: 1.4, paddle: 0.95 }, kinds: ['cyborg'], augment: 'arm' },
  optic: { name: 'Optic', line: 'A replaced eye: many more kills leave something behind; a narrower shield.', mods: { drops: 1.5, paddle: 0.94 }, kinds: ['cyborg'], augment: 'optic' },
  core: { name: 'Core', line: 'A reactor in the chest: a blast charge on every board; softer hits.', mods: { blast: 1, knock: 0.82 }, kinds: ['cyborg'], augment: 'core' },
};
