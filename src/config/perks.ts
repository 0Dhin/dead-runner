/**
 * WHAT A RUN CARRIES INTO A BOARD, as a bag of numbers.
 *
 * The sim applies this at `startBoard` and has no idea a perk exists: it
 * reads a bag of numbers, the way it reads any other tuning. That is what keeps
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
  /** THE BALL'S OWN VERB, stronger (2026-09-24) — each read only by a row
   *  that HAS the verb, so a perk for the Wildfire does nothing on a board
   *  played on the Standard: × the burn's seconds and reach, × the chill's
   *  seconds, + the arc's hops, × the pull's rate, × the charge's ceiling,
   *  × a row's hit by kind (`BallDef.vs`). 1 (or 0 hops) is the row as
   *  written. The draft deals these only while the pack holds that ball
   *  (`PerkDef.ball`), which is what makes a pack a build */
  burn: number;
  chill: number;
  arc: number;
  pull: number;
  charge: number;
  vs: number;
  /** …AND THE SHIELD'S OWN (the marks, 2026-09-24): × the row's contact
   *  damage (the Barrier), + an active's charges (the Ram), × the row's
   *  gain per catch (the Blade). Read only by a row that has the verb */
  contact: number;
  charges: number;
  paddleGain: number;
}

import type { BallKind } from './balls.ts';
import type { DropKind } from './drops.ts';
import type { SceneKind } from './scenes.ts';
import type { Tier } from './night.ts';
import type { PaddleKind } from './paddles.ts';
import type { SurvivorKind } from './survivors.ts';
import type { ZombieType } from './zombies.ts';

/** The counters a contract may be written against. Every one of them is a
 *  number the profile keeps anyway — a contract never introduces something
 *  new to measure, which is what stops the table growing code. Most can be
 *  QUALIFIED by a `ContractOf`: kills of one kind, boards on one ball,
 *  dawns in one place (`statOf` in `meta/profile.ts` is the one resolver).
 *  `cleared` and `held` are a place's two bitmasks read as a count; `balls`
 *  and `shields` are how many rows of a table are open to you. */
export type ContractStat =
  | 'boards' | 'kills' | 'dawns' | 'nests' | 'deepest' | 'collection' | 'overruns'
  | 'nights' | 'hits' | 'perfect' | 'drops' | 'cleared' | 'held' | 'balls' | 'shields'
  // THE LOOP (2026-09-24): balls played off the pack, fallen put down, and
  // the most places a walk has carried through to dawn
  | 'spent' | 'recovered' | 'walked';

/** WHICH of a counter — the qualifier a contract may put on its stat. Each
 *  names a row of a table the profile already keeps a record per row of
 *  (`ProfileStats.killsBy/drops/balls/paddles/survivors/places`), so a
 *  qualified contract is still a read and never a new thing counted. A
 *  `tier` means nothing without a `place`. */
export interface ContractOf {
  type?: ZombieType;
  drop?: DropKind;
  place?: SceneKind;
  tier?: Tier;
  ball?: BallKind;
  paddle?: PaddleKind;
  survivor?: SurvivorKind;
}

/** WHERE a contract is listed on the tab. A place's contracts are grouped
 *  under the place's own name (`of.place` says which), so `place` is one
 *  group per place rather than one. */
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
  /** …and BALLS, for a contract written against a ball row (`of.ball`):
   *  this many of that row into the stash (2026-09-24) — a contract asking
   *  for boards on a ball the player buys a board at a time pays some back */
  balls?: number;
  group: ContractGroup;
  /** A CHAIN: shown only once the contract named here has been PAID, so
   *  Cullers is followed by Reapers and a list of thirty is never thirty
   *  long. Claimed rather than done, because taking the pay is the moment
   *  the next one is worth revealing. */
  after?: string;
}

/** A DAILY is a contract drawn fresh each calendar day: the same shape, but
 *  its progress counts from where the counter stood when the day was
 *  drawn (`Profile.daily.base`), and it is gone at midnight. Three are drawn
 *  from this pool by the date (`meta/dailies.ts`), so everyone who opens
 *  the app today has the same three. */
