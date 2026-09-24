---
kind: system
title: The studio and the art
status: current
updated: 2026-09-24
source:
  - src/studio/studio.ts
  - src/studio/subjects.ts
  - src/studio/page.ts
  - src/config/studio.ts
  - scripts/studio.mjs
  - src/ui/art.ts
  - test/studio.test.ts
---

# The studio and the art

A row of the collection is not on screen while the player reads about
it, and drawing one live into a 30 px tile would put a renderer in the
shell — so a row is PHOTOGRAPHED in the game's own renderer and the
picture ships. The studio (`src/studio/`, `studio.html`, dev only) is the
camera: the real stage, the real view and a headless `Sim`, so every rig
poses itself off the sim exactly as it does in the street. `npm run
studio` photographs every sitter into `src/ui/art/<family>/<id>.webp`,
measures each frame, shoots the places' posters in the real game, and
lays a contact sheet at `shots/studio.png`. The shell reads a portrait by
key through one glob (`ui/art.ts`). The one exception to "never a
renderer in the shell" is [the live hero](render-stage-and-camera.md).

## The shape

**The room** (`createStudio` in `studio.ts`): `createStage(canvas, 'wide',
{ studio: true })` — the game's only transparent clear and preserved
buffer — plus `new Sim(1)`, the sprite pools and `createView`. No
scenery is dressed; the set is nothing. One light (`STUDIO.sky`: a warm
key, a blue-grey fill, no lamps, no mist, `night` 0) through the
scenery's own calls, and the grounding OFF (`setGrounding(0, …)` — it
darkens the last half-unit above a road there is none of).

**One frame per family** (`STUDIO.frame`, `{ h, floor, aim }` in arena
units, all at 384 × 512): `body` for the horde and the survivors,
`energy` for the balls and the drops, `shield` for the shields, `pack`
for the packs. Never fitted per row, because SCALE IS INFORMATION — a
brute stands taller in its frame than a walker, which is the claim its
page makes in words ([decision](../decisions/2026-09-17-a-row-is-photographed.md)).
A frame moves for the whole family, so everything in it is re-shot when
it does.

**The lens** (`STUDIO.camera`: one yaw, pitch and distance) is the
STAGE'S OWN CAMERA re-aimed — `aim()` writes `stage.camera` directly —
never a second one beside it, so halos face it and the lift rides the
ray to it. The field of view is solved per frame from `h` and the
distance; the pivot is the stand at the arena's middle, `frame.aim`
nudging the look off a body's own axis because the arms are held out
front. `--q "yaw=…&pitch=…&aim=…&frames=…&gaze=…"` sweeps it.

**What is in the shot is stated by mesh name** (`only(names)`): every
mesh but the lights is hidden, each named mesh shown — a name the scene
lacks THROWS — and visibility is walked UP to the scene, because it is
inherited.

**The sitters** (`SUBJECTS` in `subjects.ts`, derived off each family's
own key table — a new row is a new portrait for the price of the
command), in order: horde, survivors, packs, shields (never `hands`),
balls, drops. `clear()` resets the room between them — every body dead,
the balls dead, the Cordon on the Sentry, the backpack, `View.reset()`
and `PaddleRig.reset()` (the breath, the sway, a drop's bob and the
envelopes ride a clock, so a portrait's phase depended on how many
sitters came before it) — and the paddle is parked so a head looks
toward the lens (`gaze`).

- A BODY is WALKED onto its mark, not posed (the gait rides distance):
  `walk.frames` of `walk.dt` from up the lane at its own pace, in slot
  `STUDIO.slot`, with a NEGATIVE entry tick, which `Puppets.dress` reads
  as the kind's signature look.
- A SURVIVOR is POSED, from BEHIND, the camera unmoved — the lens is at
  the near end, so a body walking toward it is met face-on and a bearer
  braced against it shows his back, the only side a player sees. Shot
  driving (the visor lit), `bare` (no shield: it is wider than the body
  box, and the same Cordon on every row would be noise) and with NO PACK
  (`pack(null)`, which takes the canisters with it), so the portrait is
  the person.
- A SHIELD is shot ALONE (`alone`: the body zeroed, the parts kept) and
  TURNED to face the lens, in its own box sized to the widest
  perk-stacked row and the thickest.
- A PACK is shot alone (`packOnly`) and UNTURNED — the lens already sees
  a pack's back — hung where a braced bearer would carry it, in a box
  sized to the rucksack and aimed past the bearer's own axis; the
  satchel is small in it because a satchel is small.
- A BALL is shot at a CRAWL (`STUDIO.crawl`): its stretch and roll ride
  speed, and at a dead stop the stretch has no direction. Its weather
  (`vfxEnergy`, `vfxMatter`, `vfxSigils`) rides along, so the Wildfire
  has flames and the Void its sigil.
- A DROP is its form mesh and its halo, in the balls' box.

Nothing in the game turns on `bare`, `alone` or `packOnly`.

**The shot** (`Shot`): pixel ratio 1, 384 × 512, one render, `measure()`
off the drawing buffer (a pixel counts at alpha ≥ 128: `ink` as a
fraction and the four edges), `toDataURL('image/webp', 0.9)` — all in one
task. `close()` forces the context loss, disposes the renderer and
removes the canvas.

