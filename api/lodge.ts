// THE LAST LODGE'S DAY (2026-09-23): a run sent, replayed and ranked, and a
// day's standings read out. Its board is 'lodge' and its period the player's
// local day (`api/migrations/0002`: every run kept in `runs`, each player's
// best in `bests`).
//
// A SCORE IS NEVER TAKEN ON TRUST. The run arrives as its input log
// (`meta/protocol.ts`), `verifyLodge` replays it on the game's own sim — which
// computes alike on every engine (`sim/exact.ts`, `npm run engines`) — and the
// score the REPLAY reached is the one ranked. A player's best run of the day
// stands; an equal score ranks by who set it first.

import { dayOpen, verifyLodge } from '../src/meta/lodge.ts';
import { TOP, fromWire, type DayStandings, type PlayerCard, type Placement, type Standing } from '../src/meta/protocol.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import type { Env } from './env.ts';
import { token } from './crypto.ts';
import { body, fail, ok } from './http.ts';

const BOARD = 'lodge';

export async function send(req: Request, env: Env, me: PlayerCard): Promise<Response> {
  const got = fromWire(await body(req));
  if (!got) return fail(400, 'bad');
  // a run played on another sim will not replay on this one: said as that,
  // so the game can say to update rather than that the run did not check
  if (got.sim !== SIM_VERSION) return fail(409, 'version');
  const { run, platform } = got;
  if (!dayOpen(run.day, Date.now())) return fail(409, 'day');

  // A RUN SENT AGAIN is the same run — the device resends one whose answer
  // it never heard — and is answered from the first, without a replay
  const sent = await env.DB.prepare('SELECT 1 FROM runs WHERE player = ?1 AND board = ?2 AND period = ?3 AND hash = ?4')
    .bind(me.id, BOARD, run.day, run.hash >>> 0).first();
  if (!sent) {
    const v = verifyLodge(run);
    if (!v.ok) return fail(422, v.why);
    // a run that scored nothing is not a place on the day
    if (v.score <= 0) return fail(422, 'empty');
    const id = token(12);
    const at = Date.now();
    // ONE TRANSACTION: the run kept, the day's best raised if it beat it (a
    // better score replaces the row, a worse one leaves it — SQLite reads
    // every SET against the OLD row, so `score` may be assigned last and
    // still be compared first), and the player seen
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO runs (id, player, board, period, score, wave, ticks, hash, sim, platform, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)')
          .bind(id, me.id, BOARD, run.day, v.score, v.wave, run.ticks - run.startedAt, run.hash >>> 0, SIM_VERSION, platform, at),
        env.DB.prepare(
          `INSERT INTO bests (board, period, player, run, score, wave, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
           ON CONFLICT (board, period, player) DO UPDATE SET
             run = CASE WHEN excluded.score > score THEN excluded.run ELSE run END,
             wave = CASE WHEN excluded.score > score THEN excluded.wave ELSE wave END,
             at = CASE WHEN excluded.score > score THEN excluded.at ELSE at END,
             score = MAX(score, excluded.score)`,
        ).bind(BOARD, run.day, me.id, id, v.score, v.wave, at),
        env.DB.prepare('UPDATE players SET seen = ?2 WHERE id = ?1').bind(me.id, at),
      ]);
    } catch (e) {
      // the same run arriving twice at once: the other send kept it
      if (!String(e).includes('UNIQUE')) throw e;
      return placement(env, run.day, me, null);
    }
    return placement(env, run.day, me, id);
  }
  return placement(env, run.day, me, null);
}

/** where the player's best of the day now stands; `improved` when that best
 *  is the run just kept */
async function placement(env: Env, day: number, me: PlayerCard, justKept: string | null): Promise<Response> {
  const best = await env.DB.prepare('SELECT run, score, wave, at FROM bests WHERE board = ?1 AND period = ?2 AND player = ?3')
    .bind(BOARD, day, me.id).first<{ run: string; score: number; wave: number; at: number }>();
  if (!best) return fail(500, 'server');
  const [rank, total] = await Promise.all([rankOf(env, day, best.score, best.at), totalOf(env, day)]);
  return ok({ best: { score: best.score, wave: best.wave, rank }, total, improved: best.run === justKept } satisfies Placement);
}

/** a best's place on the day — the earlier of two equal scores higher */
async function rankOf(env: Env, day: number, score: number, at: number): Promise<number> {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM bests WHERE board = ?1 AND period = ?2 AND (score > ?3 OR (score = ?3 AND at < ?4))')
    .bind(BOARD, day, score, at).first<{ n: number }>();
  return (r?.n ?? 0) + 1;
}

/** how many are on the day */
async function totalOf(env: Env, day: number): Promise<number> {
  return (await env.DB.prepare('SELECT COUNT(*) AS n FROM bests WHERE board = ?1 AND period = ?2').bind(BOARD, day).first<{ n: number }>())?.n ?? 0;
}

/** THE DAY READ OUT: the top `top`, and — for a player with a key — their
 *  place and, below the top, their neighbours two either side */
export async function standings(env: Env, day: number, me: PlayerCard | null, top = TOP): Promise<Response> {
  type Raw = { id: string; name: string; hidden: number; score: number; wave: number };
  const rows = async (offset: number, limit: number): Promise<Standing[]> => {
    const { results } = await env.DB.prepare(
      `SELECT b.player AS id, p.name AS name, p.hidden AS hidden, b.score AS score, b.wave AS wave
         FROM bests b JOIN players p ON p.id = b.player
        WHERE b.board = ?1 AND b.period = ?2 ORDER BY b.score DESC, b.at ASC LIMIT ?3 OFFSET ?4`,
    ).bind(BOARD, day, limit, offset).all<Raw>();
    return results.map((r, i) => ({
      rank: offset + i + 1, id: r.id, name: r.hidden ? null : r.name, score: r.score, wave: r.wave, you: r.id === me?.id,
    }));
  };
  // the three reads that do not wait on each other go together
  const [total, head, mine] = await Promise.all([
    totalOf(env, day),
    rows(0, top),
    me ? env.DB.prepare('SELECT score, wave, at FROM bests WHERE board = ?1 AND period = ?2 AND player = ?3')
      .bind(BOARD, day, me.id).first<{ score: number; wave: number; at: number }>() : null,
  ]);
  const out: DayStandings = { day, total, top: head };
  if (me) {
    out.me = me;
    if (mine) {
      const rank = await rankOf(env, day, mine.score, mine.at);
      out.you = { rank, score: mine.score, wave: mine.wave };
      if (rank > top) out.around = await rows(rank - 3, 5);
    }
  }
  return ok({ ...out });
}