export interface DailyDef {
  name: string;
  line: string;
  stat: ContractStat;
  of?: ContractOf;
  n: number;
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
 *  Perks vanish at dawn; scrap does not (docs/systems/economy-and-contracts.md).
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
  /** …or paid once, on taking it, because a life is not a per-board number
   *  — and `pack`, one more of every ball the pack still holds */
  once?: { lives?: number; scrap?: number; pack?: number };
  /** A PERK FOR ONE BALL (2026-09-24): dealt only while the pack holds that
   *  row, and working only on the boards played on it — the draft and the
   *  pack making a build between them */
  ball?: BallKind;
}

/** THE PERK POOL. A draft offers three of these and they last until dawn.
 *
 *  Every row either writes into `RunMods` — the numbers the sim applies at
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
  // ── for one ball (2026-09-24): dealt only while the pack holds it, and
  // COMMON for that reason — the pool they are drawn from is the pack's,
  // so a ball carried is a ball whose perk turns up ────────────────────
  kindling: { name: 'Kindling', line: 'The Wildfire’s fire burns half again as long, and catches further.', tier: 'common', slot: 'ball', ball: 'wildfire', mods: { burn: 1.5 } },
  deepFreeze: { name: 'Deep freeze', line: 'What the Frost hits stays slow almost twice as long.', tier: 'common', slot: 'ball', ball: 'frost', mods: { chill: 1.8 } },
  conductor: { name: 'Conductor', line: 'The Arc’s charge jumps two more bodies.', tier: 'common', slot: 'ball', ball: 'arc', mods: { arc: 2 } },
  undertow: { name: 'Undertow', line: 'The Void pulls them in harder.', tier: 'common', slot: 'ball', ball: 'void', mods: { pull: 1.4 } },
  slipstream: { name: 'Slipstream', line: 'The Comet’s charge builds twice as high.', tier: 'common', slot: 'ball', ball: 'comet', mods: { charge: 2 } },
  hotIron: { name: 'Hot iron', line: 'The Ember drops a walker in one, too.', tier: 'common', slot: 'ball', ball: 'ember', mods: { vs: 2 } },
  packRat: { name: 'Pack rat', line: 'One more of every ball in your pack, right now.', tier: 'common', slot: 'night', once: { pack: 1 } },
  // ── prized ──────────────────────────────────────────────────────────
  phalanx: { name: 'Phalanx', line: 'A wider shield, and a fourth pip that refills with the rest.', tier: 'prized', slot: 'shield', mods: { paddle: 1.3, shield: 4 } },
  juggernaut: { name: 'Juggernaut', line: 'Every hit shoves them back twice as hard.', tier: 'prized', slot: 'ball', mods: { knock: 2 } },
  lifeline: { name: 'Lifeline', line: 'Two more lives, right now.', tier: 'prized', slot: 'night', once: { lives: 2 } },
};

/** THE CONTRACTS — Reminders-style tasks that pay in scrap, and the only
 *  thing in the game that asks a player to go and do something. Each names a
 *  counter the profile already keeps and a number to reach, so a new
 *  contract is a row and never a new thing to measure.
 *
 *  THE OVERHAUL (2026-09-21): five rows became fifty, in GROUPS the tab
 *  reads as sections — the night, the horde, one per place, your kit, the
 *  collection — and in CHAINS (`after`), so the list a player sees is the
 *  next step of each and never the whole ladder. A place's rows appear when
 *  the place opens; a row's rows appear when the row is yours. Scrap stays
 *  small on purpose: it buys rows, never power, and the rows are the prize.
 *  The chains are the long game (five thousand put down, twenty dawns); the
 *  dailies (`DAILIES`) are the short one. */
