/**
 * THE STASH, THE PACK AND THE FALLEN (2026-09-24) — the game as a roguelike.
 *
 * A ball row is UNLOCKED once, as it always was (a feat, a price, a find);
 * what is spent is the ball itself. Every unlocked row but the Standard is
 * a COUNT in the stash, bought with scrap a ball at a time, and a night
 * carries a few of them in its PACK. Each board is played on the Standard,
 * which is free and never runs out, or on a ball from the pack, which is
 * spent by being played — the player picks, on the board's preview, knowing
 * what walks in. The rows are situational on purpose (`npm run counters`):
 * a ball is the right tool for some boards and the wrong one for others, so
 * a pack is a plan and spending it is a decision.
 *
 * AND A NIGHT CAN BE LOST, AND WHAT IT CARRIED WITH IT. A night that ends
 * before dawn — overrun, or given up — leaves its bearer on the board where
 * they fell, and they rise with the horde: THE FALLEN, carrying every ball
 * still in the pack and a share of what the night had earned. Walk that
 * place again, reach that board, and put them down, and it all comes back.
 * Fall again first and it is gone for good: there is one fallen at a time.
 *
 * AND A DAWN CAN BE WALKED ON FROM (the Walk): the next place along the
 * chain, the same difficulty, the perks, the lives and the pack carried —
 * and everything the walk has earned carried with it, banked only when the
 * player chooses to go home, and on the fallen if they do not get there.
 *
 * Scrap buys BALLS now as well as rows, which is what gives it a job for as
 * long as the game is played (the shelf was bought out in about twenty
 * nights and the balance then sat there — `npm run economy` measured 8,630
 * idle by day 63). It still never buys power: the Standard is free, every
 * row is a sidegrade across the boards, and what a stocked ball buys is the
 * right shape for one board.
 */
import type { BallKind } from './balls.ts';
import type { Earned } from './earned.ts';

/** THE PACK IS AN OBJECT (2026-09-24): what the bearer carries the night's
 *  balls in, worn on his back, and the one thing that says how many. Three
 *  tiers, each earned like a row (`Earned`): the satchel every player
 *  starts with, a backpack for surviving a few boards, a rucksack for a
 *  price. It is the frame for everything carried and everything lost. */
export type PackKind = 'satchel' | 'backpack' | 'rucksack';

export interface PackDef extends Earned {
  name: string;
  hook: string;
  line: string;
  /** balls it holds, of any mix */
  slots: number;
}

export interface StashDef {
  /** the packs, smallest first — `PACK_KINDS` is its order, and the first
   *  is every player's to begin with */
  packs: Record<PackKind, PackDef>;
  /** what one ball of each row costs in scrap. The Standard is never sold:
   *  it is free, and it never runs out. MEASURED (`npm run economy`,
   *  2026-09-24): at 20–30 a ball the nightly player still ended nine weeks
   *  with 6,158 idle; at 40–55, with the wardrobe after the shelf, under a
   *  night's pay — about three and a half boards' pay a ball, and a night
   *  spends two or three */
  price: Record<BallKind, number>;
  /** the sizes a ball is sold in on its page */
  lots: number[];
  /** A FIND WITH NOTHING LEFT TO FIND hands over this many balls of a row
   *  that is yours, into the pack — at risk with it, home with it at dawn.
   *  It paid a flat 30 scrap until balls were a thing spent */
  cache: number;
  /** WHAT A LOST SHIELD COSTS TO REPLACE: this share of its price (or of
   *  the lowest band for a found or earned row). MEASURED (`npm run
   *  economy`, 2026-09-24): at 0.4 the nightly player bought shields back
   *  eighteen times in nine weeks for 6,000 scrap — the whole shelf's
   *  worth — and never finished the shelf; and the Cordon is never bought
   *  back at all now, since a shelter hands a bare bearer one again */
  replace: number;
  /** balls handed over the day a row becomes yours, however it was earned —
   *  a row with none in the stash is a row nobody plays */
  starter: number;
  /** THE FALLEN: what a night that ends early leaves on the road */
  fallen: {
    /** the share of the night's own scrap that is BANKED when it ends early;
     *  the rest stays on the fallen. Half, so a lost night always pays */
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
  /** THE TRADER (`NodeType` 'trader'): what the one at the end of a trader
   *  board sells, for the night's own scrap — balls for the pack at the
   *  stash's price times `markup`, a few pips back, and a drop to carry */
  trade: { balls: number; markup: number; pips: { n: number; price: number }; drop: number };
  /** THE WALK: each leg past the first pays its night's base this much more
   *  (`1 + bonus × leg`) — the pay for carrying everything a night longer */
  walk: { bonus: number };
}

export const STASH: StashDef = {
  packs: {
    satchel: { name: 'Satchel', hook: 'Room for three.', line: 'A courier’s bag. Three balls, and nothing else.', slots: 3 },
    backpack: { name: 'Backpack', hook: 'Room for four.', line: 'A school bag with the straps pulled tight. Four balls.', slots: 4, unlock: { stat: 'boards', n: 12, line: 'Survive twelve boards' } },
    rucksack: { name: 'Rucksack', hook: 'Room for six.', line: 'A hiker’s frame pack. Six balls, and a night’s worth of weight.', slots: 6, cost: 1000 },
  },
  price: {
    standard: 0,
    ember: 50,
    frost: 40,
    bowling: 45,
    lantern: 40,
    wildfire: 55,
    arc: 55,
    void: 55,
    comet: 45,
    rift: 45,
  },
  lots: [1, 5],
  replace: 0.25,
  cache: 2,
  starter: 3,
  fallen: { keep: 0.5, hp: 3, at: 6, from: 0.35, to: 0.65, score: 250 },
  // one ball at the stash's own price, pips 30, a drop 25 (2026-09-24): at
  // two balls and a fifth over, the stall's cheapest ball was 96 against a
  // Street night's 80-odd by its fourth board, and nothing was ever bought
  trade: { balls: 1, markup: 1, pips: { n: 2, price: 30 }, drop: 25 },
  walk: { bonus: 0.5 },
};
