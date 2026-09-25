// The day's kit: the role, ball and shield a siege is played with, and the
// person of the day who plays it, the same for everyone that day, so the
// day's board is a fair contest. It is handed to the run and never written
// to what the player owns; a siege is played with no traits.

import { BALL_KINDS, CONFIG, PADDLE_KINDS, ROLE_KINDS, VERBS, verbOf, type BallKind, type PaddleKind, type RoleKind } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { daySeed } from './daily.ts';
import { person, type Person } from './people.ts';

export interface Kit {
  role: RoleKind;
  ball: BallKind;
  paddle: PaddleKind;
  /** who plays it: a look and a name, nothing the sim reads */
  who: Person;
}

/** the rows a kit may draw from: no hidden row (those are revealed by their
 *  feats), no role whose verb has nothing to do on a siege (`VERBS`: the
 *  Relief would hand over every wave, the Scout has no map), and never bare
 *  hands */
export function kitPool(): { roles: RoleKind[]; balls: BallKind[]; paddles: PaddleKind[] } {
  return {
    roles: ROLE_KINDS.filter((k) => { const v = verbOf(k); return v === null || VERBS[v].siege; }),
    balls: BALL_KINDS.filter((k) => !CONFIG.balls[k].hidden),
    paddles: PADDLE_KINDS.filter((k) => !CONFIG.paddles[k].hidden && k !== 'hands'),
  };
}

/** the kit is not the dailies' draw in a different hat */
const KIT_SALT = 0x6b8b4567;

/** the day's kit — the same for everyone, and on every read. The three
 *  picks are drawn first and in this order: the standings replay off them */
export function dailyKit(day: number): Kit {
  const r = new Prng((daySeed(day) ^ KIT_SALT) >>> 0);
  const pool = kitPool();
  const role = r.pick(pool.roles);
  const ball = r.pick(pool.balls);
  const paddle = r.pick(pool.paddles);
  // human, so a person of the day never shows an augment the siege ignores
  const who = person(Math.floor(r.next() * 0xffffffff) >>> 0, { role, kind: 'human', joined: 'recruit' });
  return { role, ball, paddle, who };
}