export const CONTRACTS: Record<string, ContractDef> = {
  // ── the night ───────────────────────────────────────────────────────
  nightwatch: { name: 'Nightwatch', line: 'Survive twelve boards.', stat: 'boards', n: 12, pay: 40, group: 'night' },
  longWatch: { name: 'Long watch', line: 'Survive fifty boards.', stat: 'boards', n: 50, pay: 80, group: 'night', after: 'nightwatch' },
  longHaul: { name: 'The long haul', line: 'Survive two hundred boards.', stat: 'boards', n: 200, pay: 150, group: 'night', after: 'longWatch' },
  smallHours: { name: 'The small hours', line: 'Reach 03:00 in one night.', stat: 'deepest', n: 5, pay: 40, group: 'night' },
  firstLight: { name: 'First light', line: 'Walk one night all the way to dawn.', stat: 'dawns', n: 1, pay: 60, group: 'night' },
  regular: { name: 'Regular', line: 'Reach dawn five times.', stat: 'dawns', n: 5, pay: 100, group: 'night', after: 'firstLight' },
  // ── the loop (2026-09-24): the pack spent, the fallen found, the walk ──
  spendthrift: { name: 'Spendthrift', line: 'Play twenty-five balls from your pack.', stat: 'spent', n: 25, pay: 60, group: 'night' },
  quartermaster: { name: 'Quartermaster', line: 'Play a hundred balls from your pack.', stat: 'spent', n: 100, pay: 120, group: 'night', after: 'spendthrift' },
  homeAgain: { name: 'Home again', line: 'Put your fallen down and take the pack back.', stat: 'recovered', n: 1, pay: 60, group: 'night' },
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
  // `held` counts a place's LEVELS cleared by hand (`Profile.held`), so its
  // n is the place's node count — test/profile.test.ts holds the two equal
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
  // the five of 2026-09-22, in the same shape: shown once the row is yours
  unfolded: { name: 'Unfolded', line: 'Clear fifteen boards behind the Gate.', stat: 'boards', of: { paddle: 'gate' }, n: 15, pay: 40, group: 'kit' },
  throughThePane: { name: 'Through the pane', line: 'Put down two hundred with the Frame.', stat: 'kills', of: { paddle: 'frame' }, n: 200, pay: 40, group: 'kit' },
  mothsToALight: { name: 'Moths to a light', line: 'Put down two hundred with the Beacon.', stat: 'kills', of: { paddle: 'beacon' }, n: 200, pay: 40, group: 'kit' },
  onTheLatch: { name: 'On the latch', line: 'Clear fifteen boards behind the Door.', stat: 'boards', of: { paddle: 'door' }, n: 15, pay: 40, group: 'kit' },
  sleptOnIt: { name: 'Slept on it', line: 'Clear fifteen boards behind the Mattress.', stat: 'boards', of: { paddle: 'mattress' }, n: 15, pay: 40, group: 'kit' },
  keepersDawn: { name: 'The Keeper’s dawn', line: 'Reach dawn three times as the Keeper.', stat: 'dawns', of: { survivor: 'keeper' }, n: 3, pay: 60, group: 'kit' },
  theWatch: { name: 'The watch', line: 'Play five nights as the Relief.', stat: 'nights', of: { survivor: 'relief' }, n: 5, pay: 50, group: 'kit' },
  // ── the collection ──────────────────────────────────────────────────
  // the one that steers at the collection: a contract selling the
  // collection, which is the healthiest kind of ad (docs/systems/economy-and-contracts.md). Its
  // counter is a flag the app ticks the first time the tab opens.
  stocktake: { name: 'Stocktake', line: 'Look through what you have collected.', stat: 'collection', n: 1, pay: 20, group: 'collection' },
  fiveBalls: { name: 'Collector', line: 'Have five balls to choose from.', stat: 'balls', n: 5, pay: 60, group: 'collection' },
  everyBall: { name: 'The full rack', line: 'Have every ball there is.', stat: 'balls', n: 10, pay: 150, group: 'collection', after: 'fiveBalls' },
  threeShields: { name: 'Armoury', line: 'Have three shields to choose from.', stat: 'shields', n: 3, pay: 50, group: 'collection' },
  // `shields` counts bare hands the way `balls` counts the Standard, so every
  // shield there is is the ten rows plus hands (it read 5, and paid at four)
  everyShield: { name: 'The full wall', line: 'Have every shield there is.', stat: 'shields', n: 11, pay: 120, group: 'collection', after: 'threeShields' },
};

/** how the dailies are drawn and what a streak pays: `pick` a day, a
 *  `bonus` per day of the streak on the first daily taken each day, capped
 *  at `bonusCap` days — a week's streak is the most a day can pay */
export const DAILY = { pick: 3, bonus: 5, bonusCap: 7 };

/** THE DAILY POOL (2026-09-21). Small asks, all of them met inside a night
 *  or two — a daily is a reason to open the app, not a week's work. Every
 *  one reads a counter that moves on ordinary play, so the three drawn are
 *  never a detour; the place-scoped and row-scoped asks are left out on
 *  purpose, since a daily drawn for a place you have not opened is a wall.
 *  Ids start with `daily`, and a test keeps them out of `CONTRACTS`. */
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