**The files.** WebP with alpha — lossy, and safe because WebP keeps alpha
LOSSLESS, so the silhouette's edge is bit-exact at any quality
([decision](../decisions/2026-09-17-portraits-are-webp-with-alpha.md)) —
each with an sRGB profile and nothing else. `ui/art.ts`: one eager glob
of `./art/*/*.webp` as URLs; `portrait(family, key)` answers the URL or
`null` (and says so in the console under DEV); `standColour(key)` picks
the plate's colour off the row; `portraitPlate` draws the plate the UI
puts it on. Readers: the horde page, and `paddleArt`, `ballArt`,
`dropArt`, `packArt`, `survivorArt` in the loadout, consumed by every
tile, slot, picker, sheet and card; Tonight reads `places`. Hands have
no portrait: the shelf draws two palms (`handsArt`). Perks have none:
`perkGlyph` is a footprint, three CSS glyphs for the whole table.

**The posters** (`STUDIO.place`, `shootPlaces` in `studio.mjs`). A place
under the tab is the LIVE board and never a capture — but Tonight's deck
shows every place at once, only one board can be live, and a board under
a screen is an empty street (it does not tick; its chrome hides). So each
place has a poster shot IN THE REAL GAME on the same dev server, not the
studio's room: `?place&tier&node&seed&survivor=sentry&paddle=cordon&
ball=standard&play&hold&quality=wide` on `place.shots`' rows, the
reference playing, the sim stepped in chunks and a frame SCORED every
`every` seconds (the crowd in the middle distance, a ball in flight out
in front, bodies down, nothing at the bearer's reach), the best kept
through `__zb.photo` — the breach red out (`stage.update(0, 0, 0)`), the
poster lens (`place.lens`, leaning half way to the bearer), a poster
grade on the exposure — at 900 × 1200 with no alpha, since a poster is
the whole picture. Held from the first frame (`hold`), or every run
started a different board ([decision](../decisions/2026-09-23-a-places-poster-is-shot-in-the-game.md)).

**The sheet** (`page.ts`, `studio.html`): every sitter at three sizes on
the kit's own plates plus one on white (to catch a premultiply halo), the
posters on the kit's Poster at a phone's card and an SE's, screenshotted
at 1240 wide after `close()` — never over a live context, never
`fullPage`.

**The harness** (`scripts/studio.mjs`): `--only a,b`, `--dry` (writes
nothing), `--q`, `--out`, `--sheet`, `--url`, `--headless`. Posters are
shot FIRST and in memory, before any sitter and before any file is
written, because a write reloads their page too.

## The rules it keeps

- An empty or cropped frame FAILS the run: ink outside `INK` (2–60 %) or
  a silhouette within `EDGE` (1 %) of any edge, and the harness prints
  where each sitter stands in its frame.
- A poster FAILS on fewer than `POSTER_MIN.crowd` bodies in the middle
  distance, no ball in flight, or a mean luma outside `POSTER_LUMA`
  (0.035–0.45).
- THE WRITES PROVOKE A RELOAD: the portraits land under `src/`, which
  the dev server watches, so a run that writes reloads the studio page a
  moment after its last write — and a screenshot over a page mid-reload
  hangs. When not `--dry` the harness waits for the reload to land
  (1.5 s, ready, network idle) BEFORE `close()` and the capture. The
  weather rows (fire, frost, sparks, the sigil) are `Math.random` and
  re-shoot a little differently every run, so shoot `--only` what
  changed and `git checkout` the rest.
- A shot survives Vite's dependency-optimise reload a second or two in
  (`shoot()` re-waits and re-shoots on a destroyed context).
- Every row has a portrait and every file is a row, both ways, for all
  seven families (`test/studio.test.ts`); `hands` and the perks are the
  two exclusions.
- Slot 6, not 0: the horde's per-body tone and height jitter make slot 0
  draw dark and short; slot 6 is within half a percent of 1 on both.
- Nothing binary ships without a row in `ASSETS.md`; the portraits are
  procedural one step removed (this repo's geometry by this repo's
  renderer) and are regenerated, never copied in.
- A page's `__studio.list/shoot/close` are the harness's only handles.

## See also

- Decisions: [a row is photographed](../decisions/2026-09-17-a-row-is-photographed.md) ·
  [WebP with alpha](../decisions/2026-09-17-portraits-are-webp-with-alpha.md) ·
  [survivors from behind](../decisions/2026-09-18-survivors-shot-from-behind.md) ·
  [shields not photographed](../decisions/2026-09-18-shields-not-photographed.md) →
  [shields photographed alone](../decisions/2026-09-22-shields-photographed-alone.md) ·
  [perks are a glyph](../decisions/2026-09-18-perks-are-a-glyph.md) ·
  [a place's poster](../decisions/2026-09-23-a-places-poster-is-shot-in-the-game.md) ·
  [packs alone, unturned](../decisions/2026-09-24-packs-photographed-alone.md)
- Instrument: [studio](../instruments/studio.md)
- Log: [the studio](../log/2026-09-18-the-studio.md) ·
  [the places' posters](../log/2026-09-23-places-posters.md) ·
  [the packs and the live hero](../log/2026-09-24-packs-and-live-hero.md)
