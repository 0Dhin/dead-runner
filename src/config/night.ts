import type { EncounterDef } from './board.ts';
import type { PerkTier } from './perks.ts';
import type { SceneKind } from './scenes.ts';
import type { SkyVariantKind } from './sky.ts';
import type { ZombieType } from './zombies.ts';

/** A node on the night's map, and the `Node` component's variants
 *  (docs/screens/map.md). Every one of them is a BOARD — the type changes what it
 *  pays and how its threat sits, never whether you play it, which is what
 *  keeps "a board is where difficulty lives" literally true. */
export type NodeType = 'start' | 'horde' | 'brutes' | 'cache' | 'shelter' | 'nest' | 'dawn' | 'siege' | 'trader';

/** What clearing a node hands the run. The table, not a code path. */
export type Pay = 'none' | 'perk' | 'find' | 'shield' | 'trade';

/** a place designed and not yet built: what the collection shows locked */
export interface ComingPlace {
  name: string;
  /** its one rule of the lane, in a line */
  rule: string;
  /** the place before it in the chain, by name — "Beat The Park to open".
   *  Derived copy, so a place's way in is said in one shape everywhere. */
  after: string;
}

export interface NodeDef {
  /** shown on the map and in the node preview */
  label: string;
  /** added to the depth's threat. A shelter is a breath; a nest is the spike */
  threat: number;
  pays: Pay;
  /** WHICH TYPES THIS ONE MAY BE OFFERED AGAINST AT A FORK. A fork is only a
   *  decision if the two roads are different things — pressure against pay.
   *  The route generator used to DRAW the second road from this list; since
   *  2026-09-18 a campaign names both roads by hand and this is the law they
   *  are held to instead (`test/night.test.ts`), which is why nothing in
   *  `src/` reads it. Keep it: it is the rule a new campaign will be checked
   *  against, and the check is worth more than the draw was. */
  against: NodeType[];
  /** the shape picker prefers an arrangement that spends on this, when the
   *  threat is high enough to afford one. It is a lean, not a guarantee:
   *  a Brutes node at low threat is still a board */
  favours?: ZombieType;
}

/** HOW HARD A NIGHT IS ASKED TO BE (2026-09-18). Three rows, and every one
 *  of them is ZOMBIES: more of them, heavier kinds, arriving closer together.
 *  Never a wider shield, a faster ball or another life — difficulty is the
 *  board's, exactly as threat is (docs/systems/night-and-board.md), and the sim never learns
 *  the tier's name; it reads the waves the tier bought. */
export type Tier = 'easy' | 'medium' | 'hard';

export interface DifficultyDef {
  name: string;
  /** the line under the picker, in the player's words */
  line: string;
  /** added to every level's threat — harder KINDS, since the shapes are
   *  banded by threat and the dear ones are only allowed high up */
  threat: number;
  /** × the threat's budget: MORE bodies */
  budget: number;
  /** × the night's base pay (`night.pay.board`, `night.pay.dawn`). Scrap
   *  buys sidegrades and never power, so a harder night paying more is a
   *  reason to climb and not an advantage (2026-09-21) */
  pay: number;
  /** bodies scheduled at once on a street board. A place with a crowd of
   *  its own (`SceneDef.horde.cap`) scales by the same RATIO against Easy's,
   *  and neither ever passes the live pool */
  cap: number;
  /** every shape streams (the tide's law, for everyone): the total is what
   *  the budget bought and the crowd is arrival time */
  stream: boolean;
  /** × every arrival gap. Under 1 is denser — the other half of a crowd */
  pace: number;
}

/** A SPECIAL ROUND: a level that looks like nothing else on the map
 *  (2026-09-18). It may change the PICTURE without limit and exactly ONE
 *  number of the horde, which is the place's own one-rule budget applied to
 *  a level. Never the paddle, the ball, the lives or the drops. It only ever
 *  sits on a HARD ROAD or on Dawn, so it is a thing you walked into with
 *  your eyes open — the rule the hazards already keep. */
export type SpecialKind = 'blood' | 'blackout' | 'fog' | 'frost';

