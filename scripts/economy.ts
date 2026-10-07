// `npm run economy` — how many days a row costs, and whether scrap keeps a
// job once the shelf is bought (docs/instruments/economy.md). Three kinds of
// player walk the game for a stretch of days, every night played for real:
// the reference on the real sim, a night made by `Run` and folded by
// `recordNight` as the app does, the dailies rolled over, every contract
// taken the day it is done. Each buys the cheapest row the day they can,
// keeps a stash of balls stocked, fills the bag and the ball a night opens
// with, serves a ball of the bag on every board while it holds one, and buys
// whatever is of use at a trader's stall. It prints the day each row was
// bought, where the scrap came from and where it went.
//
// The player is the model, not the sim: what a board yields is measured,
// what a player does with a night (dawn rates, the hard road, skips, walks,
// which ball a board is served, what the stall sells them, the rallies lost
// a board) is assumed and stated below. A lost night parks the shield from a
// chosen board on and leaves a real fallen. The autopilot never misses, so a
// ball of the bag is spent by `LOST`, the rallies the reference that can miss
// loses a board.
//
//   npm run economy                     nine weeks, three players
//   npm run economy -- --days 28        four weeks
//   npm run economy -- --dawn 0.8       players who reach dawn more often
//
// The verdict, `levels`-style:
//   - the shelf's pace: the bands' nights a row (`CONFIG.economy`), summed
//     over the shelf under the top band, in days, with a window for luck;
//   - scrap keeps a job: after four weeks, the balance is under fifteen
//     nights' pay while the catalog lasts — at the end, or on the day the
//     wardrobe's last look was bought if that came first;
//   - a stocked ball on between a fifth and two thirds of the boards past
//     the first week;
//   - the split: no source more than 60 % or less than 15 % of the first
//     month.
// Move a price, a pay or a contract and run this before believing it.

import { BALL_KINDS, CONFIG, PACK_KINDS, PADDLE_KINDS, PLACES, TIERS, type BallKind, type PackKind, type PaddleKind, type SceneKind, type Tier } from '../src/config.ts';
import { claimDaily, dailiesReady, rolloverDaily } from '../src/meta/dailies.ts';
import {
  buildBunks, bunkFree, buyBalls, buyLook, buyPack, choose, claim, mend, mendPrice, personOf, nextBunks, nightOpts, packSlots, replaceShield, contractsAfter, contractsReady, emptyProfile, keepFind, placeOpen,
  recordNight, recruit, recruitPrice, recruitTaken, recruitsOn, spend, tierOpen, unlockedBalls, unlockedPaddles, walkOn, walkTo, type Profile, kitOf, withKit } from '../src/meta/profile.ts';
import { isSiege } from '../src/meta/night.ts';
import { ballsIn, noBalls } from '../src/meta/record.ts';
import { goodOn } from '../src/meta/board.ts';
import { Run, SCRAP_SOURCES, emptyIncome, type ScrapSource, type WalkLeg } from '../src/meta/run.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { Prng } from '../src/sim/prng.ts';
import { Sim, nextInBag } from '../src/sim/sim.ts';
import type { SimInput } from '../src/sim/types.ts';

// ── the players ───────────────────────────────────────────────────────────

interface Player {
  name: string;
  line: string;
  /** nights played on day `d` (0-based) */
  nights(d: number): number;
  /** how often a night reaches dawn, per difficulty */
  dawn: Record<Tier, number>;
  /** how often the hard road is taken at a fork */
  hardRoad: number;
  /** how often a draft is skipped for its scrap */
  skip: number;
  /** how often a dawn that can walk on does */
  walk: number;
  /** the balls kept in the stash, bought back up to after the day's rows */
  stash: number;
  /** nights a day, on average — what turns the shelf's nights into days */
  perDay: number;
}

