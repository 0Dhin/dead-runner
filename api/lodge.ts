// The Last Lodge's day: a run sent, replayed and ranked, and a day's standings
// read out. Board 'lodge', period the player's local day.
//
// A score is never taken on trust: the run arrives as its input log,
// `verifyLodge` replays it on the game's own sim, and the replay's score is the
// one ranked. A player's best of the day stands; a tie ranks by who set it first.

import { dayOpen, verifyLodge } from '../src/meta/lodge.ts';
import { FRIENDS_MAX, TOP, fromWire, type DayStandings, type PlayerCard, type Placement, type Standing } from '../src/meta/protocol.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import type { Env } from './env.ts';
import { token } from './crypto.ts';
import { body, fail, ok } from './http.ts';

const BOARD = 'lodge';

export async function send(req: Request, env: Env, me: PlayerCard): Promise<Response> {
  const got = fromWire(await body(req));
  if (!got) return fail(400, 'bad');
  // said as 'version' so the game can ask for an update rather than call the
  // run bad
  if (got.sim !== SIM_VERSION) return fail(409, 'version');
  const { run, platform } = got;
  if (!dayOpen(run.day, Date.now())) return fail(409, 'day');

  // a resend (the device never heard the answer) is answered from the first,
  // without a replay
  const sent = await env.DB.prepare('SELECT 1 FROM runs WHERE player = ?1 AND board = ?2 AND period = ?3 AND hash = ?4')
    .bind(me.id, BOARD, run.day, run.hash >>> 0).first();
  if (!sent) {
    const v = verifyLodge(run);
    if (!v.ok) return fail(422, v.why);
    // a run that scored nothing is not a place on the day
    if (v.score <= 0) return fail(422, 'empty');
    const id = token(12);
    const at = Date.now();
    // one transaction: the run kept, the best raised if beaten, the player
    // seen. SQLite reads every SET against the old row, so `score` may be
    // assigned last and still be compared first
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

/** the top `top`, and for a player with a key their place and, below the
 *  top, their neighbours two either side */
/** a place as the database states it; a hidden name hides its picture too */
type Raw = { id: string; name: string; hidden: number; avatar: string | null; score: number; wave: number };
const standing = (r: Raw, rank: number, me: PlayerCard | null): Standing => ({
  rank, id: r.id, name: r.hidden ? null : r.name, avatar: r.hidden ? null : r.avatar, score: r.score, wave: r.wave, you: r.id === me?.id,
});

export async function standings(env: Env, day: number, me: PlayerCard | null, top = TOP): Promise<Response> {
  const rows = async (offset: number, limit: number): Promise<Standing[]> => {
    const { results } = await env.DB.prepare(
      `SELECT b.player AS id, p.name AS name, p.hidden AS hidden, p.avatar AS avatar, b.score AS score, b.wave AS wave
         FROM bests b JOIN players p ON p.id = b.player
        WHERE b.board = ?1 AND b.period = ?2 ORDER BY b.score DESC, b.at ASC LIMIT ?3 OFFSET ?4`,
    ).bind(BOARD, day, limit, offset).all<Raw>();
    return results.map((r, i) => standing(r, offset + i + 1, me));
  };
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

/** the day among a host's friends: every friend on it and the asker, each
 *  at their place among everyone (the day ranked whole, then the friends
 *  picked out of it), `total` the count of them */
export async function friends(env: Env, day: number, me: PlayerCard, subjects: string[]): Promise<Response> {
  const marks = subjects.map((_, i) => `?${i + 4}`).join(', ');
  const { results } = await env.DB.prepare(
    `SELECT id, name, hidden, avatar, score, wave, rank FROM (
       SELECT b.player AS id, p.name AS name, p.hidden AS hidden, p.avatar AS avatar, p.host AS host, p.subject AS subject,
              b.score AS score, b.wave AS wave, ROW_NUMBER() OVER (ORDER BY b.score DESC, b.at ASC) AS rank
         FROM bests b JOIN players p ON p.id = b.player WHERE b.board = ?1 AND b.period = ?2)
      WHERE id = ?3${subjects.length ? ` OR (host = 'wavedash' AND subject IN (${marks}))` : ''}
      ORDER BY rank LIMIT ${FRIENDS_MAX + 1}`,
  ).bind(BOARD, day, me.id, ...subjects).all<Raw & { rank: number }>();
  const top = results.map((r) => standing(r, r.rank, me));
  const mine = top.find((s) => s.you);
  const out: DayStandings = { day, total: top.length, top, me };
  if (mine) out.you = { rank: mine.rank, score: mine.score, wave: mine.wave };
  return ok({ ...out });
}
