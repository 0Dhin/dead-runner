// THE PARTICLES (2026-09-20). Every soft thing that is not a box — flame,
// sparks, smoke, frost, dust, ichor mist — is a SPRITE from two pooled
// meshes (`render/vfx.ts`): an additive ENERGY pool for anything that is
// light, and a normal-blend MATTER pool for anything that is stuff. Two
// draw calls for the whole vocabulary, none in the depth pass, and what a
// phone feels is FILL, so the levers here are sprite size and how many are
// alive — both bounded by the pools.
//
// A PUFF IS A ROW (`PuffDef`): which pool, which cells of the baked atlas,
// how long it lives, how big it starts and how it grows, how it moves, and
// the three colours it passes through. An effect is a few puffs fired
// together; nothing below is a code path.
//
// MOTION IS THE READ, NOT COLOUR — the drops' law applied to weather. FIRE
// RISES and flickers: a lick spawns at its source, climbs, shrinks and goes
// yellow → orange → dark red in under half a second, sparks fly ballistic
// and smoke grows and fades behind. FROST FALLS and lingers: crystals drift
// down almost still, glints twinkle in place, a pale breath rolls off a
// chilled body. Opposite signatures, so the two never read as each other in
// the fog or at a phone's size.
//
// DRAWN FLAT, ERODED, STRETCHED (the second pass, after Breath of the Wild):
// a sprite is a few flat tones with a hard edge (`tones`), it disappears by
// EROSION — a noise threshold eating it from the thin edges inward over the
// `erode` window of its life — rather than by fading, a puff with `stretch`
// turns along its own motion and lengthens with speed, and every one pops
// in over the first `pop` of its life. The first pass was soft gradients
// that faded, and at a phone's size a lick read as a glow blob and smoke as
// fog; measured on the stills, not reasoned.
//
// THE ATLAS IS BAKED, NOT SHIPPED. Ten cells drawn at boot by `paint.ts`
// the way the glow ramp is — four flame licks, a soot puff, a spark, a
// six-point flake, a hard shard, a spiky star, a ray — so nothing binary
// enters the repo (ASSETS.md's rule) and a cell is a function, tunable
// like everything else. A cell is COVERAGE, a CORE mask and an EROSION
// noise; colour is always the puff's.

export type SpritePool = 'energy' | 'matter';

/** the baked atlas: cell indices into a `cols × rows` sheet of `cell` px */
export const ATLAS = {
  cell: 64,
  cols: 4,
  rows: 3,
  /** the four licks are variations of one shape, seeded; a trail picks
   *  among them so no two neighbours are the same lick */
  flame: [0, 1, 2, 3],
  soot: 4,
  spark: 5,
  flake: 6,
  shard: 7,
  /** the detonation's core: eight points */
  star: 8,
  /** a streak, tapering both ends — a ray or a spark stretched */
  ray: 9,
} as const;

export interface PuffDef {
  pool: SpritePool;
  /** atlas cells to draw one of, at random */
  cells: readonly number[];
  /** seconds alive, drawn between */
  life: readonly [number, number];
  /** size at birth (units, the quad's edge), drawn between … */
  size: readonly [number, number];
  /** … and the size at death, as a multiple of it: under 1 shrinks */
  grow: number;
  /** speed at birth along the direction it is fired in (units/s) */
  speed: readonly [number, number];
  /** vertical speed added to that, units/s — up for heat, down for frost */
  rise: number;
  /** units/s², negative down */
  gravity: number;
  /** 1/s the velocity bleeds off */
  drag: number;
  /** spin about the view axis, rad/s, ± per particle (ignored when it
   *  stretches: a stretched sprite faces its motion) */
  spin: number;
  /** the colour at birth, halfway, and death — multiplied into the cell */
  ramp: readonly [number, number, number];
  /** alpha at birth and at death … */
  alpha: readonly [number, number];
  /** … after fading in over this fraction of its life (0 is born full) */
  fadeIn: number;
  /** THE EROSION WINDOW: the fractions of its life between which the noise
   *  threshold runs 0 → 1 and eats the sprite away. [1, 1] never erodes. */
  erode: readonly [number, number];
  /** how much it lengthens along its motion per unit/s of speed as the
   *  camera sees it; 0 keeps a spinning quad */
  stretch: number;
  /** the fraction of its life it takes to pop to full size from a third */
  pop: number;
  /** positional scatter at birth, units */
  jitter: number;
  /** a step along the ray to the eye at birth (`render.chromeLift`'s idea):
   *  a flame on a body's chest is INSIDE the body's box, and a quad centred
   *  there is clipped by it; a step toward the eye puts it on the near
   *  face where the camera sees it */
  lift: number;
}

