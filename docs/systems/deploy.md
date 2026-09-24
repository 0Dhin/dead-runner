---
kind: system
title: Deploy — three Workers, two domains that are ours, one pipeline
status: current
updated: 2026-09-24
source:
  - wrangler.jsonc
  - wrangler.redirect.jsonc
  - wrangler.api.jsonc
  - redirect/worker.js
  - api/worker.ts
  - api/migrations/0001_standings.sql
  - api/migrations/0002_runs_and_boards.sql
  - .github/workflows/deploy.yml
  - .env.production
  - src/sim/version.ts
  - test/version.test.ts
  - package.json
---

# Deploy

The game is static files on Cloudflare Workers at `breakout.dhin.dev`: no
`main`, no bindings, nothing runs at the edge, because the whole game runs
in the player's browser and static asset requests on Workers are free.
Two more Workers stand beside it on the same account (`7mears@gmail.com`;
GitHub is `0Dhin` — they do not match): the OLD HOSTNAME, ten lines that
redirect, and THE STANDINGS' SERVER, which replays runs on a D1 database.
Shipping the game never touches the other two and they never touch the
game.

## The shape

| Worker | Config | Hostname | What runs | Shipped by |
|---|---|---|---|---|
| `dead-runner` | `wrangler.jsonc` | `breakout.dhin.dev` | assets from `./dist`, `not_found_handling: single-page-application` | `npm run deploy` (`vite build && wrangler deploy`) and CI on every push to `main` |
| `dead-runner-redirect` | `wrangler.redirect.jsonc` | `runner.dhin.dev` | `redirect/worker.js`: a 301 to breakout with the path AND the query carried over | `npm run deploy:redirect`, by hand, on the day it changes (which should be never) |
| `dead-runner-api` | `wrangler.api.jsonc` | `breakout-api.dhin.dev` | `api/worker.ts` on D1 `dead-runner` (WNAM; migrations in `api/migrations/`) | `npm run api:deploy` (remote migrations, then the Worker), by hand |

