// A host's gameplay token (docs/systems/host-wavedash.md): RS256, signed by
// the host and verified here against the keys it publishes. `verify` is pure,
// handed the keys and the clock, so a test signs with a key of its own;
// `wavedash` wraps it with the fetch, the keys kept an hour, and the tokens
// already verified kept until they expire.

export interface Claims {
  /** the host's id for the player: stable, never shown */
  sub: string;
  /** seconds since the epoch */
  exp: number;
}

/** a public key as a JWKS lists it */
export interface Jwk {
  kty: string;
  kid?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
}

export interface Issuer {
  iss: string;
  aud: string;
  jwks: string;
}

export const WAVEDASH: Issuer = {
  iss: 'https://auth.wavedash.com',
  aud: 'gameplay.wavedash.com',
  jwks: 'https://auth.wavedash.com/.well-known/jwks.json',
};

/** seconds a clock may be behind the issuer's */
const LEEWAY = 60;
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;
const B64URL = /^[A-Za-z0-9_-]+$/;

/** base64url to bytes; throws on text that is not base64url */
export function unpad(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

/** a token part as the JSON object it holds, or null for anything else */
function json(part: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(new TextDecoder().decode(unpad(part)));
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** the claims of a token signed by one of `keys` for `issuer`, or null */
export async function verify(token: string, keys: readonly Jwk[], issuer: Pick<Issuer, 'iss' | 'aud'>, now = Date.now()): Promise<Claims | null> {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts.every((p) => B64URL.test(p))) return null;
  const header = json(parts[0]);
  const payload = json(parts[1]);
  if (!header || !payload || header.alg !== 'RS256') return null;
  const key = keys.find((k) => k.kty === 'RSA' && (header.kid === undefined || k.kid === header.kid));
  if (!key?.n || !key.e) return null;
  let ok = false;
  try {
    const k = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: key.n, e: key.e, alg: 'RS256', ext: true }, RS256, false, ['verify']);
    ok = await crypto.subtle.verify(RS256.name, k, unpad(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  } catch {
    return null;
  }
  if (!ok) return null;
  const aud = payload.aud;
  if (payload.iss !== issuer.iss) return null;
  if (!(aud === issuer.aud || (Array.isArray(aud) && aud.includes(issuer.aud)))) return null;
  if (typeof payload.exp !== 'number' || payload.exp + LEEWAY <= now / 1000) return null;
  if (typeof payload.sub !== 'string' || !payload.sub) return null;
  return { sub: payload.sub, exp: payload.exp };
}

/** the keys as last fetched, and when */
let keys: { list: Jwk[]; at: number } | null = null;
const KEYS_FOR = 60 * 60_000;
/** a token naming a key the list lacks has the list fetched again — a key
 *  just rotated in — but not more often than this, so a bad token is no storm */
const REFETCH_AFTER = 5 * 60_000;
/** tokens already verified, until they expire; bounded, the oldest dropped */
const seen = new Map<string, Claims>();
const SEEN_MOST = 1000;

async function fetchKeys(url: string): Promise<Jwk[]> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`jwks ${r.status}`);
  const j = (await r.json()) as { keys?: unknown };
  return Array.isArray(j.keys) ? j.keys.filter((k): k is Jwk => !!k && typeof k === 'object' && typeof (k as Jwk).kty === 'string') : [];
}

/** a Wavedash gameplay token's claims, or null for one that does not verify
 *  or a host that cannot be reached */
export async function wavedash(token: string, issuer: Issuer = WAVEDASH, now = Date.now()): Promise<Claims | null> {
  const hit = seen.get(token);
  if (hit) {
    if (hit.exp + LEEWAY > now / 1000) return hit;
    seen.delete(token);
  }
  try {
    if (!keys || now - keys.at > KEYS_FOR) keys = { list: await fetchKeys(issuer.jwks), at: now };
    let claims = await verify(token, keys.list, issuer, now);
    if (!claims && now - keys.at > REFETCH_AFTER) {
      keys = { list: await fetchKeys(issuer.jwks), at: now };
      claims = await verify(token, keys.list, issuer, now);
    }
    if (claims) {
      if (seen.size >= SEEN_MOST) for (const k of seen.keys()) { seen.delete(k); break; }
      seen.set(token, claims);
    }
    return claims;
  } catch {
    return null;
  }
}
