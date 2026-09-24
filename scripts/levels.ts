// `npm run levels` — EVERY LEVEL OF EVERY PLACE AT EVERY DIFFICULTY, printed.
//
// The tuning instrument for docs/instruments/levels.md. Three numbers decide how hard a
// night is (`CONFIG.difficulty`) and they are placeholders until something
// measures them, so this walks all thirty-odd levels, prints what each one
// actually holds, plays every one with the reference player, and says PASS or
// FAIL against the band each tier has to land in:
//
//   Easy    the reference clears every level, and no level costs it more
//           than one life.
//   Medium  it clears every SAFE level, and ENDS every level inside 400 s —
//           nothing may stalemate. A HARD ROAD it may lose: that road is
//           meant to be the one you think twice about.
//   Hard    it clears the first level (a tier is not a wall at its door),
//           ends every level inside 600 s, IS HURT — at least half the
//           levels at depth 3 and deeper cost it a life or let one through
//           — and still CLEARS half of them, which is the ceiling on the
//           other side of that claim.
//
// That last claim went through a draft that did not work, and the reason is
// worth keeping. It first asked the reference to LOSE half the deep levels,
// and Halloway Street on Hard came back 0 of 6 — the reference never misses
// a ball, so a board that beats it is a board no person could clear either,
// and tuning toward that number would have produced an unplayable tier. What
// separates a hard board from an easy one for a PLAYER is pressure on the
// line, and the reference feels that the same way anyone does: it takes
// breaches and it loses lives. So the instrument is damage, not defeat.
//
// What no test can tell you either way is the difference between "very very
// difficult" and "impossible", so the gate for shipping Hard is a person
// beating Halloway Street on it. This only says whether the reference player
// is being asked something sane.
//
// TypeScript, run by node directly (it strips types since 23), so it imports
// the game's own tables and sim rather than a copy of them. Headless: it
// touches `src/meta` and `src/sim` only, never a renderer.
//
//   node scripts/levels.ts                 every place, every tier
//   node scripts/levels.ts --place park    one place
//   node scripts/levels.ts --tier hard     one tier
//   node scripts/levels.ts --no-play       the tables only, no autopilot
//   node scripts/levels.ts --ball wildfire the reference on a BALL ROW — the
//                                          sidegrade instrument: its bands
//                                          against the Standard's
//   node scripts/levels.ts --paddle blade  …and on a SHIELD ROW (2026-09-22),
//                                          the same instrument on the other
//                                          table: its TOTALS against the
//                                          Cordon's
//   node scripts/levels.ts --siege         THE SIEGE (2026-09-22): the board
//                                          that never ends, played on each
//                                          place's set from `--seeds` day
//                                          seeds, until the reference is put
//                                          down. The claim is a BAND on the
//                                          wave it reaches — the climb has
//                                          to beat it, and not at once
//   node scripts/levels.ts --siege --place street --seeds 5 --patience 1200
//   node scripts/levels.ts --dread 3       DREAD (2026-09-24): Hard at that
//                                          rung of the ladder past it — the
//                                          bands are Hard's, so read the
//                                          totals; `--dread all` walks every
//                                          rung and prints THE LADDER, whose
//                                          claim is that each rung costs the
//                                          reference more than the one under
//                                          it and the top is still cleared
//                                          on half its levels
//
// READ THE TOTALS, NOT THE BANDS, for a row: the last line sums the lives
// lost and the bodies through over every level played. The instrument's
// noise is about eight lives either way (a small change reseeds the crowd
// and lands a different edge board), so a row is parity inside a BAND
// around the baseline's totals and never at a number.

import { BALL_KINDS, CONFIG, PADDLE_KINDS, PLACES, TIERS, type BallKind, type PaddleKind, type SceneKind, type Tier, type ZombieType } from '../src/config.ts';
import { boardCost, boardFor, bodyCount, siegeBoard, streams } from '../src/meta/board.ts';
import { daySeed } from '../src/meta/daily.ts';
import { type NightNode, isSiege, nightFor, siegeNode } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { createHuman } from '../src/sim/human.ts';
import type { SimInput } from '../src/sim/types.ts';

const args = process.argv.slice(2);
const flag = (name: string): string | null => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] ?? '' : null;
};
const onlyPlace = flag('place') as SceneKind | null;
const onlyTier = flag('tier') as Tier | null;
const play = !args.includes('--no-play');
/** THE BALL ROW the reference plays (2026-09-20). Every row is a sidegrade
 *  by law, and this is the instrument that says so: a row whose bands come
 *  out easier than the Standard's at every tier is strength, not skill. */
