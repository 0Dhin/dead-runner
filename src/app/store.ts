// THE STORE — the one purchase, behind an interface (2026-09-22).
//
// The game is free to play with one purchase that opens the full game
// (`CONFIG.economy.free` says what is free; `Profile.full` is the cached
// answer; `meta/profile.ts`'s four gates ask it). The purchase itself is not
// built: on the web there is nothing to buy and no receipt to check, and
// the native builds will carry a store plugin that has to be a SECOND
// backend of this interface rather than a second set of screens.
//
// So this is the adapter the plan named (`docs/log/2026-09-roadmap.md`, the plan's §3: "purchases … are
// future adapters behind interfaces"), with one backend. The WEB answers
// FULL: the live site stays the whole game until the stores ship, and
// nobody playing today loses the Park. `?free` (dev only, `app/params.ts`)
// makes it answer free instead, which is how the free game is looked at
// and photographed. Flipping the web to the free game is one constant.
//
// What the app does with an answer is `main.ts`'s: at boot the profile's
// `full` is set from `status()`, and a purchase or a restore that comes
// back full is written down the same way. Nothing else in the app knows
// there is a store.

export type StoreStatus = 'free' | 'full';

export interface Store {
  /** what this player has, as far as the store knows right now */
  status(): StoreStatus;
  /** the price as the store states it — `null` where there is nothing to
   *  buy (the web), which is what tells the unlock sheet to say the stores
   *  are coming rather than to draw a button */
  price(): string | null;
  /** buy the full game. Answers the status after — `free` if the player
   *  backed out or the purchase failed. Never throws. */
  purchase(): Promise<StoreStatus>;
  /** restore a purchase made on another device, or after a reinstall */
  restore(): Promise<StoreStatus>;
}

/** THE WEB IS THE FULL GAME, for now. The day the stores ship this is the
 *  constant to flip, and the site becomes the free game with a note that
 *  the rest is in the app. */
const WEB_FULL = true;

/** the web backend: a fixed answer, no price, nothing to buy */
export function webStore(free: boolean): Store {
  const status: StoreStatus = free || !WEB_FULL ? 'free' : 'full';
  return {
    status: () => status,
    price: () => null,
    purchase: () => Promise.resolve(status),
    restore: () => Promise.resolve(status),
  };
}
