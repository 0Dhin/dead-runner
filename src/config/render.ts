import type { PackKind } from './stash.ts';
import { CORRIDOR, DEG } from './units.ts';

/** The packs on the bearer (`CONFIG.stash.packs`): one build a tier, drawn
 *  by the rig (`render/paddle.ts`) as boxes hung on bones, so the tier is
 *  read off his back. Offsets and sizes are in the bone's frame at scale 1
 *  (+Y up the bone, +Z the back, +X his right); `rot` is radians; `bone`
 *  hangs a box on a bone of its own. The camera looks down on his back, so
 *  a pack is read by its top and outward face, never its front. */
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
  /** the blast canisters: the row's centre and pitch, in the build's bone's frame */
  canister: { at: [number, number, number]; pitch: number };
}
/** the metal on a pack, one piece of it a pack: a clasp's brass, a zip's pull,
 *  a frame's alloy */
const BRASS = 0x8a7a4a;
const ZIP = 0x9a9a92;
const ALLOY = 0x8e9298;
/** a pack's panels (a flap, a pocket, a lid): its own cloth a shade down, so
 *  the straps are the only dark */
const PANEL = 0x3a392f;
/** the bedroll's olive, strapped under the frame pack */
const BEDROLL = 0x4a4636;
/** the harness both back packs share: a strap over each shoulder, lying on
 *  the chest front and crossing its top, and a sternum strap across them.
 *  Laid out on the table's chest; the rig moves every box to the wearer's
 *  (`onWearer`) */
const HARNESS: PackBox[] = [
  { offset: [-0.1, 0.271, 0], size: [0.06, 0.024, 0.262], color: 'trim', bevel: 0.01 },
  { offset: [0.1, 0.271, 0], size: [0.06, 0.024, 0.262], color: 'trim', bevel: 0.01 },
  { offset: [-0.095, 0.14, -0.1275], size: [0.06, 0.26, 0.014], color: 'trim', bevel: 0.006, rot: [0, 0, 0.08] },
  { offset: [0.095, 0.14, -0.1275], size: [0.06, 0.26, 0.014], color: 'trim', bevel: 0.006, rot: [0, 0, -0.08] },
  { offset: [0, 0.165, -0.132], size: [0.15, 0.018, 0.01], color: 'trim', bevel: 0.004 },
];
const PACKS: Record<PackKind, PackBuild> = {
  // a messenger bag behind the right hip: the body, a flap over its top and
  // outward face with one brass clasp, and the strap, one straight run on the
  // chest from inside the bag over the left shoulder and across the front
  satchel: {
    bone: 'belly',
    boxes: [
      { offset: [0.1, 0.07, 0.165], size: [0.22, 0.16, 0.085], taper: [-0.04, -0.08], bevel: 0.022 },
      { offset: [0.1, 0.154, 0.169], size: [0.228, 0.012, 0.095], color: PANEL, bevel: 0.006 },
      { offset: [0.1, 0.095, 0.2115], size: [0.228, 0.12, 0.012], color: PANEL, bevel: 0.006 },
      { offset: [0.1, 0.04, 0.219], size: [0.036, 0.022, 0.008], color: BRASS, bevel: 0.003 },
      { bone: 'chest', offset: [-0.035, 0.1025, 0.124], size: [0.056, 0.41, 0.014], color: 'trim', rot: [0, 0, 0.656], bevel: 0.005 },
      { bone: 'chest', offset: [-0.155, 0.271, 0], size: [0.056, 0.024, 0.262], color: 'trim', bevel: 0.008 },
      { bone: 'chest', offset: [0.005, 0.1325, -0.129], size: [0.056, 0.423, 0.014], color: 'trim', rot: [0, 0, 0.894], bevel: 0.005 },
    ],
    canister: { at: [0.1, 0.1, 0.228], pitch: 0.055 },
  },
  // a daypack, square on the back and soft-cornered: a zipped pocket low on
  // its face with one pull, a grab loop on top, the harness
  backpack: {
    bone: 'chest',
    boxes: [
      { offset: [0, 0.12, 0.19], size: [0.3, 0.27, 0.13], taper: [-0.08, -0.1], bevel: 0.045 },
      { offset: [0, 0.05, 0.259], size: [0.22, 0.12, 0.02], color: PANEL, bevel: 0.016 },
      { offset: [0.07, 0.106, 0.271], size: [0.018, 0.028, 0.008], color: ZIP, bevel: 0.003 },
      { offset: [0, 0.263, 0.2], size: [0.08, 0.018, 0.022], color: 'trim', bevel: 0.008 },
      ...HARNESS,
    ],
    canister: { at: [0, 0.19, 0.262], pitch: 0.09 },
  },
  // the frame pack: a tall sack under a lid, the alloy frame read by its rails
  // up the sides and the bar over the lid, the bedroll strapped under it, the
  // harness and a hip belt round the waist with its buckle at the front
  rucksack: {
    bone: 'chest',
    boxes: [
      { offset: [0, 0.16, 0.2], size: [0.32, 0.42, 0.16], taper: [-0.06, -0.08], bevel: 0.04 },
      { offset: [0, 0.39, 0.205], size: [0.33, 0.07, 0.17], color: PANEL, bevel: 0.035 },
      { offset: [-0.172, 0.2, 0.13], size: [0.022, 0.52, 0.022], color: ALLOY, bevel: 0.006 },
      { offset: [0.172, 0.2, 0.13], size: [0.022, 0.52, 0.022], color: ALLOY, bevel: 0.006 },
      { offset: [0, 0.46, 0.13], size: [0.366, 0.022, 0.022], color: ALLOY, bevel: 0.006 },
      { offset: [0, -0.1, 0.2], size: [0.36, 0.09, 0.1], color: BEDROLL, bevel: 0.042 },
      { offset: [-0.1, -0.1, 0.2], size: [0.022, 0.096, 0.106], color: 'trim', bevel: 0.004 },
      { offset: [0.1, -0.1, 0.2], size: [0.022, 0.096, 0.106], color: 'trim', bevel: 0.004 },
      ...HARNESS,
      // the hip belt: four thin sides, since a box round the waist reads as a
      // slab from above
      { bone: 'belly', offset: [-0.162, 0.05, 0], size: [0.02, 0.05, 0.232], color: 'trim', bevel: 0.006 },
      { bone: 'belly', offset: [0.162, 0.05, 0], size: [0.02, 0.05, 0.232], color: 'trim', bevel: 0.006 },
      { bone: 'belly', offset: [0, 0.05, 0.116], size: [0.334, 0.05, 0.016], color: 'trim', bevel: 0.006 },
      { bone: 'belly', offset: [0, 0.05, -0.116], size: [0.334, 0.05, 0.016], color: 'trim', bevel: 0.006 },
      { bone: 'belly', offset: [0, 0.05, -0.125], size: [0.04, 0.034, 0.01], color: ALLOY, bevel: 0.003 },
    ],
    canister: { at: [0, 0.1, 0.287], pitch: 0.09 },
  },
};