const ball = (flag('ball') ?? 'standard') as BallKind;
if (!BALL_KINDS.includes(ball)) throw new Error(`no ball row called "${ball}" — one of ${BALL_KINDS.join(', ')}`);
/** THE SHIELD ROW it holds (2026-09-22), the balls' law on the paddles'
 *  table. The reference knows every verb a row has — it serves a held ball
 *  at once, taps an active when a body is about to lean on the bar
 *  (`autopilot.ts`) — so what a row measures is its numbers, and a row
 *  whose totals come out easier than the Cordon's is strength. */
const paddle = (flag('paddle') ?? 'cordon') as PaddleKind;
/** THE REFERENCE THAT CAN MISS (2026-09-24, `sim/human.ts`): `--human` plays
 *  every board with a person's limits — a reaction, a misjudged landing, a
 *  thumb's pace — in place of the autopilot, which never misses. The bands
 *  below are stated for the autopilot; read `--human` by its totals, which
 *  are what pace and the dark cost a player. */
const human = args.includes('--human');
/** DREAD (2026-09-24, `CONFIG.dread`): the rungs past Hard the walk is
 *  played at — a number, or `all` for the ladder, one rung after another */
const dreadArg = flag('dread');
const dreadAll = dreadArg === 'all';
const dread = dreadAll || dreadArg === null ? 0 : Math.max(0, Math.min(CONFIG.dread.rungs.length, Number(dreadArg) || 0));
if (!PADDLE_KINDS.includes(paddle)) throw new Error(`no shield row called "${paddle}" — one of ${PADDLE_KINDS.join(', ')}`);

/** what the header and the totals say the reference held, if not the baseline */
const held = [ball !== 'standard' ? `the ${CONFIG.balls[ball].name}` : '', paddle !== 'cordon' ? CONFIG.paddles[paddle].name : '']
  .filter(Boolean).join(' and ');

/** how long the reference is given before a level is called a stalemate */
const PATIENCE: Record<Tier, number> = { easy: 300, medium: 400, hard: 600 };

/** THE SIEGE (2026-09-22): `--siege` plays the endless board instead of the
 *  levels — on every place asked for, siege or not, since the engine is
 *  the place's set and nothing else. `--seeds` day seeds, `--patience`
 *  seconds before a run is called unending. */
const siegeMode = args.includes('--siege');
const SEEDS = Math.max(1, Number(flag('seeds') ?? 3) || 3);
const SIEGE_PATIENCE = Math.max(60, Number(flag('patience') ?? 900) || 900);
/** THE BAND the climb has to land in: the first waves cost nothing, and the
 *  reference is put down inside this many — a climb that never beats it is
 *  no climb, and one that beats it at once is a wall */
const SIEGE_BAND = { untouched: 5, atLeast: 12, atMost: 45 };

interface Played {
  node: NightNode;
  walkers: number;
  runners: number;
  brutes: number;
  bodies: number;
  cost: number;
  streamed: boolean;
  hazard: string;
  /** 'cleared' · 'over' · 'timeout', and how many seconds it took */
  phase: string;
  seconds: number;
  /** …and WHAT IT COST the reference: lives spent, and bodies past the line.
   *  The difficulty signal, because the reference does not miss balls */
  lives: number;
  through: number;
}

/** The reference player on one board, from a fresh sheet of lives. */
function run(place: SceneKind, tier: Tier, node: NightNode, rung = dread, seed = nightFor(place, tier, rung).seed): Pick<Played, 'phase' | 'seconds' | 'lives' | 'through'> {
  const board = boardFor(seed, node);
  const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield, ball, paddle });
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const max = Math.round(PATIENCE[tier] * CONFIG.sim.hz);
  const drive = human ? createHuman(board.seed) : autopilot;
  const cost = (phase: string, seconds: number): Pick<Played, 'phase' | 'seconds' | 'lives' | 'through'> =>
    ({ phase, seconds, lives: sim.stats.livesLost, through: sim.stats.breaches });
  for (let i = 0; i < max; i++) {
    drive(sim, input);
    sim.step(input);
    if (sim.phase === 'cleared' || sim.phase === 'over') return cost(sim.phase, sim.tick / CONFIG.sim.hz);
  }
  return cost('timeout', PATIENCE[tier]);
}

