/**
 * The perks, the contracts and the dailies. `RunMods` is what a run carries
 * into a board: the sim applies it at `startBoard` and never learns a perk
 * exists, so a new perk is a row writing these numbers — and a new dial is a
 * new field here, never a branch in the sim.
 */
export interface RunMods {
  /** multiplier on the paddle's width */
  paddle: number;
  /** multiplier on the paddle's top speed: how fast the bar crosses the lane */
  pace: number;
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
  /** a ball's own verb, stronger, read only by a row that has it: × the
   *  burn's seconds and reach, × the chill's seconds, + the arc's hops, ×
   *  the pull's rate, × the charge's ceiling, × a hit by kind (`BallDef.vs`).
   *  1 (or 0 hops) is the row as written. */
  burn: number;
  chill: number;
  arc: number;
  pull: number;
  charge: number;
  vs: number;
  /** a shield's own, read only by a row that has it: × contact damage, +
   *  an active's charges, × gain per catch */
  contact: number;
  charges: number;
  paddleGain: number;
}

import type { BallKind } from './balls.ts';
import type { DropKind } from './drops.ts';
import type { SceneKind } from './scenes.ts';
import type { Tier } from './night.ts';
import type { PaddleKind } from './paddles.ts';
import type { RoleKind } from './roles.ts';
import type { ZombieType } from './zombies.ts';

/** The counters a contract may be written against — each one a number the
 *  profile keeps anyway, so a contract never adds a thing to measure.
 *  `statOf` in `meta/profile.ts` resolves them. `cleared` and `held` are a
 *  place's bitmasks read as a count; `balls` and `shields` count open rows. */
export type ContractStat =
  | 'boards' | 'kills' | 'dawns' | 'nests' | 'deepest' | 'collection' | 'overruns'
  | 'nights' | 'hits' | 'perfect' | 'drops' | 'cleared' | 'held' | 'balls' | 'shields'
  // balls played off the pack, fallen put down, the most places one walk reached dawn in
  | 'spent' | 'recovered' | 'walked';

/** Which of a counter: each names a row the profile already keeps a record
 *  of (`ProfileStats.killsBy/drops/balls/paddles/roles/places`). A
 *  `tier` means nothing without a `place`. */
export interface ContractOf {
  type?: ZombieType;
  drop?: DropKind;
  place?: SceneKind;
  tier?: Tier;
  ball?: BallKind;
  paddle?: PaddleKind;
  role?: RoleKind;
}

/** the tab's section; `place` is one section per place, by `of.place` */
export type ContractGroup = 'night' | 'horde' | 'place' | 'kit' | 'collection';

export interface ContractDef {
  name: string;
  line: string;
  stat: ContractStat;
  of?: ContractOf;
  /** the number that completes it */
  n: number;
  /** …and what it pays, once */
  pay: number;
  /** …and this many balls of its `of.ball` row into the stash */
  balls?: number;
  group: ContractGroup;
  /** a chain: shown only once the contract named here is paid — claimed,
   *  not merely done — so the tab shows the next step, never the ladder */
  after?: string;
}

/** A contract drawn fresh each day by the date (`meta/dailies.ts`, the
 *  same for everyone), counting from where its counter stood at the draw
 *  (`Profile.daily.base`), and gone at midnight. */
export interface DailyDef {
  name: string;
  line: string;
  stat: ContractStat;
  of?: ContractOf;
  n: number;
  pay: number;
}

/** How often a perk turns up in a draft (`night.tierWeight`), and its chip.
 *  Rarity is on perks only — never on a shield or a ball, which are
 *  sidegrades — and on screen it is a chip, never a border (`ui/kit/chip.ts`). */
export type PerkTier = 'common' | 'scarce' | 'prized';

/** Where a perk shows: the bar and its bearer, what the ball does to a
 *  body, or the run's ledger. Every screen naming a perk leads with its glyph. */
export type PerkSlot = 'shield' | 'ball' | 'night';

/** A perk: one row, one line, and what it writes into `RunMods`; it lasts
 *  until dawn. Every row must land on something drawn — a wider bar, a
 *  canister, a pip, a life landing — or the player forgets they took it. */
