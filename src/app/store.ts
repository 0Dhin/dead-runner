// The one purchase, behind an interface (docs/systems/economy-and-contracts.md):
// a native build's store plugin is a second backend of this, never a second
// set of screens. `Profile.full` is the cached answer (`main.ts`'s `grant`
// writes it); nothing else in the app knows there is a store. The web answers
// full; `?free` (dev only) makes it answer free.

export type StoreStatus = 'free' | 'full';

export interface Store {
  /** what this player has, as far as the store knows right now */
  status(): StoreStatus;
  /** the price as the store states it; null where there is nothing to buy,
   *  which tells the unlock sheet to say the stores are coming */
  price(): string | null;
  /** buy the full game. Answers the status after (`free` if it failed or was
   *  backed out of). Never throws. */
  purchase(): Promise<StoreStatus>;
  /** restore a purchase made on another device, or after a reinstall */
  restore(): Promise<StoreStatus>;
}

/** The web is the full game for now; the day the stores ship, flip this. */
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
