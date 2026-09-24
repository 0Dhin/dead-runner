// The plumbing every handler shares: answers, bodies, and who may call.

import type { Refusal } from '../src/meta/protocol.ts';
import type { Env } from './env.ts';

/** a request body bigger than this is refused unread — a fifteen-minute
 *  siege's log is under 40 KB as bytes and 55 as base64 */
const MAX_BODY = 512 << 10;

export type Json = Record<string, unknown>;

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
export const ok = (data: Json, status = 200): Response => Response.json(data, { status, headers: NO_STORE });
export const fail = (status: number, error: Refusal): Response => Response.json({ error }, { status, headers: NO_STORE });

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
 * WHO MAY CALL FROM A BROWSER: the site, and a dev server on any local port.
 * CORS is not what keeps a player's runs theirs — the key is, and it lives
 * only in the game's own storage and travels in a header, never a cookie —
 * it is what keeps other sites from using the server as theirs.
 */
export function corsFor(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin');
  if (!origin) return {};
  const allowed = env.ORIGINS.split(',').map((s) => s.trim()).some((a) => (
    a.endsWith(':*') ? origin.startsWith(a.slice(0, -1)) && /^\d+$/.test(origin.slice(a.length - 1)) : a === origin
  ));
  if (!allowed) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/** who is calling, as far as a limit is concerned */
export const address = (req: Request): string => req.headers.get('CF-Connecting-IP') ?? 'local';

export function withCors(res: Response, cors: Record<string, string>): Response {
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}
