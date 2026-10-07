---
kind: log
title: Wavedash, phase two — the host's player, and the save in its cloud
status: current
updated: 2026-10-06
date: 2026-10-06
source:
  - api/jwt.ts
  - src/app/cloud.ts
---

# Wavedash, phase two

Built the same day as [phase one](2026-10-06-wavedash-phase-one.md), once
build 2 had shown the frame's origin to be the build's.

## What was built

- `api/jwt.ts`: the host's RS256 token verified against its published
  keys, pure in `verify` so `test/jwt.test.ts` signs with a key of its own,
  the keys and the verified tokens cached in the isolate.
- `api/players.ts`: a bearer with two dots is a token; `who` finds the
  player by host and subject, and `join` makes or finds them with the
  host's username as their name until they choose one. Migration 0003
  adds `host` and `subject` with a unique index.
- `app/host.ts` grew `user`, `token`, `pull` and `push`; `app/standings.ts`
  takes an `Identity` and sends the token instead of a key, keeping nothing
  on the disk; a run from there is `platform: 'wavedash'`.
- `app/cloud.ts`: the profile and the settings pulled before anything reads
  the disk (a top-level `await` in `main.ts`, behind the host's loader),
  the newer `savedAt` winning; every write pushed three seconds after the
  last, in order, and at once as the page goes. `app/save.ts` stamps
  `savedAt` as it writes and tells `onSaved`; `peek` and `restore` keep it
  the disk's one door.
- The Account page says where the save lives under a host.

The decision is [its own note](../decisions/2026-10-06-a-hosts-player-is-its-token-and-the-newer-save-wins.md).
`SAVE_VERSION` did not move: a field that salvages from absent is no
migration. The sim was untouched.

## What was proved

`test/jwt.test.ts` (another issuer, audience, key, time, payload, `alg:
none`, an unknown `kid`). `npm run api:smoke` ran clean against the local
database with the new migration applied. The API was deployed with the
migration; the earlier refusal of a migration apply (7403) did not recur.

## Still to come

The Lodge mirrored to a per-day host board with usernames and avatars;
the store page and the first publish; stats and achievements from the
counters. A phone look at the playtest remains the user's.