const PLAYERS: Player[] = [
  {
    name: 'Nightly', line: 'one night a day',
    nights: () => 1, dawn: { easy: 0.55, medium: 0.4, hard: 0.25 }, hardRoad: 0.5, skip: 0.2, walk: 0.5, stash: 8, perDay: 1,
  },
  {
    name: 'Weekend', line: 'three nights a week',
    nights: (d) => (d % 7 >= 4 ? 1 : 0), dawn: { easy: 0.5, medium: 0.35, hard: 0.2 }, hardRoad: 0.4, skip: 0.2, walk: 0.3, stash: 6, perDay: 3 / 7,
  },
  {
    name: 'Grinder', line: 'two nights a day',
    nights: () => 2, dawn: { easy: 0.7, medium: 0.55, hard: 0.4 }, hardRoad: 0.7, skip: 0.3, walk: 0.7, stash: 12, perDay: 2,
  },
];

/** a band is a claim in nights — two, four, eight — so the shelf's nights
 *  are the sum of its rows' bands, and a player's window is those nights at
 *  their own rate, with room either side for luck */
const nightsFor = (cost: number): number => 2 ** (CONFIG.economy.bands.indexOf(cost) + 1);
const pace = (who: Player, shelfNights: number): { from: number; to: number } => {
  const days = shelfNights / who.perDay;
  // wide on the late side: scrap also buys balls, looks and a lost shield
  // back, so a row takes longer than its band alone says
  return { from: Math.round(days * 0.7), to: Math.round(days * 1.6) };
};

// ── flags ─────────────────────────────────────────────────────────────────

const argv = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const DAYS = Number(flag('days') ?? 63);
const DAWN = Number(flag('dawn') ?? 1);
const SEED = Number(flag('seed') ?? 1);

// ── the shelf ─────────────────────────────────────────────────────────────

/** every priced row, cheapest first — the order a player buys in */
const SHELF: { id: BallKind | PaddleKind | PackKind; cost: number; table: 'ball' | 'paddle' | 'pack' }[] = [
  ...BALL_KINDS.filter((k) => CONFIG.balls[k].cost !== undefined).map((k) => ({ id: k, cost: CONFIG.balls[k].cost!, table: 'ball' as const })),
  ...PADDLE_KINDS.filter((k) => CONFIG.paddles[k].cost !== undefined).map((k) => ({ id: k, cost: CONFIG.paddles[k].cost!, table: 'paddle' as const })),
  // …and the pack with a price: a row on the shelf like any
  ...PACK_KINDS.filter((k) => CONFIG.stash.packs[k].cost !== undefined).map((k) => ({ id: k, cost: CONFIG.stash.packs[k].cost!, table: 'pack' as const })),
].sort((a, b) => a.cost - b.cost);
const SHELF_TOTAL = SHELF.reduce((s, r) => s + r.cost, 0);
/** the pace is claimed of the shelf under the top band: the top row is the
 *  long game and the last thing bought by a long way, so a claim that
 *  includes it says nothing about the rows a player reaches for */
const TOP = CONFIG.economy.bands[CONFIG.economy.bands.length - 1];
const PACED = SHELF.filter((r) => r.cost < TOP);
const SHELF_NIGHTS = PACED.reduce((s, r) => s + nightsFor(r.cost), 0);

// ── one night, for real ───────────────────────────────────────────────────

const IDLE: SimInput = { move: 0, target: NaN, launch: false };
/** the longest a board is allowed to run, in seconds — the sim's own
 *  patience, generous, so a slow board still ends */
const PATIENCE = 420;
/** rallies lost a board by the reference that can miss, on every level:
 *  each spends the ball in play (docs/measurements/economy.md) */
const LOST = 1.6;

function playBoard(sim: Sim, park: boolean): void {
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const max = Math.round(PATIENCE * CONFIG.sim.hz);
  for (let i = 0; i < max; i++) {
    if (park) sim.step(IDLE);
    else { autopilot(sim, input); sim.step(input); }
    if (sim.phase === 'cleared' || sim.phase === 'over') return;
  }
}

interface Night { run: Run; profile: Profile; boards: number; onBall: number; stalls: number; wares: number }

/** the scrap a player keeps back before buying a look */
const LOOK_RESERVE = 300;

/** every paint of a shield that is yours, cheapest first */
function lookShelf(p: Profile): { id: string; price: number }[] {
  const pd = unlockedPaddles(p);
  return Object.entries(CONFIG.wardrobe.paints).filter(([, l]) => pd.includes(l.paddle)).map(([id, l]) => ({ id, price: l.price }))
    .sort((a, b) => a.price - b.price);
}

