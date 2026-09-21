/**
 * THE ECONOMY'S LADDER (2026-09-21).
 *
 * Scrap buys rows in the collection and never power (docs/night.md), so its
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
 */
export interface EconomyDef {
  /** the price bands, cheapest first */
  bands: number[];
}

export const ECONOMY: EconomyDef = {
  bands: [500, 1000, 2000],
};
