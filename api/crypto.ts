// The server's randomness and its one hash: ids and keys, a generated name's
// draw, and the digest a key is kept as.

/** `n` random bytes as base64url */
export function token(n: number): string {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** a uniform draw in [0, 1) */
export function random(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
}

export async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].map((x) => x.toString(16).padStart(2, '0')).join('');
}
