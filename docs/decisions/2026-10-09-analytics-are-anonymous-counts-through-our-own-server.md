---
kind: decision
title: Analytics are anonymous counts through our own server
status: accepted
updated: 2026-10-09
decided: 2026-10-09
supersedes:
superseded-by:
source:
  - src/meta/analytics.ts
  - src/app/analytics.ts
  - api/events.ts
---

# Analytics are anonymous counts through our own server

**Decision.** The game learns who plays it from four anonymous events
(open, a night begun, a night banked, the page hidden), sent to the
standings' server and written to Workers Analytics Engine. An event names
no player and no device, nothing is kept on the device for it, and Global
Privacy Control or Do Not Track sends none. Lives in
[analytics](../systems/analytics.md).

**Why.** The game is on Wavedash, whose portal shows earnings and not
players, and nothing measured traffic at all. The questions are a game's
(do newcomers start a night, finish it, come back?), which a page-view
counter cannot answer. Our own server already answers a host's
cross-origin-isolated frame with CORS and `CORP`, so the events need no
new origin, no script and no frame, and the build stays what fitted
Wavedash: no CDN scripts and no third parties. With no id there is nothing
to consent to, delete or leak, which is why there is no switch in Settings.

**Not taken.**
- A third-party analytics script (Google Analytics, Plausible, PostHog): a CDN script in a build that has none, a third party seeing every player, and a script a COEP frame drops unless its host sends `CORP`.
- Cloudflare Web Analytics' beacon: counts page views on the game's own domain, and a Wavedash build is not on it.
- A table in D1: rows that grow without end and cost a write each, where Analytics Engine keeps three months and samples a busy day.
- A per-device id for true retention: a person tracked across sessions, which wants consent and a way to be forgotten; a fresh save stands in for a newcomer.

**Consequences.** A new kind or column is a change to `meta/analytics.ts`
and goes on the end of the columns; the privacy page
(`public/privacy.html`) says what is sent and changes with it.
