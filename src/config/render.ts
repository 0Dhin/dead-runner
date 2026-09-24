import type { PackKind } from './stash.ts';
import { CORRIDOR, DEG } from './units.ts';

/** THE PACK ON THE BEARER (2026-09-24, `CONFIG.stash.packs`): what the
 *  stash rides in, drawn on his back by the rig (`render/paddle.ts`) as a
 *  kit of boxes hung on bones — the survivors' gear rule on an object
 *  every survivor wears — one build a tier, so the tier is READ off the
 *  bearer: a messenger bag behind one hip, the school bag square on the
 *  back, a frame pack standing up past the shoulders with a bedroll under
 *  it. The blast canisters ride the pack's own outward face (`canister`),
 *  at a pitch the pack's width allows. Offsets and sizes in the bone's
 *  frame at scale 1 (the bone table's units: +Y up the bone, +Z the back,
 *  +X the bearer's right); a box may turn (`rot`, radians), and may hang
 *  on a bone of its own (`bone`) — the straps run over the shoulders and
 *  a hip belt round the waist, which no one bone holds.
 *
 *  BUILT FOR THIS CAMERA (the second pass, the same day): it looks DOWN on
 *  the bearer's back, so what a pack is read by is its top and its outward
 *  face — a flap, a lid, a roll top, the straps crossing the shoulder tops,
 *  a bedroll's length — and never its front. THE BACK IS THE PACK'S: a
 *  survivor row keeps its identity off it (`config/survivors.ts`), so
 *  nothing here has to dodge a number or a band. The packs are
 *  PHOTOGRAPHED (`npm run studio`, `studio.frame.pack`) alone, from the
 *  same lens that takes a survivor's back. */
export interface PackBox {
  offset: [number, number, number];
  size: [number, number, number];
  /** the pack's cloth (the default), its darker trim, or a paint of its own */
  color?: 'trim' | number;
  bevel?: number;
  taper?: [number, number];
  rot?: [number, number, number];
  /** a bone of its own, over the build's (`render/body.ts` names) */
  bone?: string;
}
export interface PackBuild {
  /** the bone the pack hangs on: every box without one of its own */
  bone: string;
  boxes: PackBox[];
  /** the blast canisters: where the row of them is centred, and their pitch
   *  (in the build's bone's frame) */
  canister: { at: [number, number, number]; pitch: number };
}
/** the metal on a pack: a buckle's brass, a frame's alloy, a zip's pull */
const BRASS = 0x8a7a4a;
const ALLOY = 0x8e9298;
const ZIP = 0x9a9a92;
/** the bedroll's olive: the Sentry's, which rode his own pack until the
 *  pack was the rig's, and rides the rucksack now */
const BEDROLL = 0x4a4636;
const PACKS: Record<PackKind, PackBuild> = {
  // A MESSENGER BAG behind the right hip: a body wider at the mouth than
  // the foot, the flap over its top third with two brass buckles on its
  // face, a pocket under the flap, a bottle pocket on its outer end — and
  // the wide strap crossing the back to the LEFT shoulder, in two pieces
  // because the waist and the chest are two bones and one bar across both
  // would clip as the chest breathes
  satchel: {
    bone: 'belly',
    boxes: [
      { offset: [0.1, 0.07, 0.165], size: [0.22, 0.16, 0.09], taper: [-0.1, -0.15], bevel: 0.02 },
      { offset: [0.1, 0.115, 0.17], size: [0.235, 0.085, 0.11], color: 'trim', bevel: 0.012 },
      { offset: [0.05, 0.08, 0.226], size: [0.03, 0.05, 0.01], color: BRASS, bevel: 0.003 },
      { offset: [0.15, 0.08, 0.226], size: [0.03, 0.05, 0.01], color: BRASS, bevel: 0.003 },
      { offset: [0.1, 0.03, 0.213], size: [0.15, 0.065, 0.012], color: 'trim', bevel: 0.006 },
      { offset: [0.215, 0.05, 0.165], size: [0.025, 0.1, 0.06], color: 'trim', bevel: 0.008 },
      // the strap: up from the bag's mouth to the waist's top, then on the
      // chest to the left shoulder's inner edge, where the shoulder cap
      // takes it over
      { offset: [0.06, 0.18, 0.135], size: [0.07, 0.17, 0.016], color: 'trim', rot: [0, 0, 0.82], bevel: 0.005 },
      { bone: 'chest', offset: [-0.1, 0.15, 0.15], size: [0.07, 0.31, 0.016], color: 'trim', rot: [0, 0, 0.78], bevel: 0.005 },
    ],
    canister: { at: [0.1, 0.1, 0.235], pitch: 0.055 },
  },
  // THE SCHOOL BAG, square on the back: a soft bevelled body, the zipped
  // lid across its top, a grab handle standing off it, a front pocket on
  // the outward face with its zip, and TWO SHOULDER STRAPS running over
  // the shoulder tops — on the chest, inside the shoulder caps, where a
  // strap sits on a person and where this camera sees it
  backpack: {
    bone: 'chest',
    boxes: [
      { offset: [0, 0.11, 0.185], size: [0.32, 0.26, 0.13], taper: [-0.06, -0.04], bevel: 0.03 },
      { offset: [0, 0.25, 0.18], size: [0.3, 0.05, 0.13], color: 'trim', bevel: 0.02 },
      { offset: [0, 0.29, 0.18], size: [0.1, 0.02, 0.03], color: 'trim', bevel: 0.008 },
      { offset: [0, 0.06, 0.255], size: [0.24, 0.13, 0.03], color: 'trim', bevel: 0.015 },
      { offset: [0, 0.128, 0.272], size: [0.22, 0.01, 0.006], color: ZIP, bevel: 0.002 },
      // each strap in two: flat over the shoulder top, then down the front
      // of the chest — one flat bar stuck out like a plank once the body
      // was off (the portrait), and a bar cannot bend
      { offset: [-0.11, 0.275, 0.06], size: [0.075, 0.03, 0.14], color: 'trim', bevel: 0.01 },
      { offset: [0.11, 0.275, 0.06], size: [0.075, 0.03, 0.14], color: 'trim', bevel: 0.01 },
      { offset: [-0.11, 0.2, -0.12], size: [0.075, 0.22, 0.025], color: 'trim', rot: [0.69, 0, 0], bevel: 0.008 },
      { offset: [0.11, 0.2, -0.12], size: [0.075, 0.22, 0.025], color: 'trim', rot: [0.69, 0, 0], bevel: 0.008 },
    ],
    canister: { at: [0, 0.19, 0.26], pitch: 0.09 },
  },
  // THE FRAME PACK: a tall sack narrowing to its foot, a roll top under a
  // lid, two alloy rails up its sides joined by a bar over the top (the
  // frame this camera reads a frame pack by), a bottle pocket low on each
  // side inside the rails, two lid straps down the outward face, THE
  // BEDROLL strapped under it, the shoulder straps over the shoulder tops
  // and a hip belt round the waist
  rucksack: {
    bone: 'chest',
    boxes: [
      { offset: [0, 0.16, 0.2], size: [0.34, 0.44, 0.17], taper: [-0.06, -0.05], bevel: 0.03 },
      { offset: [0, 0.4, 0.195], size: [0.32, 0.07, 0.16], color: 'trim', bevel: 0.035 },
      { offset: [0, 0.445, 0.215], size: [0.34, 0.04, 0.15], bevel: 0.02 },
      { offset: [-0.23, 0.2, 0.2], size: [0.025, 0.57, 0.025], color: ALLOY, bevel: 0.006 },
      { offset: [0.23, 0.2, 0.2], size: [0.025, 0.57, 0.025], color: ALLOY, bevel: 0.006 },
      { offset: [0, 0.475, 0.2], size: [0.48, 0.022, 0.022], color: ALLOY, bevel: 0.006 },
      { offset: [-0.19, 0.06, 0.19], size: [0.05, 0.2, 0.12], color: 'trim', bevel: 0.012 },
      { offset: [0.19, 0.06, 0.19], size: [0.05, 0.2, 0.12], color: 'trim', bevel: 0.012 },
      { offset: [-0.1, 0.33, 0.29], size: [0.035, 0.14, 0.012], color: 'trim', bevel: 0.004 },
      { offset: [0.1, 0.33, 0.29], size: [0.035, 0.14, 0.012], color: 'trim', bevel: 0.004 },
      { offset: [0, -0.11, 0.2], size: [0.4, 0.09, 0.11], color: BEDROLL, bevel: 0.04 },
      { offset: [-0.11, -0.11, 0.2], size: [0.03, 0.1, 0.12], color: 'trim', bevel: 0.004 },
      { offset: [0.11, -0.11, 0.2], size: [0.03, 0.1, 0.12], color: 'trim', bevel: 0.004 },
      // the shoulder straps, the school bag's (above)
      { offset: [-0.11, 0.275, 0.06], size: [0.075, 0.03, 0.14], color: 'trim', bevel: 0.01 },
      { offset: [0.11, 0.275, 0.06], size: [0.075, 0.03, 0.14], color: 'trim', bevel: 0.01 },
      { offset: [-0.11, 0.2, -0.12], size: [0.075, 0.22, 0.025], color: 'trim', rot: [0.69, 0, 0], bevel: 0.008 },
      { offset: [0.11, 0.2, -0.12], size: [0.075, 0.22, 0.025], color: 'trim', rot: [0.69, 0, 0], bevel: 0.008 },
      // the hip belt: a padded wing at each hip and the strip behind, on
      // the waist's bone — a box round the whole waist was a slab from
      // above, and a slab hanging under the bedroll once the body was off
      { bone: 'belly', offset: [-0.175, 0.05, 0.02], size: [0.03, 0.07, 0.2], color: 'trim', bevel: 0.012 },
      { bone: 'belly', offset: [0.175, 0.05, 0.02], size: [0.03, 0.07, 0.2], color: 'trim', bevel: 0.012 },
      { bone: 'belly', offset: [0, 0.05, 0.115], size: [0.34, 0.045, 0.02], color: 'trim', bevel: 0.008 },
    ],
    canister: { at: [0, 0.1, 0.29], pitch: 0.09 },
  },
};

