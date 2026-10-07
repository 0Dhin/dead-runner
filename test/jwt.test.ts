// A host's gameplay token (`api/jwt.ts`): verified against the key that
// signed it and nothing else — another issuer, audience, key, time or
// payload is no one.

import { describe, expect, it } from 'vitest';
import { verify, type Jwk } from '../api/jwt.ts';

const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;

function pad(b: ArrayBuffer | string): string {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function keyPair(kid: string): Promise<{ priv: CryptoKey; jwk: Jwk }> {
  const pair = await crypto.subtle.generateKey({ ...RS256, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return { priv: pair.privateKey, jwk: { kty: 'RSA', n: jwk.n!, e: jwk.e!, kid, alg: 'RS256', use: 'sig' } };
}

async function sign(priv: CryptoKey, header: object, payload: object): Promise<string> {
  const h = pad(JSON.stringify(header));
  const p = pad(JSON.stringify(payload));
  const sig = await crypto.subtle.sign(RS256.name, priv, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${pad(sig)}`;
}

const ISSUER = { iss: 'https://auth.example', aud: 'play.example' };
const NOW = 1_800_000_000_000;
const good = { iss: ISSUER.iss, aud: ISSUER.aud, sub: 'user_1', exp: NOW / 1000 + 3600, scope: 'gameplay' };

describe('a host token', () => {
  it('verifies against the key that signed it and answers the subject', async () => {
    const k = await keyPair('k1');
    const t = await sign(k.priv, { alg: 'RS256', typ: 'JWT', kid: 'k1' }, good);
    expect(await verify(t, [k.jwk], ISSUER, NOW)).toEqual({ sub: 'user_1', exp: good.exp });
    // the audience may be a list that includes ours
    const list = await sign(k.priv, { alg: 'RS256', kid: 'k1' }, { ...good, aud: ['other', ISSUER.aud] });
    expect(await verify(list, [k.jwk], ISSUER, NOW)).not.toBeNull();
  });

  it('refuses another issuer, another audience, an expired token, and no subject', async () => {
    const k = await keyPair('k1');
    const h = { alg: 'RS256', kid: 'k1' };
    expect(await verify(await sign(k.priv, h, { ...good, iss: 'https://else' }), [k.jwk], ISSUER, NOW)).toBeNull();
    expect(await verify(await sign(k.priv, h, { ...good, aud: 'else' }), [k.jwk], ISSUER, NOW)).toBeNull();
    expect(await verify(await sign(k.priv, h, { ...good, exp: NOW / 1000 - 120 }), [k.jwk], ISSUER, NOW)).toBeNull();
    // …but a clock a little behind the issuer's is allowed
    expect(await verify(await sign(k.priv, h, { ...good, exp: NOW / 1000 - 30 }), [k.jwk], ISSUER, NOW)).not.toBeNull();
    expect(await verify(await sign(k.priv, h, { ...good, sub: '' }), [k.jwk], ISSUER, NOW)).toBeNull();
  });

  it('refuses another key, a changed payload, alg none, and a kid it does not have', async () => {
    const k = await keyPair('k1');
    const other = await keyPair('k2');
    const t = await sign(k.priv, { alg: 'RS256', kid: 'k1' }, good);
    expect(await verify(t, [other.jwk], ISSUER, NOW)).toBeNull();
    // the key is found by kid among several
    expect(await verify(t, [other.jwk, k.jwk], ISSUER, NOW)).not.toBeNull();
    const [h, , s] = t.split('.');
    const forged = `${h}.${pad(JSON.stringify({ ...good, sub: 'user_2' }))}.${s}`;
    expect(await verify(forged, [k.jwk], ISSUER, NOW)).toBeNull();
    const none = `${pad(JSON.stringify({ alg: 'none', kid: 'k1' }))}.${pad(JSON.stringify(good))}.`;
    expect(await verify(none, [k.jwk], ISSUER, NOW)).toBeNull();
    const stranger = await sign(k.priv, { alg: 'RS256', kid: 'k9' }, good);
    expect(await verify(stranger, [k.jwk], ISSUER, NOW)).toBeNull();
    expect(await verify('not.a.token', [k.jwk], ISSUER, NOW)).toBeNull();
    expect(await verify('', [k.jwk], ISSUER, NOW)).toBeNull();
  });
});
