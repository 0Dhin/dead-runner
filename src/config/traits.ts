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
import type { Habit } from './look.ts';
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
  /** how it shows in the way they move (`Manner`, summed by `meta/look.ts`):
   *  `weight` and `restless` multiply, `tilt` and `proud` add, the rest is set.
   *  Presentation only: the board never sees it. */
  manner?: { weight?: number; restless?: number; tilt?: number; proud?: number; stoic?: true; habit?: Habit; drowsy?: 'before' | 'after' };
}

export const TRAITS: Record<TraitId, TraitDef> = {
  // ── the board: a plus and its price ─────────────────────────────────
  // planted and heavy on their feet
  broad: { name: 'Broad', line: 'A wider shield; softer hits.', mods: { paddle: 1.1, knock: 0.82 }, manner: { weight: 1.15 } },
  // forever looking at the ground for something
  scrounger: { name: 'Scrounger', line: 'More kills leave something behind; softer hits.', mods: { drops: 1.35, knock: 0.85 }, manner: { restless: 1.8 } },
  // checks the charges on the strap
  sapper: { name: 'Sapper', line: 'A blast charge on every board; fewer kills leave something behind.', mods: { blast: 1, drops: 0.85 }, manner: { restless: 1.2, habit: 'strap' } },
  // still as a post
  deadeye: { name: 'Deadeye', line: 'Three seconds of pierce on every board; a narrower shield.', mods: { pierce: 3, paddle: 0.96 }, manner: { restless: 0.3 } },
  owl: {
    name: 'Night owl',
    line: 'A wider shield after midnight, and a narrower one before it.',
    hours: { before: { paddle: 0.93 }, after: { paddle: 1.08 } },
    manner: { drowsy: 'before', habit: 'yawn' },
  },
  lark: {
    name: 'Early riser',
    line: 'A wider shield before midnight, and a narrower one after it.',
    hours: { before: { paddle: 1.08 }, after: { paddle: 0.93 } },
    manner: { drowsy: 'after', habit: 'yawn' },
  },
  // ── the roster ──────────────────────────────────────────────────────
  // a rule of the roster is still a plus with a price, paid on the board
  // works a stiff shoulder loose
  mender: { name: 'Quick to mend', line: 'Two wounds heal a night rested; softer hits.', roster: { heal: 2 }, mods: { knock: 0.94 }, kinds: ['human', 'cyborg'], manner: { habit: 'shoulder' } },
  // a lost ball does not bow them
  tough: { name: 'Hard to kill', line: 'Holds out on the road a night longer; a narrower shield.', roster: { hold: 1 }, mods: { paddle: 0.98 }, manner: { stoic: true, proud: 0.05 } },
  // ── a cyborg's augment ──────────────────────────────────────────────
  // flexes the steel hand, heavier for it
  arm: { name: 'Steel arm', line: 'A replaced arm: hits shove them back much harder; a narrower shield.', mods: { knock: 1.4, paddle: 0.95 }, kinds: ['cyborg'], augment: 'arm', manner: { weight: 1.08, habit: 'flex' } },
  // the head cocked to the lens, sweeping
  optic: { name: 'Optic', line: 'A replaced eye: many more kills leave something behind; a narrower shield.', mods: { drops: 1.5, paddle: 0.94 }, kinds: ['cyborg'], augment: 'optic', manner: { tilt: 0.12, restless: 1.4 } },
  // leads with the reactor
  core: { name: 'Core', line: 'A reactor in the chest: a blast charge on every board; softer hits.', mods: { blast: 1, knock: 0.82 }, kinds: ['cyborg'], augment: 'core', manner: { proud: 0.1 } },
};
