// `npm run counters` — THE RIGHT BALL FOR THE BOARD, measured (2026-09-24).
//
// The stash is only worth having if a ball is the right tool for some board
// and the wrong one for another — and a board says what it is before it is
// walked (W6: what walks in, the lane, the special). So this plays every
// route level of every place at every difficulty, over several campaign
// seeds, once on each ball row, and compares each ball with the Standard ON
// THE SAME BOARD — the board's own luck cancels in the pair — grouped by
// what the preview SHOWS: the node type, the body mix, the size of the
// crowd, what stands in the lane, the place's drop, the special.
//
// cost = 5 × lives lost + bodies through + 15 for a board not cleared, per
// board; a negative delta is the ball doing BETTER. The board's own loss
// is priced because it is the end of a NIGHT: without it a ball that went
// down fast, three balls dropped with few bodies through, measured CHEAPER
// than one that held on and let the crowd in (found on the Lantern in the
// dark, 2026-09-24 — every Standard board there lost, and the metric said
// the Lantern was worse). The claim every ball row is held to
// (docs/instruments/counters.md):
//
//   overall   within about 15 % of the Standard's mean cost
//   better    at least 25 % less cost on some kind of board, beyond two
//             standard errors
//   worse     …and clearly more on some other
//
// PLAYED BY THE REFERENCE THAT CAN MISS (`sim/human.ts`), because the one
// that cannot is blind to pace, width and the dark — the three things half
// the rows are priced in. `--perfect` plays the autopilot instead.
//
//   node scripts/counters.ts                    every ball, 4 seeds
//   node scripts/counters.ts --seeds 8          more seeds, less noise
//   node scripts/counters.ts --ball ember,frost two rows (and the Standard)
//   node scripts/counters.ts --perfect          on the autopilot
//   node scripts/counters.ts --json out.json    the per-board rows as well
//   node scripts/counters.ts --all              every category, flagged or not
//   node scripts/counters.ts --human '{"reaction":0.25}'
//                                               the reference's limits moved
//   node scripts/counters.ts --set '{"difficulty.medium.budget":1.3}'
//                                               any CONFIG number, by path
//   node scripts/counters.ts --ball ember --patch '{"ember":{"speed":11}}'
//                                               a SWEEP: the rows patched
//                                               before a board is played, in
//                                               every worker — no edit to the
//                                               table to try a number
//   node scripts/counters.ts --marks            THE MARKS (2026-09-24): every
//                                               ball (on the Cordon) and every
//                                               shield (on the Standard) at
//                                               mark II and mark III against
//                                               ITSELF as written, on the same
//                                               boards — `--row frost,ram`
//                                               narrows it
//
// THE MARKS' CLAIM (`config/marks.ts`): THE CEILING is every row's — no
// mark leaves a row over a third cheaper than as written — and THE FLOOR
// is a ball's: mark III is a clear step, at least 8 % cheaper beyond two
// standard errors, mark II at least 5 %. A shield's marks are held to the
// ceiling and to costing nothing: this reference cannot feel width and
// rarely spends a pip (measured 2026-09-24 — ×1.32 of width read −9 % on
// the Blade, a fifth pip −3 % on the Frame), and a thumb feels both.
// `test/marks.test.ts` holds every dial to the largest measured under it.
//
// Headless, like `levels.ts`: `src/meta` and `src/sim` only, and the boards
// are played across worker threads, one job a (place, tier, seed).

import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BALL_KINDS, CONFIG, PADDLE_KINDS, PLACES, TIERS, marksOf, type BallKind, type PaddleKind, type SceneKind, type Tier } from '../src/config.ts';
import { boardFor, streams } from '../src/meta/board.ts';
import { isSiege, nightFor } from '../src/meta/night.ts';
import { Run } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { HUMAN, createHuman, type HumanSpec } from '../src/sim/human.ts';
import type { SimInput } from '../src/sim/types.ts';

const PATIENCE: Record<Tier, number> = { easy: 300, medium: 400, hard: 600 };

/** a row patch: ball → the fields to lay over its row, one level deep (so
 *  `{"frost":{"chill":{"aura":0.6}}}` keeps the chill's other fields) */
type Patch = Partial<Record<BallKind, Record<string, unknown>>>;

/** ONE ARM of a measurement: a ball on a shield, at a mark of each — the
 *  default run is every ball on the Cordon at mark 0, keyed by the ball's
 *  name; `--marks` is every row at every mark, keyed `row@n` */
interface Arm { key: string; ball: BallKind; paddle: PaddleKind; marks: Record<string, number> }