The redirect is JavaScript, not TypeScript, on purpose: a Worker is
neither `tsconfig.json`'s DOM nor `tsconfig.scripts.json`'s node, and ten
lines with no imports do not earn a third project. The API IS typechecked
by a third project (`tsconfig.api.json`, Cloudflare's runtime types).

THE STANDINGS' SERVER needs the WORKERS PAID PLAN: it replays every run it
is sent ([standings](standings.md)), which is CPU — about a second for a
fifteen-minute siege, and a board may run an hour — and the Free plan
allows ten milliseconds a request; `limits.cpu_ms` is set and a deploy
naming it is refused on Free. It has ONE ADDRESS (`workers_dev` and
`preview_urls` off), its logs kept (`observability`), Smart Placement so
it runs beside the database, plain http refused, and rate limits before a
replay is spent on anything: JOIN, WRITE, RUNS and READ, in namespaces
70501–70504 — a namespace's counters are the ACCOUNT's, shared by any
Worker naming the same number, so these are numbers no other project here
would pick. `ORIGINS` names who may call it from a browser: the site, a
dev server on any local port, and the native apps' web views.

THE BUILD NAMES THE SERVER: `.env.production` sets `VITE_STANDINGS` for a
production build only. The dev server and every harness read no such
file, so they have no standings at all unless it is set by hand
(`VITE_STANDINGS=http://localhost:8787 npm run dev` is the game talking to
`npm run api:dev`, a local Worker over a local database).

## Domains

`custom_domain: true` hands a hostname to wrangler, which makes the DNS
record and the certificate itself on deploy. That is not tidiness: this
account's wrangler token is `zone (read)` with no DNS write, so a
hand-made record is a dashboard trip and this is not. Three things follow:

- **Never claim `dhin.dev` or `www.dhin.dev`.** They are custom domains
  on a different Worker (`web`); these three own subdomains and nothing
  else.
- **A custom domain dropped from a config is DELETED on the next deploy**
  — the record goes with it and the hostname stops resolving until
  something claims it ([decision](../decisions/2026-09-21-a-custom-domain-dropped-is-deleted.md)).
- **The site moved from `runner.dhin.dev` on 2026-09-21** and the old
  hostname is [a second Worker](../decisions/2026-09-21-the-redirect-is-a-second-worker.md),
  not a second domain on the site. The player's save did not move with
  it and cannot: `localStorage` is per origin, so a profile written on
  `runner` is invisible to `breakout` unless a migration is built.

## The pipeline (`.github/workflows/deploy.yml`)

On every push to `main` (and on demand): one concurrency group, the later
push cancelling the earlier before it can deploy; Node 22, `npm ci`, then
THE GATE — `npm run check`, the same command that must pass locally, so
there is one definition of green. A missing `CLOUDFLARE_API_TOKEN` FAILS
the run rather than skipping it (a deploy that quietly does nothing is the
failure this pipeline exists to avoid). Then `npx wrangler deploy` — the
wrangler in `package-lock.json`, so CI and `npm run deploy` are one path —
and four verifications, each in a retry loop of ten tries six seconds
apart:

1. The live site serves THIS build's bundle, by filename AND
   content-type, with a negative control (a deliberately missing asset
   must come back as HTML) — [why](../decisions/2026-09-15-verify-a-deploy-by-content-type-and-retry.md).
2. `runner.dhin.dev` still 301s to breakout with the query intact —
   checked here because nothing else ever looks at it.
3. `breakout-api.dhin.dev/v1/health` answers the `SIM_VERSION` in
   `src/sim/version.ts`.
4. Discord is told (`DISCORD_WEBHOOK`; a missing webhook warns and the
   deploy carries on) with THREE outcomes, not two: deployed; deployed
   but the pipeline failed after it; not deployed. Commit text reaches
   the shell as environment, never `${{ }}`.

Secrets: `CLOUDFLARE_API_TOKEN` (an "Edit Cloudflare Workers" token,
minted in the dashboard — the account's wrangler OAuth token is refused by
the token API), `CLOUDFLARE_ACCOUNT_ID`, `DISCORD_WEBHOOK`.

## `SIM_VERSION` and the server

A run on the wire carries the version of the sim that played it, and the
server refuses any other's. So a change that makes the sim play
differently — a tuning number included — BUMPS `SIM_VERSION` by hand,
records the new fingerprint in `test/version.test.ts` (which fails until
it does, and never re-records an old number's), and ships the server with
the game: **`npm run api:deploy` in the same breath as the push**, or
every run the new game sends is refused. Verification 3 is what makes a
forgotten one a red mark on `main`
([decision](../decisions/2026-09-23-sim-version-and-api-deploy-in-the-same-breath.md)).

## The rules it keeps

- The site is assets only; no Worker code is added to serve them.
- One canonical host; every other hostname is a redirect Worker of its
  own, never a second domain on the site.
- A deploy is verified by content-type and bundle name, in a loop, never
  by status code — the SPA fallback answers 200 `text/html` for anything.
- The redirect and the API ship by hand; the pipeline asserts both.
- `npm run api:smoke` is never pointed at the live server
  ([api-smoke](../instruments/api-smoke.md)).
- `npm run check` is the one gate, local and in CI.

## See also

- Decisions: [the redirect is a second Worker](../decisions/2026-09-21-the-redirect-is-a-second-worker.md)
  · [a dropped domain is deleted](../decisions/2026-09-21-a-custom-domain-dropped-is-deleted.md)
  · [verify by content-type and retry](../decisions/2026-09-15-verify-a-deploy-by-content-type-and-retry.md)
  · [SIM_VERSION and api:deploy together](../decisions/2026-09-23-sim-version-and-api-deploy-in-the-same-breath.md)
  · rejected: [Workers Builds](../decisions/2026-09-13-workers-builds.md)
  · [wrangler-action](../decisions/2026-09-13-cloudflare-wrangler-action.md)
  · [a second custom domain on the site](../decisions/2026-09-21-a-second-custom-domain-on-the-site.md)
  · [a Cloudflare redirect rule](../decisions/2026-09-21-a-cloudflare-redirect-rule.md)
  · [the redirect in the pipeline](../decisions/2026-09-21-the-redirect-in-the-pipeline.md)
- Systems: [standings](standings.md) · [lodge and siege](lodge-and-siege.md) · [sim](sim.md)
- Instruments: [api-smoke](../instruments/api-smoke.md) · [engines](../instruments/engines.md)
- Log: [lessons](../log/lessons.md)
