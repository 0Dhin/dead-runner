// Players: made silently on the game's first need, named, and able to leave.
// A player is a public id and a secret key the device keeps, sent as
// `Authorization: Bearer id.key` and stored only as its SHA-256 — or a host's
// user (docs/systems/host-wavedash.md), proved by the host's token on every
// call and found by its subject, so the same person is one player on every
// device and never a second one.

import { NAME_MAX, NAME_MIN, checkName, generatedName, nameKey } from '../src/meta/names.ts';
import type { NameAnswer, PlayerCard, PlayerKey } from '../src/meta/protocol.ts';
import type { Env } from './env.ts';
import { random, sha256, token } from './crypto.ts';
import { address, body, fail, ok } from './http.ts';
import { wavedash } from './jwt.ts';

/** the one host there is */
const HOST = 'wavedash';

/** distinct players who must report a name before it is hidden */
const HIDE_AFTER = 3;

/** the player asking, as the server holds them: their card, and whether
 *  they have been banned (their runs, names and reports then refused) */
export interface Me extends PlayerCard {
  banned: boolean;
}

interface Row { id: string; name: string; named: number; banned: number; avatar: string | null }
const me = (row: Row): Me => ({ id: row.id, name: row.name, named: row.named === 1, banned: row.banned === 1, avatar: row.avatar ?? null });

/** what the request carries after `Bearer`: a host's token has two dots, a
 *  key of ours one */
const bearer = (req: Request): string => /^Bearer (\S+)$/.exec(req.headers.get('Authorization') ?? '')?.[1] ?? '';
const isToken = (s: string): boolean => s.split('.').length === 3;

/** the player a request's key or token belongs to, or null */
export async function who(req: Request, env: Env): Promise<Me | null> {
  const b = bearer(req);
  if (isToken(b)) {
    const claims = await wavedash(b);
    if (!claims) return null;
    const row = await env.DB.prepare('SELECT id, name, named, banned, avatar FROM players WHERE host = ?1 AND subject = ?2').bind(HOST, claims.sub).first<Row>();
    return row ? me(row) : null;
  }
  const auth = /^([A-Za-z0-9_-]{8,64})\.([A-Za-z0-9_-]{16,128})$/.exec(b);
  if (!auth) return null;
  const row = await env.DB.prepare('SELECT id, name, named, banned, avatar, key_hash FROM players WHERE id = ?1').bind(auth[1])
    .first<Row & { key_hash: string }>();
  if (!row) return null;
  const a = new TextEncoder().encode(await sha256(auth[2]));
  const h = new TextEncoder().encode(row.key_hash);
  if (a.byteLength !== h.byteLength || !crypto.subtle.timingSafeEqual(a, h)) return null;
  return me(row);
}

/** what anyone may be shown of a player */
export const card = (me: Me): PlayerCard => ({ id: me.id, name: me.name, named: me.named, avatar: me.avatar ?? null });

/** the hosts' image hosts: a picture is shown from nowhere else, so a hosted
 *  player cannot hang a picture of their own on everyone's standings */
const IMAGE_HOSTS = /(^|\.)(wavedash\.com|wavedashcdn\.com)$/i;
/** the longest URL kept */
const AVATAR_MAX = 512;

/** a host's picture as the join states it: an https URL on the host's own
 *  image host, or nothing */
export function hostedAvatar(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > AVATAR_MAX || /[\s\p{C}]/u.test(raw)) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && IMAGE_HOSTS.test(u.hostname) ? raw : null;
  } catch {
    return null;
  }
}

/** a host's username as a name of ours: tidied and capped, or where our
 *  rules refuse it, a generated one the player may change. A reserved word
 *  is allowed: the reservation keeps a stranger from wearing the maker's
 *  name, and the host has already said whose name this is. */
function hostedName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/\p{C}/gu, ' ').replace(/\s+/g, ' ').trim() : '';
  const capped = [...s].slice(0, NAME_MAX).join('').trim();
  if ([...capped].length < NAME_MIN) return generatedName(random);
  const c = checkName(capped);
  return c.ok ? c.name : c.why === 'reserved' ? capped : generatedName(random);
}

/** a host's user: made on their first call and found on every one after, the
 *  host's name kept current until they choose one of ours. Answers the card;
 *  there is no key. */
