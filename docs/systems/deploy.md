---
kind: system
title: Deploy — three Workers, two domains that are ours, one pipeline
status: current
updated: 2026-10-28
verified: 57959f5b11
source:
  - wrangler.jsonc
  - wrangler.redirect.jsonc
  - wrangler.api.jsonc
  - redirect/worker.js
  - api/migrations/0001_standings.sql
  - api/migrations/0002_runs_and_boards.sql
  - api/migrations/0003_hosts.sql
  - .github/workflows/deploy.yml
  - .github/workflows/pr.yml
  - .env.production
  - src/sim/version.ts
---

# Deploy

The game is static files on Cloudflare Workers at `breakout.dhin.dev`: no
`main`, no bindings, nothing runs at the edge. Two more Workers stand
beside it on the same Cloudflare account (which is not the GitHub account,
`0Dhin`): the OLD HOSTNAME, which redirects, and THE STANDINGS' SERVER. Shipping the game never touches the other two.

| Worker | Config | Hostname | What runs | Shipped by |
|---|---|---|---|---|
| `dead-runner` | `wrangler.jsonc` | `breakout.dhin.dev` | assets from `./dist`, `not_found_handling: single-page-application` | `npm run deploy`, and CI on every push to `dev` |
| `dead-runner-redirect` | `wrangler.redirect.jsonc` | `runner.dhin.dev` | a 301 to breakout with the path AND the query carried over | `npm run deploy:redirect`, by hand |
| `dead-runner-api` | `wrangler.api.jsonc` | `breakout-api.dhin.dev` | `api/worker.ts` on D1 `dead-runner` | `npm run api:deploy` (migrations, then the Worker), by hand |

- **The redirect is JavaScript**, not TypeScript: a Worker is neither the
  DOM project nor the node one, and ten lines with no imports do not earn a
  third. The API is typechecked (`tsconfig.api.json`).
- **The standings' server needs the Workers Paid plan**: a replay is CPU,
  and the Free plan allows ten milliseconds a request (`limits.cpu_ms` is
  refused on Free). One address (`workers_dev` and `preview_urls` off),
  logs kept, Smart Placement beside the database, plain http refused. Its
  rate-limit namespaces (70501–70504) are the ACCOUNT's, shared by any
  Worker naming the same number.
- **The build names the server**: `.env.production` sets `VITE_STANDINGS`
  for a production build only, so the dev server and every harness have no
  standings unless it is set by hand.

## Domains

`custom_domain: true` has wrangler make the DNS record and the certificate
on deploy — this account's token is `zone (read)`, so a hand-made record is
a dashboard trip.

- **Never claim `dhin.dev` or `www.dhin.dev`**: they belong to another
  Worker (`web`).
- **A custom domain dropped from a config is DELETED on the next deploy**,
  and its record with it ([decision](../decisions/2026-09-21-the-redirect-is-a-second-worker.md)).
- **The old hostname is a second Worker**, never a second domain on the
  site ([decision](../decisions/2026-09-21-the-redirect-is-a-second-worker.md)).
  A save written on `runner.dhin.dev` is invisible to `breakout`:
  `localStorage` is per origin.

## The pipeline (`.github/workflows/deploy.yml`)

`dev` is the test branch and ships the site; `main` is the release and
ships a Wavedash build, and the standings' server follows it
([decision](../decisions/2026-10-27-the-standings-server-follows-main.md)).
One job, its steps gated on the branch; a run on any other ref skips it.
One concurrency group per branch, the later push cancelling the earlier.
Both start the same way: `npm ci`, then THE GATE — `npm run check`, the
same command as locally — whose `dist/` is what either ships.

**On `dev`, the site.** A missing `CLOUDFLARE_API_TOKEN` FAILS the run
rather than skipping it. Then `wrangler deploy` and three checks, each in a
retry loop because the edge is eventually consistent; the first two FAIL
the run, the third only WARNS:

1. The live site serves THIS build's bundle, by filename AND content-type,
   with a negative control — the SPA fallback answers 200 `text/html` for
   anything ([decision](../decisions/2026-09-13-the-deploy-runs-from-the-repo.md)).
2. `runner.dhin.dev` still 301s with the query intact — nothing else ever
   looks at it.
3. `breakout-api.dhin.dev/v1/health` answers the game's `SIM_VERSION`. On
   dev a mismatch, or no answer, is a warning with both sims and the
   reason: the server follows main ([below](#sim_version-and-the-server)),
   so the test site's runs are refused and that is accepted.

**On `main`, the Wavedash build.** The same `dist/` is pushed to Wavedash
as a numbered, immutable build, in two steps as Wavedash's own CI guide
has them (the CLI's installer, then `wavedash build push`), and the build
id and playtest URL the CLI prints are read off its output. Publishing one
is a hand step, `wavedash publish <id> --yes`, which CI never runs, so a
push never changes what players there see. The push WARNS and skips where
`WAVEDASH_TOKEN` or `wavedash.toml` is missing, and the message says
nothing was pushed; with both there, a failed push is a red mark like any
other. After a push, check 3 as on dev but FATAL: a build the server does
not replay must not be published until `npm run api:deploy` serves its
sim. Main needs no Cloudflare secret.

**On both, Discord** is told what landed, and on `main` the build id and
the playtest link. Dev's outcomes are three: deployed; deployed but the
pipeline failed after it; not deployed. A standings warning is none of
them: the title and the teal stay "deployed", and a **Standings** field
gives the server's sim, the build's and why. Main's are the same three for
the push — pushed (not published); pushed but a check after it failed, so
not to publish; nothing pushed — and a fourth, the gate passed and Wavedash
is not set up. Commit text and the CLI's text reach the shell as
environment, never `${{ }}`.

**On a pull request into either, the gate alone** (`.github/workflows/pr.yml`):
`npm ci` and `npm run check` on a read-only token with no secret, so the
pull request shows the gate before the merge; a newer push to its branch
cancels the older run. It ships and tells nothing: `deploy.yml` runs the
gate again on the push and stays the one that ships. A red `check` still
merges until branch protection requires `check`
([decision](../decisions/2026-10-28-a-pull-request-runs-the-gate.md)).

## `SIM_VERSION` and the server

The server refuses a run from any other version (409 `version`), so a
change that makes the sim play differently bumps `SIM_VERSION` and records
the fingerprint in `test/version.test.ts`
([decision](../decisions/2026-09-23-a-score-is-what-its-replay-reached.md)).
The one server takes the site's runs and the Wavedash build's, and it
**follows `main`** ([decision](../decisions/2026-10-27-the-standings-server-follows-main.md)):
the bump ships with **`npm run api:deploy` in the same breath as the push
to `main`**, never from `dev`, and the build main pushed is published right
after it. Check 3 makes a forgotten one a red mark on main. After a bump on
dev, the test site's runs get 409 until it ships to main plus `api:deploy`,
and that is accepted; there is no API for dev.
`npm run api:smoke` is never pointed at the live server
([api smoke](../instruments/api-smoke.md)).

## See also

- Decisions: [dev is the test branch, main the release, the standings follow main](../decisions/2026-10-27-the-standings-server-follows-main.md) ·
  [a pull request runs the gate](../decisions/2026-10-28-a-pull-request-runs-the-gate.md) ·
  rejected — [Workers Builds, wrangler-action](../decisions/2026-09-13-the-deploy-runs-from-the-repo.md) ·
  [a second custom domain on the site, a Cloudflare redirect rule, the redirect in the pipeline](../decisions/2026-09-21-the-redirect-is-a-second-worker.md)
- Systems: [standings](standings.md)
- Log: [lessons](../log/lessons.md)