export interface SpecialDef {
  name: string;
  /** the board card's line, and W6's */
  line: string;
  /** the cast over the hour's light (`CONFIG.sky.variants`) */
  sky?: SkyVariantKind;
  /** how far on the lamps are, as a fraction of the hour's own */
  lamps?: number;
  /** the murk, overriding the place's: where it begins past the ball's
   *  ceiling, and how deep it closes. Nothing in play may ever be fogged */
  fog?: { from: number; depth: number };
  /** …AND THE ONE NUMBER OF PLAY */
  horde?: { budget?: number; pace?: number; favours?: ZombieType };
}

/** ONE LAYER OF A PLACE'S TREE — one level, or two at a fork. */
export interface LayerDef {
  /** the safe road's type, and the only road when the layer does not fork */
  type: NodeType;
  /** …and the hard road's. Present is what MAKES the layer a fork, so the
   *  diamond law (`docs/decisions/2026-09-15-a-fork-is-a-diamond.md`) is a fact about this table. A fork's two
   *  roads must be different kinds of thing — the hard one is named in the
   *  safe one's `against` list, and `test/night.test.ts` holds it. */
  hard?: NodeType;
  /** a SPECIAL on this layer: the hard road's where it forks, this level's
   *  where it does not — and where it does not, it may only be Dawn */
  special?: SpecialKind;
  /** pin an arrangement on this level by name (`CONFIG.board.shapes`) — the
   *  Park's Dawn is always the tide, rather than usually */
  shape?: string;
}

/** A PLACE'S CAMPAIGN: its levels, and the clock they sit on. Adding a
 *  place is adding a `scenes` row and one of these (docs/systems/night-and-board.md). HOW
 *  MANY layers, and where the forks fall, is the place's own — the Street
 *  is six and the Park eight (2026-09-20), and `test/night.test.ts` holds
 *  that no two places share a length or a shape, because two campaigns
 *  with the same silhouette read as the same night with the paint changed.
 *
 *  A CAMPAIGN IS ONE OF TWO KINDS (2026-09-22): a ROUTE — the table of
 *  levels above, walked dusk to dawn — or a SIEGE, one board that never
 *  ends. The siege is what the free place is: the horde keeps coming, the
 *  threat climbs for ever, and the only ending is losing, so the score is
 *  the point. `kind` is what every reader narrows on, and the union is what
 *  keeps `CONFIG.campaigns` a TOTAL record — a place without a campaign of
 *  either kind is still a compile error. */
export interface RouteDef {
  kind: 'route';
  /** the clock this place's night runs on: when it opens, and how many hours
   *  to its dawn. Inside `night.from`/`night.span`, which stay the canonical
   *  night the hour bands and the stats dial are stated in */
  from: number;
  span: number;
  layers: LayerDef[];
}

/** a SIEGE: one board that never ends (`docs/systems/lodge-and-siege.md`). It names no
 *  hours — its clock stands at the night's start and runs nowhere, and a
 *  siege place brings a sky of its own (`SceneDef.sky`) — and no layers:
 *  the wave index is its whole route (`NIGHT.siege` is the law). */
export interface SiegeDef {
  kind: 'siege';
}

export type CampaignDef = RouteDef | SiegeDef;

/** THE SIEGE'S LAW (2026-09-22, `NIGHT.siege`): how an endless board climbs.
 *  The sim is fed one WAVE at a time by a pure function of (the day's seed,
 *  the wave's index) — `siegeWave` in `meta/board.ts` — so the board is
 *  deterministic and replays hash for hash while the horde never stops.
 *  Every number here is the climb's, and the climb has to beat everyone
 *  eventually, the reference player included: that is the tuning claim
 *  (`npm run levels -- --siege`). */
