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
twice; this second file repeats only the checkout, `setup-node`,
`npm ci` and `npm run check`.

**Not taken.**
- A `pull_request` trigger on `deploy.yml`: what keeps a pull request out
  of it is the job's own `if`, which admits only `refs/heads/dev` and
  `refs/heads/main`; a pull request's ref is `refs/pull/<n>/merge`, so the
  job is skipped. Widening that `if` would post to Discord, whose step runs
  on `!cancelled()` and not per branch. A pull request's run would also
  carry the `deploy` check name, which would then mean the gate on a pull
  request and the ship on a push. A read-only file of its own leaves
  `deploy.yml`'s job, and a required check that names it, as they are.
- A reusable workflow for the shared setup: four steps are not worth the
  indirection.

**Consequences.** The check is shown, not enforced: a red `check` still
merges until branch protection requires `check`, which is a settings
change. Its job id stays `check` so that requirement keeps matching.