function measure(place: SceneKind, tier: Tier, rung = dread): Played[] {
  const night = nightFor(place, tier, rung);
  const out: Played[] = [];
  for (const node of night.nodes) {
    const board = boardFor(night.seed, node);
    const by: Record<ZombieType, number> = { walker: 0, runner: 0, brute: 0 };
    for (const w of board.waves) by[w.type] += w.count;
    const result = play ? run(place, tier, node, rung) : { phase: '—', seconds: 0, lives: 0, through: 0 };
    out.push({
      node,
      walkers: by.walker,
      runners: by.runner,
      brutes: by.brute,
      bodies: bodyCount(board),
      cost: boardCost(board),
      streamed: streams(board),
      hazard: board.hazardLine ? board.hazardLine.split('.')[0] : '',
      ...result,
    });
  }
  return out;
}

// ── the verdict ───────────────────────────────────────────────────────────

/** The band a tier has to land in, as a list of claims and whether each one
 *  holds. Said as sentences rather than booleans, because the useful output
 *  when one fails is which claim failed. */
function verdict(tier: Tier, rows: Played[]): { ok: boolean; lines: string[] } {
  if (!play) return { ok: true, lines: [] };
  const cleared = (r: Played): boolean => r.phase === 'cleared';
  const ended = (r: Played): boolean => r.phase !== 'timeout';
  const lines: string[] = [];
  const claim = (ok: boolean, said: string): boolean => {
    lines.push(`${ok ? '  PASS' : '  FAIL'}  ${said}`);
    return ok;
  };
  let ok = true;

  const stalled = (): boolean => {
    const stuck = rows.filter((r) => !ended(r));
    return claim(stuck.length === 0, `every level ENDS inside ${PATIENCE[tier]} s${stuck.length ? ` — ${stuck.map((r) => label(r.node)).join(', ')} did not` : ''}`);
  };

  if (tier === 'easy') {
    const lost = rows.filter((r) => !cleared(r));
    ok = claim(lost.length === 0, `the reference clears every level${lost.length ? ` — lost ${lost.map((r) => label(r.node)).join(', ')}` : ''}`) && ok;
    const bruised = rows.filter((r) => r.lives > 1);
    ok = claim(bruised.length === 0, `no level costs it more than one life${bruised.length ? ` — ${bruised.map((r) => `${label(r.node)} cost ${r.lives}`).join(', ')}` : ''}`) && ok;
  }
  if (tier === 'medium') {
    // A HARD ROAD MAY BEAT IT. That road exists to be the one you think
    // twice about, so holding it to the same bar as the road beside it
    // would tune the fork flat — which is the whole thing the fork is for.
    const safe = rows.filter((r) => !r.node.hard);
    const lost = safe.filter((r) => !cleared(r));
    ok = claim(lost.length === 0, `it clears every SAFE level${lost.length ? ` — lost ${lost.map((r) => label(r.node)).join(', ')}` : ''}`) && ok;
    ok = stalled() && ok;
  }
  if (tier === 'hard') {
    ok = claim(cleared(rows[0]), 'it clears the first level — a tier is not a wall at its door') && ok;
    ok = stalled() && ok;
    const deep = rows.filter((r) => r.node.depth >= 3);
    const hurt = deep.filter((r) => r.lives > 0 || r.through > 0).length;
    ok = claim(hurt * 2 >= deep.length, `the deep levels HURT it — ${hurt} of ${deep.length} cost a life or let one through`) && ok;
    // …AND A CEILING, added 2026-09-19 with the hits pass. The claim above
    // is one-sided on purpose — the instrument for Hard is damage, not
    // defeat — but one-sided is exactly how a retune walks past the top of
    // the range without anything saying so: raising the horde's hp took
    // this tier from clearing every level to losing eight of ten, every
    // band still green. The reference does not miss balls, so a level it
    // cannot clear is a level nobody clears, and a tier of those is not a
    // hard tier, it is a shut door. Half is the line.
    const won = rows.filter(cleared).length;
    ok = claim(won * 2 >= rows.length, `it still CLEARS half of them — ${won} of ${rows.length}`) && ok;
  }
  return { ok, lines };
}

// ── the siege ─────────────────────────────────────────────────────────────

interface SiegeRun {
  seed: number;
  /** the wave the reference was on when it fell (from one), or reached at patience */
  wave: number;
  seconds: number;
  /** the wave each life went on */
  lost: number[];
  through: number;
  kills: number;
  ended: boolean;
}