export interface SiegeLaw {
  /** threat at wave k: `base + step · k`, and no ceiling. Past the shapes'
   *  own top (about 10) the threat buys composition — brutes and runners —
   *  and past that the pace and the count below are what climb */
  climb: { base: number; step: number };
  /** bodies a wave may bring: `cap` at wave 0, growing `grow` a wave. The
   *  crowd ON the board is still the live pool; this is the queue's bite */
  wave: { cap: number; grow: number };
  /** THE RATE: bodies a second a wave arrives at, `start` at wave 0 and
   *  `per` more a wave, never over `max`. Density is arrival time, and an
   *  endless board has to own its density rather than inherit a shape's —
   *  the shapes were authored for finite boards, and a flood at wave nine
   *  measured as a wall that a gentler pace could not soften (three of
   *  five seeds put down inside ninety seconds, the other two standing at
   *  wave forty). So a wave's pace is SOLVED from its bodies and its
   *  shape's own span to land on this rate, and the rate is the dial that
   *  ends a run once the composition has nothing left to buy */
  rate: { start: number; per: number; max: number };
  /** every `every`th wave is a SURGE: `rate` × its rate and `budget` × its
   *  budget — a wave that comes faster and brings more, the flood shape's
   *  job done by the wave index instead of a threat band */
  surge: { every: number; rate: number; budget: number };
  /** every `every`th wave RELIGHTS the shield to full — the Shelter's job,
   *  since a siege has no node to pay pips. A sound and the rim, never a
   *  screen */
  rest: { every: number };
  /** every point scored at wave k × (1 + perWave · k): a deep run is a high
   *  score, not a long one — the hard road's multiplier, climbing */
  score: { perWave: number };
  /** the queue is fed the next wave when fewer than this are still waiting
   *  to walk on — so the flow never stops, and the ring never overflows */
  feedAt: number;
}

export const SCORE = {
  hit: 10,
  clearBonus: 500,
  lifeBonus: 200,
  /** THE RALLY (2026-09-22): clean catches in a row, counted by the sim
   *  (`Sim.streak`) and reset by a lost ball, a lost life or a fresh board.
   *  The HUD draws it from `show` catches on, and the picture and the music
   *  climb together at `tiers` — the counter takes the state colour at the
   *  first and gold at the second, the tuned notes lift a fifth and then an
   *  octave (`MUSIC.streak`, which reads these). It pays nothing, yet: a
   *  rally is a skill read, and whether it should pay is a decision to be
   *  made after it has been watched. */
  rally: { show: 3, tiers: [6, 14] as readonly number[] },
  /** A MULTI-KILL: bodies put down since the last catch or serve — one
   *  throw's work (`Sim.flightKills`). From this many the HUD marks the
   *  count at the spot, and it is the ONE number that floats in the lane:
   *  a body's own score never varies, so "+50" on every corpse would be a
   *  label, where three from one throw is news and the visible footprint of
   *  the verb (a plough, a blast, an arc, a spread) that did it. */
  combo: { from: 3 },
  /** THE VERDICT, by stars − 1 (2026-09-17). Stars alone are furniture; a
   *  named verdict gives them teeth, in the player's own glossary voice.
   *  The star rule is the sim's (`resolveOutcome`): 1 = cleared bleeding,
   *  2 = every life kept but bodies crossed (the shield ate them), 3 =
   *  nothing crossed the line at all. */
  verdicts: ['Still standing.', 'The shield held.', 'Not one through.'],
};

/** THE CALIBRATION BOARDS. These three were the run until 2026-09-15;
 *  now the night generates its boards from a threat number and these are
 *  what the generator is tuned against — the fixed cases the autopilot
 *  clear-time test and the screenshot harness both stand on. `?cal=N`
 *  plays one. */
const CALIBRATION: EncounterDef[] = [
  {
    name: 'Shamblers',
    seed: 101,
    scene: 'street',
    hour: 23.6,
    waves: [
      { type: 'walker', count: 5, at: 0.5, gap: 1.1, from: 0.14, to: 0.86 },
      { type: 'walker', count: 5, at: 8, gap: 1.2, from: 0.1, to: 0.9 },
    ],
  },
  {
    name: 'Runners',
    seed: 202,
    scene: 'street',
    // opens in the grey before dawn; the sun is up before it is over
    hour: 5.5,
    waves: [
      { type: 'walker', count: 6, at: 0.5, gap: 1.0, from: 0.12, to: 0.88 },
      { type: 'runner', count: 4, at: 7, gap: 0.9, from: 0.2, to: 0.8 },
      { type: 'walker', count: 3, at: 14, gap: 1.1, from: 0.1, to: 0.9 },
      { type: 'runner', count: 3, at: 20, gap: 0.8, from: 0.25, to: 0.75 },
    ],
  },
  {
    name: 'Brutes',
    seed: 303,
    scene: 'street',
    hour: 8.6,
    waves: [
      { type: 'brute', count: 3, at: 0.5, gap: 2.2, from: 0.22, to: 0.78 },
      { type: 'walker', count: 6, at: 3, gap: 0.9, from: 0.1, to: 0.9 },
      { type: 'runner', count: 5, at: 10, gap: 0.8, from: 0.15, to: 0.85 },
      { type: 'walker', count: 5, at: 17, gap: 1.0, from: 0.1, to: 0.9 },
      { type: 'runner', count: 5, at: 24, gap: 0.9, from: 0.2, to: 0.8 },
    ],
  },
];