interface Job { place: SceneKind; tier: Tier; seed: number; arms: Arm[]; human: boolean; patch: Patch; spec: HumanSpec; set: Record<string, unknown> }

/** `--set '{"difficulty.medium.budget":1.3}'`: any number in CONFIG, by its
 *  path (a shape by `name=…`), laid on before the boards are generated */
function applySet(set: Record<string, unknown>): void {
  for (const [path, v] of Object.entries(set)) {
    const keys = path.split('.');
    let o = CONFIG as unknown as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) {
      const next = k.startsWith('name=') ? (o as unknown as { name: string }[]).find((x) => x.name === k.slice(5)) : o[k];
      if (next === undefined || next === null) throw new Error(`no ${k} in ${path}`);
      o = next as Record<string, unknown>;
    }
    o[keys[keys.length - 1]] = v;
  }
}

function applyPatch(patch: Patch): void {
  for (const [ball, fields] of Object.entries(patch)) {
    const row = CONFIG.balls[ball as BallKind] as unknown as Record<string, unknown>;
    if (!row) throw new Error(`no ball row called "${ball}" to patch`);
    for (const [k, v] of Object.entries(fields ?? {})) {
      const was = row[k];
      row[k] = v !== null && typeof v === 'object' && was !== null && typeof was === 'object' && !Array.isArray(v) ? { ...was, ...v } : v;
      if (v === null) delete row[k];
    }
  }
}

/** one board, as the preview shows it, and what each ball did on it:
 *  [lives lost, bodies through, seconds, cleared 0/1, balls lost] */
interface BoardRow {
  place: SceneKind;
  tier: Tier;
  seed: number;
  type: string;
  hard: boolean;
  special: string | null;
  total: number;
  runner: number;
  brute: number;
  hazard: string;
  gap: boolean;
  streams: boolean;
  by: Record<string, [number, number, number, number, number]>;
}

function play(job: Job): BoardRow[] {
  const night = nightFor(job.place, job.tier);
  const seed = (night.seed ^ Math.imul(job.seed + 1, 0x9e3779b1)) >>> 0;
  // the bag a mark writes is the RUN's to fold (`Run.mods`), so one run
  // stands in for the ledger's marks on every arm — its night is any night
  const bag = new Run({ place: job.place, tier: job.tier });
  const out: BoardRow[] = [];
  for (const node of night.nodes) {
    const board = boardFor(seed, node);
    const n = { walker: 0, runner: 0, brute: 0 };
    for (const w of board.waves) n[w.type] += w.count;
    const total = n.walker + n.runner + n.brute;
    const row: BoardRow = {
      place: job.place, tier: job.tier, seed: job.seed, type: node.type, hard: node.hard === true,
      special: node.special ?? null, total, runner: n.runner / total, brute: n.brute / total,
      hazard: board.hazardLine ?? '', gap: board.gap !== undefined && board.gap !== null, streams: streams(board), by: {},
    };
    for (const arm of job.arms) {
      bag.marks = arm.marks;
      bag.paddleKind = arm.paddle;
      const mods = bag.mods(arm.ball);
      const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield, ball: arm.ball, paddle: arm.paddle, mods });
      const input: SimInput = { move: 0, target: NaN, launch: false };
      const drive = job.human ? createHuman(board.seed, job.spec) : autopilot;
      const max = Math.round(PATIENCE[job.tier] * CONFIG.sim.hz);
      for (let i = 0; i < max; i++) {
        drive(sim, input);
        sim.step(input);
        if (sim.phase === 'cleared' || sim.phase === 'over') break;
      }
      row.by[arm.key] = [sim.stats.livesLost, sim.stats.breaches, Math.round(sim.tick / CONFIG.sim.hz), sim.phase === 'cleared' ? 1 : 0, sim.stats.ballsLost];
    }
    out.push(row);
  }
  return out;
}