export interface PerkDef {
  name: string;
  /** the draft card's line: what it does, not how it feels */
  line: string;
  /** how often the draft deals it (`night.tierWeight`) */
  tier: PerkTier;
  /** where it shows — the glyph every surface leads with */
  slot: PerkSlot;
  /** written into the run's bag for every board after it is taken */
  mods?: Partial<RunMods>;
  /** …or paid once on taking it, since a life is not a per-board number;
   *  `pack` is one more of every ball the pack holds */
  once?: { lives?: number; scrap?: number; pack?: number };
  /** dealt only while the pack holds this ball, and working only on its boards */
  ball?: BallKind;
}

/** The perk pool, commons first. The widest width stack the rows allow
 *  together must keep `w × stack + 4·widest-body ≤ arena.w`
 *  (`test/paddles.test.ts`) — a perfect wall stalls the encounter. */
export const PERKS: Record<string, PerkDef> = {
  // ── common ──────────────────────────────────────────────────────────
  brace: { name: 'Brace', line: 'The shield is a fifth wider for the rest of the night.', tier: 'common', slot: 'shield', mods: { paddle: 1.2 } },
  // both mods and once, which is why they are separate keys
  outrider: { name: 'Outrider', line: 'A wider shield and twenty scrap now.', tier: 'common', slot: 'shield', mods: { paddle: 1.1 }, once: { scrap: 20 } },
  // armed at the opening, opened by the first body hit (`Sim.grantPierce`)
  lance: { name: 'Lance', line: 'Six seconds of pierce, from the first body you hit.', tier: 'common', slot: 'ball', mods: { pierce: 6 } },
  heft: { name: 'Heft', line: 'Every hit shoves them back harder.', tier: 'common', slot: 'ball', mods: { knock: 1.35 } },
  scavenger: { name: 'Scavenger', line: 'Half again as many kills leave something behind.', tier: 'common', slot: 'night', mods: { drops: 1.5 } },
  salvage: { name: 'Salvage', line: 'Forty scrap, banked before you walk on.', tier: 'common', slot: 'night', once: { scrap: 40 } },
  // ── scarce ──────────────────────────────────────────────────────────
  plate: { name: 'Plate', line: 'A fourth shield pip, and it refills with the rest.', tier: 'scarce', slot: 'shield', mods: { shield: 4 } },
  bulwark: { name: 'Bulwark', line: 'The shield is near half again as wide.', tier: 'scarce', slot: 'shield', mods: { paddle: 1.45 } },
  primed: { name: 'Primed', line: 'Every board opens with a blast already armed.', tier: 'scarce', slot: 'ball', mods: { blast: 1 } },
  bandolier: { name: 'Bandolier', line: 'Every board opens with two blasts armed.', tier: 'scarce', slot: 'ball', mods: { blast: 2 } },
  stitched: { name: 'Stitched', line: 'One more life, right now.', tier: 'scarce', slot: 'night', once: { lives: 1 } },
  gleaner: { name: 'Gleaner', line: 'Twice as many kills leave something behind.', tier: 'scarce', slot: 'night', mods: { drops: 2 } },
  // ── for one ball: common, since only a packed ball's perk is ever dealt
  kindling: { name: 'Kindling', line: 'The Wildfire’s fire burns half again as long, and catches further.', tier: 'common', slot: 'ball', ball: 'wildfire', mods: { burn: 1.5 } },
  deepFreeze: { name: 'Deep freeze', line: 'What the Frost hits stays slow almost twice as long.', tier: 'common', slot: 'ball', ball: 'frost', mods: { chill: 1.8 } },
  conductor: { name: 'Conductor', line: 'The Arc’s charge jumps two more bodies.', tier: 'common', slot: 'ball', ball: 'arc', mods: { arc: 2 } },
  undertow: { name: 'Undertow', line: 'The Void pulls them in harder.', tier: 'common', slot: 'ball', ball: 'void', mods: { pull: 1.4 } },
  slipstream: { name: 'Slipstream', line: 'The Comet’s charge builds twice as high.', tier: 'common', slot: 'ball', ball: 'comet', mods: { charge: 2 } },
  hotIron: { name: 'Hot iron', line: 'The Ember drops a walker in one, too.', tier: 'common', slot: 'ball', ball: 'ember', mods: { vs: 2 } },
  packRat: { name: 'Pack rat', line: 'One more of every ball in your bag, right now.', tier: 'common', slot: 'night', once: { pack: 1 } },
  // ── prized ──────────────────────────────────────────────────────────
  phalanx: { name: 'Phalanx', line: 'A wider shield, and a fourth pip that refills with the rest.', tier: 'prized', slot: 'shield', mods: { paddle: 1.3, shield: 4 } },
  juggernaut: { name: 'Juggernaut', line: 'Every hit shoves them back twice as hard.', tier: 'prized', slot: 'ball', mods: { knock: 2 } },
  lifeline: { name: 'Lifeline', line: 'Two more lives, right now.', tier: 'prized', slot: 'night', once: { lives: 2 } },
};

