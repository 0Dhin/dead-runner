---
kind: system
title: Analytics — the game's anonymous events
status: current
updated: 2026-10-09
verified: 1ab0341471
source:
  - src/meta/analytics.ts
  - src/app/analytics.ts
  - api/events.ts
---

# Analytics — the game's anonymous events

How many people open the game, start a night, finish one and come back, on
the web and on Wavedash: the game sends a handful of ANONYMOUS EVENTS to
the standings' server, which writes each as one data point in Workers
Analytics Engine, and `npm run analytics` reads them back
([analytics](../instruments/analytics.md)). AN EVENT NAMES NO PLAYER AND NO
DEVICE: no id, no key, no token, no cookie, nothing written to the device,
and the caller's address is never kept. It is a count with its context.

## The shape

- **Four kinds** (`meta/analytics.ts`, `EVENT_KINDS`), each a flat
  `EventWire` where a field that does not apply is `''` or 0:
  - `open` — the game is up, once a page load, after `host.ready`; `away`
    is the calendar days since the save was last written (`savedAt` as the
    disk had it before this session), -1 for a save never written.
  - `night` — a night begun: Into the night on the loadout, a newcomer's
    first Play, a walk's leg as it is made. A night come back to is not one.
  - `end` — a night banked (`bankNight`), whatever ended it: `outcome`,
    the boards the road reached (the one that ended it included), a
    siege's wave, and the seconds on boards.
  - `hide` — the page went out of sight, with the seconds it was in sight
    since it last came into sight; on `visibilitychange` and on `pagehide`,
    since a host taking its frame away may give no visibility change. The
    sum of them is the time the game was seen.
  Every event carries the platform (`wavedash` under a host, else `web`),
  the `SIM_VERSION` it was played on, and `nights`, the save's lifetime
  nights at the time: a newcomer's first night is begun at 0 and banked at 1.
- **The game's side** (`app/analytics.ts`): one `fetch` per event, never
  awaited and never retried, a string body so no preflight is asked,
  `keepalive` so the last outlives the page, `credentials: 'omit'`. OFF
  with no server (`VITE_STANDINGS`, so the dev server and every harness
  send nothing), in a sealed session, and where the browser sends Global
  Privacy Control or Do Not Track. There is no switch in Settings and no
  queue: an event that cannot be sent is gone.
- **The server** (`api/events.ts`, `POST /v1/events`): taken only with an
  `Origin` the standings' `ORIGINS` admits — a script has none, and its
  counts are not the game's — under the `EVENTS` limit per address, and
  only as `fromEventWire` answers it: a kind, platform, place, tier or
  outcome the game would not send is refused, a number made whole and
  clamped. The edge's two-letter country is the one thing about the caller
  written. It answers `{}` with `CORP`, like every answer
  ([standings](standings.md)).
- **The columns** (`EVENT_BLOBS`, `EVENT_DOUBLES`, `eventPoint`): Analytics
  Engine keeps a data point by position, so the order is stated once and a
  new column goes on the end. The kind is the index, the key it samples
  within; a count is the sum of `_sample_interval`. The dataset,
  `dead_runner_events`, is made by its first write and keeps three months
  ([deploy](deploy.md)).

## The rules it keeps

- An event read from anyone is taken whole or refused, and every column
  sits in its place (`test/analytics.test.ts`).
- The game sends nothing with no server, in a sealed session, or for a
  player opted out, and a hide is said once per stretch in sight
  (`test/analytics.test.ts`).
- The server takes the game's event and refuses one with no Origin,
  another site's, or one the game would not send (`npm run api:smoke`).
- Nothing about an event reaches the sim, the save or the standings: it is
  written and never read by the game.

What it does not do: tell two people apart, so "new players" is opens on a
fresh save (a cleared browser is a newcomer again) and a return is an open
on a save last written a day or more before; see a session that never
opens the page in sight; count a player whose browser blocks the server.
The privacy page (`public/privacy.html`) says all of this to the player.

## See also

- Decisions: [analytics are anonymous counts through our own server](../decisions/2026-10-09-analytics-are-anonymous-counts-through-our-own-server.md)
- Systems: [standings](standings.md) · [the host](host-wavedash.md) · [deploy](deploy.md)
- Instruments: [analytics](../instruments/analytics.md) · [api smoke](../instruments/api-smoke.md)
