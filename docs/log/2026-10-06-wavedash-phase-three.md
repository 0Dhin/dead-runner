---
kind: log
title: Wavedash, phase three — the host's board, its stats and feats, the store page's art
status: current
updated: 2026-10-06
date: 2026-10-06
source:
  - src/config/host.ts
  - scripts/wavedash-art.mjs
---

# Wavedash, phase three

Built the same evening as [phase two](2026-10-06-wavedash-phase-two.md),
after the user played a Lodge run on build 3 and the server showed one
hosted player with one run.

## What the run showed

The hosted player's name was a generated one, not the host's username:
"Dhin" is on the game's own reserved list, which keeps a stranger from
wearing the maker's name, and the hosted path had applied it to the maker.
`hostedName` now lets a reserved word through for a host's user, since the
host has already said whose name it is; the row's name follows at the next
join, being not yet chosen.

## What was built

- The host's board: `Identity.mirror` in `app/standings.ts` fires once the
  server has ranked a run, with the day's best as the replay scored it;
  `host.score` makes the one board `lodge` the first time and keeps the best.
- Stats and feats: `config/host.ts` (fourteen stats named by a contract's
  words or the profile's own, thirteen feats at thresholds),
  `meta/hoststats.ts` reading them off the profile, `host.stats` setting
  them as a night is banked. `scripts/wavedash-setup.ts` made every row on
  the host through the CLI and keeps `wavedash.stats.json`; the one wrong
  threshold the test caught (a siege is never cleared, so every difficulty
  is nine) was moved on the host by the same script's update path.
- The store page's art: `scripts/wavedash-art.mjs` rendered
  `wavedash/cover.png` and `wavedash/preview.mp4` on the real GPU,
  headless; the folder is ignored by git.

No build was pushed to Wavedash in this pass: the user asked for the whole
build-out first. The sim was untouched.

## Still by hand

The store page's words, tags, input methods and language in the Developer
Portal, the cover and the clip uploaded there, and the publish itself.
