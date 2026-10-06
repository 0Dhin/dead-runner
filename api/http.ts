// The plumbing every handler shares: answers, bodies, and who may call.

import type { Refusal } from '../src/meta/protocol.ts';
import type { Env } from './env.ts';

/** a request body bigger than this is refused unread — a fifteen-minute
 *  siege's log is under 40 KB as bytes and 55 as base64 */
const MAX_BODY = 512 << 10;

export type Json = Record<string, unknown>;

/** readable from a host's cross-origin-isolated frame, which refuses any
 *  answer without it (docs/systems/host-wavedash.md) */
export const CORP = { 'Cross-Origin-Resource-Policy': 'cross-origin' };
/** every answer: never cached, never sniffed, readable from a frame */
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...CORP };
export const ok = (data: Json, status = 200): Response => Response.json(data, { status, headers: HEADERS });
export const fail = (status: number, error: Refusal): Response => Response.json({ error }, { status, headers: HEADERS });

/** the JSON body, or null for anything that is not a small JSON object —
 *  read a chunk at a time and abandoned the moment it passes `MAX_BODY`, so a
 *  body that declares no length (or lies about it) is never held whole */
export async function body(req: Request): Promise<Json | null> {
  if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BODY || !req.body) return null;
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { bytes.set(p, at); at += p.byteLength; }
  try {
    const v: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null;
  } catch {
    return null;
  }
}

/**
 * Who may call from a browser: the site, a dev server on any local port, and
 * a host's build frames (`https://*.builds…`: the star is one label or more).
 * CORS does not protect a player's runs (the key does, sent in a header, never
 * a cookie); it keeps other sites from using the server as theirs.
 */
export function corsFor(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin');
  if (!origin) return {};
  const allowed = env.ORIGINS.split(',').map((s) => s.trim()).some((a) => matches(a, origin));
  if (!allowed) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/** one entry of `ORIGINS` against an Origin: exact, `:*` for any port, or
 *  `*.` for one hostname label or more */
function matches(allowed: string, origin: string): boolean {
  if (allowed.endsWith(':*')) return origin.startsWith(allowed.slice(0, -1)) && /^\d+$/.test(origin.slice(allowed.length - 1));
  const star = allowed.indexOf('*.');
  if (star < 0) return allowed === origin;
  const head = allowed.slice(0, star);
  const tail = allowed.slice(star + 1);
  return origin.startsWith(head) && origin.endsWith(tail)
    && /^[a-z0-9-]+(\.[a-z0-9-]+)*$/i.test(origin.slice(head.length, origin.length - tail.length));
}

/** who is calling, as far as a limit is concerned */
export const address = (req: Request): string => req.headers.get('CF-Connecting-IP') ?? 'local';

export function withCors(res: Response, cors: Record<string, string>): Response {
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}
