/** THE STUDIO (`src/studio/`, `npm run studio`, 2026-09-18) — the camera the
 *  collection's art is shot with, and the one place in the game that makes a
 *  binary. Dev only: nothing under `src/studio/` is imported by the app, so
 *  a build never sees it; what ships is the WebPs it writes under
 *  `src/ui/art/`, recorded in `ASSETS.md`.
 *
 *  Everything here exists to make two shoots THE SAME PICTURE — a row's
 *  portrait has to be able to be re-taken next year and drop into the same
 *  hole. The subjects are `src/studio/subjects.ts`; the light is applied
 *  through the same six calls the scenery makes, so a portrait is the
 *  game's own material and never a second look. */
import type { SceneKind } from './scenes.ts';
import type { Tier } from './night.ts';

/** A studio FRAME: how tall a box the sitter is fitted to, where its pivot
 *  sits in that box, and how far across it the camera aims. One per family,
 *  never per row — scale is information (`docs/systems/studio-and-art.md`). */
export interface StudioFrame {
  h: number;
  floor: number;
  aim: number;
}

/** The four boxes, keyed by the family they frame. */
const FRAMES: Record<string, StudioFrame> = {
  body: { h: 2.54, floor: 0.27, aim: -0.16 },
  energy: { h: 1.73, floor: 0.40, aim: 0 },
  /** SHIELD is the paddle rows alone (2026-09-22): a box wide enough at
   *  the lens's yaw for the widest row the perk stack allows (2.6, held by
   *  `test/paddles.test.ts`) — and for a THICK one, since the yaw turns
   *  depth into width (the Mattress, 2.4 by 0.18, reached 99 % of a 3.2
   *  box) — and the floor set so a 0.8 riot shield sits in the middle of
   *  it and a 1.0 door still clears the top */
  shield: { h: 3.7, floor: 1.25, aim: 0 },
  /** PACK is the pack rows alone (2026-09-24): hung where a braced bearer
   *  carries them, so the box is up at his back — a negative floor, since
   *  the frame's middle sits about an arena unit above the ground (the
   *  rucksack's crossbar measured 1.43 up and its belt under 0.7) — and
   *  sized to the rucksack with its frame and its bedroll, the satchel
   *  small in it because a satchel is small. The aim is past the bearer's
   *  own (his frame's −0.16), since a pack hangs behind his axis and the
   *  yaw carries it across: unnudged it sat at 28 % of the width, at −0.2
   *  the rucksack's crossbar was 2 % off the left edge */
  pack: { h: 1.05, floor: -0.5, aim: -0.27 },
};

/** WHERE A PLACE IS PHOTOGRAPHED (2026-09-23, `npm run studio`): the
 *  campaign's difficulty and level the photographer plays, the seed, and the
 *  window of that board it waits through for its frame. A poster is a
 *  MOMENT, so it is found rather than posed: the reference plays the real
 *  board and the frame with the most in it is kept (`scripts/studio.mjs`
 *  says what "the most" is). Hard, because a poster wants a crowd, and a
 *  level with brutes where the place has one, because a brute is the
 *  silhouette that reads at a card's size. */
export interface PlaceShot {
  tier: Tier;
  node: number;
  seed: number;
  /** seconds into the board: the first frame worth scoring, and the last */
  from: number;
  to: number;
}

const PLACE_SHOTS: Record<SceneKind, PlaceShot> = {
  street: { tier: 'hard', node: 2, seed: 7, from: 8, to: 70 },
  park: { tier: 'hard', node: 2, seed: 7, from: 8, to: 70 },
  // the siege climbs, so the crowd is worth waiting for
  illuminati: { tier: 'easy', node: 0, seed: 7, from: 8, to: 110 },
};

