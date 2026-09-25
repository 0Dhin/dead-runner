---
kind: system
title: The studio and the art
status: current
updated: 2026-09-24
verified: a317f2623a
source:
  - src/studio/studio.ts
  - src/studio/subjects.ts
  - src/studio/page.ts
  - src/ui/art.ts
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
is [the live hero](render-stage-and-camera.md).

## The shape

- **The room** (`createStudio`): the stage with `{ studio: true }` — the
  game's only transparent clear and preserved buffer — a `Sim`, the sprite
  pools and the view. No scenery; one light (`studioSky`, off
  `STUDIO.sky`, the same the live hero borrows); the grounding OFF, since
  it darkens the last half-unit above a road there is none of.
- **One frame per family** (`STUDIO.frame`): `body` for the horde and the
  survivors, `energy` for the balls and the drops, `shield`, `pack`. Never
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
  - A SURVIVOR is POSED in the display pose (`showcase`), the camera
    unmoved: the rig turns to face the lens as the live hero does on the
    Camp, so the portrait that shows until the first live frame is the same
    person at the same angle; shot `bare`, with no pack and no ball, so the
    portrait is the person. The paddle goes back by the rest's standoff,
    because turned he stands that far up the lane from it.
  - A SHIELD is shot alone and turned to the lens; a PACK alone and
    UNTURNED, the satchel small because a satchel is small.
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

## The rules it keeps

- An empty or cropped frame FAILS the run; a poster with no crowd, no ball
  or a mean luma out of band fails it too.
- The writes land under `src/`, which the dev server watches, so they
  reload the page being shot: posters first and in memory, and the sheet
  only after the reload lands ([studio](../instruments/studio.md)).
- Every row has a portrait and every file is a row
  (`test/studio.test.ts`); hands and the perks are the exclusions.
- Nothing binary ships without a row in `ASSETS.md`; the portraits are
  regenerated, never copied in.

## See also

- Decisions: [a row's art is a capture](../decisions/2026-09-18-a-rows-art-is-a-capture.md)
  (the shields and packs alone, the perks a glyph) ·
  [the hero faces the lens](../decisions/2026-09-24-the-hero-faces-the-lens.md)
  (and so do the survivors' portraits) · superseded:
  [shields not photographed](../decisions/2026-09-18-shields-not-photographed.md)
- Log: [the studio](../log/2026-09-18-the-studio.md) ·
  [the Tonight deck](../log/2026-09-23-the-tonight-deck.md) ·
  [bare hands, the marks and the packs](../log/2026-09-24-bare-hands-the-marks-and-the-packs.md)