/** The contracts: tasks that pay in scrap, in groups and chains. A place's
 *  rows show once the place opens, a row's once the row is yours
 *  (`contractShown`). The chains are the long game; `DAILIES` the short one. */
export const CONTRACTS: Record<string, ContractDef> = {
  // ── the night ───────────────────────────────────────────────────────
  nightwatch: { name: 'Nightwatch', line: 'Survive twelve boards.', stat: 'boards', n: 12, pay: 40, group: 'night' },
  longWatch: { name: 'Long watch', line: 'Survive fifty boards.', stat: 'boards', n: 50, pay: 80, group: 'night', after: 'nightwatch' },
  longHaul: { name: 'The long haul', line: 'Survive two hundred boards.', stat: 'boards', n: 200, pay: 150, group: 'night', after: 'longWatch' },
  smallHours: { name: 'The small hours', line: 'Reach 03:00 in one night.', stat: 'deepest', n: 5, pay: 40, group: 'night' },
  firstLight: { name: 'First light', line: 'Walk one night all the way to dawn.', stat: 'dawns', n: 1, pay: 60, group: 'night' },
  regular: { name: 'Regular', line: 'Reach dawn five times.', stat: 'dawns', n: 5, pay: 100, group: 'night', after: 'firstLight' },
  // ── the loop: the pack spent, the fallen found, the walk ──
  spendthrift: { name: 'Spendthrift', line: 'Lose twenty-five balls past the shield.', stat: 'spent', n: 25, pay: 60, group: 'night' },
  quartermaster: { name: 'Quartermaster', line: 'Lose a hundred balls past the shield.', stat: 'spent', n: 100, pay: 120, group: 'night', after: 'spendthrift' },
  homeAgain: { name: 'Home again', line: 'Put your fallen down and take the bag back.', stat: 'recovered', n: 1, pay: 60, group: 'night' },
  undertaker: { name: 'Undertaker', line: 'Put your fallen down five times.', stat: 'recovered', n: 5, pay: 120, group: 'night', after: 'homeAgain' },
  theWalk: { name: 'The walk', line: 'Walk on from one dawn and reach the next.', stat: 'walked', n: 2, pay: 150, group: 'night' },
  oldHand: { name: 'Old hand', line: 'Reach dawn twenty times.', stat: 'dawns', n: 20, pay: 200, group: 'night', after: 'regular' },
  notOneThrough: { name: 'Not one through', line: 'Clear five boards with none through.', stat: 'perfect', n: 5, pay: 50, group: 'night' },
  cleanSheet: { name: 'Clean sheet', line: 'Clear twenty-five boards with none through.', stat: 'perfect', n: 25, pay: 100, group: 'night', after: 'notOneThrough' },
  nestBreaker: { name: 'Nest-breaker', line: 'Clear five nests.', stat: 'nests', n: 5, pay: 60, group: 'night' },
  tenNights: { name: 'Ten nights', line: 'Play ten nights, however they end.', stat: 'nights', n: 10, pay: 40, group: 'night' },
  fiftyNights: { name: 'Fifty nights', line: 'Play fifty nights.', stat: 'nights', n: 50, pay: 120, group: 'night', after: 'tenNights' },
  // ── the horde ───────────────────────────────────────────────────────
  cullers: { name: 'Cullers', line: 'Put two hundred of them down.', stat: 'kills', n: 200, pay: 50, group: 'horde' },
  reapers: { name: 'Reapers', line: 'Put a thousand down.', stat: 'kills', n: 1000, pay: 100, group: 'horde', after: 'cullers' },
  legion: { name: 'Legion', line: 'Put five thousand down.', stat: 'kills', n: 5000, pay: 250, group: 'horde', after: 'reapers' },
  runnerDown: { name: 'Runner down', line: 'Put down a hundred runners.', stat: 'kills', of: { type: 'runner' }, n: 100, pay: 40, group: 'horde' },
  sprintsEnd: { name: 'Sprint’s end', line: 'Put down five hundred runners.', stat: 'kills', of: { type: 'runner' }, n: 500, pay: 90, group: 'horde', after: 'runnerDown' },
  bruteBreaker: { name: 'Brute-breaker', line: 'Put down twenty-five brutes.', stat: 'kills', of: { type: 'brute' }, n: 25, pay: 50, group: 'horde' },
  heavyLifting: { name: 'Heavy lifting', line: 'Put down a hundred and fifty brutes.', stat: 'kills', of: { type: 'brute' }, n: 150, pay: 120, group: 'horde', after: 'bruteBreaker' },
  slowWall: { name: 'The slow wall', line: 'Put down five hundred walkers.', stat: 'kills', of: { type: 'walker' }, n: 500, pay: 40, group: 'horde' },
  slowTide: { name: 'The slow tide', line: 'Put down two and a half thousand walkers.', stat: 'kills', of: { type: 'walker' }, n: 2500, pay: 100, group: 'horde', after: 'slowWall' },
  rally: { name: 'Rally', line: 'Land a thousand hits.', stat: 'hits', n: 1000, pay: 30, group: 'horde' },
  longRally: { name: 'Long rally', line: 'Land ten thousand hits.', stat: 'hits', n: 10000, pay: 120, group: 'horde', after: 'rally' },
  catcher: { name: 'Catcher', line: 'Catch twenty-five drops.', stat: 'drops', n: 25, pay: 40, group: 'horde' },
  collector: { name: 'Safe hands', line: 'Catch a hundred drops.', stat: 'drops', n: 100, pay: 90, group: 'horde', after: 'catcher' },
  demolition: { name: 'Demolition', line: 'Catch twenty blasts.', stat: 'drops', of: { drop: 'blast' }, n: 20, pay: 50, group: 'horde' },
  // ── Halloway Street ─────────────────────────────────────────────────
  // a `held` row's n is the place's node count (`test/profile.test.ts`)
  streetEasy: { name: 'Beat Halloway Street', line: 'Reach dawn there on Easy.', stat: 'cleared', of: { place: 'street', tier: 'easy' }, n: 1, pay: 60, group: 'place' },
  streetMedium: { name: 'Halloway Street on Medium', line: 'Reach dawn there on Medium.', stat: 'cleared', of: { place: 'street', tier: 'medium' }, n: 1, pay: 120, group: 'place', after: 'streetEasy' },
  streetHard: { name: 'Halloway Street on Hard', line: 'Reach dawn there on Hard.', stat: 'cleared', of: { place: 'street', tier: 'hard' }, n: 1, pay: 200, group: 'place', after: 'streetMedium' },
  streetHeld: { name: 'Every Street board', line: 'Clear all eight of its boards by hand, on any difficulty.', stat: 'held', of: { place: 'street' }, n: 8, pay: 80, group: 'place' },
  streetNights: { name: 'Street regular', line: 'Play ten nights there.', stat: 'nights', of: { place: 'street' }, n: 10, pay: 40, group: 'place' },
  streetSweeper: { name: 'Street sweeper', line: 'Put five hundred down there.', stat: 'kills', of: { place: 'street' }, n: 500, pay: 50, group: 'place' },
  // ── the Park ────────────────────────────────────────────────────────
  parkEasy: { name: 'Beat the Park', line: 'Reach dawn there on Easy.', stat: 'cleared', of: { place: 'park', tier: 'easy' }, n: 1, pay: 100, group: 'place' },
  parkMedium: { name: 'The Park on Medium', line: 'Reach dawn there on Medium.', stat: 'cleared', of: { place: 'park', tier: 'medium' }, n: 1, pay: 150, group: 'place', after: 'parkEasy' },
  parkHard: { name: 'The Park on Hard', line: 'Reach dawn there on Hard.', stat: 'cleared', of: { place: 'park', tier: 'hard' }, n: 1, pay: 250, group: 'place', after: 'parkMedium' },
  parkHeld: { name: 'Every Park board', line: 'Clear all eleven of its boards by hand, on any difficulty.', stat: 'held', of: { place: 'park' }, n: 11, pay: 100, group: 'place' },
  parkNights: { name: 'Park regular', line: 'Play ten nights there.', stat: 'nights', of: { place: 'park' }, n: 10, pay: 50, group: 'place' },
  groundskeeper: { name: 'Groundskeeper', line: 'Put a thousand down there.', stat: 'kills', of: { place: 'park' }, n: 1000, pay: 80, group: 'place' },
  // ── your kit: one per row, shown once the row is yours ──────────────
  standardBearer: { name: 'Standard-bearer', line: 'Clear twenty boards with the Standard.', stat: 'boards', of: { ball: 'standard' }, n: 20, pay: 30, group: 'kit' },
  hotHand: { name: 'Hot hand', line: 'Clear six boards with the Ember.', stat: 'boards', of: { ball: 'ember' }, n: 6, pay: 40, balls: 5, group: 'kit' },
  coldSnap: { name: 'Cold snap', line: 'Put down sixty with the Frost.', stat: 'kills', of: { ball: 'frost' }, n: 60, pay: 40, balls: 5, group: 'kit' },
  heavyRoller: { name: 'Heavy roller', line: 'Clear six boards with the Bowling ball.', stat: 'boards', of: { ball: 'bowling' }, n: 6, pay: 40, balls: 5, group: 'kit' },
  lampLit: { name: 'Lamp-lit', line: 'Clear six boards with the Lantern.', stat: 'boards', of: { ball: 'lantern' }, n: 6, pay: 40, balls: 5, group: 'kit' },
  burnItDown: { name: 'Burn it down', line: 'Put down a hundred with the Wildfire.', stat: 'kills', of: { ball: 'wildfire' }, n: 100, pay: 50, balls: 5, group: 'kit' },
  liveWire: { name: 'Live wire', line: 'Put down eighty with the Arc.', stat: 'kills', of: { ball: 'arc' }, n: 80, pay: 40, balls: 5, group: 'kit' },
  eventHorizon: { name: 'Event horizon', line: 'Clear six boards with the Void.', stat: 'boards', of: { ball: 'void' }, n: 6, pay: 40, balls: 5, group: 'kit' },
  longTail: { name: 'Long tail', line: 'Clear six boards with the Comet.', stat: 'boards', of: { ball: 'comet' }, n: 6, pay: 40, balls: 5, group: 'kit' },
  throughTheRift: { name: 'Through the Rift', line: 'Put down eighty with the Rift.', stat: 'kills', of: { ball: 'rift' }, n: 80, pay: 40, balls: 5, group: 'kit' },
  cordonHeld: { name: 'Cordon held', line: 'Clear twenty boards behind the Cordon.', stat: 'boards', of: { paddle: 'cordon' }, n: 20, pay: 30, group: 'kit' },
  wall: { name: 'The wall', line: 'Clear fifteen boards behind the Barrier.', stat: 'boards', of: { paddle: 'barrier' }, n: 15, pay: 40, group: 'kit' },
  edge: { name: 'The edge', line: 'Put down two hundred with the Blade.', stat: 'kills', of: { paddle: 'blade' }, n: 200, pay: 40, group: 'kit' },
  caught: { name: 'Caught', line: 'Clear fifteen boards behind the Net.', stat: 'boards', of: { paddle: 'net' }, n: 15, pay: 40, group: 'kit' },
  shove: { name: 'Shove', line: 'Clear fifteen boards behind the Ram.', stat: 'boards', of: { paddle: 'ram' }, n: 15, pay: 40, group: 'kit' },
  unfolded: { name: 'Unfolded', line: 'Clear fifteen boards behind the Gate.', stat: 'boards', of: { paddle: 'gate' }, n: 15, pay: 40, group: 'kit' },
  throughThePane: { name: 'Through the pane', line: 'Put down two hundred with the Frame.', stat: 'kills', of: { paddle: 'frame' }, n: 200, pay: 40, group: 'kit' },
  mothsToALight: { name: 'Moths to a light', line: 'Put down two hundred with the Beacon.', stat: 'kills', of: { paddle: 'beacon' }, n: 200, pay: 40, group: 'kit' },
  onTheLatch: { name: 'On the latch', line: 'Clear fifteen boards behind the Door.', stat: 'boards', of: { paddle: 'door' }, n: 15, pay: 40, group: 'kit' },
  sleptOnIt: { name: 'Slept on it', line: 'Clear fifteen boards behind the Mattress.', stat: 'boards', of: { paddle: 'mattress' }, n: 15, pay: 40, group: 'kit' },
  keepersDawn: { name: 'The Keeper’s dawn', line: 'Reach dawn three times with a Keeper.', stat: 'dawns', of: { role: 'keeper' }, n: 3, pay: 60, group: 'kit' },
  theWatch: { name: 'The watch', line: 'Play five nights with a Relief.', stat: 'nights', of: { role: 'relief' }, n: 5, pay: 50, group: 'kit' },
  onTheDoor: { name: 'On the door', line: 'Put down two hundred with a Brawler.', stat: 'kills', of: { role: 'brawler' }, n: 200, pay: 50, group: 'kit' },
  theLongWay: { name: 'The long way round', line: 'Reach dawn three times with a Scout.', stat: 'dawns', of: { role: 'scout' }, n: 3, pay: 60, group: 'kit' },
  // ── the collection ──────────────────────────────────────────────────
  // its counter is a flag the app ticks the first time the tab opens
  stocktake: { name: 'Stocktake', line: 'Look through what you have collected.', stat: 'collection', n: 1, pay: 20, group: 'collection' },
  fiveBalls: { name: 'Collector', line: 'Have five balls to choose from.', stat: 'balls', n: 5, pay: 60, group: 'collection' },
  everyBall: { name: 'The full rack', line: 'Have every ball there is.', stat: 'balls', n: 10, pay: 150, group: 'collection', after: 'fiveBalls' },
  threeShields: { name: 'Armoury', line: 'Have three shields to choose from.', stat: 'shields', n: 3, pay: 50, group: 'collection' },
  // `shields` counts bare hands the way `balls` counts the Standard: ten rows plus hands
  everyShield: { name: 'The full wall', line: 'Have every shield there is.', stat: 'shields', n: 11, pay: 120, group: 'collection', after: 'threeShields' },
};