/** the solids `render/sacred.ts` can draw (`render.beyond.solids`) */
export type SolidKind = 'tetra' | 'cube' | 'octa' | 'dodeca' | 'icosa' | 'merkaba';

/** Fixed pool sizes. They are here rather than in sim.ts because the
 *  RENDERER has to agree with them exactly: a body's instance block is its
 *  sim slot, so a renderer sized from a different number silently draws one
 *  body's bones into another's block. They were three separate 32s and two
 *  separate 8s until 2026-09-13. Nothing here is a per-board tuning knob;
 *  these are the sizes every array is allocated at, once, at construction. */
export const POOLS = {
  /** live zombies — no encounter may have more than this on the board at
   *  once. 32 until the Park (2026-09-18), 96 since the same evening:
   *  open ground brings the horde as a crowd, and a crowd is bodies on
   *  the board. The puppet mesh is sized from this — 96 live and 96 dead
   *  is 192 bodies of 31 boxes in the same two draw calls, and the shadow
   *  pass carries them too (from plain boxes, `Puppets`' casters). Posing them is CPU: the dev readout's render
   *  time on a phone is the test. */
  zombies: 96,
  drops: 8,
  /** frozen bodies kept on the floor: as many as can be alive, so a board
   *  that fills the live pool still has somewhere to lay every kill down */
  corpses: 96,
  /** THE SET. Boxes under the cel material, boxes that glow, soft ground
   *  decals, additive light pools, drifting scraps, and real lamps.
   *  Allocated once; a scene swap rewrites and never grows them. The
   *  dresser refuses a scene that would not fit rather than drawing part
   *  of one. */
  /** 1700 until the park's trees grew (2026-09-18): a grown oak is 26
   *  boxes to the hand-placed 17, a bare tree 26 to 14, and the bushes
   *  and the tuft clumps are new, so a park board stands ~1560. A pool
   *  is CAPACITY, not cost — the mesh draws `count` instances, and the
   *  buffers behind 2000 are a few hundred kilobytes — and the tests
   *  hold every board under 90 % of it so the next place has room. 2200
   *  since the leaves got finer (a crown is its grain, and an oak went
   *  26 boxes → 36); a park board stood ~1400 of it once a crown was its
   *  own FOOTPRINT and the right lawn an avenue, not a wall. 3000 since
   *  the park's flanks went to 22 wide (2026-09-20): the outer lawns
   *  carry a second rank of oaks, loose trees and bushes, and a hedge
   *  with the wood behind it on each side, and a park board stands
   *  2075–2275 (measured over twelve seeds, the playground roundabout and
   *  the kiosk since removed), which the 90 % rule below holds under
   *  2700. The street stands ~1100 and did not move. */
  props: 3000,
  /** …and the ROUND things (`PropBox.round`), which are a cylinder
   *  geometry and so a mesh and a draw of their own. A bandstand is 15 of
   *  them (two plinth discs, three roof tiers, a two-piece finial, eight
   *  turned columns) and a fountain 9, so the park stands 24 and the
   *  street none. Counted 2026-09-20: it was written down as 12 + 9 + the
   *  roundabout's 2 and had drifted as the bandstand grew. */
  round: 96,
  lit: 220,
  decals: 220,
  practicals: 32,
  litter: 26,
  mist: 14,
  /** real lamps a scene may grant. A caster slot, not a GPU light: since
   *  2026-09-14 a lamp is baked and summed — and since 2026-09-22 there is
   *  no GPU point light in the scene at all (`render.breachLight`). */
  lights: 8,
};