if (!isMainThread) {
  const job = workerData as Job;
  applySet(job.set);
  applyPatch(job.patch);
  parentPort!.postMessage(play(job));
} else {
  const args = process.argv.slice(2);
  const flag = (name: string): string | null => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] ?? '' : null;
  };
  const seeds = Math.max(1, Number(flag('seeds') ?? 4) || 4);
  const human = !args.includes('--perfect');
  const asked = flag('ball');
  const balls: BallKind[] = asked ? ['standard', ...asked.split(',').filter((b) => b !== 'standard') as BallKind[]] : [...BALL_KINDS];
  for (const b of balls) if (!BALL_KINDS.includes(b)) throw new Error(`no ball row called "${b}"`);
  const places = (flag('place') ? [flag('place') as SceneKind] : PLACES).filter((k) => !isSiege(k));
  const tiers = flag('tier') ? [flag('tier') as Tier] : [...TIERS];
  const patch = JSON.parse(flag('patch') ?? '{}') as Patch;
  const spec: HumanSpec = { ...HUMAN, ...(JSON.parse(flag('human') ?? '{}') as Partial<HumanSpec>) };
  const set = JSON.parse(flag('set') ?? '{}') as Record<string, unknown>;
  // THE MARKS MODE: every row at marks 0, II and III — a ball on the Cordon,
  // a shield under the Standard — so a row is measured against ITSELF
  const marksMode = args.includes('--marks');
  const rowsAsked = flag('row')?.split(',') ?? null;
  const markRows: { row: string; ball: BallKind; paddle: PaddleKind }[] = marksMode
    ? [
      ...BALL_KINDS.map((b) => ({ row: b as string, ball: b, paddle: 'cordon' as PaddleKind })),
      ...PADDLE_KINDS.filter((k) => marksOf(k).length > 0).map((k) => ({ row: k as string, ball: 'standard' as BallKind, paddle: k })),
    ].filter((r) => marksOf(r.row).length > 0 && (!rowsAsked || rowsAsked.includes(r.row)))
    : [];
  const arms: Arm[] = marksMode
    ? markRows.flatMap((r) => [0, 1, 2].map((n) => ({ key: `${r.row}@${n}`, ball: r.ball, paddle: r.paddle, marks: { [r.row]: n } })))
    : balls.map((b) => ({ key: b, ball: b, paddle: 'cordon' as PaddleKind, marks: {} }));
  const jobs: Job[] = [];
  for (const place of places) for (const tier of tiers) for (let s = 0; s < seeds; s++) jobs.push({ place, tier, seed: s, arms, human, patch, spec, set });
  const workers = Math.max(1, Math.min(jobs.length, Number(flag('workers') ?? 0) || availableParallelism() - 1));
  const t0 = performance.now();

  const rows: BoardRow[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const got = await new Promise<BoardRow[]>((resolve, reject) => {
        const w = new Worker(new URL(import.meta.url), { workerData: job });
        w.once('message', resolve);
        w.once('error', reject);
      });
      rows.push(...got);
      process.stderr.write(`\r${rows.length} boards `);
    }
  }));
  process.stderr.write('\n');
  if (flag('json')) writeFileSync(flag('json')!, JSON.stringify(rows));

  // ── what the preview shows, as categories ─────────────────────────────
  const hazardOf = (r: BoardRow): string => {
    const h = r.hazard.toLowerCase();
    if (r.gap && h.includes('terrace')) return 'the drop';
    if (r.gap) return 'a weak cordon';
    if (h.includes('wreck')) return 'a wreck';
    if (h.includes('barrier') || h.includes('crosses')) return 'a barrier';
    if (h.includes('dropped') || h.includes('narrow')) return 'litter';
    return h ? 'other' : 'a clear lane';
  };
  // THE MIX AS THE PREVIEW SAYS IT ("24 walkers · 11 runners · 3 brutes"):
  // a third or more runners is a runners' board, four or more brutes a
  // brutes' board — a board may be both — and neither is a walkers' crowd
  // A DARK BOARD IS THE DARK AND NOTHING ELSE (2026-09-24): the Street's
  // Blackout is its Brutes hard road, so every dark board was also a small
  // Brutes board, and a ball's light — which the reference feels only in
  // the dark — moved its "small" and its "brutes" by thirty points a side.
  // The dark is counted on its own, and the kinds are counted on lit boards.
  const cats = (r: BoardRow): string[] => {
    if (r.special === 'blackout' || r.special === 'fog') return ['the dark', `road ${r.hard ? 'hard' : 'safe'}`];
    const runners = r.runner >= 0.3;
    const brutes = Math.round(r.brute * r.total) >= 4;
    return [
      `type ${r.type}`,
      ...(runners ? ['runners'] : []),
      ...(brutes ? ['brutes'] : []),
      ...(!runners && !brutes ? ['walkers'] : []),
      r.total < 30 ? 'small (<30)' : r.total < 70 ? 'mid (30–70)' : 'big (70+)',
      r.streams ? 'streams' : 'fits the pool',
      `lane: ${hazardOf(r)}`,
      `special ${r.special ?? 'none'}`,
      `road ${r.hard ? 'hard' : 'safe'}`,
    ];
  };
  const cost = (v: [number, number, number, number, number]): number => v[0] * 5 + v[1] + (v[3] ? 0 : 15);
  const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const se = (xs: number[]): number => {
    if (xs.length < 2) return Infinity;
    const m = mean(xs);
    return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1) / xs.length);
  };
  const pct = (x: number): string => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;

  if (marksMode) {
    console.log(`\n${rows.length} boards · ${seeds} seeds · ${human ? 'the reference that can miss' : 'the autopilot'} · ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    console.log('Δ is the paired mean of a row AT A MARK against the same row as written, on the same board, as a share of its cost there. * beyond two standard errors.');
    console.log('the claim: every mark under 33 % cheaper (a row at its last mark stays under a third stronger); a BALL\'s mark II at least 5 % and its mark III at least 8 % (and sure of it); a SHIELD\'s cost nothing — width and pips are the thumb\'s.\n');
    let bad = 0;
    for (const r of markRows) {
      const b0 = rows.map((x) => cost(x.by[`${r.row}@0`]));
      const rel: string[] = [];
      let ok = true;
      for (const n of [1, 2]) {
        const d = rows.map((x, i) => cost(x.by[`${r.row}@${n}`]) - b0[i]);
        const m = mean(d) / mean(b0);
        const sure = Math.abs(mean(d)) > 2 * se(d);
        rel.push(`mark ${n === 1 ? 'II' : 'III'} ${pct(m).padStart(5)}${sure ? '*' : ' '}`);
        if (!(m > -0.33)) ok = false;
        if (PADDLE_KINDS.includes(r.row as PaddleKind)) { if (n === 2 && m > 0.03) ok = false; }
        else if (n === 1 ? m > -0.05 : !(sure && m <= -0.08)) ok = false;
      }
      if (!ok) bad++;
      const name = (CONFIG.balls as Record<string, { name: string }>)[r.row]?.name ?? CONFIG.paddles[r.row as PaddleKind].name;
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(13)} as written ${mean(b0).toFixed(2).padStart(6)} a board · ${rel.join(' · ')}`);
    }
    console.log(bad ? `\n${bad} rows outside the marks' claim.` : '\nEvery mark is a step, and no ladder tops a third.');
    process.exit(bad ? 1 : 0);
  }

  const base = rows.map((r) => cost(r.by.standard!));
  const baseLost = mean(rows.map((r) => r.by.standard![4]));
  console.log(`\n${rows.length} boards · ${seeds} seeds · ${human ? 'the reference that can miss' : 'the autopilot'} · ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  console.log(`the Standard: ${mean(base).toFixed(2)} cost a board (5 × lives + through + 15 lost), ${baseLost.toFixed(2)} balls lost a board\n`);
  console.log('Δ is the paired mean against the Standard ON THE SAME BOARD, as a share of the Standard\'s cost there. * beyond two standard errors.\n');

  const verdicts: string[] = [];
  for (const ball of balls) {
    if (ball === 'standard') continue;
    const d = rows.map((r) => cost(r.by[ball]!) - cost(r.by.standard!));
    const overall = mean(d) / mean(base);
    const lost = mean(rows.map((r) => r.by[ball]![4]));
    const groups = new Map<string, { d: number[]; b: number[] }>();
    for (let i = 0; i < rows.length; i++) {
      for (const c of cats(rows[i])) {
        const g = groups.get(c) ?? { d: [], b: [] };
        g.d.push(d[i]); g.b.push(base[i]);
        groups.set(c, g);
      }
    }
    const better: string[] = [];
    const worse: string[] = [];
    const every: string[] = [];
    for (const [c, g] of [...groups].sort()) {
      if (g.d.length < 12 || mean(g.b) < 0.5) continue;
      const m = mean(g.d);
      const rel = m / mean(g.b);
      const sure = Math.abs(m) > 2 * se(g.d);
      const tag = `${c} ${pct(rel)}${sure ? '*' : ''} (n ${g.d.length})`;
      every.push(tag);
      if (sure && rel <= -0.25) better.push(tag);
      else if (sure && rel >= 0.25) worse.push(tag);
    }
    const inBand = Math.abs(overall) <= 0.15;
    const ok = inBand && better.length > 0 && worse.length > 0;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${CONFIG.balls[ball].name.padEnd(9)} overall ${pct(overall).padStart(5)}${Math.abs(mean(d)) > 2 * se(d) ? '*' : ' '}  balls lost ${lost.toFixed(2)} a board`);
    console.log(`      better on: ${better.join(' · ') || '—'}`);
    console.log(`      worse on:  ${worse.join(' · ') || '—'}`);
    if (args.includes('--all')) console.log(`      every:     ${every.join(' · ')}`);
    if (!ok) verdicts.push(ball);
  }
  console.log(verdicts.length ? `\n${verdicts.length} rows outside the claim: ${verdicts.join(', ')}` : '\nEvery ball is the right ball somewhere and the wrong one somewhere else.');
}
