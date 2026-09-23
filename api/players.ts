// PLAYERS (2026-09-23): made silently on the game's first need, named, and
// able to leave. A player is a public id and a secret key the device keeps,
// sent as `Authorization: Bearer id.key` and stored only as its SHA-256. No
// password and no email: a login attached later (Game Center, Google, Apple,
// Steam, Discord) will be a proof checked here and tied to the SAME player,
// never a second one.

import { checkName, generatedName, nameKey } from '../src/meta/names.ts';
import type { NameAnswer, PlayerCard, PlayerKey } from '../src/meta/protocol.ts';
import type { Env } from './env.ts';
import { address, body, fail, ok } from './http.ts';

/** distinct players who must report a name before it is hidden */
const HIDE_AFTER = 3;

/** the player a request's key belongs to, or null */
export async function who(req: Request, env: Env): Promise<PlayerCard | null> {
  const auth = /^Bearer ([A-Za-z0-9_-]{8,64})\.([A-Za-z0-9_-]{16,128})$/.exec(req.headers.get('Authorization') ?? '');
  if (!auth) return null;
  const row = await env.DB.prepare('SELECT id, name, named, key_hash FROM players WHERE id = ?1').bind(auth[1])
    .first<{ id: string; name: string; named: number; key_hash: string }>();
  if (!row) return null;
  const a = new TextEncoder().encode(await sha256(auth[2]));
  const b = new TextEncoder().encode(row.key_hash);
  if (a.byteLength !== b.byteLength || !crypto.subtle.timingSafeEqual(a, b)) return null;
  return { id: row.id, name: row.name, named: row.named === 1 };
}

export async function join(req: Request, env: Env): Promise<Response> {
  if (!(await env.JOIN.limit({ key: address(req) })).success) return fail(429, 'limit');
  const id = token(12);
  const key = token(32);
  const hash = await sha256(key);
  // a generated name is unique by its words and number; a clash is drawn again
  for (let i = 0; i < 8; i++) {
    const name = generatedName(random);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO players (id, key_hash, name, name_key, created) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(id, hash, name, nameKey(name), Date.now()).run();
    if (r.meta.changes === 1) return ok({ id, key, name, named: false } satisfies PlayerKey, 201);
  }
  return fail(503, 'busy');
}

export async function rename(req: Request, env: Env, me: PlayerCard): Promise<Response> {
  const b = await body(req);
  if (!b || typeof b.name !== 'string') return fail(400, 'bad');
  const c = checkName(b.name);
  if (!c.ok) return fail(422, c.why);
  // A NEW NAME starts clean — whatever was reported was the old one — but
  // the SAME name in another case or spelling is the same name, and stays
  // hidden if it was: otherwise a reported name is un-hidden by "renaming"
  // it to itself. SQLite reads every SET against the OLD row, so `hidden`
  // compares the key being replaced. A row never conflicts with itself, so
  // an ignored update is someone else's name
  const key = nameKey(c.name);
  const was = await env.DB.prepare('SELECT name_key FROM players WHERE id = ?1').bind(me.id).first<{ name_key: string }>();
  const r = await env.DB.prepare('UPDATE OR IGNORE players SET name = ?2, named = 1, hidden = CASE WHEN name_key = ?3 THEN hidden ELSE 0 END, name_key = ?3 WHERE id = ?1')
    .bind(me.id, c.name, key).run();
  if (r.meta.changes !== 1) return fail(409, 'taken');
  if (was?.name_key !== key) await env.DB.prepare('DELETE FROM reports WHERE player = ?1').bind(me.id).run();
  return ok({ name: c.name, named: true } satisfies NameAnswer);
}

/** the player and every run of theirs (`ON DELETE CASCADE`) */
export async function leave(env: Env, me: PlayerCard): Promise<Response> {
  await env.DB.prepare('DELETE FROM players WHERE id = ?1').bind(me.id).run();
  return ok({ deleted: true });
}

/** A NAME REPORTED — counted only from a player with a run on the standings,
 *  so three accounts made a minute ago cannot hide anyone's name */
export async function report(req: Request, env: Env, me: PlayerCard): Promise<Response> {
  const b = await body(req);
  if (!b || typeof b.player !== 'string' || b.player === me.id) return fail(400, 'bad');
  await env.DB.prepare(
    `INSERT OR IGNORE INTO reports (player, reporter, at) SELECT ?1, ?2, ?3
      WHERE EXISTS (SELECT 1 FROM players WHERE id = ?1) AND EXISTS (SELECT 1 FROM lodge WHERE player = ?2)`,
  ).bind(b.player, me.id, Date.now()).run();
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE player = ?1').bind(b.player).first<{ n: number }>();
  if ((n?.n ?? 0) >= HIDE_AFTER) await env.DB.prepare('UPDATE players SET hidden = 1 WHERE id = ?1').bind(b.player).run();
  return ok({ reported: true });
}

/** `n` random bytes as base64url */
function token(n: number): string {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function random(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
}

async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].map((x) => x.toString(16).padStart(2, '0')).join('');
}
