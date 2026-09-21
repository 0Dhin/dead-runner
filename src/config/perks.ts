/**
 * WHAT A RUN CARRIES INTO A BOARD, as a bag of numbers.
 *
 * The sim applies this at `startBoard` and has no idea a perk exists: it
 * reads six floats, the way it reads any other tuning. That is what keeps
 * "the sim never knows about the meta" true while a draft is changing how the
 * board plays — a perk is a row that writes into this bag, never a branch in
 * the sim. Growing the pool means growing THIS vocabulary a float at a time,
 * never adding a branch: each new float is a dial on something already drawn.
 */
export interface RunMods {
  /** multiplier on the paddle's width */
  paddle: number;
  /** how many pips the shield refills to */
  shield: number;
  /** blast charges the board opens with */
  blast: number;
  /** seconds of pierce the board opens with */
  pierce: number;
  /** multiplier on the chance a kill drops something */
  drops: number;
  /** multiplier on the ball's knock — how hard a hit shoves a body back */
  knock: number;
}

/** The counters a contract may be written against. Every one of them is a
 *  number the profile keeps anyway — a contract never introduces something
 *  new to measure, which is what stops the table growing code. */
export type ContractStat = 'boards' | 'kills' | 'dawns' | 'nests' | 'deepest' | 'collection' | 'overruns';

export interface ContractDef {
  name: string;
  line: string;
  stat: ContractStat;
  /** the number that completes it */
  n: number;
  /** …and what it pays, once */
  pay: number;
}

/** How often a perk turns up in a draft, and the label the screens hang on
 *  it. Rarity lives on PERKS ONLY — never on a shield or a ball, which are
 *  sidegrades by law and would be lied about by a rarity frame. Perks are
 *  the game's one strength axis, and the draft is seeded per (run, node),
 *  so a rarer tier is the same rare sight for everyone on the same night.
 *  On screen a tier is A CHIP AND A TONE, never a border or a bigger card
 *  (`ui/kit/chip.ts`). */
export type PerkTier = 'common' | 'scarce' | 'prized';

/** Where a perk SHOWS — the surface you watch it work on. `shield` is the
 *  bar and its bearer, `ball` is what the ball does to a body, `night` is
 *  the run's ledger (lives, scrap, what falls). Every screen that names a
 *  perk leads with this glyph, so a perk met in a draft is recognisable on
 *  the shelf and in the pause sheet. */
export type PerkSlot = 'shield' | 'ball' | 'night';

/** A perk: one row, one line of copy, and what it writes into `RunMods`.
 *  Perks vanish at dawn; scrap does not (docs/night.md).
 *
 *  THE VISIBLE-FOOTPRINT RULE (2026-09-16): every row must land on
 *  something DRAWN — a wider bar, a harder shove, a canister on the pack, a
 *  fourth pip. A perk the player cannot see working is a number they forget
 *  they took; an economy perk earns its place by paying at a moment the
 *  player watches (a life landing, scrap banking), not by a hidden rate. */
export interface PerkDef {
  name: string;
  /** the line under it on the draft card. Say what it does, not how it feels */
  line: string;
  /** how often the draft deals it (`night.tierWeight`) */
  tier: PerkTier;
  /** where it shows — the glyph every surface leads with */
  slot: PerkSlot;
  /** written into the run's bag for every board after it is taken */
  mods?: Partial<RunMods>;
  /** …or paid once, on taking it, because a life is not a per-board number */
  once?: { lives?: number; scrap?: number };
}

/** THE PERK POOL. A draft offers three of these and they last until dawn.
 *
 *  Every row either writes into `RunMods` — six floats the sim applies at
 *  a board's opening and could not name if it tried — or is paid once on
 *  taking it, because a life is not a per-board number. There is no perk
 *  whose effect is a branch somewhere, and there never should be: plan §8
 *  P9 fills this pool out to thirty rows and should not need to touch a
 *  line of the sim to do it. The way to those thirty is small/large/paired
 *  versions of the floats that exist, and a new float when a new dial is
 *  worth drawing — never a branch.
 *
 *  Ordered by tier, commons first. A tier is the draft's odds
 *  (`night.tierWeight`) and a label; a slot is the glyph every screen
 *  leads with. The widest width stack every row allows together must keep
 *  `w × stack + 4·widest-body ≤ arena.w` (test/paddles.test.ts) — a
 *  perfect wall stalls the encounter. */