/** who a player sends out: the one with the fewest wounds, the one chosen
 *  last on a tie — a wound is a life short, so the healthy go first */
function rotate(p: Profile): Profile {
  const best = p.roster.reduce((a, b) => (b.wounds < a.wounds ? b : a), p.roster.find((x) => x.id === p.survivor) ?? p.roster[0]);
  return choose(p, best.id);
}

/** the kit of whoever goes out, filled: the night opens with the ball the
 *  stash holds most of, and the bag takes the next, two of a kind at most */
function fill(p: Profile): Profile {
  const order = unlockedBalls(p).filter((k) => k !== 'standard').sort((a, b) => p.stock[b] - p.stock[a]);
  const ball = order.find((k) => p.stock[k] > 0) ?? 'standard';
  const want = noBalls();
  let room = packSlots(p);
  for (const k of order) {
    const n = Math.max(0, Math.min(room, p.stock[k] - (k === ball ? 1 : 0), 2));
    want[k] = n;
    room -= n;
  }
  return withKit(p, { pack: want, ball });
}

/** the ball a player serves on a board: the one the preview says is *Good
 *  here*, else the one the bag holds most of — a ball is cheap, and what is
 *  brought is played; the Standard once the bag is empty */
function pickBall(run: Run): BallKind {
  const board = run.board();
  const good = BALL_KINDS.find((k) => k !== 'standard' && run.carried[k] > 0 && goodOn(k, run.node, board));
  if (good) return good;
  let best: BallKind = 'standard';
  for (const k of BALL_KINDS) if (k !== 'standard' && run.carried[k] > (best === 'standard' ? 0 : run.carried[best])) best = k;
  return best;
}

/** a night as the app walks one: made off the profile, played board by
 *  board, its drafts and finds answered, folded at the end */
function playNight(p: Profile, place: SceneKind, tier: Tier, who: Player, rng: Prng, walk?: WalkLeg): Night {
  const run = new Run(nightOpts(p, place, tier, walk ? { walk } : {}));
  const willDawn = rng.next() < who.dawn[tier] * DAWN;
  // a lost night: the shield is parked from this board on, and the sim
  // decides where it actually ends
  const loseAt = willDawn ? Infinity : 1 + Math.floor(rng.next() * run.length);
  run.ballKind = pickBall(run);
  const sim = new Sim(run.seed, run.board(), run.ledger());
  let boards = 0;
  let onBall = 0;
  let stalls = 0;
  let wares = 0;
  for (let board = 1; ; board++) {
    boards++;
    const played = sim.ballKind;
    if (played !== 'standard') onBall++;
    playBoard(sim, board >= loseAt);
    run.finish(sim);
    // what the autopilot never misses, a player does: the ball in play spent
    // by each rally lost, the next of the bag after it
    let k = played;
    for (let n = Math.floor(LOST) + (rng.next() < LOST % 1 ? 1 : 0); n > 0 && k !== 'standard' && run.carried[k] > 0; n--) {
      run.carried[k]--;
      run.spent++;
      if (run.carried[k] === 0) k = nextInBag(run.carried, k, false);
    }
    if (run.done) break;
    if (run.owed === 'perk') {
      const ids = run.draft();
      if (!ids.length || rng.next() < who.skip) run.bank(); else run.keep(ids[0]);
    } else if (run.owed === 'find') {
      const id = run.find(p.owned);
      const cache = id ? null : run.cache(unlockedBalls(p));
      if (id) {
        run.keep(id);
        p = keepFind(p, id);
        // a shield found bare-handed is the one carried from now on, and in
        // hand again if it was the one lost
        if (run.paddleKind === id) p = withKit({ ...p, lost: p.lost.filter((k) => k !== id) }, { paddle: id as PaddleKind });
      } else if (cache) run.takeCache(cache); else run.bank();
    } else if (run.owed === 'trade') {
      // the stall, for the night's own scrap: every ware of use it covers
      // (`Run.canBuy` — pips for a dented shield, a drop with none carried,
      // the ball ware into the bag), cheapest first, and then walk on
      stalls++;
      const stall = run.wares(unlockedBalls(p)).map((w, i) => ({ w, i })).sort((a, b) => a.w.price - b.w.price);
      for (const { w, i } of stall) if (run.buy(w, i)) wares++;
      run.bank();
    }
    const roads = run.roads();
    const hard = roads.find((r) => r.hard);
    const plain = roads.find((r) => !r.hard) ?? roads[0];
    // a road with your fallen down it is always the one walked
    const fallen = roads.find((r) => run.fallenOn(r));
    run.go(fallen ?? (hard && rng.next() < who.hardRoad ? hard : plain));
    run.ballKind = pickBall(run);
    sim.startBoard(run.board(), run.ledger());
  }
  return { run, profile: recordNight(p, run).profile, boards, onBall, stalls, wares };
}

