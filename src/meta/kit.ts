// The day's kit: the survivor, ball and shield a siege is played with, the
// same for everyone that day, so the day's board is a fair contest. It is
// handed to the run and never written to what the player owns.

import { BALL_KINDS, CONFIG, PADDLE_KINDS, SURVIVOR_KINDS, type BallKind, type PaddleKind, type SurvivorKind } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { daySeed } from './daily.ts';

export interface Kit {
  survivor: SurvivorKind;
  ball: BallKind;
  paddle: PaddleKind;
}

/** the rows a kit may draw from: no hidden row (those are revealed by their
 *  feats), no Relief (a siege is never cleared, so it would hand over every
 *  wave), and never bare hands */
export function kitPool(): { survivors: SurvivorKind[]; balls: BallKind[]; paddles: PaddleKind[] } {
  return {
    survivors: SURVIVOR_KINDS.filter((k) => !CONFIG.survivors[k].hidden && !CONFIG.survivors[k].relief),
    balls: BALL_KINDS.filter((k) => !CONFIG.balls[k].hidden),
    paddles: PADDLE_KINDS.filter((k) => !CONFIG.paddles[k].hidden && k !== 'hands'),
  };
}

/** the kit is not the dailies' draw in a different hat */
const KIT_SALT = 0x6b8b4567;

/** the day's kit — the same three for everyone, and on every read */
export function dailyKit(day: number): Kit {
  const r = new Prng((daySeed(day) ^ KIT_SALT) >>> 0);
  const pool = kitPool();
  const pick = <K>(rows: K[]): K => rows[Math.floor(r.next() * rows.length)];
  return { survivor: pick(pool.survivors), ball: pick(pool.balls), paddle: pick(pool.paddles) };
}
