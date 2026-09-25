/**
 * The price bands and the free game. A priced row sits on a band — about two,
 * four and eight nights of play — never a number of its own
 * (`test/economy.test.ts`); `npm run economy` says what a band means in days
 * and is the only argument for moving one (docs/instruments/economy.md). The
 * purchase that opens the full game is not built: `app/store.ts` is its
 * seam and `Profile.full` the cached answer.
 */
import type { SceneKind } from './scenes.ts';

export interface EconomyDef {
  /** the price bands, cheapest first */
  bands: number[];
  /** the places playable with no purchase; the first is where a new player
   *  lands (`homePlace`), and empty makes the table's first place home */
  free: SceneKind[];
}

export const ECONOMY: EconomyDef = {
  bands: [500, 1000, 2000],
  free: ['illuminati'],
};
