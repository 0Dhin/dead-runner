// THE STANDINGS' SERVER (2026-09-23): a Worker and a D1 database
// (`wrangler.api.jsonc`, `api/migrations/`) — the one backend for the web and
// the apps. This file is the routes; `players.ts` is who is asking, `lodge.ts`
// the Last Lodge's day, `http.ts` the plumbing, and `src/meta/protocol.ts`
// what every request and answer looks like.
//
//   POST   /v1/players            make a player                  → PlayerKey
//   GET    /v1/players/me         who am I                       → PlayerCard
//   PUT    /v1/players/me/name    { name }                       → { name, named }
//   DELETE /v1/players/me         the player, and every run of theirs
//   POST   /v1/lodge/runs         a LodgeWire                    → Placement
//   GET    /v1/lodge/:day         the day (yours in it, with a key) → DayStandings
//   POST   /v1/reports            { player }                     a name reported
//   GET    /v1/health             { ok, sim } — the SIM_VERSION it replays on,
//                                 which CI holds to the game it just shipped

import { TOP, TOP_MAX } from '../src/meta/protocol.ts';
import { SIM_VERSION } from '../src/sim/version.ts';
import type { Env } from './env.ts';
import { address, corsFor, fail, ok, withCors } from './http.ts';
import { send, standings } from './lodge.ts';
import { card, join, leave, rename, report, who } from './players.ts';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsFor(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      return withCors(await route(req, env), cors);
    } catch (e) {
      console.error('standings', e);
      return withCors(fail(500, 'server'), cors);
    }
  },
} satisfies ExportedHandler<Env>;

async function route(req: Request, env: Env): Promise<Response> {
  // A KEY NEVER TRAVELS IN THE CLEAR: plain http is refused rather than
  // redirected — by the time it arrived, whatever it carried already has.
  // Asked of the header Cloudflare's edge sets on every request it passes
  // on, not of the URL: `wrangler dev` rewrites a local request's URL to the
  // production hostname over http, and a local request has no such header
  if (req.headers.get('X-Forwarded-Proto') === 'http') return fail(403, 'https');
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  const m = req.method;
  if (m === 'GET' && path === '/v1/health') return ok({ ok: true, sim: SIM_VERSION });
  if (m === 'POST' && path === '/v1/players') return join(req, env);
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