// ── the days ──────────────────────────────────────────────────────────────

/** local noon of a day index, the clock the dailies read */
function noonOf(d: number): Date {
  let t = d * 86_400_000 + 12 * 3_600_000;
  t += new Date(t).getTimezoneOffset() * 60_000;
  return new Date(t);
}

interface Tally {
  nights: number;
  dawns: number;
  walks: number;
  income: Record<ScrapSource, number>;
  contracts: number;
  dailies: number;
  bought: { id: string; day: number }[];
  /** the day the catalog ran out — the wardrobe's last look bought — and
   *  the balance that day; null while something durable is still for sale */
  soldOut: { day: number; left: number } | null;
  /** scrap spent on balls, and how many — and on looks */
  onBalls: number;
  balls: number;
  onLooks: number;
  looks: number;
  /** scrap spent on people: recruits taken in, bunks built, wounds mended */
  onPeople: number;
  recruits: number;
  onBunks: number;
  onMends: number;
  /** shields bought back after a fall, and what that cost */
  onShields: number;
  replaced: number;
  /** trader's stalls met, the wares bought at them, and the night's scrap
   *  they took before it was banked */
  stalls: number;
  wares: number;
  onStall: number;
  /** boards, and boards played on a stocked ball — after the first week */
  boards: number;
  onBall: number;
  /** nights that ended early, the fallen met and put down, and the balls a
   *  fallen took with them for good */
  falls: number;
  recovered: number;
  lost: number;
  left: number;
  /** running totals by source at the end of each day, for the split */
  byDay: { nights: number; contracts: number; dailies: number }[];
  /** the roster at the end: how many at the Camp, how many remembered */
  walked: { length: number; remembered: number };
}

