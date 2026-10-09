// The standings' server: a Worker and a D1 database, the one backend for the
// web and the apps. This file is the routes; `src/meta/protocol.ts` is every
// request and answer. See docs/systems/standings.md.
//
//   POST   /v1/players            make a player                  → PlayerKey
//                                 (a host's, by its token: made or found → PlayerCard)
//   GET    /v1/players/me         who am I                       → PlayerCard
//   PUT    /v1/players/me/name    { name }                       → { name, named }
//   DELETE /v1/players/me         the player, and every run of theirs
//   POST   /v1/lodge/runs         a LodgeWire                    → Placement
//   GET    /v1/lodge/:day         the day (yours in it, with a key) → DayStandings
//   POST   /v1/reports            { player }                     a name reported
//   POST   /v1/events             an EventWire, anonymous        → {} (api/events.ts)
//   GET    /v1/health             { ok, sim } — the SIM_VERSION it replays on,
//                                 which CI holds to the game it just shipped

import { FRIENDS_MAX, TOP, TOP_MAX } from '../src/meta/protocol.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import type { Env } from './env.ts';
import { record } from './events.ts';
import { CORP, address, body, corsFor, fail, ok, withCors } from './http.ts';
import { friends, send, standings } from './lodge.ts';
import { card, join, leave, rename, report, who } from './players.ts';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsFor(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, ...CORP } });
    try {
      return withCors(await route(req, env), cors);
    } catch (e) {
      console.error('standings', e);
      return withCors(fail(500, 'server'), cors);
    }
  },
} satisfies ExportedHandler<Env>;

async function route(req: Request, env: Env): Promise<Response> {
  // Plain http is refused, not redirected: a key it carried is already out.
  // Read off the edge's header, not the URL — `wrangler dev` rewrites a local
  // request's URL to the production host over http, and sets no such header
  if (req.headers.get('X-Forwarded-Proto') === 'http') return fail(403, 'https');
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  const m = req.method;
  if (m === 'GET' && path === '/v1/health') return ok({ ok: true, sim: SIM_VERSION });
  if (m === 'POST' && path === '/v1/players') return join(req, env);
  // nobody's: an event names no player, so it is read before anyone is asked for
  if (m === 'POST' && path === '/v1/events') return record(req, env);
  const day = /^\/v1\/lodge\/(\d{1,7})$/.exec(path);
  if (m === 'GET' && day) {
    if (!(await env.READ.limit({ key: address(req) })).success) return fail(429, 'limit');
    const me = await who(req, env);
    // how far down the day to read: the top ten unless asked, never past a hundred
    const top = Math.min(TOP_MAX, Math.max(1, Math.floor(Number(url.searchParams.get('top'))) || TOP));
    return standings(env, Number(day[1]), me ? card(me) : null, top);
  }

  // everything below is a player's own
  const me = await who(req, env);
  if (!me) return fail(401, 'auth');
  // the day among a host's friends: the subjects are the host's word, read
  // under the read limit like any day, and only ever public places
  const among = /^\/v1\/lodge\/(\d{1,7})\/friends$/.exec(path);
  if (m === 'POST' && among) {
    if (!(await env.READ.limit({ key: address(req) })).success) return fail(429, 'limit');
    const b = await body(req);
    const subjects = Array.isArray(b?.subjects) ? b.subjects.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64).slice(0, FRIENDS_MAX) : null;
    if (!subjects) return fail(400, 'bad');
    return friends(env, Number(among[1]), card(me), subjects);
  }
  if (m === 'GET' && path === '/v1/players/me') return ok({ ...card(me) });
  // a banned player may still leave, and nothing else
  if (m === 'DELETE' && path === '/v1/players/me') return leave(env, me);
  if (me.banned) return fail(403, 'banned');
  if (!(await env.WRITE.limit({ key: me.id })).success) return fail(429, 'limit');
  if (m === 'PUT' && path === '/v1/players/me/name') return rename(req, env, me);
  if (m === 'POST' && path === '/v1/lodge/runs') {
    if (!(await env.RUNS.limit({ key: address(req) })).success) return fail(429, 'limit');
    return send(req, env, me);
  }
  if (m === 'POST' && path === '/v1/reports') return report(req, env, me);
  return fail(404, 'notfound');
}