/** what kind of weather a ball row trails (`BallDef.wake`) */
export type WakeKind = 'fire' | 'frost';

const FIRE = {
  // MEASURED ON A PHONE STILL (2026-09-20): at 0.26–0.48 s and 0.24–0.42
  // units a lick was a dot behind the ball at 860 px across, and the trail
  // read as a comet's smoke with no fire in it; longer and bigger it is a
  // tail of flame, and the pool is nowhere near full (~70 alive at cap
  // pace against 640). It erodes over its second half and leans into its
  // rise a little.
  lick: {
    pool: 'energy', cells: ATLAS.flame, life: [0.4, 0.7], size: [0.3, 0.55], grow: 0.55,
    speed: [0, 0.35], rise: 1.3, gravity: 0, drag: 1.6, spin: 1.2,
    ramp: [0xfff4b8, 0xff7a1e, 0x7a1a04], alpha: [1, 0.6], fadeIn: 0.05, erode: [0.45, 1], stretch: 0.08, pop: 0.12,
    jitter: 0.07, lift: 0.2,
  } satisfies PuffDef,
  /** a spark is a STREAK: the ray cell, stretched along its flight */
  spark: {
    pool: 'energy', cells: [ATLAS.ray], life: [0.4, 0.9], size: [0.06, 0.11], grow: 0.5,
    speed: [1.0, 2.6], rise: 2.4, gravity: -7, drag: 0.9, spin: 0,
    ramp: [0xfff8d8, 0xffb040, 0xff3a08], alpha: [1, 0.5], fadeIn: 0, erode: [0.6, 1], stretch: 0.28, pop: 0,
    jitter: 0.05, lift: 0.2,
  } satisfies PuffDef,
  /** smoke is LIT BY THE FIRE UNDER IT: born warm, cooling to soot, its
   *  top band the lit side and its bottom the shade — which is what makes
   *  it read at night, where a dark blob over a dark road was nothing */
  // MEASURED TWICE: a dark blob was nothing at night; lifted a fifth of
  // the way to white it was a chain of pale bubbles. It is soot with a
  // warm underside now, torn from early in its life, and the lit band is
  // a hint (`tones.matter.lift`), which is what smoke over a fire is
  smoke: {
    pool: 'matter', cells: [ATLAS.soot], life: [1.0, 1.6], size: [0.26, 0.4], grow: 2.0,
    speed: [0, 0.3], rise: 0.85, gravity: 0, drag: 1.2, spin: 0.7,
    ramp: [0x9a4a22, 0x2e2420, 0x141110], alpha: [0.45, 0.2], fadeIn: 0.1, erode: [0.15, 1], stretch: 0, pop: 0.15,
    jitter: 0.1, lift: 0.25,
  } satisfies PuffDef,
  /** THE WAKE a fire ball trails: licks per unit travelled, licks per
   *  second at rest (a waiting fireball still burns in the bearer's hand),
   *  and every nth lick brings a spark or a smoke puff */
  wake: { perUnit: 9, rest: 9, sparkEvery: 3, smokeEvery: 4 },
  /** A BURNING BODY: licks per second over its height, the same every-nth
   *  for sparks and smoke, the flames drawn between these fractions of the
   *  body's height, and how long a burned corpse keeps burning as picture */
  body: { rate: 28, sparkEvery: 4, smokeEvery: 5, height: [0.15, 0.95] as const, corpse: 2.2, corpseRate: 7 },
  /** the moment a body CATCHES: a flare of licks and sparks */
  flare: { licks: 6, sparks: 8 },
  /** a tick of fire damage (`burn` event): a small flare */
  tick: { licks: 3, sparks: 2 },
  /** the fire going out: smoke */
  out: { smoke: 3 },
  /** the halo's flicker (`BallDef.flicker` scales it): how fast and how
   *  much the fireball's glow breathes */
  flicker: { hz: 11, depth: 0.22 },
  /** the colour a burning body's hit ring takes, and the ember the puppet
   *  is pulled toward — the fire's own orange-red, a step off blast's amber
   *  and nowhere near breach's red */
  ring: 0xff5a14,
  ember: 0xff6a1a,
  /** what a burning body lights itself with, from within (`glowLight`) */
  glow: { r: 1.0, g: 0.38, b: 0.08, gain: 0.85 },
  /** …AND THE ROAD UNDER IT (the second pass): a warm pool the body's own
   *  radius wide, breathing with the flames — the ball already lays one,
   *  and it is most of what makes its fire read as light */
  pool: { size: 1.35, gain: 0.32, colour: 0xff7a2a, corpseGain: 0.18 },
  /** the scorch a burned body or a blast leaves on the road: size in
   *  units, seconds it lasts, darkness */
  scorch: { size: 1.1, life: 28, blast: 2.2, dark: 0.75 },
};

