/**
 * THE ECONOMY'S LADDER (2026-09-21).
 *
 * Scrap buys rows in the collection and never power (docs/systems/economy-and-contracts.md), so its
 * only job is PACE: how many nights a row costs. A priced row sits on one
 * of three bands, stated as nights of ordinary play — about two, four and
 * eight — and a future row picks a band rather than a number, which is what
 * keeps a shelf of twenty as balanced as a shelf of four. `test/economy.test.ts`
 * holds every priced row to a band; `npm run economy` measures what the
 * bands mean in DAYS for three kinds of player, and is the only argument
 * for moving one.
 *
 * What a night pays is `night.pay` (a board, a dawn, the choices) times the
 * difficulty's `pay`; what a contract pays is its own row, and the dailies'
 * theirs. The shape held here is the split the instrument targets: over
 * the first month roughly a third of a player's scrap from nights, a third
 * from the dailies, a third from the standing contracts — so a night is
 * always worth playing for its own sake and never the only way.
 *
 * THE FREE GAME AND THE FULL ONE (2026-09-22). The game is free to play
 * with ONE purchase that opens the rest: the places past the free ones and
 * their three difficulties, the collection (buying and equipping), the
 * contracts and the dailies. `free` names the places a profile without the
 * purchase may play — the whole of the free game is on that list, and the
 * first of them is where every new player lands (`homePlace`). The
 * purchase itself is NOT built: `app/store.ts` is the adapter it will land
 * behind, and `Profile.full` is the cached answer. Scrap keeps counting on
 * the free side and comes with the player when they unlock; the dailies
 * stay with the contracts, because on the free side they would pay scrap
 * toward nothing.
 */
import type { SceneKind } from './scenes.ts';

export interface EconomyDef {
  /** the price bands, cheapest first */
  bands: number[];
  /** the places the free game holds — playable with no purchase, the first
   *  of them the place a new player lands on (`homePlace`). Empty would make
   *  the table's first place the home. */
  free: SceneKind[];
}

export const ECONOMY: EconomyDef = {
  bands: [500, 1000, 2000],
  free: ['illuminati'],
};