/** `pick` dailies a day; a streak pays `bonus` per day of it on the first
 *  daily taken each day, up to `bonusCap` days */
export const DAILY = { pick: 3, bonus: 5, bonusCap: 7 };

/** The daily pool: small asks met in a night or two, on counters ordinary
 *  play moves. No place- or row-scoped asks: one drawn for a place not yet
 *  open is a wall. Ids start with `daily`; a test keeps them out of `CONTRACTS`. */
export const DAILIES: Record<string, DailyDef> = {
  dailyCull: { name: 'Cull', line: 'Put forty down today.', stat: 'kills', n: 40, pay: 45 },
  dailyRunners: { name: 'Runners down', line: 'Put down eight runners.', stat: 'kills', of: { type: 'runner' }, n: 8, pay: 35 },
  dailyBrutes: { name: 'Brute force', line: 'Put down three brutes.', stat: 'kills', of: { type: 'brute' }, n: 3, pay: 45 },
  dailyBoards: { name: 'Hold the line', line: 'Survive five boards.', stat: 'boards', n: 5, pay: 40 },
  dailyPerfect: { name: 'Not one through', line: 'Clear a board with none through.', stat: 'perfect', n: 1, pay: 50 },
  dailyDrops: { name: 'Catcher', line: 'Catch three drops.', stat: 'drops', n: 3, pay: 35 },
  dailyHits: { name: 'Rally', line: 'Land a hundred and fifty hits.', stat: 'hits', n: 150, pay: 35 },
  dailyDawn: { name: 'See the morning', line: 'Reach dawn.', stat: 'dawns', n: 1, pay: 70 },
  dailyNest: { name: 'Nest-breaker', line: 'Clear a nest.', stat: 'nests', n: 1, pay: 50 },
  dailyBlast: { name: 'Demolition', line: 'Catch a blast.', stat: 'drops', of: { drop: 'blast' }, n: 1, pay: 35 },
  dailyNight: { name: 'A night out', line: 'Play a night, however it ends.', stat: 'nights', n: 1, pay: 30 },
  dailyBoards2: { name: 'The long line', line: 'Survive ten boards.', stat: 'boards', n: 10, pay: 60 },
};