function walk(who: Player): Tally {
  const rng = new Prng((SEED * 0x9e3779b1 + who.name.length) >>> 0);
  const t: Tally = {
    nights: 0, dawns: 0, walks: 0, income: emptyIncome(), contracts: 0, dailies: 0, bought: [], soldOut: null,
    onBalls: 0, balls: 0, onLooks: 0, looks: 0, onPeople: 0, recruits: 0, onBunks: 0, onMends: 0, onShields: 0, replaced: 0, stalls: 0, wares: 0, onStall: 0, boards: 0, onBall: 0, falls: 0, recovered: 0, lost: 0, left: 0, byDay: [], walked: { length: 0, remembered: 0 },
  };
  const DAY0 = 20_000;
  // the full game: the instrument measures the paid ladder, never the free side
  let p: Profile = { ...emptyProfile(), full: true };
  // day one's look through the collection, which Stocktake asks for
  p = contractsAfter({ ...p, contracts: { ...p.contracts, collection: 1 } });
  let played = 0;
  for (let d = 0; d < DAYS; d++) {
    p = rolloverDaily(p, noonOf(DAY0 + d));
    for (let i = 0; i < who.nights(d); i++) {
      // what is open, walked in turn — the newest thing as it opens, and the
      // old ones again, which is where the repeat rate shows. A fallen
      // waiting somewhere is gone back for first: the pack is on them.
      const open = PLACES.flatMap((place) => TIERS.map((tier) => ({ place, tier })))
        // a siege is not a night: it never ends, pays by the wave, and is
        // the free game's — the instrument measures the paid ladder
        .filter((c) => placeOpen(p, c.place) && tierOpen(p, c.place, c.tier) && !isSiege(c.place));
      const back = p.fallen ? open.find((c) => c.place === p.fallen!.place && c.tier === 'easy') : undefined;
      const pick = back ?? open[played % open.length];
      let leg: WalkLeg | undefined;
      let place = pick.place;
      for (;;) {
        const lostBefore = p.stats.lost;
        const recBefore = p.stats.recovered;
        // a walk's later legs go on with whoever walked the first; the one
        // going out is mended first when the shelf is bought and it is spare
        if (!leg) {
          p = fill(rotate(p));
          const out = personOf(p);
          if (mendPrice(out) > 0 && !SHELF.some((r) => !p.owned.includes(r.id)) && p.scrap >= mendPrice(out) + LOOK_RESERVE) {
            t.onMends += mendPrice(out);
            p = mend(p, out.id);
          }
        }
        const night = playNight(p, place, pick.tier, who, rng, leg);
        p = night.profile;
        t.nights++;
        if (night.run.outcome === 'dawn') t.dawns++;
        if (night.run.early) t.falls++;
        t.recovered += p.stats.recovered - recBefore;
        t.lost += p.stats.lost - lostBefore;
        for (const s of SCRAP_SOURCES) t.income[s] += night.run.income[s];
        t.stalls += night.stalls;
        t.wares += night.wares;
        t.onStall += night.run.traded;
        if (d >= 7) { t.boards += night.boards; t.onBall += night.onBall; }
        // …and a dawn may walk on, carrying it all into the next place
        const to = walkTo(p, night.run);
        if (!to || rng.next() >= who.walk) break;
        const w = walkOn(p, night.run);
        p = w.profile;
        leg = w.leg;
        place = to;
        t.walks++;
      }
      played++;
    }
    // everything done is taken the day it is done
    for (const id of contractsReady(p)) { const was = p.scrap; p = claim(p, id); t.contracts += p.scrap - was; }
    for (const id of dailiesReady(p)) { const was = p.scrap; p = claimDaily(p, id); t.dailies += p.scrap - was; }
    // the shield in hand is bought back first, when it was lost and is not
    // the Cordon: a player who fell plays bare-handed until
    // a shelter hands them the Cordon again, and the one they actually play
    // is worth its price to them; a row lost and not missed stays lost
    for (const k of p.lost.filter((x) => x === kitOf(p).paddle && x !== 'cordon')) {
      const was = p.scrap;
      p = replaceShield(p, k);
      if (p.scrap < was) { t.onShields += was - p.scrap; t.replaced++; }
    }
    // …a Camp down to one takes the cheapest at the gate, so someone
    // rests while someone goes out (whoever is missing rests nobody)
    const today = DAY0 + d;
    for (;;) {
      if (p.roster.length >= 2 || !bunkFree(p)) break;
      const gate = recruitsOn(p, today).map((x, i) => ({ x, i })).filter(({ i }) => !recruitTaken(p, today, i))
        .sort((a, b) => recruitPrice(a.x) - recruitPrice(b.x));
      if (!gate.length || p.scrap < recruitPrice(gate[0].x)) break;
      p = recruit(p, today, gate[0].i);
      t.onPeople += recruitPrice(gate[0].x);
      t.recruits++;
    }
    // …the cheapest row not yet owned is bought the day it can be — a
    // shield equipped, since a row bought is a row played…
    for (;;) {
      const next = SHELF.find((r) => !p.owned.includes(r.id));
      if (!next || p.scrap < next.cost) break;
      p = next.table === 'pack' ? buyPack(p, next.id as PackKind) : spend(p, next.cost, next.id);
      if (next.table === 'paddle') p = withKit(p, { paddle: next.id as PaddleKind });
      t.bought.push({ id: next.id, day: d + 1 });
    }
    // …and with what is left the stash is kept at the player's mark, a ball
    // at a time across the rows that are theirs, the fewest first
    const mine = unlockedBalls(p).filter((k) => k !== 'standard');
    for (let guard = 0; mine.length && ballsIn(p.stock) < who.stash && guard < 100; guard++) {
      const k = mine.reduce((a, b) => (p.stock[b] < p.stock[a] ? b : a));
      const was = p.scrap;
      const next = buyBalls(p, k, 1);
      if (next === p) break;
      p = next;
      t.onBalls += was - p.scrap;
      t.balls++;
    }

    // …and past all that, a look (`CONFIG.wardrobe`): the cheapest one of a
    // row that is theirs, when a reserve is left over — only once the shelf
    // is theirs, since a player saves for the next row first
    for (;;) {
      if (SHELF.some((r) => !p.owned.includes(r.id))) break;
      const next = lookShelf(p).find((l) => !p.looks.includes(l.id));
      if (!next || p.scrap < next.price + LOOK_RESERVE) break;
      p = buyLook(p, next.id);
      t.onLooks += next.price;
      t.looks++;
      if (!t.soldOut && lookShelf(p).every((l) => p.looks.includes(l.id))) t.soldOut = { day: d + 1, left: p.scrap };
    }
    // …and people, the sink past the looks: a bench to rotate through, a
    // recruit a day into a free bunk, a bunk built when they are full
    for (let guard = 0; guard < 4 && !SHELF.some((r) => !p.owned.includes(r.id)); guard++) {
      if (bunkFree(p)) {
        const gate = recruitsOn(p, today).map((x, i) => ({ x, i })).filter(({ i }) => !recruitTaken(p, today, i))
          .sort((a, b) => recruitPrice(a.x) - recruitPrice(b.x));
        if (!gate.length || p.scrap < recruitPrice(gate[0].x) + LOOK_RESERVE) break;
        p = recruit(p, today, gate[0].i);
        t.onPeople += recruitPrice(gate[0].x);
        t.recruits++;
        continue;
      }
      const next = nextBunks(p);
      if (!next || p.scrap < next.price + LOOK_RESERVE) break;
      p = buildBunks(p);
      t.onBunks += next.price;
    }
    const nightsSoFar = SCRAP_SOURCES.reduce((s, k) => s + t.income[k], 0);
    t.byDay.push({ nights: nightsSoFar, contracts: t.contracts, dailies: t.dailies });
  }
  t.left = p.scrap;
  t.walked = { length: p.roster.length, remembered: p.memorial.length };
  return t;
}

