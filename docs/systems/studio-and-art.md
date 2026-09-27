---
kind: system
title: The studio and the art
status: current
updated: 2026-09-26
verified: c57a144ea7
source:
  - src/studio/studio.ts
  - src/studio/subjects.ts
  - src/studio/page.ts
  - src/ui/art.ts
  - src/ui/faces.ts
  - src/render/hero.ts
  - src/config/studio.ts
---

# The studio and the art

A row is not on screen while the player reads about it,
and drawing one live into a 30 px tile would put a renderer in the shell —
so a row is PHOTOGRAPHED in the game's own renderer and the picture ships.
The studio (`src/studio/`, `studio.html`, dev only) is the camera: the real
stage, the real view and a headless `Sim`, so every rig poses itself off
the sim exactly as in the street. `npm run studio` writes
`src/ui/art/<family>/<id>.webp` and a contact sheet
([the instrument](../instruments/studio.md)); the shell reads a portrait by
key through one glob (`ui/art.ts`). The one renderer allowed in the shell
is [the live hero](render-stage-and-camera.md). A PERSON is not a row, and
has no file: their portrait is drawn at runtime by the app's own rig
([people](#people)).

## The shape

- **The room** (`createRoom`, which `createStudio` shoots in and [the
  line-up](../instruments/lineup.md) looks at people in): the stage with
  `{ studio: true }` — the game's only transparent clear and preserved
  buffer — a `Sim` on an empty board, the sprite pools and the view. No scenery; one light (`studioSky`, off
  `STUDIO.sky`, the same the live hero borrows); the grounding OFF, since
  it darkens the last half-unit above a road there is none of.
- **One frame per family** (`STUDIO.frame`): `body` for the horde, `energy`
  for the balls and the drops, `shield`, `pack`. Never
  fitted per row, because SCALE IS INFORMATION — a brute stands taller in
  its frame than a walker, which is the claim its page makes in words
  ([decision](../decisions/2026-09-18-a-rows-art-is-a-capture.md)). A frame
  moves for the whole family, so everything in it is re-shot when it does.
- **The lens** (`STUDIO.camera`) is the STAGE'S OWN CAMERA re-aimed, never
  a second one, so halos face it and the lift rides the ray to it;
  `frame.aim` nudges the look off a body's axis because the arms are held
  out front.
- **What is in the shot is stated by mesh name** (`only`): a name the scene
  lacks throws, and visibility is walked UP to the scene because it is
  inherited.
- **The sitters** (`SUBJECTS`, derived off each family's own key table, so
  a new row is a new portrait for the price of the command). `clear()`
  resets the room and every rig's CLOCK between them (`View.reset`,
  `PaddleRig.reset`), or a portrait's phase depends on how many came before.
  - A BODY is WALKED onto its mark (the gait rides distance), in slot 6 —
    slot 0 draws dark and short on the horde's per-body jitter.
  - A SHIELD is shot alone and turned to the lens; a PACK alone and
    UNTURNED, the satchel small because a satchel is small, fitted to one
    bearer stated by the tables and never drawn from a seed
    (`studio.bearer`: a Sentry in the masc body at the average build, in the
    role's first kit), so a re-shoot is the same picture whatever the
    people's tables draw.
  - A BALL is shot at a CRAWL: its stretch rides speed, and at a dead stop
    has no direction. A DROP is its form and its halo.
- **The files**: WebP with alpha — lossy, and safe because WebP keeps alpha
  LOSSLESS, so the silhouette's edge is bit-exact
  ([decision](../decisions/2026-09-18-a-rows-art-is-a-capture.md)).
  `portrait(family, key)` answers a URL or null. Hands have no portrait (the
  shelf draws two palms) and perks none (`perkGlyph` is a footprint).
- **The posters** (`STUDIO.place`): a place's card on Tonight is shot IN
  THE REAL GAME, not the studio's room — the deck shows every place at once
  and only one board can be live. The reference plays a pinned board on
  `?…&play&hold` (held from the first frame, or every run starts a
  different board), a frame is scored every half second, and the best is
  kept through `__zb.photo` with the breach red out and a poster grade
  ([decision](../decisions/2026-09-15-an-art-slot-is-the-live-board.md)).

## People

A survivor is generated, so there is nothing to shoot ahead of time.
`faceOf(who)` (`ui/faces.ts`) answers a plate at once, empty, and asks the
app's painter for the still; the app queues SITTINGS and takes one a frame,
only while a screen covers the board, where the rig is drawn for nobody but
the lens: the rig wears the person (`lookOf`) and the shield they would go
out with and its paint (`Held`: dressed, never drawn, so gear coloured
`'row'` takes their own accent), sits (`PaddleRig.sit`, [the
bearer](render-bearer.md)), and `Hero.still`
takes the frame at the studio's master size (`studio.size`), with the
studio's light and the live hero's lens. The game's buffer has no alpha, so
the rig is drawn twice with the hour's haze taken away, on black and on
white, and the difference is its coverage. Each copy waits for the GPU to
finish, since a copy can race the pass's last draws (a lens left unlit, or
the bare clear); a pass that still comes back as the bare clear is drawn
again, and a sitting that will not come out sits again a few times, then
gives up (`done(null)`): the plate keeps its ground and the key is freed, so
the next ask sits again. The still is kept for the session by who the
person looks like (`sitterKey`) and the shield and paint they sit with, so
two plates of one person are one sitting. A person stands on their jacket (`standOf`).
Every way a person varies is looked at side by side, through this same
path, in [the line-up](../instruments/lineup.md).

## The rules it keeps

- An empty or cropped frame FAILS the run; a poster with no crowd, no ball
  or a mean luma out of band fails it too.
- The writes land under `src/`, which the dev server watches, so they
  reload the page being shot: posters first and in memory, and the sheet
  only after the reload lands ([studio](../instruments/studio.md)).
- Every row has a portrait and every file is a row
  (`test/studio.test.ts`); hands, the perks and people are the exclusions.
- Nothing binary ships without a row in `ASSETS.md`; the portraits are
  regenerated, never copied in.

## See also

- Decisions: [a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md)
  (the shields and packs alone, the perks a glyph) ·
  [the hero faces the lens](../decisions/2026-09-24-the-hero-faces-the-lens.md)
  (and so do the people's portraits) ·
  [a survivor is a person in a role](../decisions/2026-09-25-a-survivor-is-a-person-in-a-role.md)
  (their portrait is rendered for them) · superseded:
  [shields not photographed](../decisions/2026-09-18-shields-not-photographed.md)
- Log: [the studio](../log/2026-09-18-the-studio.md) ·
  [the Tonight deck](../log/2026-09-23-the-tonight-deck.md) ·
  [bare hands, the marks and the packs](../log/2026-09-24-bare-hands-the-marks-and-the-packs.md)
