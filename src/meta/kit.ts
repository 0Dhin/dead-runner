// THE DAILY KIT (2026-09-22) — the survivor, the ball and the shield a
// siege is played with, chosen by the calendar day.
//
// The siege is the free place, and a free player owns nothing but the rows
// the game shipped with. So the siege does not ASK what to take in: it
// hands out a kit, the same three rows for everyone that day, drawn from
// the whole of the tables — which is how a free player comes to try every
// shield and every ball over the days, and how the day's board is a fair
// contest (the same waves, the same kit, the same for everyone).
//
// TWO RULES ON THE POOL. A HIDDEN row stays out: the collection's few
// secrets are revealed by their feats, never by a rota. And a survivor who
// only ever holds boards cleared by hand (the Relief) stays out, because a
// siege is never cleared and the row would hand over every wave.
//
// The kit is handed to the RUN and never written to what the player owns:
// `Run` carries its three rows on its own, the sim copies them at the
// board's opening, and the profile's remembered rows are the campaigns'.
// What the kit's rows DO on a siege is recorded against them like any
// board's (`Run.finish`), so a feat a free player earns is theirs the day
// they unlock the collection.
//
// The draw is its own stream, salted off the day's seed, so it is not the
// day's three contracts wearing a different hat. Pure: a day is a number.

import { BALL_KINDS, CONFIG, PADDLE_KINDS, SURVIVOR_KINDS, type BallKind, type PaddleKind, type SurvivorKind } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { daySeed } from './daily.ts';

export interface Kit {
  survivor: SurvivorKind;
  ball: BallKind;
  paddle: PaddleKind;
}

/** the rows a kit may draw from: everything a player could see on a shelf
 *  by name — a hidden row is not that — and every survivor who holds a
 *  board they have never held */
export function kitPool(): { survivors: SurvivorKind[]; balls: BallKind[]; paddles: PaddleKind[] } {
  return {
    survivors: SURVIVOR_KINDS.filter((k) => !CONFIG.survivors[k].hidden && !CONFIG.survivors[k].relief),
    balls: BALL_KINDS.filter((k) => !CONFIG.balls[k].hidden),
    // …and never bare hands, which are no shield (2026-09-24)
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