export const RUN = {
  lives: 3,
  calibration: CALIBRATION,
};

const NODE_ROWS: Record<NodeType, NodeDef> = {
  start: { label: 'Start', threat: -0.6, pays: 'none', against: [] },
  horde: { label: 'Horde', threat: 0, pays: 'perk', against: ['cache', 'shelter'] },
  brutes: { label: 'Brutes', threat: 1.1, pays: 'perk', against: ['cache', 'shelter'], favours: 'brute' },
  cache: { label: 'Cache', threat: -0.2, pays: 'find', against: ['horde', 'brutes', 'nest'] },
  shelter: { label: 'Shelter', threat: -1.1, pays: 'shield', against: ['horde', 'brutes', 'nest'] },
  // the one that unlocks the Underpass, so it is the one you choose to
  // fight rather than one the route hands you
  nest: { label: 'Nest', threat: 2, pays: 'find', against: ['horde', 'shelter'], favours: 'runner' },
  dawn: { label: 'Dawn', threat: 1.2, pays: 'none', against: [] },
  // THE SIEGE (2026-09-22): the one node of an endless place. It pays
  // nothing a node pays — no draft, no find, no shelter — and is never at a
  // fork; its `threat` and `against` are the row's shape and nothing reads
  // them, since the threat is the wave's (`siegeWave`, `NIGHT.siege.climb`)
  siege: { label: 'Siege', threat: 0, pays: 'none', against: [] },
  // THE TRADER (2026-09-24): a lighter board, and someone at the end of it
  // selling balls for the pack, pips and a drop — for what the night has
  // earned, which lands as each board clears. The one place on the road
  // the night's scrap is spent, and a decision the pack makes interesting.
  // −0.8 measured (`npm run levels`): at −0.5 the Park's trader board cost
  // the reference two lives on Easy, over its band
  trader: { label: 'Trader', threat: -0.8, pays: 'trade', against: ['horde', 'brutes', 'nest'] },
};

/** THE PLACES STILL TO COME — the launch set in docs/systems/night-and-board.md, as rows
 *  the collection shows locked with what opens each, so the screen
 *  teaches what there is to reach for before it is built. When a place is
 *  built it becomes a `scenes` row, a `campaigns` row and an `unlocks`
 *  row, and its line here goes. Nothing here is ever routed to; they are
 *  listed in the order the chain opens them. */
const COMING: ComingPlace[] = [
  { name: 'The Car Park', rule: 'Two pillars stand in the lane, so a safe return is no longer a straight one.', after: 'The Park' },
  { name: 'The Underpass', rule: 'The murk closes earlier, so you see less of the road ahead.', after: 'The Car Park' },
  { name: 'The Rooftop', rule: 'A parapet all round: nothing is lost wide. The horde comes from two edges.', after: 'The Underpass' },
];

/** THE NIGHT — the route, and nothing else. It arranges places and boards;
 *  it owns no difficulty of its own (docs/systems/night-and-board.md). Generated in
 *  `meta/night.ts` from the daily seed, so everyone walks the same one. */