/** the solids `render/sacred.ts` can draw (`render.beyond.colonnade.kinds`) */
export type SolidKind = 'tetra' | 'cube' | 'octa' | 'dodeca' | 'icosa' | 'merkaba';

/** Fixed pool sizes the sim and the renderer share: every array and mesh is
 *  allocated at these once, at construction. Not a per-board knob. */
export const POOLS = {
  /** live zombies on a board at once; the puppet mesh is sized from this and
   *  `corpses`. Posing is CPU: the dev readout's render time is the test. */
  zombies: 96,
  drops: 8,
  /** frozen bodies kept on the floor: as many as can be alive */
  corpses: 96,
  /** the set's boxes: capacity, not cost. The dresser refuses a scene that
   *  will not fit; tests hold every board under 90 % of it. */
  props: 3000,
  /** round props (`PropBox.round`): a cylinder mesh and a draw of their own */
  round: 96,
  /** a tree's limbs (`PropBox.bark`): welded, so a mesh and a draw of their own */
  bark: 1200,
  /** a parked car is four lenses, and the deck is lined with them */
  lit: 360,
  decals: 220,
  practicals: 32,
  litter: 26,
  mist: 14,
  /** real lamps a scene may grant: lamp-field casters, never GPU lights */
  lights: 8,
};