export const STUDIO = {
  /** the master, in px, one per row: a row's 30 px icon and a page's 148 px
   *  hero are the same file, downscaled by CSS. Portrait, because a body is.
   *  It covers the hero to a device pixel ratio of 3.46 — every iPhone is 3
   *  and effectively every Android is under that, and the game's own canvas
   *  is capped at 2 (`render.perf`) while a DOM image is not, which makes
   *  the portrait the sharpest thing on the screen. A 4× phone would
   *  upsample it about 15 %; the answer to that is this number, not a
   *  second file. */
  size: { w: 384, h: 512 },
  /** WEBP, AND LOSSY ON PURPOSE (2026-09-18). Measured against the same
   *  frame as a PNG: 188 kB of PNG for the three bodies became 25 kB at
   *  0.9, for a colour error of 0.0045 RMSE — 0.04 % of pixels off by more
   *  than 1 %, on an image the app then downscales between 2.6× and 12×.
   *  What makes lossy safe here is that WEBP KEEPS ALPHA LOSSLESS at every
   *  quality (measured: alpha RMSE exactly 0), so the silhouette edge — the
   *  thing that would ring on flat cel art — is bit-exact.
   *
   *  Do NOT raise this to 1: the canvas encoder is lossy at every setting,
   *  and 1 spends 50 kB to be *not* lossless, where a real lossless encoder
   *  does it in 25 — and that encoder is a dependency this repo does not
   *  need, because the master of record here is the command, not the file. */
  quality: 0.9,
  /** THE FRAMES, in arena units: the world box a row is shot in, how far
   *  above the frame's bottom edge the floor sits, and what the camera
   *  looks at across it. ONE BOX PER FAMILY, never fitted per row, because
   *  SCALE IS INFORMATION — a brute is a head taller than a walker and its
   *  portrait has to say so; a Lantern throws a wider glow than a Bowling
   *  and so does its picture. Per family and not one for everything
   *  (2026-09-18, when the balls came in): the rule is a row against its
   *  own TABLE, and nobody needs to see that a ball is a tenth of a brute.
   *  The LENS stays shared, which is what makes the pictures a set.
   *
   *  BODY is the horde and the survivors. Both numbers grew by 0.09 when
   *  the survivors joined, by the same amount on purpose: the top stays
   *  exactly where it was above the floor, so the brute's head keeps the
   *  clearance it was tuned for, and all the new room is under the feet —
   *  where a BRACE puts them (the bearer's stance splays and sinks a little
   *  below the road, measured at camera pitch 0, so it is the pose and not
   *  the projection, and the Keeper's landed flush on the bottom edge).
   *
   *  ENERGY is the balls and the drops, sharing a box on purpose: they
   *  share a material and `dropFx.halo` is authored UNDER the balls' ("a
   *  pickup glows, the ball SHINES"), so one box is what lets the two
   *  shelves say it. Its height clears the pierce lance and its width the
   *  widest halo in either table (the Lantern's, 2 × 0.17 × 3.4); the
   *  `floor` puts the pivot between a ball at its own radius and a drop
   *  bobbing at 0.42, because both float and neither has feet, and `aim` is
   *  0 because there are no arms held out to one side.
   *
   *  A box moves for its whole family, so everything in it is re-shot. */
  frame: FRAMES,
  /** THE STUDIO CAMERA: a three-quarter front view — off the subject's own
   *  facing by `yaw`, above the horizon by `pitch`, `dist` back (degrees,
   *  arena units). The fov is SOLVED from the frame and the distance, the
   *  way the game's eye is solved from its convergence; at this pitch the
   *  frame foreshortens by under 3 %, which is inside the margin. The
   *  game's own camera looks 48° down the lane and would photograph the
   *  back of a body's head.
   *
   *  (The frame's `aim` is what the camera looks AT, across the frame from
   *  the sitter's own axis in arena units — and the bodies' is not 0
   *  because the undead carriage holds the arms out FRONT, and under a
   *  three-quarter camera "out front" is off to one side of the frame.
   *  Measured, not reasoned: the silhouette sat at 41 % of the width before
   *  it was nudged, and `npm run studio` reports the box of every shot,
   *  which is the number to read if it ever needs moving again.) */
  camera: { yaw: 34, pitch: 13, dist: 7.5 },
  /** WHICH BODY SLOT the subject stands in, and it is not 0. Every block
   *  takes its own `tone`, `warm` and `jitter` off its slot id so that a
   *  crowd is not clones (`render/puppet.ts`) — slot 0 draws 8 % dark and
   *  7 % short, which on an icon reads as a dimmer, smaller body than the
   *  row. 6 is the slot whose own tone and jitter both land within half a
   *  percent of 1 over the whole pool: the row as authored, rather than one
   *  body's variation on it. */
  slot: 6,
  /** THE WALK-IN. A body is photographed MID-STRIDE, and the gait rides
   *  DISTANCE and not time (`render/puppet.ts`), so the shutter waits while
   *  the subject walks at its own pace: `frames` frames of `dt`, fixed, so
   *  the pose comes out the same twice and a slow brute lands in a slow
   *  body's stride. It arrives ON the mark — the walk starts that far
   *  up-lane of it. */
  walk: { frames: 150, dt: 1 / 60 },
  /** …and THE SETTLE, for a sitter that is posed rather than walked (the
   *  survivors). The bearer's lean is sprung and both arms are SOLVED onto
   *  the shield's handles every frame (`solveArm`), so a rig dropped on its
   *  mark takes a moment to arrive at its brace; the breath and the idle
   *  sway ride the same clock, which `PaddleRig.reset` zeroes so the pose is
   *  the same picture twice. Frames of `walk.dt`, like the walk-in. */
  settle: 40,
  /** THE CRAWL a ball is photographed at, in units/s, and the "almost" is
   *  load-bearing. Its stretch and its roll both ride speed
   *  (`render/ball.ts`), so a portrait wants it still — but at a dead stop
   *  the stretch has no direction to be aimed along and the matrix is built
   *  from a zero vector. This leaves `long` at 1.000 and the roll at
   *  nothing, and gives the frame a direction to use. */
  crawl: 0.01,
  /** how far to the camera's side the thing a head is watching stands, in
   *  arena units off the subject: the head turns toward the lens instead of
   *  staring past it (`lookPose`, clamped at 0.85 rad). Lit eyes are the
   *  tell that a body is running, so a portrait owes them to the lens — and
   *  aiming them here is what turned up the horde's inverted head-watch
   *  (`render/puppet.ts`, 2026-09-18), which had every face turning the
   *  wrong way. */
  gaze: 3.4,
  /** THE LIGHT, authored the way an hour is (`sky.frames`) and applied
   *  through the scenery's own calls. It is NOT an hour off that table: the
   *  street's night is sodium pools a studio has none of, and a card is not
   *  a street. What a portrait owes is the ROW — so the key is near-white
   *  and high enough to keep a face out of its own shadow, the fill carries
   *  the shade side on a dark card, and `bodies` leaves the horde's colours
   *  at their authored value instead of tinting them into an hour. */
  sky: {
    key: { color: 0xfff3e0, intensity: 4.2, elevation: 44, azimuth: 214 },
    fill: { sky: 0x93a6c8, ground: 0x2a2724, intensity: 1.7 },
    shade: 0.44,
    /** the shade's hue, as `SkyDef.shadow` is: warm key, cool shadow */
    shadow: 0x2a3348,
    bodies: { tint: 0xfff4e6, gain: 1 },
    shadowStrength: 0.7, shadowSoft: 0.045,
  },
  /** A PLACE'S POSTER (2026-09-23): the picture on its card on Tonight.
   *  The rule that a place is the LIVE board holds while it is on screen,
   *  and only one board can be; a card for a place that is not the one
   *  dressed is a row, and a row's art is a capture. So the place is shot
   *  in the real game — the dresser, the sky, the fire, the void — on the
   *  board `shots` names, by a photographer that plays it and keeps the
   *  frame with the most in it.
   *
   *  ONE LENS FOR EVERY PLACE, for the reason the sitters share one: the
   *  three cards are a set, side by side on one shelf. It stands behind
   *  and above the bearer, lower and nearer than the game's own camera —
   *  the game's eye has to fit the whole lane on a phone, and a poster
   *  wants the crowd big — and it leans `track` of the way toward the
   *  bearer so he is never cut by the edge. In sim units: x across, y up
   *  the lane, and a height.
   *
   *  `exposure` is a POSTER GRADE on the tone map, the shot's alone: a
   *  night street at the game's exposure is a mid-dark blue that reads at
   *  a phone's full width and goes to mud at a card's, and nothing in play
   *  ever sees it. The breach line's red is out of the picture as well
   *  (`__zb.photo`): a poster is the place, not the threat.
   *
   *  The master is 3 : 4 at 900 × 1200, which covers the tallest card
   *  (374 × 500 CSS px on a 430 phone) at a pixel ratio of 2.4 and every
   *  other card at more; a squatter card crops it (`.k-poster__art`). */
  place: {
    size: { w: 900, h: 1200 },
    quality: 0.86,
    lens: { eye: [4.5, -7, 8] as [number, number, number], at: [4.5, 7, 0.5] as [number, number, number], fov: 44, track: 0.5 },
    exposure: 1.35,
    /** how often the photographer looks, in seconds of the board */
    every: 0.5,
    shots: PLACE_SHOTS,
  },
};