export const NIGHT = {
  /** THE CANONICAL NIGHT — 22:00, and ten hours to dawn. Every place's own
   *  clock (`CampaignDef.from`/`span`) sits INSIDE this one, and this is
   *  the frame the hour bands, `pastDusk` and the stats dial are stated
   *  in, so the Park's six hours land in the bands they always did. A board
   *  only drifts about 0.4 h while it is played (`sky.rate` is an hour to
   *  90 s), so most of a night passes BETWEEN boards, on the map. */
  from: 22,
  span: 10,
  /** threat = base + climb·(depth ÷ the night's last depth) + the node
   *  type's bias + the hard road's + the difficulty's. One number per board,
   *  and it is the only difficulty dial there is. NO JITTER since
   *  2026-09-18: a level is a fixed thing to be learned, and a jittered one
   *  is a different board every attempt. THE CLIMB IS THE NIGHT'S, NOT THE
   *  BOARD'S (2026-09-20): it was a step of 0.9 a layer when every night
   *  was seven, and 5.4 is that same climb — a six-board Street and an
   *  eight-board Park both open at `base` and reach Dawn at `base + climb`,
   *  so what a longer night adds is boards, never a harder morning. */
  threat: { base: 1, climb: 5.4 },
  /** THE HARD ROAD, and it is meant to be a big deal (docs/systems/night-and-board.md): at a
   *  fork one road is considerably harder than the other, and it pays for
   *  it. The threat is ON TOP of the node type's own bias — more than a
   *  Nest's spike — and every point the board scores is multiplied. What it
   *  PAYS otherwise is the node type's, so a hard road needs no new screen. */
  hardRoad: { threat: 2, score: 1.5, scrap: 30 },
  types: NODE_ROWS,
  /** THE SIEGE'S CLIMB (2026-09-22, `SiegeLaw`). The first five waves ask
   *  what an Easy night's opening does; by wave ten the threat is past
   *  what any campaign asks of its Dawn; past the shapes' top the pace
   *  closes toward its floor a wave at a time. PLACEHOLDERS until
   *  `npm run levels -- --siege` says otherwise: the claim is that the
   *  reference survives the first five waves untouched and is put down
   *  inside a band. */
  siege: {
    climb: { base: 1, step: 0.6 },
    wave: { cap: 40, grow: 2 },
    rate: { start: 0.5, per: 0.06, max: 4 },
    surge: { every: 5, rate: 1.3, budget: 1.2 },
    rest: { every: 5 },
    score: { perWave: 0.08 },
    feedAt: 20,
  } satisfies SiegeLaw,
  /** THE DRAFT: how many cards a Take One offers. Three, and no Filled
   *  button on the screen — there is no default choice (docs/screens/draft.md). */
  draft: 3,
  /** …and its odds by tier, weighted without replacement (`Run.draft`).
   *  6:3:1 — commons carry the draft, a prized row is the rare sight the
   *  shelf's copy promises ("Almost never offered"). Change one and the
   *  other has to follow. */
  tierWeight: { common: 6, scarce: 3, prized: 1 } satisfies Record<PerkTier, number>,
  /** THE HOUR BANDS a place keeps a card for, in hours past dusk (`from`),
   *  so they are one number that only grows across a night rather than a
   *  clock that wraps at midnight. Three of them, which is what W19 draws
   *  as a row of three pips. A band a place cannot open at is shown and
   *  DISABLED, never hidden (docs/screens/place.md). */
  bands: [
    { name: 'Night', from: 0, to: 4 },
    { name: 'The small hours', from: 4, to: 7 },
    { name: 'Morning', from: 7, to: 10 },
  ],
  coming: COMING,
  /** THE ECONOMY, in the four places scrap comes from. Perks vanish at
   *  dawn; scrap does not — that sentence is the whole of it. */
  pay: {
    /** a skipped draft banks this */
    skip: 30,
    /** …a find with nothing left to find pays this — only to a player with
     *  no ball but the Standard, since 2026-09-24: anyone else is handed a
     *  CACHE of balls for the pack instead (`stash.cache`) */
    duplicate: 30,
    /** EVERY BOARD SURVIVED PAYS THIS, on every ending — dawn included
     *  (2026-09-21). It was the overrun's alone, so a night walked to
     *  morning banked less than one lost on board five. The night's own
     *  pay — this and `dawn` — is the base a player earns by playing; the
     *  rest is choices (a skip, a duplicate, the hard road). Measured by
     *  `npm run economy`: what a night banks is what a row costs in nights. */
    board: 12,
    /** …and reaching dawn pays this on top */
    dawn: 50,
    /** A SIEGE PAYS BY THE WAVE (2026-09-22): every wave survived, at the
     *  difficulty's rate. Modest, because a siege is never beaten and so
     *  never at the repeat rate — the placeholder `npm run economy` will
     *  have to learn to play. */
    wave: 4,
    /** and a shelter gives back pips rather than currency */
    shield: 2,
    /** …AND A NIGHT YOU HAVE ALREADY BEATEN pays this much of its BASE
     *  (`board` and `dawn`, after the difficulty's rate). Without the
     *  daily's one-attempt rule the easiest place is a scrap farm
     *  otherwise, and scrap has to keep meaning "a choice"
     *  (docs/systems/difficulty-and-dread.md). Score is unaffected, and so are finds, perks and
     *  the choices' pay: it is the night's own currency that thins out,
     *  never the run. Applied by the RUN at its ending (`Run.again`), so
     *  the ending screen says what the profile receives. */
    repeat: 0.5,
  },
};