// ── the report ────────────────────────────────────────────────────────────

const num = (n: number): string => n.toLocaleString('en-US');
const lookTotal = (): string => `${Object.keys(CONFIG.wardrobe.paints).length} (${num(Object.values(CONFIG.wardrobe.paints).reduce((s, l) => s + l.price, 0))} scrap)`;
const pct = (n: number, of: number): string => `${of > 0 ? Math.round((n / of) * 100) : 0} %`;
const nameOf = (id: string): string => (CONFIG.balls as Record<string, { name: string }>)[id]?.name ?? (CONFIG.paddles as Record<string, { name: string }>)[id]?.name ?? (CONFIG.stash.packs as Record<string, { name: string }>)[id]?.name ?? id;

console.log(`\nTHE SHELF · ${SHELF.map((r) => `${nameOf(r.id)} ${num(r.cost)}`).join(' · ')} · ${num(SHELF_TOTAL)} in all`);
console.log(`a night pays ${CONFIG.night.pay.board} a board and ${CONFIG.night.pay.dawn} at dawn, × ${TIERS.map((t) => `${CONFIG.difficulty[t].name} ${CONFIG.difficulty[t].pay}`).join(' / ')}, ${CONFIG.night.pay.repeat} of that on a campaign beaten before`);
console.log(`a ball ${BALL_KINDS.filter((k) => k !== 'standard').map((k) => CONFIG.stash.price[k]).filter((v, i, a) => a.indexOf(v) === i).join('–')} scrap · packs of ${PACK_KINDS.map((k) => CONFIG.stash.packs[k].slots).join('/')} · a fall banks ${Math.round(CONFIG.stash.fallen.keep * 100)} % and leaves the rest on the fallen`);
console.log(`${DAYS} days · dawn rates × ${DAWN} · seed ${SEED}\n`);