async function joinHosted(req: Request, env: Env, tok: string): Promise<Response> {
  const claims = await wavedash(tok);
  if (!claims) return fail(401, 'auth');
  if (!(await env.WRITE.limit({ key: `${HOST}:${claims.sub}` })).success) return fail(429, 'limit');
  const b = await body(req);
  const name = hostedName(b?.name);
  const avatar = hostedAvatar(b?.avatar);
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO players (id, key_hash, name, name_key, named, created, seen, host, subject, avatar) VALUES (?1, '', ?2, ?3, 0, ?4, ?4, ?5, ?6, ?7)
      ON CONFLICT (host, subject) DO UPDATE SET name = CASE WHEN named = 0 THEN excluded.name ELSE name END, seen = excluded.seen, avatar = excluded.avatar`,
  ).bind(token(12), name, `${HOST}:${claims.sub}`, now, HOST, claims.sub, avatar).run();
  const row = await env.DB.prepare('SELECT id, name, named, banned, avatar FROM players WHERE host = ?1 AND subject = ?2').bind(HOST, claims.sub).first<Row>();
  return row ? ok({ ...card(me(row)) }) : fail(503, 'busy');
}

export async function join(req: Request, env: Env): Promise<Response> {
  const b = bearer(req);
  if (isToken(b)) return joinHosted(req, env, b);
  if (!(await env.JOIN.limit({ key: address(req) })).success) return fail(429, 'limit');
  const id = token(12);
  const key = token(32);
  const hash = await sha256(key);
  // a generated name is unique by its words and number; a clash is drawn again
  for (let i = 0; i < 8; i++) {
    const name = generatedName(random);
    const now = Date.now();
    const r = await env.DB.prepare('INSERT OR IGNORE INTO players (id, key_hash, name, name_key, created, seen) VALUES (?1, ?2, ?3, ?4, ?5, ?5)')
      .bind(id, hash, name, nameKey(name), now).run();
    if (r.meta.changes === 1) return ok({ id, key, name, named: false, avatar: null } satisfies PlayerKey, 201);
  }
  return fail(503, 'busy');
}

export async function rename(req: Request, env: Env, me: PlayerCard): Promise<Response> {
  const b = await body(req);
  if (!b || typeof b.name !== 'string') return fail(400, 'bad');
  const c = checkName(b.name);
  if (!c.ok) return fail(422, c.why);
  // A new name starts clean, but the same name in another case or spelling
  // stays hidden, or a reported name could be un-hidden by renaming it to
  // itself. SQLite reads every SET against the old row, so `hidden` compares
  // the key being replaced. An ignored update is someone else's name
  const key = nameKey(c.name);
  const was = await env.DB.prepare('SELECT name_key FROM players WHERE id = ?1').bind(me.id).first<{ name_key: string }>();
  const r = await env.DB.prepare('UPDATE OR IGNORE players SET name = ?2, named = 1, hidden = CASE WHEN name_key = ?3 THEN hidden ELSE 0 END, name_key = ?3, seen = ?4 WHERE id = ?1')
    .bind(me.id, c.name, key, Date.now()).run();
  if (r.meta.changes !== 1) return fail(409, 'taken');
  if (was?.name_key !== key) await env.DB.prepare('DELETE FROM reports WHERE player = ?1').bind(me.id).run();
  return ok({ name: c.name, named: true } satisfies NameAnswer);
}

/** the player and every run of theirs (`ON DELETE CASCADE`) */
export async function leave(env: Env, me: PlayerCard): Promise<Response> {
  await env.DB.prepare('DELETE FROM players WHERE id = ?1').bind(me.id).run();
  return ok({ deleted: true });
}

/** a name reported — counted only from a player with a run on the standings,
 *  so three fresh accounts cannot hide anyone's name */
export async function report(req: Request, env: Env, me: PlayerCard): Promise<Response> {
  const b = await body(req);
  if (!b || typeof b.player !== 'string' || b.player === me.id) return fail(400, 'bad');
  await env.DB.prepare(
    `INSERT OR IGNORE INTO reports (player, reporter, at) SELECT ?1, ?2, ?3
      WHERE EXISTS (SELECT 1 FROM players WHERE id = ?1) AND EXISTS (SELECT 1 FROM runs WHERE player = ?2)`,
  ).bind(b.player, me.id, Date.now()).run();
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE player = ?1').bind(b.player).first<{ n: number }>();
  if ((n?.n ?? 0) >= HIDE_AFTER) await env.DB.prepare('UPDATE players SET hidden = 1 WHERE id = ?1').bind(b.player).run();
  return ok({ reported: true });
}