export const RENDER = {
  /** MOBILE. Two levers a phone feels and a picture does not — the game is
   *  cheap where phones are strong (36 draw calls, 80 k triangles, all of
   *  it instanced, lamps as attributes, the lightmap baked) and what costs
   *  on a phone is FILL and REFRESH. `npm run dev` on the LAN and the dev
   *  readout (`f`) is the test; nothing here can measure a battery. */
  perf: {
    /** frames RENDERED per second, at most. The loop runs at the display's
     *  rate, and every ProMotion iPhone and most Androids run 120 Hz —
     *  twice the GPU work and heat for a picture nobody can tell apart.
     *  The sim is fixed-step and does not care. The loop draws every Nth
     *  frame, N the display's rate over this FLOORED (`app/pace.ts`), so a
     *  90 Hz screen keeps its 90 rather than juddering at 45 and nothing
     *  ever lands under the cap: 60 → 60, 120 → 60, 144 → 72. */
    fps: 60,
    /** …and UNDER A SCREEN, at most this (2026-09-23, the performance
     *  pass). Tonight, the Collection, the tabs, the map and the pause sheet
     *  all lay a 0.82 scrim over a street that does not tick, and it was
     *  drawn at the full 60 all the same: measured, 2.4–3.2 ms of GPU a
     *  frame under Tonight, as much as a hard board in play, and 16 % of a
     *  throttled main thread — for lamps flickering and steam behind a page.
     *  Thirty is half of it, and nothing that moves under a scrim is quick. */
    menuFps: 30,
    /** …and under a screen the key's SHADOW MAP is not redrawn every frame
     *  (`Stage.shadowsLive`): only while the camera moves (the menu dolly),
     *  when a board is dressed behind the page, and once every this many
     *  seconds for what drifts slowly — the clock's key, a tarp on the wind.
     *  The shadow pass was 43 % of a busy frame's GPU. */
    menuShadowEvery: 1,
    /** THE QUALITY TIER, by the screen: a phone is a screen whose shorter
     *  CSS side is under this; everything else is `wide`. `?quality=`
     *  overrides. Decided at boot. */
    phoneUnder: 500,
    tiers: {
      /** the key's shadow map, square, texels a side — 2048 is 4 M depth
       *  texels a frame, which is bandwidth a phone feels, and over the
       *  box FITTED to the view (`keyShadow.fit`) it is 1.9–2.3 cm a texel
       *  on a desktop; 1024 on a phone is 2.4–3.7 cm (it was 5.5 over the
       *  fixed box before 2026-09-22). And the device pixel ratio the
       *  canvas is capped at: 2 on both — a 3× phone renders at two-thirds
       *  of native and the HUD is DOM, so it stays crisp. Under that cap
       *  the ratio FOLLOWS THE FRAMES (`adapt`). */
      phone: { shadow: 1024, pixelRatio: 2 },
      wide: { shadow: 2048, pixelRatio: 2 },
    },
    /** THE PIXEL RATIO FOLLOWS THE FRAMES (`app/governor.ts`, 2026-09-23).
     *  Fill is what a phone feels, and the ratio is the one lever that
     *  moves all of it — measured on a frozen busy street, 1.5 in place of
     *  2 is a third off the GPU's frame and 1 is half. But a phone that
     *  holds the cap at 2 should be drawn at 2, so the ratio is stepped
     *  DOWN only while frames are being missed IN PLAY and missed by the
     *  GPU (a frame whose own work is most of its budget is the CPU's, and
     *  fewer pixels cannot help it), and back UP after a stretch of clean
     *  frames, waiting twice as long each time a step up is undone. Only
     *  under the `auto` quality: a pinned tier or `?quality=` pins this.
     *  A phone in Low Power Mode, whose browser hands the page 30 frames a
     *  second, reads as missing half of them and is drawn at the floor —
     *  which is what that mode is asking for. */
    adapt: {
      /** the ratios it steps between, the tier's cap first */
      steps: [2, 1.75, 1.5],
      /** frames drawn a second, as a share of `fps`, under which frames are
       *  being missed; and at or over which they are clean */
      low: 0.9,
      high: 0.97,
      /** seconds the rate is smoothed over */
      window: 1,
      /** seconds of missed frames before a step down */
      settle: 2,
      /** seconds of clean frames before a step up; doubled, to `holdMax`,
       *  each time a step up is undone within it */
      hold: 8,
      holdMax: 64,
      /** a frame whose own work is over this share of the cap's frame is
       *  the CPU's to miss */
      work: 0.75,
      /** seconds of play not judged after a screen, a pause or a boot —
       *  the first frames back carry the gap and the first uploads */
      quiet: 0.5,
    },
  },
  /** THE CAMERA: a pitch by aspect, a convergence, a follow and one move
   *  (`render/camera.ts` is the maths, `stage.ts` builds three's camera
   *  from it). It looks straight up the lane — never a yaw, never a roll —
   *  so the paddle stays a horizontal line on screen and a drag maps to it
   *  with no maths.
   *
   *  It was a fixed ORTHOGRAPHIC camera pitched 34° from straight-down
   *  until 2026-09-16, and from up there the bearer was a helmet, two
   *  shoulder pads and a pair of boots under a bar: every pose the rig
   *  has — the side-step, the sprung lean, both arms solved onto the
   *  handles, the absorb, the bash, the glance back — lives in the trunk
   *  and the arms, and the trunk and the arms were under the helmet. The
   *  lane also ran parallel to the top of the frame, so the street the
   *  dresser builds 4.6 units back either side was invisible on a phone.
   *
   *  THE FIT (`camera.ts`, `solveEye`): the bottom of the screen is
   *  PINNED `marginBottom` below the arena's near edge, so the paddle
   *  sits the same distance above the thumb's edge on every phone; the
   *  depth to the PADDLE'S ROW is the convergence's (`farScale`); and
   *  then either the far point sits on the top edge (a wide window: the
   *  field is solved for it) or the lane plus `margin` spans the width at
   *  the paddle's row (every phone: the far end and the sky are whatever
   *  the pitch leaves). Nothing about a camera can make the bearer
   *  BIGGER: he stands on the row that has to fit the width, so his
   *  scale is pinned at (screen width ÷ lane) in any camera. What
   *  lowering it buys is his projected height (h·sin(pitch): 0.56h at
   *  34°, 0.8h at 53°) and WHICH SIDE of him is seen. */
  camera: {
    /** PITCH from straight-down (0 is top-down, 90 is along the road) —
     *  A TABLE BY ASPECT, blended between `between[0]` (a 20:9 phone) and
     *  `between[1]` (a desktop window). The phone is steeper because a
     *  tall screen hands the frame to the sky as the camera comes down:
     *  measured on a 393 × 852 phone, the ball's ceiling sits 22 % from
     *  the top at 34°, 31 % at 42°, 39 % at 50° — play is 71, 62 and
     *  55 % of the screen — while a wide window is height-bound and
     *  shows no sky at any of them. 42° on the phone keeps the bearer a
     *  third taller than the old camera and seen from behind; 50° on the
     *  desktop is the picture as it was chosen. */
    pitch: { phone: 42 * DEG, wide: 50 * DEG, between: [393 / 852, 1.6] },
    /** THE CONVERGENCE, as what you see: the SILL row's on-screen scale
     *  against the PADDLE row's. It fixes the depth to the paddle row
     *  (a row Δ further up the lane sits Δ·sin(pitch) deeper), and the
     *  field of view follows from the fit. A ratio rather than an angle
     *  because the picture is the ratio: one 28° field converged the
     *  street to 0.58 on a phone and 0.74 on a desktop, whose
     *  height-bound fit stood the eye twice as far back, and the phone
     *  read as "too tilted". 1 is the old orthographic picture (parallel
     *  kerbs, a flat street, the ball the same size everywhere); low is
     *  over the shoulder with the far end — where the ball ricochets —
     *  small. A straight world line is a straight screen line at any
     *  value, so the aim stays honest; what a low value costs is SIGHT at
     *  the far end, and sight is the guardrail. */
    farScale: 0.74,
    /** THE FOLLOW: the camera slides across with the paddle, at a
     *  fraction of its travel, lerped tight. Pan only — the paddle is a
     *  horizontal line whatever the camera does. `gain` is how much of
     *  the paddle's x the camera takes (the fit does NOT reserve it: at
     *  the paddle's extremes the far kerb's edge slides up to `gain·W/2`
     *  off the frame at the paddle's row, and reserving it cost 6 % of
     *  the ball, 2026-09-16), and `rate` is the lerp: tight, not
     *  heavy, because the drag maps thumb-delta to paddle-delta and a
     *  camera that lags has the world catching up under the paddle after
     *  the thumb has stopped, which reads as drift. Kept small because
     *  the drag tops out at 40 u/s: at 0.15 a flick moves the picture
     *  at 6 u/s, and much more is a shake. */
    follow: { gain: 0.15, rate: 12 },
    /** THE PUNCH-IN: the one camera move the game makes, on the 900 ms
     *  between a board's end and its result screen — the eye dollies
     *  toward the bearer along the line it already sees him down, so he
     *  stays on his pixel and grows while he stands the shield up (or
     *  goes down under the overrun). A pure translation, no rotation,
     *  and never during a rally: a zoom under the thumb changes the
     *  units a drag maps through. `in` is how far along that line it
     *  goes; `rate` the lerp that eases it back out once a screen has
     *  covered the board. */
    punch: { in: 0.4, rate: 5 },
    /** THE MENU DOLLY (2026-09-17): under Tonight the camera slides
     *  `slide` units down-lane — a pure translation, never a turn — so
     *  what shows through the page is the mid-lane's lamps and wrecks
     *  rather than the fogged corridor. (It was sized for the hero card
     *  that was a WINDOW onto the board; since the deck, 2026-09-23, the
     *  street is the ground under the page's scrim, board-wide, and the
     *  lamps are what reads through it.) It
     *  eases in at `in` (1/s) while Tonight is up and home at `out` once
     *  play starts, quick enough that the thumb's mapping is settled
     *  before a serve matters. The punch-in stays the one camera move IN
     *  PLAY; a menu is not a rally.
     *
     *  RE-MEASURED AGAINST THE 70 % CARD AND UNMOVED (2026-09-20). The card
     *  grew from 300 px to most of the screen, so the hole is bigger and the
     *  obvious guess is that it wants more slide. It wants none: the slide
     *  pulls the eye BACK over the near end, and the far end of what it can
     *  usefully show is the checkpoint on the apron — past that the set
     *  simply stops. Swept at 0 · 3 · 5 · 7 · 10 · 14 · 20 against the new
     *  card: 0 puts the murk's own edge across the top third as a flat band
     *  (the fault this dolly exists to fix); 5 to 10 fill the card with lane,
     *  lamps and facades; 14 brings the sandbag line to the foot; and 20 —
     *  which shipped for an afternoon — draws the END OF THE SET as a hard
     *  horizontal edge mid-card with nothing under it. Seven is the middle
     *  of the good band and is where it already was. */
    menu: { slide: 7, in: 1.2, out: 5 },
  },
  /** THE BOARD DISSOLVES INTO THE NEXT ONE under Tonight (2026-09-23,
   *  `render/dissolve.ts`): a card coming to rest re-dresses the board
   *  behind the page, and the picture as it stood fades off the new one
   *  over `seconds` rather than cutting to it. Half a second is a place
   *  changing under a page you are reading; much longer and the dock has
   *  said the new place while the street still shows the old one. */
  dissolve: { seconds: 0.5 },
  /** HOW FAR THE BOARD'S CHROME FLOATS CLEAR OF THE DEAD, along the ray
   *  from the thing to the eye (`render/lift.ts`).
   *
   *  The ball is a 0.17 sphere sitting ON the road, so it spans y 0–0.34. A
   *  settled corpse rests on the road too (`groundLift` puts nothing under
   *  the floor) and crests higher than that every single time. So a ball
   *  that passes over a corpse in the SIM, where it collides only with
   *  live hitboxes, went straight through it in the PICTURE, with the
   *  depth buffer quite correctly drawing the body in front. Nothing was
   *  misordered; the ball was never in the air.
   *
   *  A step ALONG THE RAY TO THE EYE is pure depth: the ball stays on the
   *  same ray, so it draws on the same pixel it did, and the player still
   *  aims at the truth. Which leaves two demands, and BOTH ARE MEASURED
   *  (`npm run lift`: every settled corpse and every live body on the
   *  three calibration boards at two seeds, the body mesh's own instance
   *  matrices cast against from the live camera on the phone, 441 corpses
   *  and 710 bodies on 2026-09-16 at the phone's 42°, on the 24 lane; and
   *  again after the character pass reshaped every kind, 2026-09-23: 564
   *  corpses and 842 bodies, the numbers in brackets):
   *
   *  · A corpse demands up to 1.12 (1.14) before a ball on the road behind
   *    it draws in front (a brute's; a walker's 0.78 (0.89), a runner's
   *    0.55 (0.61)) — the
   *    ray from the ball has to get past the corpse's whole LENGTH now,
   *    not only its crest, because it leaves the road at 48° rather than
   *    the old camera's 56°.
   *  · A live body at contact range ALLOWS only 0.12 (0.063: the runner's
   *    trunk is thinner in its plan; a walker's 0.45 (0.40), a brute's 0.52
   *    (0.53) — and a FLOOR, since the character pass: the tool casts
   *    against each bone's whole unit box, and a shaped box, tapered and
   *    bevelled, is inside it, so the real trunk lets the ball nearer than
   *    it reports. `near` stays 0.08: at 0.05 the Rift at noon read 0.92
   *    behind a body and failed the ball test it passes at 0.08) before the
   *    ball starts showing through it, which is an occlusion the player
   *    needs.
   *
   *  Under the old camera those were 0.673 and 0.707 and one number stood
   *  in the gap. There is no gap now, so the lift is SITUATIONAL: `far`
   *  (a fifth over the worst corpse, since which body draws which sprawl
   *  reshuffles with the deaths) with nothing living within `reach` of
   *  the ball's edge, sliding to `near` at contact. The slide is along the ray, so nothing moves on
   *  screen — only the depth test sees it — and it takes two or three
   *  frames at full pace. What it gives up: a ball at contact with a body
   *  that is also passing over a corpse clips the corpse for those frames.
   *
   *  These numbers are the CAMERA'S: re-measure them when `camera.pitch`
   *  moves (a lower camera needs more of `far` and allows less of
   *  `near`). Drops ride the same lift for the same reason; the ground
   *  shadows do NOT — those belong to the road, and lifting a shadow off
   *  the thing it is cast on is the one way to make this look worse than
   *  it started (2026-09-15). */
  chromeLift: { far: 1.37, near: 0.08, reach: 0.5 },
  /** World units kept visible beside the lane AT THE PADDLE'S ROW. Enough
   *  to show the barricade the ball bounces off on a phone; it was 0.3
   *  until the street arrived and 0.65 until the camera came down, and
   *  each 0.1 here costs about 1 % of the ball's size on a width-bound
   *  screen, which is every tall phone. The follow's travel is not
   *  reserved on top of it (`camera.follow`). */
  margin: 0.5,
  /** …above the far point when a WIDE window is height-bound (a phone
   *  never is: its far end is whatever the pitch leaves it), and below the
   *  arena's near edge on every screen — the bottom of the frame is pinned
   *  there, so the breach line sits a unit above the thumb's edge. Each
   *  unit here is about 4 % of a phone's screen taken from play. */
  marginTop: 0.3,
  marginBottom: 1.0,
  /** how much of the entry corridor the camera shows above the ball's
   *  ceiling: the distance over which a body walks out of the dark and into
   *  play. Less than `spawn.at`, so nothing pops into existence on screen. */
  lead: 2.7,
  /** …and how far the set actually reaches. The street runs out INSIDE
   *  the haze (the deep haze has taken all but `fog.hazeMax` of it by
   *  `from + hazeDepth`), and the road ENDS AT A JUNCTION — a row of
   *  fronts across the lane (`crossing` rule) — so nothing is ever seen
   *  ending: the road's far edge is under a building, the side facades
   *  run into it, and the backlight burns behind its roofline. It was
   *  9.5 with no junction until 2026-09-16, when the low camera put the
   *  road's end on a phone's screen as a straight line where the
   *  backlight's pool ran out of ground. */
  corridor: CORRIDOR,
  /** …and how far it runs the other way, below the paddle's edge: the floor
   *  a tall phone shows under the breach line */
  apron: 3,
  /** THE MURK at the end of the lane (`render/fog.ts`). Stated up the lane
   *  in arena units, because that is the question the picture asks — not
   *  view depth, which fogs a body's feet harder than its head and leaves
   *  the horde standing clear on a road that has gone. */
  fog: {
    /** how far past the ball's ceiling it begins — the sill stays legible,
     *  and nothing in play is ever fogged, which is a fairness rule as
     *  much as a look: you must see what you are hitting */
    /** It was 0.4 until 2026-09-14, which put the murk's leading edge
     *  within half a unit of the SILL — the one hard bright horizontal
     *  line the game draws. The two landed on top of each other and read
     *  as a single cut across the picture. Keep this clear of the sill.
     *  0.9 until the camera came down (2026-09-16): with the far end on
     *  screen the close moved from 2.5 past the ceiling to 3.4, as far as
     *  it can go — `spawn.at` less its jitter — so the road and the
     *  arriving crowd fill more of the frame's top before the haze does;
     *  everything past the close is one colour, and on a phone that band
     *  was a third of the screen. A body still appears behind the curtain. */
    from: 1.2,
    /** …and over how many units it closes, at the hour's `fogSpan` of 1.
     *  `from + depth` may not pass `spawn.at − spawn.jitter` (3.4). */
    depth: 2.2,
    /** …and over how many units the DEEP HAZE closes — the second close,
     *  with no height term, that takes the facades' tops and the far
     *  lamps' posts as well as the road (`render/fog.ts`). It starts at
     *  `from` like the murk and stretches with the hour's `fogSpan` the
     *  same way. Longer than `depth`, so the rooftops just past the
     *  ceiling still show through the murk, and shorter than `corridor`
     *  (9.5), so nothing the set ends in is ever seen ending. */
    hazeDepth: 6.5,
    /** …and HOW FAR IT GETS: the deep haze plateaus here rather than at
     *  1, so a thing at the far end keeps this much less of its own
     *  colour against the sky — a silhouette. That is what lets the
     *  junction the street ends at, and the last lamps' pools, read as
     *  faint shapes IN the haze instead of vanishing into it, the way a
     *  distant skyline does in real fog. The murk still closes fully at
     *  ground level, so the far road is gone and a body still appears
     *  behind the curtain (`spawn.at`); only what stands up out of the
     *  murk keeps the 7 %. 1 was the old behaviour. */
    hazeMax: 0.93,
    /** HOW HARD IT CLOSES, as the `k` in `1 − exp(−k·u²)` where u is the
     *  fraction of the way from `from` to the far end. Squaring the
     *  fraction is the borrowed trick (the sibling kit's `exp(−τ²)`): it
     *  is deliberately unphysical, and what it buys is a FLAT FOOT and a
     *  fast close. Beer-Lambert has to fog the near field to get the far
     *  one dense, which is the one thing forbidden here — nothing in play
     *  may be fogged. The square keeps the lane clear and then drops the
     *  curtain. 5.3 puts the closed end at 0.995, so it needs no
     *  overshoot term; `over` was that overshoot and is gone. */
    close: 5.3,
    /** the height at which it is half as dense: it LIES in the street
     *  rather than filtering it, so the road goes before the crowd
     *  standing on it and a rooftop up there still shows through */
    half: 4.5,
    /** THE BILLOW — how many units up the lane the murk's leading edge
     *  wanders either way. Without it the fog is a horizontal band across
     *  the screen however well it is shaped, because it is a function of
     *  one axis; with it the murk reaches down the street in tongues and
     *  pulls back in others. The single number that stops it reading as a
     *  gradient.
     *
     *  0.9 was not enough, and the reason was WHICH WAVES carried it, not
     *  the amplitude: the four in `render/fog.ts` were weighted toward the
     *  slowest, which completes less than half a cycle across a 9-unit
     *  road. That tilts the edge; it does not break it. The weights are
     *  now flat-ish and this is bigger, so what the road sees is two or
     *  three tongues rather than one slope. */
    billow: 1.4,
    /** …and how much the murk's own brightness varies with the same
     *  shape, which is the only thing that gives the DEEP end any
     *  variation at all: past the leading edge the fog is solid, and a
     *  solid colour cannot billow. Invisible at night (black is black),
     *  which is where daylight needed it. */
    mottle: 0.12,
  },
  /**
   * THE KEY'S SHADOW MAP — the one real-time shadow in the game, and the
   * exception to plan §3's budget rule rather than its repeal.
   *
   * WHY THIS ONE IS AFFORDABLE WHEN THE RULE SAYS IT IS NOT. A shadow map
   * costs (casters × the light's own pass) and is usually unbounded on
   * both terms. Here both are pinned: the camera only ever slides over a
   * 9 × 24 arena, so ONE box holds the whole visible world and there is
   * no cascade; and everything in the scene is boxes, which is the
   * friendliest geometry a depth pass ever gets. The box is refitted to
   * the view every frame (`fit`) — eight rays and a square, nothing a
   * frame notices — which is what the fixed box it replaced left on the
   * table: most of a phone's texels were spent on street it cannot see.
   *
   * The LAMPS are still not GPU lights and still throw sprites
   * (`set/light.ts`) — eight of them is eight depth passes and that is
   * the budget rule doing its job. The split is clean, and each light has
   * exactly one shadow system: the key's is this map, a lamp's is a
   * sprite. The key is not in `set/light.ts` at all any more.
   */
  keyShadow: {
    /** Off means NO KEY SHADOW — not the old picture. The sprite path
     *  used to carry the key at a fixed weight and no longer can (see
     *  above); reinstating that would be a second shadow system for one
     *  light, kept alive against a switch nobody has flipped. This is a
     *  PERFORMANCE escape hatch, and that is all it is.
     *
     *  WHAT IT COSTS, measured by flipping it (desktop, 18/18 shots): two
     *  draw calls and ~30 k triangles a frame — the depth pass re-drawing
     *  the props and the horde, which is 43 % more geometry than the beam
     *  pass alone. The triangles are depth-only and cheap. The number that
     *  is NOT measured here is fill: a 2048² map is 4 M texels a frame,
     *  and that is what a phone would feel first. If it does, `size` 1024
     *  with `extent` 16 holds roughly the same texel density (3.1 cm
     *  against 2.3) at a quarter of the fill — but it clips the facades'
     *  own shadows, which at these elevations run past 24 units. */
    on: true,
    /** THE MOST THE BOX EVER HOLDS: half-width, world units, round the
     *  lane. It was the box itself until 2026-09-22 — one fixed square
     *  holding every shadow at every hour on every screen — and is now
     *  only the clamp on the fit below, so no screen is ever worse off
     *  than that square was. */
    extent: 28,
    /** THE FIT (`Stage`, `fitShadow`, 2026-09-22): the box is fitted every
     *  frame to what the camera about to render can see, because a
     *  directional light's shadow on a receiver lives at the receiver's
     *  own place in the light's frame — only the RECEIVERS in view have to
     *  be in the map. The camera's four corner rays are met with the
     *  ground at `low` and a plane at `high` (a facade's top, a brute's
     *  head: the tallest thing that takes a shadow) — `low` is the floor,
     *  and a place with ground lower than it says so (`Stage.shadowFloor`:
     *  the temple's void is six down). A ray that comes down is taken all
     *  the way; one that never does is taken as far as `reach`; and nothing
     *  counts up the lane past where the murk has closed over the road
     *  (`fog.far` and its billow), because a shadow there is on ground
     *  nobody can see. (Capping every ray at `reach` was the first cut, and
     *  it stopped the box three units short of the road Tonight's window
     *  frames — found in review.) The square round them is grown by
     *  `margin` plus the hour's penumbra either side, and its side rounded
     *  up to `step` so the texel only changes when the view really does.
     *  MEASURED on a 430 × 932 phone at 1024: 5.5 cm a texel under the
     *  fixed box, 2.4–2.7 under the fit on the street and the Park
     *  (midnight to noon — a high sun lays the lane's length out across
     *  the map) and 3.7 on the temple; a 1440 × 900 desktop at 2048 went
     *  2.7 → 1.9–2.3. */
    fit: { low: -1, high: 7, reach: 60, margin: 0.4, step: 0.5 },
    /** THE FAR END CASTS NOTHING (2026-09-22, `render/shadowmap.ts`'s
     *  `depthCutAt`): a set box whose centre stands past the corridor's end
     *  plus this (units up the lane; negative is short of it) is left out of
     *  the depth pass. The junction across the lane's far end is 6–15 units
     *  tall and the moon comes from up the lane: at 24° its fronts threw
     *  the whole street into shadow, which was invisible only while the
     *  moon was too weak to be missed and the first thing the night pass
     *  photographed once it was not. */
    farCast: -0.5,
    /** …and how deep along the light, which is cheap (it is depth range,
     *  not texels) so it is generous. */
    far: 120,
    /** Acne defences. `normalBias` does the work — it pushes the lookup
     *  along the surface normal, which is exactly right here because the
     *  ground's normal is up and the key is low, so the sample moves well
     *  clear of the surface it is testing. The depth bias stays small;
     *  large depth bias on a flat road under a grazing light is what
     *  detaches a shadow from the feet that cast it. */
    bias: -0.0004,
    normalBias: 0.05,
    /** The PCF blur is NOT here: it is the hour's, with the darkness
     *  (`SkyDef.shadowSoft`, a width in the world). The FILTER is
     *  `render/shadowmap.ts`: a fixed two-ring pattern that scouts before
     *  it spends, in place of three's per-pixel-noise one, whose grain was
     *  the "low quality" every soft shadow in the game was drawn with. */
    /** HOW DARK A CAST SHADOW GETS, 0..1 (three's `shadow.intensity`).
     *  1 takes the key away completely, which leaves the hemisphere fill
     *  as the only light — and the fill IS a colour at every hour, so a
     *  shadow comes out blue by day and indigo at night without anything
     *  tinting it. That is the same rule `render/shadow.ts` states for the
     *  sprites, arrived at honestly instead of by a hex.
     *
     *  The one thing to watch: the cel ramp's shade floor (`SkyDef.shade`,
     *  0.3–0.48) is a stylisation — it lifts the side facing AWAY from the
     *  key off black. A cast shadow does not go through that floor, so a
     *  lit face that falls into shadow lands below its own shade side. A
     *  little of that is right (a cast shadow should be deeper than a form
     *  shadow); too much and it reads as a hole in the road rather than a
     *  shadow on it. This is the dial for it. */
    /** THE FLOOR ON THE KEY'S ELEVATION, degrees. A SAFETY NET, not a
     *  tuning knob: below about 10° a grazing depth pass over a flat road
     *  is mostly acne, and the shadows grow faster than any affordable
     *  box. It clamps the light itself and not just its camera, because
     *  aiming the two differently makes a shadow that disagrees with its
     *  own terminator.
     *
     *  The frames are authored clear of it (sunrise is 11°, and was 7°
     *  when nothing rendered it — the sprite path clamped every low-sun
     *  shadow to one length, so the difference between 7° and 11° never
     *  reached the screen). If a frame ever wants lower, that is a real
     *  trade and this is where to argue it. */
    minElevation: 11,
  },
  exposure: 1.1,
  /** THE FLOOR'S BUDGET (2026-09-18). A corpse that has faded SINKS into
   *  the road over `corpseSink` seconds and is then drawn no more — its
   *  boxes zeroed, its stain gone — so the dead are a cost for
   *  `corpseFade + corpseSink` seconds and not for the board. And never
   *  more than `corpseKeep` are drawn at once: past that the OLDEST start
   *  sinking early, so a tide's floor is the last two dozen kills and not
   *  ninety-six bodies in the depth pass. The sim's corpse ring is
   *  untouched (it is replay state); this is the picture's budget. */
  corpseSink: 1.6,
  corpseKeep: 24,
  /** seconds over which a settled corpse sinks toward the floor's colour.
   *  The evidence of the fight stays; it stops competing with the living. */
  corpseFade: 10,
  /** DISMEMBERMENT (`render/parts.ts`, `render/puppet.ts`). Presentation
   *  only: the sim never learns limbs exist, a flying part never touches a
   *  rebound, and everything here is keyed off (id, gen) so the same board
   *  breaks the same way in every run of a seed. A hit that costs hp
   *  knocks a WHOLE ARM off the LIVING body at the shoulder (wear you can
   *  read at a glance — a brute down both arms is nearly done, and a body
   *  loses the thing its silhouette is read by); a kill throws a part with
   *  the blow, the head only ever on a kill, because lit eyes are the tell
   *  a body is running. Parts are box chains from the body's own table
   *  (`PARTS` in body.ts), drawn from the same two InstancedMeshes as the
   *  horde — zero extra draw calls — and they land as litter that fades
   *  the way corpses do. */
  dismember: {
    /** detached parts kept at once — a ring, the oldest reused */
    pool: 24,
    /** launch speed: base + the body's own knock × the ball's, u/s. The
     *  sim's shove already speaks this language (a runner flies, a brute
     *  barely moves), so a part rides the same numbers. */
    launch: 2.0,
    launchPerKnock: 0.9,
    /** upward toss u/s, plus a per-part deterministic spread */
    up: 3.2,
    upVary: 1.6,
    /** presentation gravity, u/s². Real 9.8 reads floaty at arcade pace. */
    gravity: 20,
    /** tumble rate, rad/s, ± its own spread */
    spin: 11,
    /** the first bounce keeps this much of the fall */
    bounce: 0.3,
    /** chance a kill takes the head rather than an arm */
    headChance: 0.4,
    /** …and that a second arm rides along */
    extra: 0.35,
    /** seconds the landing eases from tumble to lying flat */
    settle: 0.16,
    /** seconds a thrown head's eyes take to go out */
    eyeFade: 1.1,
  },
  /** HITSTOP (2026-09-22): seconds the WORLD HOLDS STILL after a brute goes
   *  down — the sim not stepped, the puppets, the fx and the sprites handed
   *  a dt of 0, the camera's shake and the clock left running so the frozen
   *  frame still jitters. Of the classic juice list (flash, shake,
   *  particles, sound, permanence, hitstop) it was the one missing. A brute
   *  only: a walker goes down about once a contact, and a tide held still
   *  on every one is a stutter. Presentation by construction — ticks not
   *  run are ticks not run, and the log, the hash and the replay never
   *  learn it happened. Nothing on a loss: defeat is quiet. */
  hitstop: { brute: 0.07 },
  /** THE VOID (2026-09-22, `SceneDef.stars`, `render/stars.ts`): the sky
   *  of a place in space, all of it points on a SHELL of `radius` (inside
   *  the camera's far plane, 400) that wheels about the vertical at
   *  `drift` radians a second — a turn in twenty-odd minutes, felt and
   *  never seen. THE SKY IS LAID OUT FROM THE CAMERA (`place`): the frame
   *  is thirteen degrees across on a phone and thirty on a wide window, so
   *  a thing put at a direction is off screen at once, and a thing put at
   *  a point of the FRAME (`ndc`, −1..1 across and up) and unprojected is
   *  where it says. `clouds` are the stars: how many, pixels across, gain,
   *  whether each is drawn through the soft sprite (a halo), and the share
   *  gathered into the BAND (a galaxy edge-on: the great circle through
   *  the two frame points `band.ndc`, `width` its half-width as a sine).
   *  `warmth` is how far a star's colour may lean from white toward blue or
   *  amber. The NEBULA is `count` large,
   *  very faint, soft points in `layers` sizes between `size`, clumped at
   *  `knots` places along the band (`along` and `across` the spread, in
   *  radians and as a sine, each knot ONE colour of the palette so a cloud
   *  is a hue and not a mottle), whose overlap is cloud without a quad
   *  ever being stretched. The PLANET is a baked ringed disc at frame point
   *  `ndc`, `size` units across, its brightest pixel `gain` — under the
   *  ball; on a phone that is the flank's edge and a limb of it shows, on
   *  a wide window the whole of it. METEORS fall one at a time every
   *  `every` seconds, `life` long, a `length` tail behind a `head` pixels
   *  wide, each born at a frame point drawn from `ndc` (the flanks: past
   *  the platform, in the upper half) so that the ones that fall are the
   *  ones seen. A first pass laid 1,760 stars on a
   *  floor below the set and a wide window read about a dozen: a floor
   *  bunches at the horizon and thins under the eye. */
  stars: {
    radius: 260,
    drift: 0.0003,
    warmth: 0.25,
    clouds: [
      { count: 9000, size: 1.8, gain: 0.8, halo: false, band: 0.7 },
      { count: 700, size: 4.6, gain: 1, halo: true, band: 0.5 },
      { count: 16, size: 12, gain: 1, halo: true, band: 0.3 },
    ],
    band: { ndc: [[-0.9, 0.9], [0.9, -0.3]] as [[number, number], [number, number]], width: 0.16 },
    nebula: { count: 1600, layers: 4, size: [70, 190] as [number, number], gain: 0.032, knots: 7, along: 0.3, across: 0.075, palette: [0x5a3fa0, 0x2e6a7e, 0x7a3b7a, 0x3a4aa0, 0x2a3a7a] },
    /** …drawn as the simulation has not rendered it yet: a graticule in
     *  `wire`, the Last Lodge's cyan (`render.beyond.code`) */
    planet: { ndc: [-0.8, 0.55] as [number, number], size: 16, gain: 0.7, wire: 0x5fdcff },
    meteor: { every: [4, 10] as [number, number], life: 0.8, length: 26, head: 7, ndc: { x: [0.6, 0.98] as [number, number], y: [0.3, 0.9] as [number, number] } },
  },
  /** BEYOND THE PLATFORM (the Last Lodge, 2026-09-22, `SceneDef.beyond`,
   *  `render/beyond.ts`). ONE IDEA: THE LODGE IS THE LAST PLACE THE
   *  SIMULATION STILL RENDERS, and past the rail the world comes apart.
   *  The first pass put six pieces in the void — nested solids, a Penrose
   *  island each side, the triangle, the grid, Metatron's Cube — each its
   *  own colour, motion and scale, placed by eye, and the user's verdict
   *  was "a bunch of random things floating around". So everything here is
   *  MIRRORED about the lane, held to one palette (the lodge's MARBLE for
   *  what is rendered, one CYAN, `code`, for what is not; the violet stays
   *  in the sky and the gold in the torches) and tells the one story as a
   *  gradient from the lane outward:
   *
   *  THE SHELF: the floor goes on past the rail as a lower terrace of
   *  Penrose's rhombs (`levels` subdivisions of a disc of `radius` about
   *  the lane's middle — the P3 tiling is exactly mirror-symmetric about
   *  the lane's axis, so the two sides are one floor), solid marble near
   *  the lip, then SINKING and flickering, then only its cyan edges, then
   *  nothing — each tile's "render distance" is how far out it lies plus
   *  `jitter`, against `solid`, `wire` and `gone`. The renderer fights
   *  back: a SCAN runs out from the lane along one ribbon every `every`
   *  seconds, and where it passes the frontier is pushed back `push` for a
   *  moment. THE SIEGE PUSHES IN: at full `pressure` (the waves climbing,
   *  `Stage.pressure`) the frontier stands `press` nearer the lodge.
   *  THE COLONNADE: a row of columns each side in the dissolving floor,
   *  solid marble from `base` to a render height drawn in `solid`, and
   *  WIREFRAME above it to `top` — a glowing ring where the render stops —
   *  each capped with a Platonic solid in cyan lines, the five in Plato's
   *  order down the row, all turning at one `rate`, mirrored. THE CODE UNDER
   *  IT ALL: Metatron's Cube flat and faint under the platform, the grid
   *  far below, a body going into the void rippling it. THE SENTINELS: two
   *  of Penrose's impossible triangles out past the porch, one each side
   *  like the pillars they echo, mirrored, rolling slowly — the one thing
   *  in the void a renderer cannot resolve. */
  beyond: {
    code: 0x49c4e6,
    line: { width: 0.085 },
    shelf: {
      levels: 8, radius: 24,
      /** out from the lane's edge to where the tiling starts, how far it
       *  runs, its height (under the platform's lip), and along the lane */
      lip: 1.6, width: 6, h: -0.75, from: -6, to: 36,
      solid: 1.3, wire: 2.9, gone: 4.4, jitter: 0.9,
      /** how far a tile has sunk by the time it is only an outline */
      sink: 0.45,
      depth: 0.16,
      light: 0x4d4b5c, dark: 0x16151f, ambient: 0.5,
      /** the band past `solid` where a tile flickers between solid and wire */
      flicker: 0.7,
      scan: { every: [2, 4] as [number, number], speed: 3.2, tail: 3.2, gain: 1.6, push: 2.6, light: 1.4 },
      press: 2.4,
    },
    colonnade: {
      /** out from the lane's edge, the first column's place up the lane
       *  and the pitch, the base far below and the top */
      out: 5.2, from: -2.5, every: 6.2, count: 5, base: -12, top: 1.6, r: 0.3,
      /** where each column's render stops, drawn per column, and how much
       *  lower it stands at full pressure */
      solid: [-3.5, 0.2] as [number, number], press: 4.5,
      capital: { r: 0.62, lift: 1, rate: 0.2, gain: 0.7 },
      /** down the row from the near end; the LAST pair, by the porch,
       *  carries Penrose's triangle instead (`sentinels`) */
      kinds: ['tetra', 'cube', 'octa', 'icosa'] as SolidKind[],
      wire: 0.4,
    },
    metatron: { at: [4.5, 14, -13] as [number, number, number], r: 3.3, sides: 48, rate: 0.01, gain: 0.16, width: 0.16 },
    grid: {
      h: -28, spacing: 4, scroll: 0.5, gain: 0.38, fade: 120, size: 520,
      ripple: { speed: 9, width: 1.6, life: 3, gain: 1.4 },
    },
    /** THE LAST PAIR'S CAPITALS: Penrose's triangle on the two columns by
     *  the porch, where the horde comes in — the order breaking down toward
     *  the door. `lift` over the column's top */
    sentinels: {
      lift: 1.4, length: 2.2, width: 0.48, roll: 0.06,
      /** its darkest face is still lighter than the night it stands in: at
       *  0x3b3552 that face vanished and the triangle read as a chevron */
      tones: [0xe6e0d4, 0x9a8fb8, 0x62588c] as [number, number, number],
    },
  },
  /** THE CLEAR CEREMONY (2026-09-17). What the 900 ms between a board
   *  ending and its screen does, and what the endings do behind theirs —
   *  presentation only, none of it can touch the sim. The count-up and
   *  the verdict live on the screens (`ui/screens/run.ts`); these are the
   *  street's own beats. */
  ceremony: {
    /** presentation time through the punch-in on a CLEARED board — the
     *  sim is over, fx and puppets integrate render dt, so the last
     *  kill's parts tumble through the dolly in slow time. A loss gets
     *  no slow-mo: defeat is quiet. */
    slow: 0.35,
    /** seconds (of that slowed time) the ball takes to fly home to the
     *  bearer's hand once the board is won — the weapon sheathed. Must
     *  finish inside the 900 ms window: the chrome hides under the
     *  screen, and a ball still mid-recall would pop out. */
    recall: 0.2,
    /** 1/s the breach line's red dies once the board is cleared — the
     *  threat is over and the red goes out; a loss keeps its red */
    redOut: 3.5,
    /** the dawn ending winds the clock forward LIVE behind its screen —
     *  the whole lighting rig as the fireworks: lamps dying, the key
     *  climbing, the murk lifting. `to` is the morning it lands on — or
     *  `rise` hours past wherever the clock already stands, whichever is
     *  later, because the clock runs during a board and a long last
     *  board can end past `to` (measured: the harness's seventh board
     *  cleared at 08:30). `seconds` is real time. Proved by
     *  `scripts/smoke.mjs` — anything about time passing is, never by a
     *  still. */
    dawn: { to: 8.5, rise: 2, seconds: 7 },
  },
  /** THE CLOTH (`gait.ts` `swingPiece`, 2026-09-23): what hangs off a body
   *  — a tie, an apron, a coat's tail, a ponytail, a radio, an antenna —
   *  on a damped spring toward plumb, driven by how the body moves. Under-
   *  damped on purpose (`zeta` < 1): a stop rocks past and back. `maxDt`
   *  is the longest step it takes at once, so a hitch in the frame cannot
   *  kick it out of true. The HORDE's drive is its walk: `drag` trailing
   *  at full pace (rad), `sway` and `swayZ` the step's swing fore-and-aft
   *  and side to side, `lat` and `turn` leaning out of travel across the
   *  body and out of a turn, `hit` a blow (`hitSide` of it across); the
   *  tail takes the strap's drag, step, hit and side at the fractions in
   *  `tail` (the step AGAINST the tie). The BEARER's is the shield's side-step: `speed` and `accel`
   *  per unit of the drawn pace and its change, up to `side` radians; a
   *  catch's `kick` and the step's `bob`, up to `fore`. */
  cloth: {
    omega: 11, zeta: 0.3, maxDt: 1 / 30,
    horde: { drag: 0.2, sway: 0.1, swayZ: 0.08, lat: 0.3, turn: 0.08, hit: 0.8, hitSide: 0.6 },
    tail: { drag: 0.8, step: -0.7, hit: 0.5, side: 0.7 },
    bearer: { speed: 0.05, accel: 0.006, side: 0.7, kick: 0.35, bob: 3, fore: 0.6 },
  },
  /** THE CHARACTER LIGHT (2026-09-23, the character pass, after Breath of
   *  the Wild): four terms the horde and the bearer take and the street
   *  does not (`cel.ts`, `CEL_CHARACTER`), each read per box off what the
   *  surface is (`shapebox.ts`: 0 an object, 1 cloth, 2 skin) — the rim,
   *  the terminator and the ramp here, the hue below.
   *
   *  · RIM — the key's own light on the edges that face it and turn away
   *    from the lens: BotW's backlit outline, which draws a figure without
   *    drawing a line. The moon comes from up the lane, so at night it
   *    rims the horde from behind — the silhouette walking out of the dark
   *    with a cold edge on it. `gain` over the key's own strength, `power`
   *    how tight to the edge, `tint` how much of the surface's own colour
   *    it carries against the light's. Gone in the key's shadow, because
   *    the light it is made of is.
   *  · THE TERMINATOR — where light turns to shade, the colour SATURATES
   *    (`sat`, over a band `width` wide in the light's cosine): the
   *    painter's hot edge on a shadow, gouache's rather than a camera's.
   *    On SKIN it also warms (`warm`), the cheap subsurface every stylised
   *    face has — so a zombie's sallow cheek turns bilious at the edge.
   *  · THE RAMP — a figure a little darker at its feet than its head
   *    (`low` at `from`, `high` at `to`, world height): the head and
   *    shoulders are what a body is read by from up here, and a painter
   *    puts the value there. The grounding (`set.grounding`) still does
   *    the last half-unit above the road. It DARKENS the legs and never
   *    lifts the head: `high` at 1.05 put the Net's and the Beacon's
   *    helmets over the ball in the noon ball test (1.00 and 0.99 against
   *    0.98), because a helmet in the sun is the rig's brightest pixel. */
  character: {
    rim: { gain: 0.55, power: 3, tint: 0.45 },
    /** a survivor's gear box's bevel when its row says none (metres at
     *  scale 1): a pack, a cap, a pad are soft-edged things */
    gearBevel: 0.014,
    terminator: { width: 0.34, sat: 0.55, warm: [1.14, 0.98, 0.84] },
    ramp: { from: 0.1, to: 1.65, low: 0.84, high: 1 },
    /** THE KIND'S HUE THROUGH THE MOON (`cel.ts`, 2026-09-23). The night
     *  pass made the moon the street's main light, and it comes from up the
     *  lane — so what the camera sees of a body is its SHADE side, tinted by
     *  the hour's deep blue shadow hue, and a green walker, a tan runner and a
     *  grey brute came out one moonlit blue (measured on `shots/fight.png`):
     *  the second thing a kind is read by, gone for the whole of the dark.
     *  BotW's monsters keep their colours by night. So a character's lit
     *  colour is pulled back toward its own hue at the brightness the light
     *  gave it, `keep` of the way × how night it is: the moon still darkens,
     *  cools and shades a body; it no longer repaints it. 0 is the moon's
     *  way; 1 would be a sticker on the picture. */
    hue: { keep: 0.6 },
  },
  /** THE PADDLE IS A SHIELD-BEARER (`render/paddle.ts`, `render/bearer.ts`):
   *  a survivor on the horde's own bone table, braced behind a riot shield
   *  whose front face is the sim's paddle box. THE PADDLE IS STILL THE HUD
   *  (docs/screens/hud.md): the shield pips are the shield's own top rim in
   *  segments, the blast charges are canisters on the bearer's back, an
   *  active's charges are the shield's side frames, a drop state is the
   *  hue the lit rim takes — and a bearer with no pips left sags. Colours
   *  that mean a STATE live here once; a row carries only its shield's
   *  body and rim. */
  paddle: {
    /** THE BEARER'S OWN LIGHT (2026-09-22): a pale light from behind and
     *  above him — the camera's side — on the whole rig, through the balls'
     *  per-instance term, so it costs no light. The faces it finds are the
     *  ones the camera sees (his back, the top of the helmet, the shield's
     *  back), and it is `gain` × how night it is (`SkyState.night`): after
     *  the night pass he was a dark-blue figure on a moonlit blue road, the
     *  one thing on screen the player tracks every frame and the hardest to
     *  find. By day the sun reads him and it is gone. `from` is the
     *  direction it comes from in sim axes (across, up the lane, up). */
    hero: { color: 0xdfe6ff, gain: 0.5, from: [0, -0.55, 0.84] },
    /** THE SHIELD. Its base sits on the front edge of the sim's box and
     *  its top leans back toward the bearer by `tilt`, so the box's edge
     *  is where the ball meets it and the back face — the side the camera
     *  sees — is a surface to read state off. Its height, its parts and
     *  where the hands take it are the ROW's (`PaddleDef.build`,
     *  2026-09-22); what is here is what every object shares. A build
     *  stands 0.6 to 1.0 tall: enough to stand behind, and under the
     *  ball's `chromeLift` at contact so the ball still draws over it the
     *  frame it strikes. */
    shield: {
      tilt: 12 * DEG,
      thick: 0.07,
      /** how far a catch kicks it back into the bearer, and a bash
       *  drives it forward (units) */
      kick: 0.1,
      bash: 0.22,
      /** the dark structure: the back rib, the handles, and the side
       *  frames on a row with no active */
      frame: 0x1f2329,
      /** the rim along the top — the one strip that glows, in as many
       *  segments as the run may hold pips; a spent one still drawn,
       *  dark. Under the ball's core — the ball is what you track. The
       *  segments sit in two spans either side of `headGap`, the stretch
       *  the bearer's helmet and shoulders cover from this camera: wide
       *  enough to clear the chest (0.4) with the head turned. */
      rim: { height: 0.045, depth: 0.075, glow: 0.8, gap: 0.06, headGap: 0.62, off: 0x1a2326 },
      /** …or a LAMP a segment, on a build whose rim is `lamps`: a road
       *  barrier's amber lights, one for every pip, sitting on its top plank */
      lamp: { w: 0.11, h: 0.08, d: 0.09 },
      /** the side frames: an active's charges, lit in the row's rim
       *  colour while held, else this */
      cap: { w: 0.07, dark: 0x0c0e12 },
      /** A WAITING BALL IS HELD UP IN THE FREE HAND, beside the helmet,
       *  and drawn there. Geometry, not mood: the sim seats a waiting ball
       *  just beyond the box's front edge, and from this camera that spot
       *  is behind the shield AND behind the bearer's own chest, which is
       *  a unit nearer the camera than the ball — the lift that lets a
       *  ball in flight win over a corpse (`chromeLift`, 0.7) is nowhere
       *  near enough, so at rest the ball was a glow leaking round the
       *  bearer's back. Two other answers were tried on paper and one on
       *  the GPU: balancing it on the rim (the rim and the helmet project
       *  to the same screen height, and the helmet is nearer) and leaning
       *  the shield back to 26° so its top cleared the ball (measured: no
       *  change, because the panel was never the occluder). So the hand
       *  takes it. `hold` is the ball's centre in the bearer's root frame,
       *  x mirrored to the side it is held on — the side a Net catch
       *  landed on, the right for a serve — and the serve blends it from
       *  the hand to the sim's own position over `ballFx.serveBlend`. */
      hold: { x: 0.52, y: 1.26, z: -0.06 },
      /** grounded and leaned against the bearer between boards: how far
       *  it leans, and how far behind the box's centre the bearer stands
       *  to have it against the hips */
      rest: { tilt: 0.35, standOff: 0.34 },
      /** fallen forward, on the overrun */
      down: { tilt: -1.15 },
      /** BARE HANDS (2026-09-24, the `hands` row: a build with no parts).
       *  No object is drawn — the hands bracket the sim's box instead,
       *  `inset` in from its ends, `height` up its front (the ball's
       *  centre and a palm), `z` back from its front edge, palms out. A
       *  catch GATHERS them toward the ball by `gather` of the absorb, a
       *  ball's width apart, which is the two-handed catch. AND A CATCH IS
       *  HELD (the row is sticky, 2026-09-24): the bearer brings the ball up
       *  over his head in both hands — the throw-in — `hold` in the root
       *  frame, above the helmet where this camera sees it clear of him,
       *  and the throw blends from there like a shield row's serve. */
      hands: { inset: 0.06, height: 0.26, z: 0.02, gather: 0.7, hold: { y: 1.62, z: -0.12 } },
    },
    /** THE BEARER. Height and build on the horde's table; the cloth is
     *  the SURVIVOR row's (`survivors[].palette`, jacket / trousers /
     *  gloves) and is lit by the hour the way the horde's looks are
     *  (`bodylight.ts`), so the two are one world. The helmet takes the row's shield
     *  colour (`GEAR`). */
    bearer: {
      /** how far behind the box's centre the pelvis stands while braced.
       *  Set by the arms: the shoulders end up ~0.36 from the shield's
       *  back and the hands reach it with the elbows just short of
       *  straight, which is what a braced hold looks like */
      standOff: 0.38,
      /** the blast canisters on the pack, held and spent */
      canister: { lit: 0xfff4d6, dark: 0x0c0e12 },
      /** THE LEAN: radians per unit/s of sideways speed, capped, on an
       *  under-damped spring so a stop rocks back through neutral. At the
       *  drag's top speed the feet cannot keep up and this is the read. */
      leanPerSpeed: 0.055,
      leanMax: 0.38,
      leanOmega: 14,
      leanZeta: 0.7,
      /** seconds between re-grips, the standing bearer's idle break */
      regripEvery: 9,
      /** THE DIVE'S CHOREOGRAPHY (the Keeper), seconds from the save:
       *  the stretch to full extension (explosive — the sim has already
       *  rebounded the ball off the glove, so the arm has to be there),
       *  the landing on her side, how long she lies, and the get-up on
       *  the near arm. `up` is longer than the sim's `down`: the shield
       *  is live again before she is fully back behind it, which reads
       *  as scrambling. `shift` is how far the pelvis throws toward the
       *  ball (metres at scale 1); `bounceHz` the set position's bob. */
      dive: { stretch: 0.09, land: 0.3, hold: 0.42, up: 0.8, shift: 0.5, bounceHz: 2.1 },
      /** THE RELIEF'S SCAN: the mast steps through this many fixes
       *  across ±`scanArc`, one every `scanEvery` seconds, while nothing
       *  is in flight */
      scan: { steps: 7, arc: 0.7, every: 0.9 },
    },
    /** THE PACK (`PACKS`, above): its cloth, muted so the helmet and the
     *  canisters stay the read; its trim (the straps, a flap, a lid); and
     *  `back`, the offset up the chest's back from which a survivor row's
     *  OWN gear box is the pack's place and is left out — the Sentry's pack
     *  and bedroll, the Keeper's pack, the Relief's rack all sat there, and
     *  the pack is the rig's now */
    packs: { cloth: 0x4b4a3e, trim: 0x2b2d31, back: 0.15, tiers: PACKS },
    /** a catch flares the rim this much, decaying at `flashEase` */
    flash: 1.2,
    flashEase: 6,
    /** how far a drop state pulls the rim toward its own colour */
    stateMix: 0.85,
  },
  /** THE HIT RINGS (`render/view.ts`, 2026-09-22): a body's honest hit
   *  shape, drawn at `opacity` — and only where it is read. Full within
   *  `near` units of a ball (past the body's own edge, the waiting ball in
   *  the hand included), gone by `far`, eased between; and full at any
   *  distance while the ring is saying something (committed, alight,
   *  chilled, drawn, shocked, staggered). A ring under every body of a
   *  forty-strong crowd was a field of circles over the one part of the
   *  picture that most needs to be clear. */
  rings: { opacity: 0.28, near: 1.2, far: 4 },
  /** THE LIVE HERO (`render/hero.ts`, 2026-09-24): the studio's body lens
   *  on the bearer as equipped, drawn into a survivor's page. `zoom` widens
   *  the frame over the studio's (a bare catch holds the ball over the
   *  head, and the studio's frame cropped it), `lift` raises the aim so
   *  the headroom is above him and not under his feet; `tall` is the pair
   *  for a plate taller than it is wide (the roster's cards), whose type
   *  sits over the top of the picture — smaller and lower, so the ball he
   *  holds up clears the name */
  hero: { zoom: 1.3, lift: 0.22, tall: { zoom: 1.55, lift: 0.5 } },
  /** LIGHT ON THE GROUND (`render/groundlight.ts`, 2026-09-22): every light
   *  that lands on the road is summed INTO its irradiance and stepped by one
   *  rule. `max` moving lights at once (a loop on the ground's pixels,
   *  broken at the live count — the balls write first and are never the
   *  ones dropped). `bands` flat tones, `hard` of the way from the smooth
   *  falloff, with the falloff left smooth under the first step so a pool
   *  melts into the road; `edge` is how far a step's threshold moves —
   *  with the surface's own GRAIN (its speckle, its wear, its cracks) and
   *  with a slow WANDER in world space a unit or so long — so an edge
   *  follows the asphalt and is a shape, never a compass line. `core` is a
   *  moving light's smooth hot spot under its source, the lamps' anatomy
   *  (a pool of one flat disc was the "solid circle"). `gain` turns the brightness a pool was drawn at as an
   *  additive sprite into irradiance on the road's own dark albedo, so
   *  every caller's number kept its meaning. The lamps' skirts take the
   *  same steps; `bands` 0 is every pool smooth. `spare` is how many slots
   *  a FIRE's pool leaves for what is written after it (the pickups), so a
   *  burning crowd can never take a pickup's light off the road. */
  groundLight: { max: 16, spare: 4, bands: 2, hard: 0.8, edge: { grain: 0.15, wander: 0.18 }, core: 1.2, gain: 16 },
  /** THE BREACH LINE'S LIGHT (2026-09-22), IN THE ROAD — it was the scene's one
   *  GPU point light (18 at rest, 58 on a pulse, 9 units of reach), and two
   *  things were wrong with that. The bearer stands a unit and a half above
   *  the line, inside its reach, so the player's own figure was washed a
   *  maroon smear on every board, the least readable thing on the screen
   *  that most needed reading. And three's forward path evaluates a point
   *  light on every lit fragment of every material whether or not it
   *  reaches, so the one light cost the whole frame to paint one patch of
   *  road. Now it is the lamps' own vocabulary: a band of light IN THE
   *  ROAD along the whole line (the line glows, not a bulb in its middle;
   *  `render/groundlight.ts`, stepped like every pool), falling `reach` up
   *  the lane and `below` onto the apron, a little brighter mid-lane
   *  (`centre`, the old bulb's ghost). `road` is its strength at rest and
   *  how much a pulse adds (`groundLight.gain` turns it into irradiance);
   *  `bodies` is the same red, `gain` × that strength, as a light on what
   *  stands within `reach` of the line — through the balls' own
   *  per-instance term, so it costs no light — and the bearer is left out
   *  of it on purpose. */
  /** THE FALL INTO THE VOID (the Last Lodge, 2026-09-22): a body shoved
   *  over an edge with nothing under it (`ground.drop.void`) is never
   *  caught. It tips back over the edge as a body falls on the street, then
   *  FALLS — `gravity` units a second squared, `drift` a second out from
   *  the platform, easing, tumbling end over end at a rate of its own in
   *  `spin` — darkening into the void over the last `dim` of its time and
   *  gone at `seconds`, shedding pixels as it goes (`vfx.derez`). It fell
   *  the drop's six units in half a second on a smoothstep until then, and
   *  lay on nothing. A drop onto something (the park's lawn) is unchanged. */
  abyss: {
    /** the shove over the rail: `kick` units a second on top of the
     *  drift, dying away over `ease` seconds — enough to clear the walk
     *  (the gutter, 1.1) before the drop has taken much */
    kick: 2.4, ease: 0.3,
    /** seconds going over the rail before gravity has it */
    hold: 0.25,
    /** slower than a fall on the street — a void has no floor to hurry to,
     *  and at 11 a body from the lower lane was off the bottom of the
     *  frame before it came apart, its burst and its ripple unseen */
    gravity: 6.5, drift: 1.4,
    /** radians a second end over end, each body its own; reached over
     *  `spinUp` seconds so the tip over the rail runs into it unbroken */
    spin: [1.6, 3.2] as [number, number], spinUp: 0.4,
    /** the arms flung up and the legs kicking as it goes: radians of
     *  swing and cycles a second */
    flail: 0.55, flailHz: 2.6,
    seconds: 1.7,
    /** the last share of its time: it shrinks to nothing, flaring pale */
    dim: 0.5,
  },
  breachLight: {
    reach: 1.8,
    below: 0.6,
    centre: 0.85,
    road: { rest: 0.2, pulse: 0.8 },
    bodies: { gain: 3, reach: 2.8 },
  },
  colors: {
    breach: 0xff3b3b,
    /** the ball's ceiling — the sill the horde steps over and the ball does not */
    sill: 0x4a5468,
    walker: 0x6fa05f,
    runner: 0xc2b34a,
    brute: 0x9a5a48,
    corpse: 0x3a3d45,
    /** what flies off the wall when the ball hits it */
    chip: 0x8e8c88,
    /** what flies out of a BODY — ICHOR, a cold blue-violet, since
     *  2026-09-18: red read as gore and the game is meant to be played by
     *  anyone. Blue is the contrast the horde's rot greens and the lamps'
     *  amber both lack, it is nowhere near `breach`'s alarm red (gore is
     *  decoration, never information), and it is a step off the Frost's
     *  cyan and the multi drop's so a chill ring still reads as its own.
     *  It was a dark desaturated crimson before. */
    gore: 0x4a5cc8,
    /** what a body leaves on the road — multiplied in, so it darkens
     *  whatever it lies on rather than painting over it: a dark navy
     *  stain, the same ichor gone to the ground */
    blood: 0x1c2456,
    multi: 0x4fd1ff,
    pierce: 0xc07cff,
    blast: 0xff9a3c,
    stagger: 0xffffff,
    /** THE FALLEN's ring and light where they carry no ball — scrap alone —
     *  the tint's amber (2026-09-24); one carrying balls takes the glow of
     *  the ball it carries most of */
    fallen: 0xffa040,
  },
  /** THE FALLEN's light on the road (2026-09-24): a pool the size of a
   *  lamp's core, day or night, so the one body carrying your pack is found
   *  in a crowd of eighty */
  fallen: { pool: 1.3, gain: 0.7 },
};