let allOk = true;
const t0 = performance.now();
for (const who of PLAYERS) {
  const t = walk(who);
  const nightsIn = SCRAP_SOURCES.reduce((s, k) => s + t.income[k], 0);
  const total = nightsIn + t.contracts + t.dailies;
  const paced = t.bought.filter((b) => PACED.some((r) => r.id === b.id));
  const done = paced.length === PACED.length ? paced[paced.length - 1].day : null;
  const perNight = nightsIn / Math.max(1, t.nights);
  console.log(`${who.name} — ${who.line} · ${t.nights} nights, ${t.dawns} dawns, ${t.walks} walked on, ${t.falls} lost`);
  console.log(`  in      ${num(total)}  nights ${num(nightsIn)} (${SCRAP_SOURCES.map((s) => `${s} ${num(t.income[s])}`).join(' · ')}) · contracts ${num(t.contracts)} · dailies ${num(t.dailies)}`);
  console.log(`  share   nights ${pct(nightsIn, total)} · contracts ${pct(t.contracts, total)} · dailies ${pct(t.dailies, total)}`);
  console.log(`  rows    ${t.bought.map((b) => `${nameOf(b.id)} day ${b.day}`).join(' · ') || 'nothing'}${done ? ` → the shelf by day ${done}` : ' → the shelf not yet'}`);
  console.log(`  balls   ${num(t.balls)} bought for ${num(t.onBalls)} · on a ball ${pct(t.onBall, t.boards)} of boards past the first week · the fallen met and put down ${t.recovered} times, ${num(t.lost)} balls lost with one`);
  console.log(`  stall   ${t.stalls} met · ${t.wares} wares bought for ${num(t.onStall)} of the nights' scrap`);
  console.log(`  looks   ${t.looks} bought for ${num(t.onLooks)} of ${lookTotal()} · shields bought back ${t.replaced} times for ${num(t.onShields)}`);
  console.log(`  people  ${t.recruits} taken in for ${num(t.onPeople)} · bunks for ${num(t.onBunks)} · wounds mended for ${num(t.onMends)} · ${t.walked.length} at the Camp at the end, ${t.walked.remembered} remembered`);
  console.log(`  left    ${num(t.left)} scrap at the end, ${(t.left / Math.max(1, perNight)).toFixed(1)} nights' pay${t.soldOut ? ` · the catalog sold out on day ${t.soldOut.day} with ${num(t.soldOut.left)} in hand` : ''}`);
  // the verdict
  const claims: [boolean, string][] = [];
  const window = pace(who, SHELF_NIGHTS);
  claims.push([done !== null && done >= window.from && done <= window.to, `owns the shelf under ${num(TOP)} (${PACED.length} rows, about ${SHELF_NIGHTS} nights) between day ${window.from} and day ${window.to}${done ? ` (day ${done})` : ' (not yet)'}`]);
  // fifteen nights, judged while the catalog lasts: a player on two nights
  // a day buys out the wardrobe inside the nine weeks, and a catalog is only
  // ever so long, so what piles up after the last look is bought is the
  // game outlasted, not scrap without a job — the balance is read on the
  // day the wardrobe sold out instead, where the balls and the people are
  // the sinks that kept it down until then
  const idle = t.soldOut ?? { day: DAYS, left: t.left };
  if (DAYS >= 28) claims.push([idle.left < 15 * perNight, `scrap keeps a job: under fifteen nights' pay idle while the catalog lasts (${(idle.left / Math.max(1, perNight)).toFixed(1)} on day ${idle.day}${t.soldOut ? ', the wardrobe\'s last look' : ', the end'})`]);
  const share = t.onBall / Math.max(1, t.boards);
  claims.push([share >= 0.2 && share <= 0.67, `a stocked ball on a fifth to two thirds of the boards past the first week (${pct(t.onBall, t.boards)})`]);
  const at = t.byDay[Math.min(27, t.byDay.length - 1)];
  const sum = at.nights + at.contracts + at.dailies;
  const shares = [at.nights, at.contracts, at.dailies].map((n) => n / Math.max(1, sum));
  claims.push([shares.every((s) => s >= 0.15 && s <= 0.6), `no source is more than 60 % or less than 15 % of the first four weeks (nights ${pct(at.nights, sum)}, contracts ${pct(at.contracts, sum)}, dailies ${pct(at.dailies, sum)})`]);
  for (const [ok, said] of claims) {
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${said}`);
    if (!ok) allOk = false;
  }
  console.log('');
}
console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`);
console.log(allOk ? '\x1b[32mEvery player is inside their pace.\x1b[0m' : '\x1b[31mA player is outside their pace.\x1b[0m');
process.exit(allOk ? 0 : 1);
