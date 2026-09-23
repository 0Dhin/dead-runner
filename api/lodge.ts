// THE LAST LODGE'S DAY (2026-09-23): a run sent, replayed and ranked, and a
// day's standings read out.
//
// A SCORE IS NEVER TAKEN ON TRUST. The run arrives as its input log
// (`meta/protocol.ts`), `verifyLodge` replays it on the game's own sim — which
// computes alike on every engine (`sim/exact.ts`, `npm run engines`) — and the
// score the REPLAY reached is the one ranked. A player's best run of the day
// stands; an equal score ranks by who set it first.

import { dayOpen, verifyLodge } from '../src/meta/lodge.ts';
import { fromWire, type DayStandings, type PlayerCard, type Placement, type Standing } from '../src/meta/protocol.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import type { Env } from './env.ts';
import { body, fail, ok } from './http.ts';

/** how many rows the top of a day's standings is */
const TOP = 10;

export async function send(req: Request, env: Env, me: PlayerCard): Promise<Response> {
  const got = fromWire(await body(req));
  if (!got) return fail(400, 'bad');
  // a run played on another sim will not replay on this one: said as that,
  // so the game can say to update rather than that the run did not check
  if (got.sim !== SIM_VERSION) return fail(409, 'version');
  const { run } = got;
  if (!dayOpen(run.day, Date.now())) return fail(409, 'day');
  const v = verifyLodge(run);
  if (!v.ok) return fail(422, v.why);
  // a run that scored nothing is not a place on the day
  if (v.score <= 0) return fail(422, 'empty');

  const at = Date.now();
  // THE BEST RUN OF THE DAY STANDS: a better score replaces the row, a worse
  // one leaves it. SQLite evaluates every SET against the OLD row, so `score`
  // may be assigned last and still be compared first
  const best = await env.DB.prepare(
    `INSERT INTO lodge (day, player, score, wave, at) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT (day, player) DO UPDATE SET
       wave = CASE WHEN excluded.score > score THEN excluded.wave ELSE wave END,
       at = CASE WHEN excluded.score > score THEN excluded.at ELSE at END,
       score = MAX(score, excluded.score)
     RETURNING score, wave, at`,
  ).bind(run.day, me.id, v.score, v.wave, at).first<{ score: number; wave: number; at: number }>();
  if (!best) return fail(500, 'server');
  const [rank, total] = await Promise.all([rankOf(env, run.day, best.score, best.at), totalOf(env, run.day)]);
  return ok({ best: { score: best.score, wave: best.wave, rank }, total, improved: best.at === at } satisfies Placement);
}

/** a best's place on the day — the earlier of two equal scores higher */
async function rankOf(env: Env, day: number, score: number, at: number): Promise<number> {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM lodge WHERE day = ?1 AND (score > ?2 OR (score = ?2 AND at < ?3))')
    .bind(day, score, at).first<{ n: number }>();
  return (r?.n ?? 0) + 1;
}

/** how many are on the day */
async function totalOf(env: Env, day: number): Promise<number> {
  return (await env.DB.prepare('SELECT COUNT(*) AS n FROM lodge WHERE day = ?1').bind(day).first<{ n: number }>())?.n ?? 0;
}

/** THE DAY READ OUT: the top, and — for a player with a key — their place
 *  and, below the top, their neighbours two either side */
export async function standings(env: Env, day: number, me: PlayerCard | null): Promise<Response> {
  type Raw = { id: string; name: string; hidden: number; score: number; wave: number };
  const rows = async (offset: number, limit: number): Promise<Standing[]> => {
    const { results } = await env.DB.prepare(
      `SELECT l.player AS id, p.name AS name, p.hidden AS hidden, l.score AS score, l.wave AS wave
         FROM lodge l JOIN players p ON p.id = l.player
        WHERE l.day = ?1 ORDER BY l.score DESC, l.at ASC LIMIT ?2 OFFSET ?3`,
    ).bind(day, limit, offset).all<Raw>();
    return results.map((r, i) => ({
      rank: offset + i + 1, id: r.id, name: r.hidden ? null : r.name, score: r.score, wave: r.wave, you: r.id === me?.id,
    }));
  };
  const out: DayStandings = { day, total: await totalOf(env, day), top: await rows(0, TOP) };
  if (me) {
    out.me = me;
    const mine = await env.DB.prepare('SELECT score, wave, at FROM lodge WHERE day = ?1 AND player = ?2').bind(day, me.id)
      .first<{ score: number; wave: number; at: number }>();
    if (mine) {
      const rank = await rankOf(env, day, mine.score, mine.at);
      out.you = { rank, score: mine.score, wave: mine.wave };
      if (rank > TOP) out.around = await rows(rank - 3, 5);
    }
  }
  return ok({ ...out });
}
