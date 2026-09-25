// A siege in progress, written down. A siege is a sitting, never kept the
// way a night is; what a killed app would lose is the score, and since a
// siege only ends by losing, the score as it stands is a fair ending. So the
// app writes this note whenever the player might not come back, and at the
// next boot a note still there is folded in as a run that ended where it
// stood. `app/save.ts` is where it lives.

import { CONFIG, DROP_KINDS, ZOMBIE_TYPES, type BallKind, type DropKind, type PaddleKind, type SceneKind, type SurvivorKind, type Tier, type ZombieType } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { isSiege } from './night.ts';
import { Run } from './run.ts';
import { count, isCount, isObj, isRow } from './salvage.ts';

export const SIEGE_NOTE_VERSION = 1;

export interface SiegeNote {
  v: number;
  place: SceneKind;
  tier: Tier;
  /** the day the run began on (`Run.day`) */
  day: number;
  score: number;
  wave: number;
  ball: BallKind;
  paddle: PaddleKind;
  survivor: SurvivorKind;
  /** the board's tally as it stood (`Sim.stats`, the fields the run folds) */
  kills: number;
  killsBy: Record<ZombieType, number>;
  hits: number;
  breaches: number;
  ballsLost: number;
  livesLost: number;
  drops: Record<DropKind, number>;
  ticks: number;
}

/** the run as it stands, off the sim that owns its ledger */
export function noteOf(run: Run, sim: Sim): SiegeNote {
  return {
    v: SIEGE_NOTE_VERSION,
    place: run.place,
    tier: run.tier,
    day: run.day,
    score: sim.score,
    wave: Math.max(0, sim.waveOn),
    ball: run.ballKind,
    paddle: run.paddleKind,
    survivor: run.survivorKind,
    kills: sim.stats.kills,
    killsBy: { ...sim.stats.killsBy },
    hits: sim.stats.hits,
    breaches: sim.stats.breaches,
    ballsLost: sim.stats.ballsLost,
    livesLost: sim.stats.livesLost,
    drops: { ...sim.stats.drops },
    ticks: sim.tick - sim.stats.startedAt,
  };
}

/** a note read back off the disk, or null: refused whole where a field it
 *  cannot do without is wrong, the counters salvaged one by one */
export function readNote(raw: unknown): SiegeNote | null {
  if (!isObj(raw) || raw.v !== SIEGE_NOTE_VERSION) return null;
  if (!isRow(CONFIG.scenes, raw.place) || !isRow(CONFIG.difficulty, raw.tier)) return null;
  if (!isSiege(raw.place)) return null;
  if (!isCount(raw.score) || !isCount(raw.wave) || !isCount(raw.day)) return null;
  const by = isObj(raw.killsBy) ? raw.killsBy : {};
  const dr = isObj(raw.drops) ? raw.drops : {};
  const killsBy = {} as Record<ZombieType, number>;
  for (const t of ZOMBIE_TYPES) killsBy[t] = count(by[t]);
  const drops = {} as Record<DropKind, number>;
  for (const k of DROP_KINDS) drops[k] = count(dr[k]);
  return {
    v: SIEGE_NOTE_VERSION,
    place: raw.place,
    tier: raw.tier,
    day: raw.day,
    score: raw.score,
    wave: raw.wave,
    ball: isRow(CONFIG.balls, raw.ball) ? raw.ball : 'standard',
    paddle: isRow(CONFIG.paddles, raw.paddle) ? raw.paddle : 'cordon',
    survivor: isRow(CONFIG.survivors, raw.survivor) ? raw.survivor : 'sentry',
    kills: count(raw.kills),
    killsBy,
    hits: count(raw.hits),
    breaches: count(raw.breaches),
    ballsLost: count(raw.ballsLost),
    livesLost: count(raw.livesLost),
    drops,
    ticks: count(raw.ticks),
  };
}

/** the run a note was, ended where it stood as if walked away from, its
 *  tally on the rows it was held on, ready for `recordNight` */
export function runOfNote(n: SiegeNote): Run {
  const run = new Run({ place: n.place, tier: n.tier, ball: n.ball, paddle: n.paddle, survivor: n.survivor, day: n.day });
  run.score = n.score;
  run.wave = n.wave;
  run.totals.kills = n.kills;
  for (const t of ZOMBIE_TYPES) run.totals.killsBy[t] = n.killsBy[t];
  for (const k of DROP_KINDS) run.totals.drops[k] = n.drops[k];
  run.totals.hits = n.hits;
  run.totals.breaches = n.breaches;
  run.totals.ballsLost = n.ballsLost;
  run.totals.livesLost = n.livesLost;
  run.totals.ticks = n.ticks;
  for (const rec of [run.totals.byBall[n.ball], run.totals.byPaddle[n.paddle]]) {
    rec.boards = 1;
    rec.kills = n.kills;
    rec.hits = n.hits;
    rec.breaches = n.breaches;
    rec.ballsLost = n.ballsLost;
    rec.points = n.score;
  }
  run.leave();
  return run;
}