const FROST = {
  /** the trail: CRYSTALS — hard-edged shards tumbling down, not soft
   *  flakes; Breath of the Wild's ice is geometric and crisp */
  crystal: {
    pool: 'energy', cells: [ATLAS.shard], life: [0.7, 1.1], size: [0.11, 0.2], grow: 0.75,
    speed: [0, 0.25], rise: -0.5, gravity: -0.6, drag: 1.0, spin: 4.0,
    ramp: [0xf4ffff, 0xa8e6ff, 0x5cc8ff], alpha: [1, 0.7], fadeIn: 0.1, erode: [0.6, 1], stretch: 0, pop: 0.1,
    jitter: 0.12, lift: 0.15,
  } satisfies PuffDef,
  /** clinging to a chilled body: flakes, a little bigger than they were */
  flake: {
    pool: 'energy', cells: [ATLAS.flake], life: [0.6, 1.0], size: [0.12, 0.2], grow: 0.7,
    speed: [0, 0.25], rise: -0.35, gravity: 0, drag: 1.0, spin: 2.0,
    ramp: [0xeafcff, 0xa8e6ff, 0x5cc8ff], alpha: [0.95, 0.3], fadeIn: 0.15, erode: [0.5, 1], stretch: 0, pop: 0.15,
    jitter: 0.12, lift: 0.15,
  } satisfies PuffDef,
  glint: {
    pool: 'energy', cells: [ATLAS.spark], life: [0.18, 0.32], size: [0.07, 0.12], grow: 1.4,
    speed: [0, 0], rise: 0, gravity: 0, drag: 0, spin: 0,
    ramp: [0xffffff, 0xd8f6ff, 0x9fe0ff], alpha: [1, 0], fadeIn: 0.3, erode: [1, 1], stretch: 0, pop: 0.3,
    jitter: 0.16, lift: 0.15,
  } satisfies PuffDef,
  breath: {
    pool: 'matter', cells: [ATLAS.soot], life: [0.7, 1.1], size: [0.18, 0.26], grow: 2.0,
    speed: [0, 0.2], rise: 0.35, gravity: 0, drag: 1.4, spin: 0.5,
    ramp: [0xdff4ff, 0xc8e8f8, 0xb8dcf0], alpha: [0.26, 0.1], fadeIn: 0.2, erode: [0.3, 1], stretch: 0, pop: 0.2,
    jitter: 0.08, lift: 0.25,
  } satisfies PuffDef,
  /** the shatter: chunks, thrown, tumbling, hard to the end */
  shard: {
    pool: 'energy', cells: [ATLAS.shard], life: [0.5, 0.9], size: [0.12, 0.24], grow: 0.8,
    speed: [1.5, 3.5], rise: 2.5, gravity: -12, drag: 0.5, spin: 6,
    ramp: [0xf4ffff, 0xbfefff, 0x7fd4ff], alpha: [1, 0.6], fadeIn: 0, erode: [0.75, 1], stretch: 0, pop: 0,
    jitter: 0.05, lift: 0.2,
  } satisfies PuffDef,
  /** crystals per unit travelled, per second at rest, every nth a glint */
  wake: { perUnit: 5, rest: 3, glintEvery: 3 },
  /** a CHILLED body: flakes clinging per second, every nth a breath */
  body: { rate: 7, breathEvery: 4, height: [0.2, 0.9] as const },
  /** a body put down by the Frost SHATTERS: shards and glints */
  shatter: { shards: 14, glints: 8 },
  /** the rime a rebound leaves on the road: size, seconds */
  rime: { size: 1.0, life: 2.8, colour: 0x9fe4ff, gain: 0.7 },
  /** how far a chilled body is pulled toward ice in the puppet's paint */
  tint: 0.5,
};

/** dust — a brute going down, a ball on the barricade, a plank falling, a
 *  body over the edge: matter in the road's own greys, stretched as it is
 *  thrown and settling round as the drag takes the speed */
const DUST = {
  puff: {
    pool: 'matter', cells: [ATLAS.soot], life: [0.5, 0.9], size: [0.3, 0.45], grow: 2.2,
    speed: [0.6, 1.6], rise: 0.5, gravity: -0.4, drag: 1.8, spin: 0.6,
    ramp: [0x8a8078, 0x6e665e, 0x5a534c], alpha: [0.4, 0.15], fadeIn: 0.1, erode: [0.3, 1], stretch: 0.15, pop: 0.12,
    jitter: 0.15, lift: 0.2,
  } satisfies PuffDef,
  brute: 7,
  wall: 2,
  plank: 4,
  fall: 5,
};

