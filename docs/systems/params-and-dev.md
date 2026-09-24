---
kind: system
title: The URL switches and the dev doors
status: current
updated: 2026-09-24
source:
  - src/app/params.ts
  - src/app/unlock.ts
  - src/app/save.ts
  - src/app/dev.ts
  - src/main.ts
  - test/params.test.ts
  - test/unlock.test.ts
---

# The URL switches and the dev doors

Every switch the game reads off the URL is `app/params.ts`, and each one
says whether it SHAPES the run AS IT IS READ. A shaped run is not written
down, not read back, and BANKS NOTHING — no scrap, no stats, nothing
unlocked, nothing sent to the standings — so no dev URL can write progress
into a player's save, and `?unlock`, `?free` and `window.__zb` are the
dev server's alone. The list is recorded, never restated: `shaped()` is
the answer to "did any of them fire".

## The shape

**`readParams(search, dev)`** reads each switch through one of four
helpers (`flag`, `text`, `number`, `row`), every one taking `SHAPES` or
`SHOWS`, so a switch invisible to `shaped()` cannot be written. A row name
that is not a row is no switch at all.

| Switch | Does | Shapes |
|---|---|---|
| `?node=N` | opens the night at depth N (the dev keys move it, `openAt`) | past 0 |
| `?cal=0..2` | pins a calibration board at every node | yes |
| `?layout=wreck` | lays a named layout's hazards on the PINNED board, unjittered | no on its own (`?cal` already does) |
| `?seed=` | overrides the campaign's seed: the arrangements, never the route | yes |
| `?paddle=` `?ball=` `?survivor=` | that row on every board, earned or not (`?ball` is pinned and never spent) | yes |
| `?held` | every board counts as held by hand (a Relief that holds every board) | yes |
| `?place=` `?tier=` | PLAYS that campaign, earned or not — a night is a place at a difficulty | yes |
| `?special=` `?shape=` | a special on every board; an arrangement pinned | yes |
| `?sky=` | a cast over every board that has none — the renderer alone | yes |
| `?auto` `?hold` `?play` | the reference drives; the frame clock boots frozen; the title is skipped | yes |
| `?unlock` | everything owned, on a sealed profile | yes, dev only |
| `?hour=` `?pitch=` `?far=` `?quality=` | the renderer's clock (a node's own hour is untouched), the camera, the tier | no |
| `?keep` | writes a shaped run down anyway — the smoke's way to prove a reload | no |
| `?free` | previews the free game on the player's own profile, sealed | no, dev only |

`kept()` is "not shaped, or `?keep`". `calBoardOf(p, laneOf, specialOf)`
is the pinned board with the place's rule, the special's fields and the
layout's hazards merged on — the one mapping the generator uses too, so a
pinned board and a generated one cannot drift.

**Where the app reads it** (`main.ts`): `restoreNight` reads no run on a
shaped boot; `persist` writes none; `bankNight` folds nothing and sends
nothing; `noteDone` projects nothing; a find's `onKeep` and a walk's
`onWalkOn` write nothing; the siege note is folded on a kept boot only.
`placeAllowed(p, asked, dev)` honours any place on the dev server and only
an entitled one in a deploy build. `?place=park` before the Street is
beaten is a shaped run that banks nothing, as ever.

**`?unlock`** (`app/unlock.ts`, behind `import.meta.env.DEV`, so it
tree-shakes out of a deploy build): `unlockedProfile()` is built ON
`emptyProfile()` — every row of every table and every pack owned, 19,999
scrap, `deepest` 12, `nests` 10, `dawns` 24 (clear of the largest feat any
row asks), every place beaten at every tier with a best and every level
held, every contract done and NONE claimed (claiming is the thing to look
at), a stash of a dozen of every ball, three pre-stacked kits, a few marks
and looks, today's three drawn and done with a week's streak, and a
record per row and per place with numbers in it. `sandbox(p)` in
`app/save.ts` then makes every write stop there: the profile and the run
answer from memory, the settings are read live, the standings are read
and never written ([profile-and-save](profile-and-save.md)). `?free`
seals `load()` the same way. Neither claims nor yields the tab.

**`window.__zb`** (`main.ts`, dev only): the harnesses' handle — `sim`,
`CONFIG`, `bones`, `bodyAt`, `hold`, `step(n, useAuto)`, `setAuto`,
`play(place, tier)`, `state`, `perf`, `replay`, `hud`, `scene`, `camera`,
`renderer`, `photo` (a place's poster), `fx`, `view`, `clock`, `sample`
(the ball test), `audio`. It shipped once and `play()` was the `?node=6`
hole through a second door; every harness drives `npx vite`, so it folds
out of a deploy build like `unlock.ts`.

**The dev keys** (`app/dev.ts`, dev only): `[` `]` or `1`–`9` a board of
tonight's night (as many as it has); `,` `.` an hour, `<` `>` six; `-` `=`
the camera's pitch two degrees, `_` `+` the far end's scale; `f` the
frame-cost readout; `s` `S` the next or previous sound row; `m` the next
track. A key typed into a field is ignored.

## The rules it keeps

- A plain URL shapes nothing and is written down; the picture switches,
  `?node=0`, `?layout` alone and `?free` shape nothing; every run switch
  shapes; `?keep` writes a shaped run down; an unknown row name or an
  empty value is no switch; `?unlock` is refused in a deploy build; the
  dev keys shape a run that was not shaped and going back does not
  un-shape it; the pinned board is the calibration row in the place with
  its rule, clamped, with a layout's hazards verbatim (`test/params.test.ts`).
- `?unlock` affords every priced row, has every contract done and none
  claimed, the day's three done, every tier beaten and level held (a
  siege never beaten), every place and tier open (`test/unlock.test.ts`).
- A shaped run never banks, a reload brings a kept night back, the ladder
  opens on `?keep`: `scripts/smoke.mjs` ([instrument](../instruments/smoke.md)).

## See also

- Decisions: [the switch list is recorded, not restated](../decisions/2026-09-20-the-switch-list-is-recorded-not-restated.md) ·
  [?unlock writes nothing](../decisions/2026-09-18-unlock-writes-nothing.md)
- Log: [campaigns reshaped and params recorded](../log/2026-09-20-campaigns-reshaped-and-params-recorded.md)
- Instruments: [shots](../instruments/shots.md) · [smoke](../instruments/smoke.md) · [studio](../instruments/studio.md)