/** the reference on the endless board, from one day seed, until it falls */
function playSiege(place: SceneKind, tier: Tier, seed: number): SiegeRun {
  const board = siegeBoard(seed, siegeNode(place, tier));
  const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield, ball, paddle });
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const max = Math.round(SIEGE_PATIENCE * CONFIG.sim.hz);
  const drive = human ? createHuman(board.seed) : autopilot;
  const lost: number[] = [];
  let lives = sim.lives;
  for (let i = 0; i < max; i++) {
    drive(sim, input);
    sim.step(input);
    if (sim.lives < lives) { lost.push(sim.waveOn + 1); lives = sim.lives; }
    if (sim.phase === 'over') return { seed, wave: sim.waveOn + 1, seconds: sim.tick / CONFIG.sim.hz, lost, through: sim.stats.breaches, kills: sim.stats.kills, ended: true };
  }
  return { seed, wave: sim.waveOn + 1, seconds: SIEGE_PATIENCE, lost, through: sim.stats.breaches, kills: sim.stats.kills, ended: false };
}

function siegeTable(place: SceneKind, tier: Tier): boolean {
  const D = CONFIG.difficulty[tier];
  const L = CONFIG.night.siege;
  console.log(`\n\x1b[1m${CONFIG.scenes[place].name} · Endless · ${D.name}\x1b[0m${held ? `   \x1b[2m(on ${held})\x1b[0m` : ''}`);
  console.log(`  climb ${L.climb.base} + ${L.climb.step}/wave · wave cap ${L.wave.cap} + ${L.wave.grow}/wave · rate ${L.rate.start} + ${L.rate.per}/wave to ${L.rate.max} a second · surge ×${L.surge.rate} every ${L.surge.every} · rest every ${L.rest.every}`);
  console.log(`  ${pad('seed', 12)}${num('wave', 6)}${num('secs', 6)}${num('kills', 7)}${num('thru', 6)}  lives lost on wave`);
  const runs: SiegeRun[] = [];
  for (let i = 0; i < SEEDS; i++) {
    const seed = daySeed(20_000 + i);
    const r = playSiege(place, tier, seed);
    runs.push(r);
    const end = r.ended ? '' : '\x1b[33m (still standing)\x1b[0m';
    console.log(`  ${pad(String(seed), 12)}${num(r.wave, 6)}${num(r.seconds.toFixed(0), 6)}${num(r.kills, 7)}${num(r.through, 6)}  ${r.lost.join(', ') || '—'}${end}`);
  }
  const lines: string[] = [];
  const claim = (ok: boolean, said: string): boolean => { lines.push(`${ok ? '  PASS' : '  FAIL'}  ${said}`); return ok; };
  let ok = true;
  const early = runs.filter((r) => r.lost.some((w) => w <= SIEGE_BAND.untouched));
  ok = claim(early.length === 0, `the first ${SIEGE_BAND.untouched} waves cost the reference nothing${early.length ? ` — lost a life on wave ${early.map((r) => Math.min(...r.lost)).join(', ')}` : ''}`) && ok;
  const standing = runs.filter((r) => !r.ended);
  ok = claim(standing.length === 0, `the climb puts it down inside ${SIEGE_PATIENCE} s${standing.length ? ` — ${standing.length} still standing` : ''}`) && ok;
  const waves = runs.map((r) => r.wave);
  const mean = waves.reduce((a, b) => a + b, 0) / waves.length;
  ok = claim(waves.every((w) => w >= SIEGE_BAND.atLeast), `it reaches wave ${SIEGE_BAND.atLeast} every time — ${Math.min(...waves)} at the least`) && ok;
  ok = claim(waves.every((w) => w <= SIEGE_BAND.atMost), `and never wave ${SIEGE_BAND.atMost} — ${Math.max(...waves)} at the most`) && ok;
  for (const line of lines) console.log(ok ? line : `\x1b[31m${line}\x1b[0m`);
  console.log(`  \x1b[2mmean wave ${mean.toFixed(1)} over ${runs.length} ${runs.length === 1 ? 'run' : 'runs'}\x1b[0m`);
  return ok;
}

// ── printing ──────────────────────────────────────────────────────────────

const label = (n: NightNode): string => `${n.depth}${n.hard ? 'H' : ''}`;
const pad = (s: string, w: number): string => s.padEnd(w);
/** a right-aligned column: a heading, a count, or an already-rounded
 *  `toFixed` — all three are just something to `String()` and pad */
const num = (n: number | string, w: number): string => String(n).padStart(w);
const hhmm = (h: number): string => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

function table(place: SceneKind, tier: Tier, rows: Played[], rung = dread): void {
  const D = CONFIG.difficulty[tier];
  const dreadSaid = tier === 'hard' && rung > 0 ? ` · Dread ${rung} (${CONFIG.dread.rungs.slice(0, rung).map((r) => r.name).join(', ')})` : '';
  console.log(`\n\x1b[1m${CONFIG.scenes[place].name} · ${D.name}${dreadSaid}\x1b[0m   ${D.line}${held ? `   \x1b[2m(on ${held})\x1b[0m` : ''}`);
  console.log(`  threat +${D.threat} · budget ×${D.budget} · ${D.cap} at once · pace ×${D.pace}${D.stream ? ' · streams' : ''}`);
  console.log(`  ${pad('lvl', 5)}${pad('hour', 6)}${pad('type', 9)}${pad('road', 6)}${pad('special', 10)}${num('thr', 5)}${num('walk', 6)}${num('run', 5)}${num('brute', 6)}${num('all', 5)}${num('cost', 7)}  ${pad('outcome', 9)}${num('secs', 5)}${num('life', 5)}${num('thru', 5)}  hazard`);
  for (const r of rows) {
    const n = r.node;
    const outcome = r.phase === 'cleared' ? '\x1b[32mcleared\x1b[0m  ' : r.phase === 'over' ? '\x1b[31mlost\x1b[0m     ' : r.phase === 'timeout' ? '\x1b[33mtimeout\x1b[0m  ' : pad(r.phase, 9);
    console.log(
      `  ${pad(label(n), 5)}${pad(hhmm(n.hour), 6)}${pad(CONFIG.night.types[n.type].label, 9)}`
      + `${pad(n.hard ? 'HARD' : n.lane === 0 && n.roads.length ? 'safe' : '—', 6)}`
      + `${pad(n.special ? CONFIG.specials[n.special].name : '', 10)}`
      + `${num(n.threat.toFixed(1), 5)}${num(r.walkers, 6)}${num(r.runners, 5)}${num(r.brutes, 6)}`
      + `${num(r.bodies, 5)}${r.streamed ? '*' : ' '}${num(r.cost.toFixed(1), 6)}  ${outcome}${num(r.seconds.toFixed(0), 5)}${num(r.lives, 5)}${num(r.through, 5)}  ${r.hazard}`,
    );
  }
  const v = verdict(tier, rows);
  for (const line of v.lines) console.log(v.ok ? line : `\x1b[31m${line}\x1b[0m`);
}

const places = (onlyPlace ? [onlyPlace] : PLACES);
const tiers = (onlyTier ? [onlyTier] : TIERS);
let allOk = true;
let levels = 0;
let lives = 0;
let through = 0;
if (siegeMode) {
  // the endless board, on each place's set — a siege place has one tier
  // that means anything, and Easy is the identity, so it is Easy unless asked
  for (const place of places) allOk = siegeTable(place, onlyTier ?? 'easy') && allOk;
  console.log(allOk ? '\n\x1b[32mThe climb is inside its band.\x1b[0m' : '\n\x1b[31mThe climb is outside its band — see the FAIL lines above.\x1b[0m');
  process.exitCode = allOk ? 0 : 1;
} else if (dreadAll) {
  // THE LADDER: Hard at every rung, per place — the claim is monotonic
  // cost and a top that is still cleared on half its levels
  console.log(`\x1b[2m  Dread, rung by rung, on Hard, over ${SEEDS} campaign seeds (--seeds): lives the reference lost and bodies through over every night, and the levels it cleared\x1b[0m`);
  // THE CLAIM IS JUDGED OVER BOTH PLACES TOGETHER: a place has ONE real
  // seed, and a rung of a few percent on it is inside the crowd's own noise
  // (measured 2026-09-24: eight lives either way, as every tuning pass has
  // said) — summed over the two the steps read, and the top is held per
  // place, since a wall in one place is a wall
  const combined: number[] = [];
  for (const place of places.filter((p) => !isSiege(p))) {
    console.log(`\n\x1b[1m${CONFIG.scenes[place].name} · Hard${held ? `   \x1b[2m(on ${held})\x1b[0m` : ''}\x1b[0m`);
    console.log(`  ${pad('rung', 6)}${pad('name', 11)}${num('lives', 6)}${num('thru', 6)}${num('cost', 7)}${num('cleared', 9)}  claim`);
    let last = -1;
    let floor = 0;
    let ok = true;
    for (let rung = 0; rung <= CONFIG.dread.rungs.length; rung++) {
      // OVER `--seeds` CAMPAIGN SEEDS, not the one real one: a rung's step
      // is a few percent and one seed's crowd swings eight lives either way
      const night = nightFor(place, 'hard', rung);
      const rows: Pick<Played, 'phase' | 'lives' | 'through'>[] = [];
      for (let s = 0; s < SEEDS; s++) {
        const seed = s === 0 ? night.seed : (night.seed ^ Math.imul(s + 1, 0x9e3779b1)) >>> 0;
        for (const node of night.nodes) rows.push(run(place, 'hard', node, rung, seed));
      }
      const lv = rows.reduce((s, r) => s + r.lives, 0);
      const th = rows.reduce((s, r) => s + r.through, 0);
      const cost = lv * 5 + th;
      const won = rows.filter((r) => r.phase === 'cleared').length;
      combined[rung] = (combined[rung] ?? 0) + cost;
      const up = cost > last;
      // THE TOP IS A ROAD, NOT A WALL: it still clears at least half of what
      // Hard itself clears here — against the place's own floor, because the
      // Park's Hard is at 36 of 66 before any rung, and a flat half would
      // call the ladder a wall on a place whose Hard already is one
      if (rung === 0) floor = won;
      const half = won * 2 >= floor;
      const claim = rung === 0 ? '' : `${up ? 'more than the rung under it' : 'not more than the rung under it here'}${rung === CONFIG.dread.rungs.length ? `, ${half ? `and the top still clears half of what Hard does (${won} of ${floor})` : `AND THE TOP IS A WALL (${won} of Hard's ${floor})`}` : ''}`;
      const bad = rung === CONFIG.dread.rungs.length && !half;
      if (bad) ok = false;
      const line = `  ${pad(String(rung), 6)}${pad(rung ? CONFIG.dread.rungs[rung - 1].name : '—', 11)}${num(lv, 6)}${num(th, 6)}${num(cost, 7)}${num(`${won}/${rows.length}`, 9)}  ${claim}`;
      console.log(bad ? `\x1b[31m${line}\x1b[0m` : line);
      last = cost;
    }
    allOk = ok && allOk;
  }
  console.log(`\n\x1b[1mBoth places\x1b[0m   ${pad('rung', 6)}${num('cost', 6)}  claim`);
  for (let rung = 0; rung < combined.length; rung++) {
    const up = rung === 0 || combined[rung] > combined[rung - 1];
    if (!up) allOk = false;
    const line = `               ${pad(String(rung), 6)}${num(combined[rung], 6)}  ${rung === 0 ? '' : up ? 'costs more than the rung under it' : 'NOT MORE than the rung under it'}`;
    console.log(up ? line : `\x1b[31m${line}\x1b[0m`);
  }
  console.log(allOk ? '\n\x1b[32mThe ladder climbs, and its top is still a road.\x1b[0m' : '\n\x1b[31mA rung of the ladder is out of order — see the lines above.\x1b[0m');
  process.exitCode = allOk ? 0 : 1;
} else {
console.log('\x1b[2m  lvl: depth, H a hard road · all: bodies, * queued past the live pool · cost: threat points spent\n  life: lives the reference lost · thru: bodies past the line\x1b[0m');
// a siege place has no levels to walk: it is `--siege`'s
for (const place of places.filter((p) => !isSiege(p))) {
  for (const tier of tiers) {
    const rows = measure(place, tier);
    table(place, tier, rows);
    allOk = verdict(tier, rows).ok && allOk;
    for (const r of rows) { levels++; lives += r.lives; through += r.through; }
  }
}
if (play) {
  // THE TOTALS are what a sidegrade row is read by (the header has why);
  // the bands above are the difficulty tuning's
  console.log(`\n\x1b[1mTOTALS\x1b[0m over ${levels} levels: ${lives} lives lost · ${through} bodies through`
    + `${held ? `   \x1b[2m(on ${held})\x1b[0m` : ''}`);
  console.log(allOk ? '\n\x1b[32mEvery tier is inside its band.\x1b[0m' : '\n\x1b[31mA tier is outside its band — see the FAIL lines above.\x1b[0m');
  process.exitCode = allOk ? 0 : 1;
}
}