/** ichor — the mist beside a kill's gore fan, the same cold blue-violet
 *  (`render.colors.gore`), so the fan says WHICH and the mist says BURST */
const ICHOR = {
  mist: {
    pool: 'matter', cells: [ATLAS.soot], life: [0.6, 0.95], size: [0.25, 0.4], grow: 1.9,
    speed: [0.4, 1.2], rise: 0.8, gravity: -1.5, drag: 1.5, spin: 1,
    ramp: [0x5a6cd8, 0x4a5cc8, 0x2e3a86], alpha: [0.45, 0.15], fadeIn: 0.05, erode: [0.3, 1], stretch: 0.12, pop: 0.1,
    jitter: 0.1, lift: 0.2,
  } satisfies PuffDef,
  kill: 3,
};

/** THE BLAST, staged the way Breath of the Wild stages its bomb: a spiky
 *  white core with RAYS blasting out, the shockwave ring (fx.ts's), the
 *  licks thrown outward, the debris — three fast beats — then lit smoke
 *  that lingers and dissipates slowly, the two slow ones. Thirty-six grey
 *  cubes was the whole of it before. */
const BLAST = {
  core: {
    pool: 'energy', cells: [ATLAS.star], life: [0.16, 0.24], size: [1.2, 1.5], grow: 2.0,
    speed: [0, 0], rise: 0, gravity: 0, drag: 0, spin: 3,
    ramp: [0xffffff, 0xffd090, 0xff7a2a], alpha: [1, 0], fadeIn: 0, erode: [0.3, 1], stretch: 0, pop: 0.25,
    jitter: 0, lift: 0.4,
  } satisfies PuffDef,
  ray: {
    pool: 'energy', cells: [ATLAS.ray], life: [0.18, 0.3], size: [0.22, 0.34], grow: 0.7,
    speed: [9, 14], rise: 1.5, gravity: 0, drag: 5, spin: 0,
    ramp: [0xffffff, 0xffc878, 0xff8a30], alpha: [1, 0], fadeIn: 0, erode: [0.4, 1], stretch: 0.18, pop: 0,
    jitter: 0.05, lift: 0.4,
  } satisfies PuffDef,
  lick: {
    pool: 'energy', cells: ATLAS.flame, life: [0.35, 0.6], size: [0.45, 0.75], grow: 0.5,
    speed: [3, 6], rise: 1.8, gravity: 0, drag: 2.4, spin: 1.5,
    ramp: [0xfff4b8, 0xff8a2a, 0x7a1a04], alpha: [1, 0.5], fadeIn: 0.05, erode: [0.4, 1], stretch: 0.06, pop: 0.12,
    jitter: 0.1, lift: 0.3,
  } satisfies PuffDef,
  smoke: {
    pool: 'matter', cells: [ATLAS.soot], life: [1.6, 2.4], size: [0.45, 0.65], grow: 2.4,
    speed: [1.4, 2.6], rise: 0.6, gravity: 0, drag: 1.4, spin: 0.8,
    ramp: [0x7a3e1e, 0x2a2018, 0x141110], alpha: [0.42, 0.18], fadeIn: 0.1, erode: [0.2, 1], stretch: 0.1, pop: 0.15,
    jitter: 0.1, lift: 0.3,
  } satisfies PuffDef,
  rays: 8,
  licks: 14,
  embers: 26,
  puffs: 10,
  /** the cubes kept as shrapnel — half what the old blast threw */
  cubes: 10,
};

export const VFX = {
  /** pool capacity per blend: a dead slot costs nothing, a live one is fill */
  pools: { energy: 640, matter: 320, marks: 24, lights: 32 },
  atlas: ATLAS,
  /** THE TONES a pool posterises its cells into: `bands` flat steps of the
   *  core mask, the rim at `shade` × the tint, the core lifted `lift` of
   *  the way to white. Three for light, two for stuff. */
  tones: {
    energy: { bands: 3, shade: 0.5, lift: 0.7 },
    matter: { bands: 2, shade: 0.5, lift: 0.08 },
  },
  /** every quad draws an aspect of its own between 1/this and this */
  aspect: 1.25,
  fire: FIRE,
  frost: FROST,
  dust: DUST,
  ichor: ICHOR,
  blast: BLAST,
  /** the most puffs any one call may spawn, so a flood of events cannot
   *  spend a whole pool on one tick */
  maxPerCall: 40,
};
