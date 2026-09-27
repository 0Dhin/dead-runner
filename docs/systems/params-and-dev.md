---
kind: system
title: The URL switches and the dev doors
status: current
updated: 2026-09-26
verified: be2843a023
source:
  - src/app/params.ts
  - src/app/unlock.ts
  - src/app/dev.ts
---

# The URL switches and the dev doors

Every switch the game reads off the URL is `app/params.ts`, and each says
whether it SHAPES the run AS IT IS READ. A shaped run is not written down,
not read back, and BANKS NOTHING — no scrap, no stats, nothing unlocked,
nothing sent to the standings — so no URL can write progress into a
player's save. `?unlock`, `?free` and `window.__zb` are the dev server's
alone. The list is recorded, never restated: `shaped()` is the answer to
"did any of them fire".

## The switches

`readParams(search, dev)` reads each through one of four helpers (`flag`,
`text`, `number`, `row`), every one taking `SHAPES` or `SHOWS`, so a
switch invisible to `shaped()` cannot be written. A row name that is not a
row is no switch at all.

| Switch | Does | Shapes |
|---|---|---|
| `?node=N` | opens the night at depth N | past 0 |
| `?cal=0..2` | pins a calibration board at every node; the bag still plays | yes |
| `?layout=` | lays a named layout on the pinned board, unjittered | no on its own |
| `?seed=` | the campaign's seed: the arrangements, never the route | yes |
| `?paddle=` `?ball=` | that row on every board, earned or not; `?ball` with no bag, so it is never spent | yes |
| `?role=` | someone in that role goes out, with no traits and nobody's wounds: full lives | yes |
| `?held` | every board counts as held by hand | yes |
| `?place=` `?tier=` | plays that campaign, earned or not | yes |
| `?special=` `?shape=` `?sky=` | a special, an arrangement, a cast on every board | yes |
| `?auto` `?hold` `?play` | the reference drives; the clock boots frozen; the title is skipped | yes |
| `?unlock` | everything owned, on a sealed profile | yes, dev only |
| `?hour=` `?pitch=` `?far=` `?quality=` | the renderer's clock, the camera, the tier | no |
| `?keep` | writes a shaped run down anyway — the smoke's way to prove a reload | no |
| `?free` | the free game on the player's own profile, sealed | no, dev only |

`kept()` is "not shaped, or `?keep`", and every write and bank in
`main.ts` asks it. THE PINS HOLD: under `?ball`, `?paddle` or `?role` the
kit is not the night's to change (`kitOpen` in `main.ts`), so no picker or
profile change moves what the switch put in play. `calBoardOf` is the pinned board with the place's rule,
the special and the layout merged on — the same mapping the generator
uses, so a pinned board and a generated one cannot drift. `placeAllowed`
honours any place on the dev server and only an entitled one in a deploy.

## The dev doors

- **`?unlock`** (`app/unlock.ts`, behind `import.meta.env.DEV`, so it
  tree-shakes out of a deploy): `unlockedProfile()` owns everything, has
  every place beaten at every tier and every contract done and NONE claimed
  (claiming is the thing to look at), and a roster of one of everything —
  each kind, both bodies, every role, a recruit, a veteran and a legend,
  someone wounded and a machine damaged, each in a kit of their own — with
  a bunk to spare and every ending on the memorial; and a record at every
  place whose nights ended differently at each difficulty (Dawn on Easy,
  the hard roads on Medium, both on Hard), so a place's map has marks to
  show at all three. `sandbox(p)` makes every
  write stop in `app/save.ts` ([profile and save](profile-and-save.md)).
- **`window.__zb`** (dev only): the harnesses' handle — `sim`, `step`,
  `play`, `photo`, `sample`, `bodyAt`, `audio`, `state()` and the rest.
  `play()` is a door past the switches, so it is dev-only too. `state()`
  is the board as the harnesses read it, `bag` among it (the sim's live
  count while a board spends from a bag, null without one) and `bashes`.
- **The dev keys** (`app/dev.ts`, the help printed at boot): `[` `]` or
  1–9 the board of the night, `,` `.` the hour, `-` `=` the camera, `f`
  the frame-cost readout, `n` `N` the next or previous sound row, `m` the
  next track, `j` the bodies joined or the rigid boxes
  ([bodies](render-bodies.md)). A key typed into a field is ignored, and none of them is one
  of the game's (`input/input.ts`: arrows or A/D, the launch, S or ↓ the
  switch).

## The rules it keeps

- A plain URL shapes nothing; every run switch shapes; `?keep` writes a
  shaped run down; `?unlock` is refused in a deploy build; the pinned board
  is the calibration row in the place with its rule (`test/params.test.ts`).
- `?unlock` affords every priced row, opens every place and tier, and its
  roster survives a save (`test/unlock.test.ts`).
- A shaped run never banks, a reload brings a kept night back:
  `scripts/smoke.mjs` ([smoke](../instruments/smoke.md)).

## See also

- Decisions: [the switch list is recorded, not restated, ?unlock writes nothing](../decisions/2026-09-20-the-switch-list-is-recorded-not-restated.md)
- Log: [campaigns reshaped and params recorded](../log/2026-09-20-campaigns-reshaped-and-params-recorded.md)
- Instruments: [shots](../instruments/shots.md) · [smoke](../instruments/smoke.md) · [studio](../instruments/studio.md)
