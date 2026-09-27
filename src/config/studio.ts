/** The studio (`src/studio/`, `npm run studio`): the camera the collection's
 *  art is shot with. Dev only — the app never imports `src/studio/`; what
 *  ships is the WebPs it writes under `src/ui/art/` (rows in `ASSETS.md`).
 *  Everything here exists so two shoots make the same picture. See
 *  docs/systems/studio-and-art.md. */
import type { SceneKind } from './scenes.ts';
import type { Tier } from './night.ts';

/** A studio frame: the box height the sitter is fitted to, where its pivot
 *  sits in that box, and how far across it the camera aims. One per family,
 *  never per row — scale is information. */
/** the families a frame is drawn for */
export type StudioFamily = 'body' | 'energy' | 'shield' | 'pack';

export interface StudioFrame {
  h: number;
  floor: number;
  aim: number;
}

/** The boxes, keyed by the family they frame. A box moves for its whole
 *  family, so everything in it is re-shot. */
const FRAMES: Record<StudioFamily, StudioFrame> = {
  /** the horde, and a person's portrait (`render/hero.ts`); the room under
   *  the feet is for a brace */
  body: { h: 2.54, floor: 0.27, aim: -0.16 },
  /** the balls and the drops, one box so a drop's smaller halo reads as smaller */
  energy: { h: 1.73, floor: 0.40, aim: 0 },
  /** the shields: wide enough at the lens's yaw for the widest perk-stacked
   *  row (2.6) and for a thick one, since the yaw turns depth into width */
  shield: { h: 3.7, floor: 1.25, aim: 0 },
  /** the packs, hung where a braced bearer carries them — so the floor is
   *  negative, and the aim is past his own because a pack hangs behind him */
  pack: { h: 1.05, floor: -0.5, aim: -0.27 },
};

/** Where a place's poster is shot: the difficulty and level the
 *  photographer plays, the seed, and the window it scores frames in. The
 *  reference plays the real board and the fullest frame is kept
 *  (`scripts/studio.mjs`). */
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
  carpark: { tier: 'hard', node: 2, seed: 7, from: 8, to: 70 },
};

export const STUDIO = {
  /** the master in px; a 30 px icon and a 148 px hero are the same file,
   *  downscaled by CSS (covers a pixel ratio of 3.46) */
  size: { w: 384, h: 512 },
  /** WebP quality. Lossy is safe because WebP keeps alpha lossless, so the
   *  silhouette edge is exact. Never 1: the canvas encoder is lossy at every
   *  setting and 1 only doubles the file. */
  quality: 0.9,
  /** the frames, in arena units (above) */
  frame: FRAMES,
  /** a three-quarter front view: `yaw` off the subject's facing and `pitch`
   *  above the horizon in degrees, `dist` back in arena units. The fov is
   *  solved from the frame. `npm run studio` reports each shot's box. */
  camera: { yaw: 34, pitch: 13, dist: 7.5 },
  /** the body slot a subject stands in: each slot varies tone and size, and
   *  6 is the one that lands on the row as authored (slot 0 is dark and short) */
  slot: 6,
  /** a body is shot mid-stride; the gait rides distance, so it walks
   *  `frames` fixed steps of `dt` and arrives on the mark */
  walk: { frames: 150, dt: 1 / 60 },
  /** frames of `walk.dt` a posed sitter (a ball, a drop, a shield, a pack)
   *  gets to settle before the shutter */
  settle: 40,
  /** the bearer a pack is shot on: a Sentry in the masc body at the average
   *  build, this tall and this wide (`Look.build`) */
  bearer: { height: 1.735, girth: 1.03 },
  /** the speed a ball is shot at, units/s — not 0, because the stretch
   *  needs a direction and a zero vector has none */
  crawl: 0.01,
  /** how far to the camera's side the thing a head watches stands, in arena
   *  units, so the eyes turn to the lens */
  gaze: 3.4,
  /** the light, in the shape of an hour (`sky.frames`) but not one of them:
   *  a near-white high key, a fill for the shade side, and the horde's
   *  colours untinted */
  sky: {
    key: { color: 0xfff3e0, intensity: 4.2, elevation: 44, azimuth: 214 },
    fill: { sky: 0x93a6c8, ground: 0x2a2724, intensity: 1.7 },
    shade: 0.44,
    /** the shade's hue, as `SkyDef.shadow` is: warm key, cool shadow */
    shadow: 0x2a3348,
    bodies: { tint: 0xfff4e6, gain: 1 },
    shadowStrength: 0.7, shadowSoft: 0.045,
  },
  /** A place's poster, the picture on its card on Tonight, shot in the real
   *  game on the board `shots` names. One lens for every place (the cards
   *  are a set): behind and above the bearer, lower and nearer than play's
   *  camera, leaning `track` of the way toward him; sim units (x across,
   *  y up the lane, height). `exposure` is a poster grade on the tone map,
   *  the shot's alone. 900 × 1200 covers the tallest card at a ratio of 2.4. */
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
