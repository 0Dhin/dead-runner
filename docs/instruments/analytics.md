---
kind: instrument
title: analytics — who came, who played, who came back
status: current
updated: 2026-10-09
verified: 25411cf476
command: npm run analytics
source:
  - scripts/analytics.ts
---

# analytics — the game's anonymous events, read back

**What it measures.** The [anonymous events](../systems/analytics.md) the
live game sent over a window, read out of Workers Analytics Engine through
the account's SQL API and printed per platform, the web and Wavedash:
- **a row a day** (UTC): opens; opens on a new save; opens a day after the
  save was last written, and later than that; nights begun; nights banked
  at dawn, overrun, and left; hours the game was in sight;
- **a newcomer's road**: new saves opened, how many began a first night,
  banked it (and at dawn), and began a second; the median stretch in sight;
- **places**: nights begun and banked per place and difficulty, the dawn
  rate and the boards a banked night reached;
- **where from**: opens by the edge's country.

**How to run it.** `npm run analytics`, or `-- --days 60` for further back
(ninety at most; the dataset keeps three months). It needs
`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the environment — a
token with **Account Analytics Read**, which the deploy's token is not —
and refuses to start without them. The SQL it sends is built from the
columns `meta/analytics.ts` states, so a column cannot be read from the
wrong place.

**What it claims.** Counts, each the sum of `_sample_interval`, so a
sampled day is still counted whole. The ranked players are the database's,
not this: who posted a Lodge run is SQL on D1 —

```sh
npx wrangler d1 execute dead-runner --remote -c wrangler.api.jsonc --command \
  "SELECT platform, COUNT(DISTINCT player) AS players, COUNT(*) AS runs FROM runs WHERE at > (strftime('%s','now') - 7*86400) * 1000 GROUP BY platform"
```

**What it cannot feel.** People: an event names nobody, so a new save is
a newcomer (a cleared browser counts twice) and a return is a save
written a day before. A browser that opts out, blocks the server, or never
reaches it. An idle tab left in sight. Wavedash's own count of playtime,
which pays the Creator Fund, is Wavedash's and may differ.
