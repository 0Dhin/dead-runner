// runner.dhin.dev → breakout.dhin.dev, and nothing else.
//
// The site was renamed on 2026-09-21. The old hostname still has to answer —
// links, bookmarks and anything Google already indexed point at it — so it is
// a Worker of its own rather than a second custom domain on `dead-runner`:
// two hostnames serving the same files would split the site in two, and the
// canonical tag, the sitemap and robots.txt all name breakout now.
//
// WHY NOT A CLOUDFLARE REDIRECT RULE, which would cost no invocations at all:
// a rule needs a proxied DNS record for the hostname, and this account's
// wrangler token has `zone (read)` and no DNS write — so the record and the
// rule are both dashboard work, and neither of them is in this repo. A Worker
// custom domain creates its own record and certificate on deploy, which keeps
// the whole redirect reproducible from `npm run deploy:redirect`.
//
// JAVASCRIPT AND NOT TYPESCRIPT, deliberately: `tsconfig.json` is `src` and
// `test` under DOM types and `tsconfig.scripts.json` is node's, and a Worker
// is neither. A .ts file here would sit outside both projects and drift
// unchecked, which is the thing `scripts/levels.ts` taught. Ten lines with no
// imports do not earn `@cloudflare/workers-types` and a third project.
const TO = 'breakout.dhin.dev';

export default {
  fetch(request) {
    const url = new URL(request.url);
    url.hostname = TO;

    // The path and the QUERY both carry over: the game reads its options off
    // the query string, so a shared `?place=park&tier=hard` link has to
    // survive the move or it arrives at a different night than it named.
    //
    // 301 rather than 308 — everything here is a GET, and 301 is the move
    // every crawler understands without qualification.
    return Response.redirect(url.toString(), 301);
  },
};