export const PERKS: Record<string, PerkDef> = {
  // ── common ──────────────────────────────────────────────────────────
  brace: { name: 'Brace', line: 'The shield is a fifth wider for the rest of the night.', tier: 'common', slot: 'shield', mods: { paddle: 1.2 } },
  // …and one that is both mods and once, which is why they are separate keys
  outrider: { name: 'Outrider', line: 'A wider shield and twenty scrap now.', tier: 'common', slot: 'shield', mods: { paddle: 1.1 }, once: { scrap: 20 } },
  // "of every board" was a lie the sim told: the window opened when the
  // board did, and the horde is still walking in. It is armed now and opens
  // at the first body the ball touches (`Sim.grantPierce`), so the copy says
  // what actually happens.
  lance: { name: 'Lance', line: 'Six seconds of pierce, from the first body you hit.', tier: 'common', slot: 'ball', mods: { pierce: 6 } },
  heft: { name: 'Heft', line: 'Every hit shoves them back harder.', tier: 'common', slot: 'ball', mods: { knock: 1.35 } },
  scavenger: { name: 'Scavenger', line: 'Half again as many kills leave something behind.', tier: 'common', slot: 'night', mods: { drops: 1.5 } },
  salvage: { name: 'Salvage', line: 'Forty scrap, banked before you walk on.', tier: 'common', slot: 'night', once: { scrap: 40 } },
  // ── scarce ──────────────────────────────────────────────────────────
  plate: { name: 'Plate', line: 'A fourth shield pip, and it refills with the rest.', tier: 'scarce', slot: 'shield', mods: { shield: 4 } },
  bulwark: { name: 'Bulwark', line: 'The shield is near half again as wide.', tier: 'scarce', slot: 'shield', mods: { paddle: 1.45 } },
  primed: { name: 'Primed', line: 'Every board opens with a blast already armed.', tier: 'scarce', slot: 'ball', mods: { blast: 1 } },
  bandolier: { name: 'Bandolier', line: 'Every board opens with two blasts armed.', tier: 'scarce', slot: 'ball', mods: { blast: 2 } },
  // the once-paid pair. A wide paddle every board and one more life are not
  // the same kind of thing, and a table that pretends they are ends up with
  // a "per board" life
  stitched: { name: 'Stitched', line: 'One more life, right now.', tier: 'scarce', slot: 'night', once: { lives: 1 } },
  gleaner: { name: 'Gleaner', line: 'Twice as many kills leave something behind.', tier: 'scarce', slot: 'night', mods: { drops: 2 } },
  // ── prized ──────────────────────────────────────────────────────────
  phalanx: { name: 'Phalanx', line: 'A wider shield, and a fourth pip that refills with the rest.', tier: 'prized', slot: 'shield', mods: { paddle: 1.3, shield: 4 } },
  juggernaut: { name: 'Juggernaut', line: 'Every hit shoves them back twice as hard.', tier: 'prized', slot: 'ball', mods: { knock: 2 } },
  lifeline: { name: 'Lifeline', line: 'Two more lives, right now.', tier: 'prized', slot: 'night', once: { lives: 2 } },
};

/** THE CONTRACTS — Reminders-style tasks that pay in scrap, and the only
 *  thing in the game that asks a player to go and do something. Each names a
 *  counter the profile already keeps and a number to reach, so a new
 *  contract is a row and never a new thing to measure. */
export const CONTRACTS: Record<string, ContractDef> = {
  nightwatch: { name: 'Nightwatch', line: 'Survive twelve boards.', stat: 'boards', n: 12, pay: 60 },
  cullers: { name: 'Cullers', line: 'Put two hundred of them down.', stat: 'kills', n: 200, pay: 80 },
  smallHours: { name: 'The small hours', line: 'Reach 03:00 in one night.', stat: 'deepest', n: 5, pay: 70 },
  firstLight: { name: 'First light', line: 'Walk one night all the way to dawn.', stat: 'dawns', n: 1, pay: 120 },
  // the one that steers at the collection: a contract selling the
  // collection, which is the healthiest kind of ad (docs/night.md). Its
  // counter is real and nothing increments it until W12 exists (P7).
  stocktake: { name: 'Stocktake', line: 'Look through what you have collected.', stat: 'collection', n: 1, pay: 40 },
};