/** THE DIFFICULTIES — three rows, and the numbers are the horde's
 *  (docs/systems/difficulty-and-dread.md). Held to a measured clear rate per tier by
 *  `test/board.test.ts` and printed by `npm run levels`. */
export const DIFFICULTY: Record<Tier, DifficultyDef> = {
  easy: { name: 'Easy', line: 'The horde as it comes.', threat: 0, budget: 1, pay: 1, cap: 28, stream: false, pace: 1 },
  // BUDGETS ARE WORK, NOT HEAD COUNT (2026-09-19): 1.8 and 4.5 until the
  // walker took two hits and the brute four, which put half again as much
  // work behind every point without changing a single number here. Both
  // came down against `npm run levels` rather than by arithmetic — Hard
  // was losing four of the street's ten levels, three lives at a time,
  // and the reference does not miss balls.
  // …AND MEDIUM CAME DOWN AGAIN, TO 1.3 (2026-09-24), for the Park alone
  // and the TIDE alone: the Park's own seed draws the tide on five of
  // Medium's eleven levels (it is weighted two, and a Brutes node leans
  // on shapes with a brute in them, which the tide has), and a Medium tide
  // is 1.3 × 2.2 × 1.4 of the budget — 116 to 202 bodies. The reference
  // lost safe levels 2, 6 and 7 there while Hard, drawing the tide twice,
  // cleared eight of eleven: the ladder inverted on one seed. Over eight
  // campaign seeds Medium was always the middle rung (94 % of safe levels
  // cleared against Hard's 53 %), so this is that seed's tides, and 1.3
  // is the smallest step that clears them; the tides still sit near the
  // edge (Dawn costs the reference two lives), which is where they belong.
  medium: { name: 'Medium', line: 'Nearly twice the horde, and heavier with it.', threat: 1, budget: 1.3, pay: 1.5, cap: 44, stream: false, pace: 0.85 },
  hard: { name: 'Hard', line: 'A crowd that does not stop. Very few hold it.', threat: 2.6, budget: 2.0, pay: 2, cap: 96, stream: true, pace: 0.5 },
};

/** THE SPECIAL ROUNDS. A row is a picture and one number of the horde; the
 *  renderer reads `sky`, `lamps` and `fog` off the board it dresses. */
export const SPECIALS: Record<SpecialKind, SpecialDef> = {
  blood: { name: 'Blood moon', line: 'The moon is wrong tonight. They come heavier.', sky: 'blood', horde: { budget: 1.3, favours: 'brute' } },
  // the lamps all but out: the ball and the breach line are the light, and
  // the ball test measures it like any hour
  blackout: { name: 'Blackout', line: 'The lamps are out. The ball is the only light you have.', lamps: 0.12, horde: { favours: 'runner' } },
  // THE MURK CLOSES EARLY — the Underpass's own rule, built before the
  // place is. It begins nearer the ceiling than the street's 1.2 and
  // closes in 1.4 units rather than 2.2, so the curtain is a unit further
  // down the lane and there is that much less road to read. Both ends are
  // bounded and both bounds are load-bearing: `from` must stay clear of the
  // SILL (at 0.4 the murk's leading edge and the one hard bright horizontal
  // the game draws landed on each other and read as a single cut across the
  // picture), and `from + depth` must not pass `spawn.at − jitter` (3.4) or
  // a body appears before the curtain has closed instead of walking out of
  // it. `test/sky.test.ts` holds every special to both.
  fog: { name: 'The murk', line: 'The fog is down the lane. You see less of the road ahead.', fog: { from: 0.9, depth: 1.0 }, horde: { pace: 0.85 } },
  frost: { name: 'Hard frost', line: 'A cold snap. They are quick tonight.', sky: 'frost', horde: { pace: 0.8, favours: 'runner' } },
};

