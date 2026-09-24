---
kind: log
title: The roadmap, as history — plan.md, 2026-09-13 to 2026-09-24
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - package.json
  - ASSETS.md
---

# The roadmap, as history

`plan.md` was the discovery plan, written before the first commit
(2026-09-13) and refined into `docs/brief.md`; its §8 was the build order
for the app around the board. It is HISTORY and not an authority: what the
game is today is the [systems](../systems/) notes, and where this note
and `plan.md` disagree with the code, the code wins. `plan.md` itself was
removed on 2026-09-24 (`git show c5dc464:plan.md` has it).

## What the plan was (§1–§7)

- **Thesis.** A fast, touch-first breakout in a shallow 3D zombie
  diorama, closer to DX-Ball than to an action game. Recommended:
  LANDSCAPE, a fixed near-top-down ORTHOGRAPHIC camera, one-thumb drag,
  8–24 live enemies in a living FORMATION, arcade violence.
- **The loop.** 60–120 s arenas; a breach line above the paddle's band;
  drops (multi, pierce, one weapon first); stars and an unlock. Ordinary
  zombies never reach, collide with or path around the paddle.
- **Tech.** A headless 2D sim rendered by three.js on WebGL 2; swept
  circles and a uniform grid; a fixed step (120 or 60 Hz); everything
  seedable. A Capacitor wrapper for iOS and Android after the slice.
- **The zombie ladder.** Greybox → prim puppet → pooled RAPIER ragdolls
  driven by the hit (the launch pillar: 6–8 active, 24 frozen corpses,
  settle → snapshot → retire) → an optional GLB hero → LOD if measured.
- **Budgets.** 60 fps on two named phones; one directional light; no
  full-screen effect; DPR capped; pools for everything.
- **§4.** Learn from `../dead`, never copy it; the asset gate
  (`ASSETS.md`) before any binary. **§5.** M0 decisions → M1 no-art
  prototype → M1.5 ragdoll spike → M2 vertical slice → M3 production →
  M4 stores. **§6.** Open: stagger vs knockdown, tone, hand-authored vs
  roguelite, business model, the control scheme.

## What shipped of it, and what changed

| The plan said | What happened | When |
|---|---|---|
| landscape | portrait, from the first commit ("portrait breakout"); the phone is held upright | 2026-09-13 |
| a fixed orthographic camera | ortho at 34° until the camera came down: perspective, low, straight up the lane, sliding and never turning | 2026-09-16 |
| zombies never reach the paddle | the paddle is SOLID and the breach line is below it — blocking them is the point | 2026-09-13 |
| a formation with telegraphed beats | no formation: every body owns its position, pace, drift and commit | 2026-09-13 |
| 8–24 live enemies | 32 → 96 live, streaming up to 600 a board (the Park's tide, Hard) | 2026-09-18 |
| Rapier ragdolls, the launch pillar | never built; Rapier is not a dependency. Dismemberment is masks and a pool, a corpse is a table of sprawls, the floor has a budget | 2026-09-17/18 |
| the M1.5 ragdoll spike | never run | — |
| sound placeholders with known rights | everything synthesized, nothing recorded | 2026-09-21 |
| the asset gate | held: the only binaries are the portraits, made by the repo's own renderer, each with a row | throughout |
| a Capacitor wrapper | not built; the API's `ORIGINS` names the web views ahead of it | — |
| hand-authored vs roguelite | both, in order: a seeded daily route (09-15), then campaigns as tables (09-18, reshaped 09-20), then a roguelike layer over them — the stash, the pack, the fallen, the walk (09-24) | |
| business model | free with one purchase, the seam only (a store adapter, `Profile.full`, four gates); the purchase itself undecided | 2026-09-22 |
| crash reporting with consent, store builds, screenshots, reviewer notes | not built | — |
| M1 | built: the first commit | 2026-09-13 |
| M2's slice pieces | the street 09-13, the hour table 09-14, the app 09-14/15, settings and reduced motion 09-17/18, the sound 09-21 | |
| M3's pieces | data-driven boards 09-15, the zombie family (three rows), progression and the economy 09-15 → 09-24, quality tiers 09-16, the governor 09-23 | |
| M4's pieces | icons and the link card 09-23; a PWA manifest's icons, no store build | |

## §8 — the v3 app, in the order it shipped

| Phase | Shipped | Commit |
|---|---|---|
| P1 tokens and the kit | 2026-09-14 | `b7e1d09` |
| P2 the shell | 2026-09-14 | `b7e1d09` |
| P3 the start menu | 2026-09-14 | `b7e1d09` |
| P4 the night, headless | 2026-09-15 | `5c40c82` |
| P5 the night's screens | 2026-09-15 | `5c40c82` |
| P6 the profile | 2026-09-15 | `b43eb6a` |
| P7 between-night screens | 2026-09-15 | `3dd66c5` |
| P7b a night left and come back to | 2026-09-17 | `434a101` |
| P7c the collection's pages | 2026-09-17 | `434a101` |
| P8 the places | the Park 2026-09-18 (`b291cc4`); the Last Lodge 2026-09-22 (`72a64b6`). The Car Park, the Underpass and the Rooftop were never built |
| P9 the content tables | paddles 09-15 (`7b38c98`), balls 09-16, survivors 09-18, four more balls 09-20 (`a71b703`), ten shields 09-22 (`12a0429`), perks for one ball and the marks 09-24 |

What §8 said it built that is gone since: **W20 Practice** (P7) went with
the daily seeded route when a night became a campaign (09-18/20) — no
`practice` remains in `src`; **the daily** itself (P6 "the night is seeded
by the DATE") survives only as the seed of the title's eye field and the
day's kit; **W16's histogram** ("a server this game does not have") became
the Lodge's standings on a server it now has (09-23). P8 and P9 stayed
unticked in `plan.md` while their first rows landed; both are closed in
the sense the plan meant.

## After §8 — what the plan never named

- 09-16 the hazards as the board's own; the camera comes down.
- 09-17 the road's two maps; the street's life; Settings as a tab.
- 09-18 the Park; a night is a place at a difficulty; a crowd is bodies.
- 09-20 the params recorded not restated; weather and burn; the shapes.
- 09-21 the contracts hub and the dailies; the move to `breakout.dhin.dev`
  with the old hostname a Worker; synthesized sound and the player's music.
- 09-22 shields as objects with weight; the free game's seam; the siege,
  the day's kit and the Last Lodge; the night pass; the phone's freezes;
  the HUD's juice; the set answering the ball.
- 09-23 Tonight as a deck; the floating tab bar; the title as the
  doorway; the character pass; the performance pass; the standings live
  on a third Worker.
- 09-24 the podium; the roguelike (stash, pack, fallen, walk, trader);
  Dread; the wardrobe; bare hands and the marks; the roster (profile v5);
  the vault these notes live in.

Where each of these IS today is a [system](../systems/) note; why, a
[decision](../decisions/); what it measured, a [measurement](../measurements/).
