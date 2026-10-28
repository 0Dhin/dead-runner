---
kind: decision
title: A pull request into dev or main runs the gate alone, in a read-only workflow of its own
status: accepted
updated: 2026-10-28
decided: 2026-10-28
supersedes:
superseded-by:
source:
  - .github/workflows/pr.yml
  - .github/workflows/deploy.yml
---

# A pull request runs the gate

**Decision.** A pull request into `dev` or `main` runs `npm ci` and
`npm run check` in `.github/workflows/pr.yml`: a read-only token, no
secret, nothing shipped or told, and a newer push to its branch cancels
the older run. `deploy.yml` is unchanged and still runs the gate on the
push before it ships. Lives in [deploy](../systems/deploy.md).

**Why.** The gate ran only on the push to `dev` or `main`, after the
merge, so a red one was a branch already broken and a deploy or a Wavedash
push that did not happen. A pull request now shows the same gate before
the merge, while the change can still be fixed on its own branch. The
"two workflow files" set aside with [the branch split](2026-10-27-the-standings-server-follows-main.md)
meant writing the checkout, the gate, the standings check and the message
twice; this second file repeats only the checkout and the gate.

**Not taken.**
- A `pull_request` trigger on `deploy.yml`: its job runs only on the `dev`
  and `main` refs, and every step after the gate is gated on the branch,
  most needing a secret, or speaks to Discord. A pull request's run would
  also carry the `deploy` check name, which would then mean the gate on a
  pull request and the ship on a push. A read-only file of its own leaves
  `deploy.yml`'s job, and a required check that names it, as they are.
- A reusable workflow for the shared setup: four steps are not worth the
  indirection.
