/**
 * The stash, the pack, the fallen and the walk. A ball row is unlocked once;
 * then every row but the Standard is a count in the stash, bought a ball at
 * a time, and a night carries a few in its pack (the player's bag): a ball is
 * spent when a rally is lost with it in play, and the free Standard never
 * is. A night that ends early leaves the fallen on the road with the pack and
 * part of its scrap; one fallen at a time. See
 * docs/systems/stash-and-fallen.md.
 */
import type { BallKind } from './balls.ts';
import type { Earned } from './earned.ts';

/** what the bearer carries the night's balls in, worn on his back; each
 *  tier earned like a row */
export type PackKind = 'satchel' | 'backpack' | 'rucksack';

export interface PackDef extends Earned {
  name: string;
  hook: string;
  line: string;
  /** balls it holds, of any mix, beside the one the night opens with */
  slots: number;
}

export interface StashDef {
  /** the packs, smallest first — `PACK_KINDS` is its order, and the first
   *  is every player's to begin with */
  packs: Record<PackKind, PackDef>;
  /** scrap a ball: cheap, since a ball lost is a ball gone and one is lost
   *  most boards; the Standard is free and never runs out (measured — see
   *  docs/measurements/economy.md) */
  price: Record<BallKind, number>;
  /** balls of a row that is yours a find with nothing left to find puts in
   *  the pack — at risk with it, home with it at dawn */
  cache: number;
  /** a lost shield's replacement: this share of its price (or of the lowest
   *  band for a found or earned row). Kept low: at 0.4 replacing shields
   *  cost a shelf's worth (docs/measurements/economy.md) */
  replace: number;
  /** balls handed over the day a row becomes yours, however it was earned —
   *  a row with none in the stash is a row nobody plays */
  starter: number;
  /** what a night that ends early leaves on the road */
  fallen: {
    /** the share of the night's own scrap banked when it ends early; the
     *  rest stays on the fallen */
    keep: number;
    /** how much tougher the fallen is than a walker: × its hp */
    hp: number;
    /** seconds into its board that it walks on */
    at: number;
    /** …across the middle of the lane, where it can be found */
    from: number;
    to: number;
    /** the points it is worth, on top of the walker's own */
    score: number;
  };
  /** the trader's stall, for the night's own scrap: `balls` for the pack at
   *  the stash's price × `markup`, `pips` back, and a `drop` to carry */
  trade: { balls: number; markup: number; pips: { n: number; price: number }; drop: number };
  /** each leg of a walk past the first pays its night's base × (1 + bonus × leg) */
  walk: { bonus: number };
}

export const STASH: StashDef = {
  packs: {
    satchel: { name: 'Satchel', hook: 'One ball more.', line: 'A courier’s bag, with room for one ball beside the one you open with.', slots: 1 },
    backpack: { name: 'Backpack', hook: 'Two balls more.', line: 'A school bag with the straps pulled tight. Two balls beside the one you open with.', slots: 2, unlock: { stat: 'boards', n: 12, line: 'Survive twelve boards' } },
    rucksack: { name: 'Rucksack', hook: 'Three balls more.', line: 'A hiker’s, on an alloy frame. Three balls beside the one you open with, and a night’s worth of weight.', slots: 3, cost: 1000 },
  },
  price: {
    standard: 0,
    ember: 24,
    frost: 20,
    bowling: 22,
    lantern: 20,
    wildfire: 28,
    arc: 28,
    void: 28,
    comet: 22,
    rift: 22,
  },
  replace: 0.25,
  cache: 2,
  starter: 3,
  fallen: { keep: 0.5, hp: 3, at: 6, from: 0.35, to: 0.65, score: 250 },
  // priced to what a night has earned by its trader board, or nothing sells
  trade: { balls: 1, markup: 1, pips: { n: 2, price: 30 }, drop: 25 },
  walk: { bonus: 0.5 },
};
