// A host's picture on the standings (docs/systems/host-wavedash.md): the URL
// its SDK hands the game, kept only from the host's own image hosts. Pure,
// with no runtime type in it, so a test may import it from any project.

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
