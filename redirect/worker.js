// runner.dhin.dev → breakout.dhin.dev, and nothing else. The old hostname
// still has to answer for links and bookmarks, and a Worker of its own (not a
// second custom domain) keeps the site one site for the canonical tag and the
// sitemap. A Worker custom domain makes its own DNS record and certificate on
// deploy, so the redirect is reproducible from `npm run deploy:redirect`.
//
// JavaScript, deliberately: no tsconfig project covers a Worker here, and a
// .ts file outside every project drifts unchecked.
const TO = 'breakout.dhin.dev';

export default {
  fetch(request) {
    const url = new URL(request.url);
    url.hostname = TO;

    // The path and the query both carry over: the game reads its options off
    // the query string, so a shared link must arrive at the night it named.
    // 301, since everything here is a GET and every crawler understands it.
    return Response.redirect(url.toString(), 301);
  },
};