export const RENDER = {
  /** A phone pays in fill and refresh, not draw calls; the `f` readout on a
   *  device is the test (docs/systems/performance.md). */
  perf: {
    /** frames rendered a second, at most: every Nth frame, N the display's
     *  rate over this, floored (`app/pace.ts`) — 120 → 60, 144 → 72, 90 is 90 */
    fps: 60,
    /** …and at most this under a screen, where the street does not tick */
    menuFps: 30,
    /** under a screen the key's shadow map redraws only on a camera move, a
     *  dressed board, and every this many seconds (`Stage.shadowsLive`) */
    menuShadowEvery: 1,
    /** a phone is a screen whose shorter CSS side is under this, px; else
     *  `wide`. Decided at boot; `?quality=` overrides. */
    phoneUnder: 500,
    tiers: {
      /** the key's shadow map, texels a side, and the pixel ratio cap (the
       *  HUD is DOM, so it stays crisp); under the cap, `adapt` */
      phone: { shadow: 1024, pixelRatio: 2 },
      wide: { shadow: 2048, pixelRatio: 2 },
    },
    /** The pixel ratio follows the frames (`app/governor.ts`): down only while
     *  frames are missed in play and by the GPU (fewer pixels cannot help a
     *  CPU-bound frame), back up after clean ones. `auto` quality only. */
    adapt: {
      /** the ratios it steps between, the tier's cap first */
      steps: [2, 1.75, 1.5],
      /** shares of `fps`: under `low` frames are missed, at `high` they are clean */
      low: 0.9,
      high: 0.97,
      /** seconds the rate is smoothed over */
      window: 1,
      /** seconds of missed frames before a step down */
      settle: 2,
      /** seconds of clean frames before a step up, doubling to `holdMax` if undone */
      hold: 8,
      holdMax: 64,
      /** a frame whose own work is over this share of the cap's is the CPU's */
      work: 0.75,
      /** seconds not judged after a screen, a pause or a boot */
      quiet: 0.5,
    },
  },
  /** The camera (`render/camera.ts`): perspective, straight up the lane,
   *  never a yaw or a roll, so the paddle stays a horizontal line and a drag
   *  maps to it directly. The eye is solved: the screen's bottom pinned
   *  `marginBottom` below the arena, then the far point on the top edge (a
   *  wide window) or the lane plus `margin` across the width (a phone). */
  camera: {
    /** from straight down, blended by aspect between `between[0]` (a 20:9
     *  phone) and `between[1]`; a tall screen gives the sky more as it lowers */
    pitch: { phone: 42 * DEG, wide: 50 * DEG, between: [393 / 852, 1.6] },
    /** the convergence: the sill row's on-screen scale over the paddle row's
     *  (1 is orthographic) — a ratio, since one fov converges differently on
     *  every screen. Lower costs sight at the far end, the guardrail. */
    farScale: 0.74,
    /** the slide with the paddle: `gain` of its x, lerped tight at `rate` —
     *  a lagging camera reads as drift under the thumb */
    follow: { gain: 0.15, rate: 12 },
    /** the punch-in, the one camera move in play: in the 900 ms before a
     *  result screen the eye dollies `in` of the way toward the bearer. Never
     *  in a rally, where a zoom changes what a drag maps to. */
    punch: { in: 0.4, rate: 5 },
    /** the menu dolly: under Tonight the camera slides `slide` units
     *  down-lane so the lamps read through the page (in at `in`, home at
     *  `out`, 1/s). Much past 10 shows the end of the set. */
    menu: { slide: 7, in: 1.2, out: 5 },
  },
  /** a quiet choice on Tonight fades the old board off the new (`render/dissolve.ts`) */
  dissolve: { seconds: 0.5 },
  /** How far the ball and drops step along the ray to the eye
   *  (`render/lift.ts`): pure depth, so they draw on the same pixel and win
   *  over a corpse. `far` with nothing living within `reach`, sliding to
   *  `near` at contact, where a live body must still occlude. Re-run `npm run
   *  lift` when the pitch or a body changes (docs/measurements/lift.md). */
  chromeLift: { far: 1.37, near: 0.08, reach: 0.5 },
  /** world units kept visible beside the lane at the paddle's row; each 0.1
   *  costs about 1 % of the ball's size on a tall phone */
  margin: 0.5,
  /** …above the far point on a height-bound wide window, and below the
   *  arena's near edge on every screen, where the frame's bottom is pinned */
  marginTop: 0.3,
  marginBottom: 1.0,
  /** how much corridor above the ball's ceiling the camera shows; less than
   *  `spawn.at`, so nothing pops into existence on screen */
  lead: 2.7,
  /** …and how far the set reaches: it ends in the haze at a junction */
  corridor: CORRIDOR,
  /** …and below the paddle's edge: the floor a tall phone shows under the line */
  apron: 3,
  /** The murk (`render/fog.ts`), stated up the lane in arena units, not view
   *  depth. Nothing in play is ever fogged: you must see what you hit. */
  fog: {
    /** units past the ball's ceiling it begins; keep it clear of the sill,
     *  or the two read as one cut across the picture */
    from: 1.2,
    /** …and over how many units it closes, at the hour's `fogSpan` of 1.
     *  `from + depth` may not pass `spawn.at − spawn.jitter` (3.4). */
    depth: 2.2,
    /** …over how many units the deep haze closes (no height term, so it takes
     *  rooftops too); longer than `depth`, shorter than the corridor */
    hazeDepth: 6.5,
    /** where the deep haze plateaus: what stands up out of the murk keeps
     *  this much less of its colour — a silhouette, like a skyline in fog */
    hazeMax: 0.93,
    /** `k` in `1 − exp(−k·u²)`, u the fraction from `from` to the far end: a
     *  flat foot and a fast close, which Beer-Lambert cannot give. */
    close: 5.3,
    /** the height at which it is half as dense: it lies in the street */
    half: 4.5,
    /** units the leading edge wanders either way, so the murk reaches down
     *  the street in tongues instead of drawing a horizontal band */
    billow: 1.4,
    /** how much its brightness varies with the same shape (the deep end's texture) */
    mottle: 0.12,
  },
  /**
   * The key's shadow map, the one real-time shadow: affordable because one
   * box, refitted to the view each frame, holds the whole 9 × 24 arena. The
   * lamps throw sprites (`set/light.ts`); each light has one shadow system.
   */
  keyShadow: {
    /** off means no key shadow at all: a performance escape hatch */
    on: true,
    /** the most the fitted box ever holds: half-width, world units */
    extent: 28,
    /** The fit (`fitShadow`): each frame the box fits what the camera sees,
     *  between the ground at `low` (or `Stage.shadowFloor`) and `high`, rays
     *  capped at `reach` and at the murk — grown by `margin` and the penumbra,
     *  rounded up to `step` so the texel holds still (docs/measurements/performance.md). */
    fit: { low: -1, high: 7, reach: 60, margin: 0.4, step: 0.5 },
    /** a set box whose centre is past the corridor's end plus this casts
     *  nothing (`depthCutAt`), or the junction shadows the whole street */
    farCast: -0.5,
    /** how deep along the light: depth range, not texels, so generous */
    far: 120,
    /** acne defences: `normalBias` does the work (the ground's normal is up
     *  and the key low); a large depth bias detaches a shadow from its feet */
    bias: -0.0004,
    normalBias: 0.05,
    // the blur and the darkness are the hour's (`SkyDef.shadowSoft`,
    // `shadowStrength`); the filter is `render/shadowmap.ts`
    /** the floor on the key's elevation, degrees — a safety net: below about
     *  10° a grazing depth pass is mostly acne. It clamps the light itself. */
    minElevation: 11,
  },
  /** the tone map's exposure (the curve is Neutral, never filmic) */
  exposure: 1.1,
  /** the floor's budget: a faded corpse sinks over `corpseSink` s and is drawn
   *  no more, and at most `corpseKeep` are drawn (the oldest sink early). The
   *  sim's corpse ring, replay state, is untouched. */
  corpseSink: 1.6,
  corpseKeep: 24,
  /** seconds over which a settled corpse fades toward the floor's colour */
  corpseFade: 10,
  /** Dismemberment (`render/parts.ts`), presentation only: the sim never
   *  learns limbs exist. A costly hit takes an arm at the shoulder; a kill
   *  throws a part, the head only on a kill (lit eyes say a body runs). Keyed
   *  off (id, gen), so a seed breaks the same way every run. */
  dismember: {
    /** detached parts kept at once — a ring, the oldest reused */
    pool: 24,
    /** launch u/s: base + the body's knock × the ball's (a runner's arm sails) */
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
  /** seconds the world holds still after a brute goes down: no ticks, a dt
   *  of 0 to puppets, fx and sprites, the shake and clock running on. A brute
   *  only — on every walker it stutters. The replay never learns of it. */
  hitstop: { brute: 0.07 },
  /** The void's sky (`render/stars.ts`): points on a shell of `radius` wheeling
   *  at `drift` rad/s — slow, since a phone's frame is 13° across. Everything
   *  is placed at a frame point (`ndc`, −1..1) and unprojected, never at a
   *  direction: the `band`, the planet (kept under the ball), a meteor's birth. */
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
    /** drawn as a graticule in `wire`, the Lodge's cyan: not rendered yet */
    planet: { ndc: [-0.8, 0.55] as [number, number], size: 16, gain: 0.7, wire: 0x5fdcff },
    meteor: { every: [4, 10] as [number, number], life: 0.8, length: 26, head: 7, ndc: { x: [0.6, 0.98] as [number, number], y: [0.3, 0.9] as [number, number] } },
  },
  /** Beyond the Lodge's platform (`render/beyond.ts`): the last place the
   *  simulation renders, coming apart past the rail — mirrored about the lane,
   *  marble for what is rendered and `code` cyan for what is not, each tile and
   *  column solid, then wire, then gone. See docs/systems/render-set.md. */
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
      /** where each column's render stops, and how much lower at full pressure */
      solid: [-3.5, 0.2] as [number, number], press: 4.5,
      capital: { r: 0.62, lift: 1, rate: 0.2, gain: 0.7 },
      /** down the row from the near end; the last pair carries `sentinels` */
      kinds: ['tetra', 'cube', 'octa', 'icosa'] as SolidKind[],
      wire: 0.4,
    },
    metatron: { at: [4.5, 14, -13] as [number, number, number], r: 3.3, sides: 48, rate: 0.01, gain: 0.16, width: 0.16 },
    grid: {
      h: -28, spacing: 4, scroll: 0.5, gain: 0.38, fade: 120, size: 520,
      ripple: { speed: 9, width: 1.6, life: 3, gain: 1.4 },
    },
    /** Penrose's triangle on the last pair by the porch; `lift` over the top */
    sentinels: {
      lift: 1.4, length: 2.2, width: 0.48, roll: 0.06,
      /** its darkest face stays lighter than the night, or it reads as a chevron */
      tones: [0xe6e0d4, 0x9a8fb8, 0x62588c] as [number, number, number],
    },
  },
  /** the clear ceremony's street beats, presentation only (`ui/screens/run.ts` tallies) */
  ceremony: {
    /** presentation time through the punch-in on a cleared board; a loss gets none */
    slow: 0.35,
    /** seconds (slowed) the ball flies home to the hand; must finish inside
     *  the 900 ms, or it pops out as the chrome hides */
    recall: 0.2,
    /** 1/s the breach line's red dies on a cleared board; a loss keeps it */
    redOut: 3.5,
    /** the dawn ending winds the clock to `to` (or `rise` hours on, if later)
     *  over `seconds` of real time; `scripts/smoke.mjs` proves it */
    dawn: { to: 8.5, rise: 2, seconds: 7 },
  },
  /** Cloth (`gait.ts` `swingPiece`): what hangs off a body swings on a spring
   *  toward plumb, under-damped so a stop rocks; `maxDt` caps a step. Drives
   *  in radians: the horde's walk, the tail's share of it, the bearer's step. */
  cloth: {
    omega: 11, zeta: 0.3, maxDt: 1 / 30,
    horde: { drag: 0.2, sway: 0.1, swayZ: 0.08, lat: 0.3, turn: 0.08, hit: 0.8, hitSide: 0.6 },
    tail: { drag: 0.8, step: -0.7, hit: 0.5, side: 0.7 },
    bearer: { speed: 0.05, accel: 0.006, side: 0.7, kick: 0.35, bob: 3, fore: 0.6 },
  },
  /** The character light (`cel.ts` `CEL_CHARACTER`), the horde's and the
   *  bearer's alone: a `rim` of the key on edges that face it, a saturating
   *  `terminator` warmed on skin, and a `ramp` darker at the feet than the
   *  head (world height). It only darkens: a head over 1 out-shouts the
   *  ball at noon. */
  character: {
    rim: { gain: 0.55, power: 3, tint: 0.45 },
    /** a gear box's bevel when its row says none, at scale 1 */
    gearBevel: 0.014,
    terminator: { width: 0.34, sat: 0.55, warm: [1.14, 0.98, 0.84] },
    ramp: { from: 0.1, to: 1.65, low: 0.84, high: 1 },
    /** a body's lit colour pulled back toward its kind's hue, `keep` × how
     *  night it is, so moonlight does not turn every kind one blue */
    hue: { keep: 0.6 },
    /** The joined body (`render/shapebox.ts`, `render/body.ts`): `weld` is how
     *  much of a joint's bend its box ends share (0 rigid boxes, 1 a closed
     *  knee, elbow and spine); `round` how far a cloth or skin box shades as
     *  the ellipsoid inside it (0 flat faces, 1 a pebble), objects staying
     *  square; `overlap` how far past an ankle or a wrist the foot and hand
     *  reach into the limb, metres at scale 1; `follow` the share of an arm's
     *  turn its shoulder cap takes while the arm swings low, and past
     *  `raise.from` (radians of the arm's turn off rest) the cap takes a
     *  fixed share more of each radian the arm turns, just enough to ride
     *  the arm whole at a half-turn (`capShare`) — a cap left at half the
     *  turn of an arm raised over the head juts out beside the chest and
     *  reads as a second arm, a cap that catches up faster than the arm
     *  turns flicks, and one short of whole at a half-turn flips across it. */
    joints: { weld: 1, round: { cloth: 0.45, skin: 0.6 }, overlap: 0.012, follow: 0.45, raise: { from: 60 * DEG } },
    /** The horde's face (`render/puppet.ts`): the mouth glows `mouth` of the
     *  eyes' colour; a body's eyes are mismatched by up to `mismatch` (one
     *  bigger, one smaller) and pop by `pop` as it lunges; the jaw hangs open
     *  `gape` (rad) and chomps `chomp` deeper at `hz` while it comes on. */
    face: { mouth: 0.35, mismatch: 0.3, pop: 0.35, gape: 0.14, chomp: 0.34, hz: 2.4 },
    /** a bandaged hand's wrap (`ZombieDef.wear`), lit by the hour as the looks are */
    bandage: 0xc9bea2,
  },
  /** The shield-bearer (`render/paddle.ts`, `render/bearer.ts`), still the
   *  HUD (docs/screens/hud.md): the rim's segments are the pips, the pack's
   *  canisters the blast charges, the side frames an active's charges, the
   *  rim's hue a drop state. State colours live here; a row brings only its
   *  shield's body and rim. */
  paddle: {
    /** his own light from behind and above, through the balls' per-instance
     *  term, `gain` × how night it is, so the player finds him at night;
     *  `from` in sim axes (across, up the lane, up) */
    hero: { color: 0xdfe6ff, gain: 0.5, from: [0, -0.55, 0.84] },
    /** what every shield shares; height and parts are the row's
     *  (`PaddleDef.build`). Its base is the box's front edge; `tilt` leans it back. */
    shield: {
      tilt: 12 * DEG,
      thick: 0.07,
      /** how far a catch kicks it back and a bash drives it forward, units */
      kick: 0.1,
      bash: 0.22,
      /** a cut's follow-through: rad it turns toward where the ball went at
       *  a full swing, rising over `in` s, held `on`, eased back over `out` */
      follow: { yaw: 0.24, in: 0.04, on: 0.07, out: 0.3 },
      /** the back rib, the handles, and the side frames on a row with no active */
      frame: 0x1f2329,
      /** the glowing top strip, a segment a pip, under the ball's core; the
       *  segments sit either side of `headGap`, which the head covers */
      rim: { height: 0.045, depth: 0.075, glow: 0.8, gap: 0.06, headGap: 0.62, off: 0x1a2326 },
      /** …or a lamp a segment, on a build whose rim is `lamps` */
      lamp: { w: 0.11, h: 0.08, d: 0.09 },
      /** the side frames: an active's charges, in the rim's colour while held */
      cap: { w: 0.07, dark: 0x0c0e12 },
      /** a waiting ball is held in the free hand by the head, since where the
       *  sim seats it is hidden behind the bearer from this camera. Its centre
       *  in his root frame, x mirrored to the holding side; the serve blends
       *  it to the sim's ball over `ballFx.serveBlend`. */
      hold: { x: 0.52, y: 1.26, z: -0.06 },
      /** grounded and leaned on him between boards: the lean, and his standoff */
      rest: { tilt: 0.35, standOff: 0.34 },
      /** fallen forward, on the overrun */
      down: { tilt: -1.15 },
      /** bare hands (a build with no parts): palms bracketing the box, `inset`
       *  from its ends, `height` up and `z` back; a catch gathers them
       *  `gather` of the absorb. A held ball goes over the head in both hands
       *  (`hold`), where this camera sees it: just clear of the head, and low
       *  enough for the palms to meet it with the elbows still bent — any
       *  higher and the arms run out before the ball does. */
      hands: { inset: 0.06, height: 0.26, z: 0.02, gather: 0.7, hold: { y: 1.16, z: -0.12 } },
    },
    /** the bearer: the horde's bones in a person's own clothes (`Look`), lit
     *  by the hour like the horde; gear coloured `'row'` takes the colour of
     *  the shield they carry */
    bearer: {
      /** how far behind the box's centre the pelvis stands while braced, so
       *  the hands reach the shield with the elbows just short of straight */
      standOff: 0.38,
      /** the blast canisters on the pack, held and spent */
      canister: { lit: 0xfff4d6, dark: 0x0c0e12 },
      /** the lean: radians per u/s sideways, capped, on an under-damped spring */
      leanPerSpeed: 0.055,
      leanMax: 0.38,
      leanOmega: 14,
      leanZeta: 0.7,
      /** seconds between re-grips, the standing bearer's idle break */
      regripEvery: 9,
      /** the Keeper's dive, seconds from the save: the stretch (the sim has
       *  already rebounded the ball), the landing, the lie, the get-up — `up`
       *  outlasts the sim's `down`, which reads as scrambling. `shift` is the
       *  pelvis's throw at scale 1; `bounceHz` the set position's bob. */
      dive: { stretch: 0.09, land: 0.3, hold: 0.42, up: 0.8, shift: 0.5, bounceHz: 2.1 },
      /** the stepped scan (`Motion.idle`, the Relief's and the Scout's):
       *  `steps` fixes across ±`arc`, one every `every` s, at rest */
      scan: { steps: 7, arc: 0.7, every: 0.9 },
      /** the feet's styles (`Motion.step`): how much the lead and the trailing
       *  foot lift in a side-step; the keeper's `hop`, `h` metres at scale 1
       *  and the knees tucked `tuck` rad, from `from` to `full` u/s; the
       *  boxer's `weave` (Hz, and the roll and duck in rad); the scout up on
       *  the `toes` (rad); a machine's stop-motion, `tick` poses a second */
      steps: {
        lift: {
          plant: [0.45, 0.08] as [number, number], hop: [0.7, 0.7] as [number, number], weave: [0.85, 0.85] as [number, number],
          cross: [1.3, 1.15] as [number, number], tick: [0.7, 0.7] as [number, number],
        },
        hop: { h: 0.06, tuck: 0.35, from: 1.2, full: 2.6 },
        weave: { hz: 1.3, roll: 0.09, duck: 0.05 },
        toes: 0.2,
        tick: 11,
      },
      /** a cleared board's cheer (`Motion.cheer`) with the arm off the shield:
       *  seconds in, held, out */
      cheer: { in: 0.15, on: 0.7, out: 0.35 },
      /** a face's parts (`Gear.face`). A blink every `every` s (a
       *  spread, never on a beat), `time` s shut to `shut` of the eye's
       *  height, one in `double` a blink twice. The irises lead the head by
       *  `lead` of what it has still to turn, a full eye's travel at `range`
       *  radians; on show they are on the lens. A brow lifts `lift` metres at
       *  scale 1 and knits `knit` radians. */
      face: {
        blink: { every: [2.2, 5.4] as [number, number], time: 0.14, shut: 0.88, double: 0.2 },
        lead: 2.5, range: 0.8,
        brow: { lift: 0.014, knit: 0.22 },
      },
    },
    /** the pack's cloth (muted) and trim; `back` is the z on the chest's back
     *  past which a survivor's own gear is hidden — the back is the pack's */
    packs: { cloth: 0x4b4a3e, trim: 0x2b2d31, back: 0.15, tiers: PACKS },
    /** a catch flares the rim this much, decaying at `flashEase` */
    flash: 1.2,
    flashEase: 6,
    /** …and where the ball struck it takes the ball's light: `take` of the
     *  way to the ball's glow at the struck point, falling off along the rim
     *  over `spread` units, decaying at `ease` — the offset a catch was made
     *  at, on show where this camera looks */
    hit: { take: 0.85, spread: 0.4, ease: 6 },
    /** how far a drop state pulls the rim toward its own colour */
    stateMix: 0.85,
  },
  /** the hit rings (`render/view.ts`) at `opacity`, only where read: full
   *  within `near` of a ball, gone by `far`, and full anywhere while a ring
   *  says something (committed, alight, chilled, drawn, shocked, staggered) */
  rings: { opacity: 0.28, near: 1.2, far: 4 },
  /** the live hero (`render/hero.ts`): the studio's body lens, `zoom` wider
   *  and `lift` raising the aim; `tall` for a plate taller than wide. The lens
   *  orbits the survivor, not the paddle: on show he stands `rest.standOff` up
   *  the lane from its centre, his shield behind him. */
  hero: {
    zoom: 1.0, lift: 0.08, tall: { zoom: 1.4, lift: 0.1 },
    /** the display pose (`PaddleRig.showcase`): turned to face the lens, at
     *  ease before his shield. A waiting ball rides the free hand off the
     *  wearer's own trunk, the widest and deepest of the chest and the belly
     *  (`showHold`): `hold` puts its middle x out past the trunk's side, z
     *  before its front and y above the chest's foot (units); bare hands
     *  cradle it at `both`, z before the trunk's front and y from the
     *  chest's foot; a keeper's pat brings it up to `pat`, x out from the
     *  middle, for the other hand to pat its near side. Every
     *  `toss.every` seconds it goes up `toss.h` and comes down over
     *  `toss.time`, the hand following `toss.follow` of the way. The head
     *  turns `look` (radians) to the lens, and tips up `look.toss` at the
     *  top of a toss. */
    show: {
      /** the shield planted on its base as it stands against the horde,
       *  square to the lens and `back` behind him down the lens's line, so
       *  it is centred on him: his barricade, framing him and hiding nothing */
      shield: { back: 0.36 },
      hold: { x: 0.134, y: 0.02, z: 0.073 },
      pat: { x: 0.06, y: 0.13, z: 0.21 },
      /** the hand under a held ball: its wrist `under` below the ball's
       *  underside and `back` toward him, so the ball sits on the palm's middle;
       *  bare hands at its sides, their wrists `side` below its middle */
      palm: { under: 0.035, back: 0.06, side: 0.025 },
      both: { y: -0.08, z: 0.19 },
      toss: { h: 0.34, every: 3.6, time: 0.62, follow: 0.3 },
      look: { yaw: 0.32, pitch: 0.06, toss: 0.16 },
      /** between tosses, `at` s after one, an idle of `time` s: the role's
       *  (`Motion.show`) every other toss, a trait's habit (`Manner.habit`)
       *  on the ones between */
      idle: { at: 0.9, time: 2.2 },
    },
  },
  /** Light on the ground (`render/groundlight.ts`): every light on the road is
   *  summed into its irradiance and stepped by one rule — `bands` tones `hard`
   *  of the way from the falloff, smooth under the first step, each step moved
   *  by the grain and a wander (`edge`) so it is never a compass line. `max`
   *  moving lights, balls first; `spare` slots a fire leaves for pickups;
   *  `core` a moving light's hot spot; `gain` sprite brightness to irradiance. */
  groundLight: { max: 16, spare: 4, bands: 2, hard: 0.8, edge: { grain: 0.15, wander: 0.18 }, core: 1.2, gain: 16 },
  /** a body over an edge onto nothing (`ground.drop.void`): it tips over the
   *  rail, falls under `gravity` drifting out at `drift` u/s and tumbling,
   *  and shrinks away over the last `dim` of `seconds` (`vfx.derez`) */
  abyss: {
    /** the shove over the rail, u/s, dying over `ease` s: enough to clear the walk */
    kick: 2.4, ease: 0.3,
    /** seconds going over the rail before gravity has it */
    hold: 0.25,
    /** slow, so a body is seen coming apart before it leaves the frame */
    gravity: 6.5, drift: 1.4,
    /** radians a second end over end, per body, reached over `spinUp` seconds */
    spin: [1.6, 3.2] as [number, number], spinUp: 0.4,
    /** the flail as it goes: radians of swing and cycles a second */
    flail: 0.55, flailHz: 2.6,
    seconds: 1.7,
    /** the last share of its time: it shrinks to nothing, flaring pale */
    dim: 0.5,
  },
  /** The breach line's light, painted in the road (`render/groundlight.ts`):
   *  a band `reach` up the lane and `below` onto the apron, brighter mid-lane
   *  by `centre`; `road` at rest and on a pulse; `bodies` the same red on what
   *  stands within `reach`, never the bearer. Never a GPU light: that is paid
   *  on every fragment. */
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
    warden: 0x8fa3b8,
    corpse: 0x3a3d45,
    /** what flies off the wall when the ball hits it */
    chip: 0x8e8c88,
    /** what flies out of a body: ichor, never red — gore is decoration, never information */
    gore: 0x4a5cc8,
    /** a body's stain, multiplied in: the same ichor gone dark on the road */
    blood: 0x1c2456,
    multi: 0x4fd1ff,
    pierce: 0xc07cff,
    blast: 0xff9a3c,
    stagger: 0xffffff,
    /** the fallen's ring and light with no balls; with balls, the one it carries most */
    fallen: 0xffa040,
  },
  /** the fallen's pool, day or night, so the body with your pack is found */
  fallen: { pool: 1.3, gain: 0.7 },
};