/** THE CAMPAIGNS — a place's levels, as a table (docs/systems/night-and-board.md).
 *
 * This is what replaced the seeded route on 2026-09-18. A night used to be
 * drawn from the DATE: the seed picked seven types, scattered them across
 * whatever places were open and jittered every threat, so "the Street" was
 * never a thing you could beat, only a thing you passed through. A place is
 * a set of levels now, the same every time, and beating one opens
 * the next place and this place's next difficulty.
 *
 * The SHAPE is a law rather than a lucky seed: layers of one or two, a fork
 * opening from one node and closing into one, never two forks adjacent.
 * HOW DEEP, and where the forks fall, is the place's own (2026-09-20) —
 * every night was seven with forks at 1, 3 and 5, and two places with one
 * silhouette drew as one night with the paint changed. `test/night.test.ts`
 * holds this table to all of it, and to no two places sharing a length or
 * a shape.
 */
export const CAMPAIGNS: Record<SceneKind, CampaignDef> = {
  // THE STREET IS THE SHORT NIGHT (2026-09-20): six boards, and it walks
  // you in before it asks anything — Start, then the first fork. Both
  // specials sit in the dark, at 00:00 and 04:00, where a blackout and a
  // blood moon mean something; the last road before Dawn is a plain horde,
  // a breath before the morning board.
  street: {
    kind: 'route',
    from: 22,
    span: 10,
    layers: [
      { type: 'start' },
      { type: 'shelter', hard: 'brutes', special: 'blackout' },
      { type: 'horde' },
      { type: 'cache', hard: 'nest', special: 'blood' },
      // THE TRADER (2026-09-24): the last board before the morning one,
      // where the night's scrap buys what the pack will face dawn with
      { type: 'trader' },
      { type: 'dawn' },
    ] satisfies LayerDef[],
  },
  // THE PARK IS THE CROWD (`scenes.park.horde`): three times the street's
  // budget, ninety at once, and waves stretched so the rounds are long. It
  // is THE LONG NIGHT too (2026-09-20): eight boards in six hours, its first
  // fork straight out of Start and two plain boards back to back before the
  // last one, so its shape is nothing like the Street's. THE NEST IS THE
  // THIRD FORK'S NEIGHBOUR, NOT THE FOURTH'S: at depth 4 of an eight-deep
  // night it asked 8.1 and cost the reference three lives on Easy
  // (`npm run levels`); at depth 3 it asks 7.3, under the 7.7 it was tuned
  // at. Its Dawn is ALWAYS the tide — the siege is what the place is for,
  // so it is pinned rather than weighted.
  park: {
    kind: 'route',
    from: 23,
    span: 6,
    layers: [
      { type: 'start' },
      { type: 'cache', hard: 'horde' },
      { type: 'brutes' },
      { type: 'shelter', hard: 'nest', special: 'blood' },
      { type: 'horde' },
      // THE TRADER (2026-09-24): halfway down the long night, between the
      // two plain boards it used to be the second of
      { type: 'trader' },
      { type: 'cache', hard: 'horde', special: 'fog' },
      { type: 'dawn', shape: 'tide' },
    ] satisfies LayerDef[],
  },
  // THE TEMPLE IS A SIEGE (2026-09-22): one board that never ends, the
  // day's for everyone, its clock standing still under the place's own
  // sky. Its whole route is the wave index (`NIGHT.siege`).
  illuminati: { kind: 'siege' },
  // The annotation above is why every place MUST have a campaign, and it is
  // load-bearing: `nightFor` reads `CONFIG.campaigns[place]` for any
  // `SceneKind`, so a `scenes` row added without one here would not fail a
  // check — it would throw out of `restoreNight()` at boot on a save naming
  // it, which is a fatal screen the player cannot clear, because the clear
  // happens after the restore. Adding the next place is meant to be two
  // rows; this is what makes forgetting the second a compile error
  // (found in review 2026-09-18; the cast it replaced hid it, and the
  // `satisfies` that replaced THAT narrowed the rows — 2026-09-20).
};

/** WHAT OPENS A PLACE: BEATING THE ONE BEFORE IT, on Easy (2026-09-18).
 *  A LINE, not a set of feats — which is what makes the map a ladder you
 *  can see the next rung of, and keeps scrap meaning "a choice" since it
 *  never buys a place. A place with no row here is open from the start,
 *  which is Halloway Street and nothing else. Beating a place on Easy
 *  opens TWO things at once: the next place, and this place's Medium. */
export const UNLOCKS: Partial<Record<SceneKind, { after: SceneKind }>> = {
  park: { after: 'street' },
};
