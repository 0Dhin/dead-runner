// The game's anonymous events (docs/systems/analytics.md): each checked by
// `meta/analytics.ts`, then one data point in Workers Analytics Engine. No
// player, key, token or address is read or written here; the edge's country
// is the one thing about the caller that is kept.

import { eventPoint, fromEventWire } from '../src/meta/analytics.ts';
import type { Env } from './env.ts';
import { address, body, corsFor, fail, ok } from './http.ts';

export async function record(req: Request, env: Env): Promise<Response> {
  // the game calls from a browser on one of its own origins; anything with
  // no such Origin is a script, and its counts are not the game's
  if (!('Access-Control-Allow-Origin' in corsFor(req, env))) return fail(403, 'auth');
  if (!(await env.EVENTS.limit({ key: address(req) })).success) return fail(429, 'limit');
  const e = fromEventWire(await body(req));
  if (!e) return fail(400, 'bad');
  const country = typeof req.cf?.country === 'string' ? req.cf.country : '';
  // not awaited: the write is queued and lands after the answer
  env.ANALYTICS.writeDataPoint(eventPoint(e, country));
  return ok({});
}
