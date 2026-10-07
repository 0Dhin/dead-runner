// A host's picture on the standings (`api/players.ts#hostedAvatar`): an
// https URL on the host's own image host and nothing else, so a hosted
// player cannot hang a picture of their own on everyone's standings.

import { describe, expect, it } from 'vitest';
import { hostedAvatar } from '../api/players.ts';

describe('a host\'s picture', () => {
  it('is kept from the host\'s image hosts', () => {
    expect(hostedAvatar('https://uploads.wavedash.com/cdn-cgi/image/width=128,height=128/avatars/abc.png')).toBe('https://uploads.wavedash.com/cdn-cgi/image/width=128,height=128/avatars/abc.png');
    expect(hostedAvatar('https://x.builds.wavedashcdn.com/a.png')).toBe('https://x.builds.wavedashcdn.com/a.png');
    expect(hostedAvatar('https://wavedash.com/a.png')).toBe('https://wavedash.com/a.png');
  });

  it('is refused from anywhere else, over http, with a space in it, or too long', () => {
    expect(hostedAvatar('https://evil.example/a.png')).toBeNull();
    expect(hostedAvatar('https://notwavedash.com/a.png')).toBeNull();
    expect(hostedAvatar('http://uploads.wavedash.com/a.png')).toBeNull();
    expect(hostedAvatar('https://uploads.wavedash.com/a b.png')).toBeNull();
    expect(hostedAvatar(`https://uploads.wavedash.com/${'a'.repeat(600)}`)).toBeNull();
    expect(hostedAvatar(42)).toBeNull();
    expect(hostedAvatar(undefined)).toBeNull();
  });
});
