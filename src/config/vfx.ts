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
  /** a PIXEL: a hard square, bright in the middle — what a body in the
   *  Last Lodge comes apart into as it falls (2026-09-22) */
  pixel: 10,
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
  /** square to the screen, never turned or drawn long: a PIXEL is a pixel */
  grid?: boolean;
}

/** what a prop throws when the ball answers it (`PropReact.throws`) */
export type DebrisKind = 'glass' | 'cloth' | 'paper' | 'leaf' | 'sparks' | 'chips' | 'grit';

/** what kind of weather a ball row trails (`BallDef.wake`) */
export type WakeKind = 'fire' | 'frost' | 'arc' | 'void' | 'comet' | 'rift';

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

// THE FOUR NEW ROWS' WEATHER (2026-09-21). Each keeps the law above —
// motion is the read — with a signature none of the others has: the Arc is
// INSTANT and JAGGED (a bolt lives a fifth of a second and is gone), the
// Void is the one thing in the vocabulary that moves INWARD (motes fall
// toward the ball; a well collapses to a point), the Comet GROWS (its tail
// and its embers climb with the charge), the Rift is MIRRORED (a portal
// opens on both walls at once). All from the same cells: nothing new was
// baked for them except the sigil, which is not a sprite but a mark.

const ARC = {
  /** the static a charged ball sheds in flight and at rest: tiny sparks
   *  that jump off it and die at once, no gravity, no drift */
  spark: {
    pool: 'energy', cells: [ATLAS.spark], life: [0.08, 0.16], size: [0.05, 0.09], grow: 0.6,
    speed: [0.6, 1.8], rise: 0.2, gravity: 0, drag: 0, spin: 0,
    ramp: [0xffffff, 0xd8ccff, 0x9a80ff], alpha: [1, 0.6], fadeIn: 0, erode: [0.5, 1], stretch: 0.2, pop: 0,
    jitter: 0.06, lift: 0.2,
  } satisfies PuffDef,
  /** a BOLT SEGMENT: the ray cell laid end to end along a kinked line
   *  between two bodies (`fx.ts` builds the line), alive a fifth of a
   *  second — Breath of the Wild's shock is a flat jagged shape, not a
   *  glow. A tenth was the first cut, and on a 60 Hz phone that is six
   *  frames of the one thing this row does; and `npm run shots` waits
   *  240 ms after a case for the board card's fade, so a tenth was never
   *  in a still either (measured with a probe at the arc's own tick: it
   *  was there, and gone before the shutter) */
  bolt: {
    pool: 'energy', cells: [ATLAS.ray], life: [0.18, 0.26], size: [0.14, 0.2], grow: 0.7,
    speed: [0, 0], rise: 0, gravity: 0, drag: 0, spin: 0,
    ramp: [0xffffff, 0xe0d4ff, 0xa48cff], alpha: [1, 0.7], fadeIn: 0, erode: [0.4, 1], stretch: 0, pop: 0,
    jitter: 0.02, lift: 0.35,
  } satisfies PuffDef,
  /** the flash where a hop lands: the star cell, white to lilac, gone in
   *  a sixth of a second */
  flash: {
    pool: 'energy', cells: [ATLAS.star], life: [0.16, 0.24], size: [0.5, 0.7], grow: 1.6,
    speed: [0, 0], rise: 0, gravity: 0, drag: 0, spin: 2,
    ramp: [0xffffff, 0xe8e0ff, 0xb49cff], alpha: [1, 0], fadeIn: 0, erode: [0.3, 1], stretch: 0, pop: 0.2,
    jitter: 0, lift: 0.4,
  } satisfies PuffDef,
  /** the sparks thrown off a shocked body in a ring, streaking */
  shock: {
    pool: 'energy', cells: [ATLAS.ray], life: [0.3, 0.45], size: [0.06, 0.1], grow: 0.5,
    speed: [2.5, 5], rise: 1.2, gravity: -6, drag: 1.5, spin: 0,
    ramp: [0xffffff, 0xc8b8ff, 0x8a70ff], alpha: [1, 0.4], fadeIn: 0, erode: [0.5, 1], stretch: 0.25, pop: 0,
    jitter: 0.05, lift: 0.25,
  } satisfies PuffDef,
  wake: { perUnit: 6, rest: 8 },
  /** a bolt is this many segments per unit of its length (at least `min`),
   *  each joint kinked up to `kink` units off the straight line */
  segments: { perUnit: 4, min: 3, kink: 0.28 },
  /** a hop's landing: sparks off the body, and how long it glows from
   *  within (`Puppets.shock`) */
  hop: { sparks: 7, glowSeconds: 0.45 },
  /** what a shocked body lights itself with, from within — the burn's own
   *  term in lilac-white */
  glow: { r: 0.72, g: 0.62, b: 1.0, gain: 0.9 },
  ring: 0xb49cff,
  /** the halo's crackle: faster and deeper than a fire's breath */
  flicker: { hz: 19, depth: 0.3 },
};

const VOID = {
  /** MOTES, falling INWARD: spawned on a ring round the ball and fired at
   *  it (`Sprites.ring`) — the one inward motion in the vocabulary */
  mote: {
    pool: 'energy', cells: [ATLAS.spark], life: [0.35, 0.6], size: [0.06, 0.11], grow: 0.5,
    speed: [1.2, 2.2], rise: 0, gravity: 0, drag: 0, spin: 0,
    ramp: [0xff9cff, 0xd24bff, 0x6a1a9a], alpha: [0.9, 1], fadeIn: 0.1, erode: [0.6, 1], stretch: 0.18, pop: 0.1,
    jitter: 0.02, lift: 0.15,
  } satisfies PuffDef,
  /** a WELL closing where a body was unmade: shards from further out,
   *  faster, collapsing to the point */
  collapse: {
    pool: 'energy', cells: [ATLAS.shard], life: [0.3, 0.5], size: [0.1, 0.18], grow: 0.3,
    speed: [3, 5], rise: 0, gravity: 0, drag: 0, spin: 5,
    ramp: [0xffb0ff, 0xd24bff, 0x3a0a5a], alpha: [1, 0.8], fadeIn: 0, erode: [0.5, 1], stretch: 0.12, pop: 0,
    jitter: 0.03, lift: 0.2,
  } satisfies PuffDef,
  /** the flash as the well closes */
  flash: {
    pool: 'energy', cells: [ATLAS.star], life: [0.14, 0.2], size: [0.6, 0.8], grow: 0.3,
    speed: [0, 0], rise: 0, gravity: 0, drag: 0, spin: 4,
    ramp: [0xffffff, 0xf0a0ff, 0xd24bff], alpha: [1, 0], fadeIn: 0, erode: [0.3, 1], stretch: 0, pop: 0.2,
    jitter: 0, lift: 0.4,
  } satisfies PuffDef,
  /** motes per unit travelled and per second at rest, spawned `radius`
   *  out from the ball and falling into it */
  wake: { perUnit: 4, rest: 3, radius: 0.55 },
  /** the well a kill opens: motes collapsing from `radius`, a sigil of
   *  `sigil` units contracting over `life` seconds — and how fast the
   *  road takes the body (`Puppets`, `Corpse.taken`) */
  well: { motes: 18, radius: 1.3, sigil: 1.4, life: 0.9, take: 0.45 },
  /** THE SIGIL under the ball (`Sprites.sigil`): two layers of one mark,
   *  the outer at `size` × the ball's radius and the inner at `inner` of
   *  that, turning at their own rates the other way from each other —
   *  incommensurate, the wind's own trick, so it never repeats */
  sigil: { size: 6.5, spin: [0.9, -1.7] as const, inner: 0.58, gain: 0.55 },
  ring: 0xd24bff,
  /** how far a body being drawn has its ring pulled to the void's hue */
  tint: 0.7,
};

const COMET = {
  /** embers: small, green, hanging back a moment — the count climbs with
   *  the charge, which is what makes a full comet read as one */
  ember: {
    pool: 'energy', cells: [ATLAS.spark], life: [0.3, 0.55], size: [0.06, 0.12], grow: 0.4,
    speed: [0.1, 0.5], rise: 0.15, gravity: 0, drag: 1.2, spin: 0,
    ramp: [0xffffff, 0x8affb0, 0x1fbf5a], alpha: [1, 0.5], fadeIn: 0, erode: [0.5, 1], stretch: 0.1, pop: 0,
    jitter: 0.08, lift: 0.2,
  } satisfies PuffDef,
  /** a charged contact: rays out of the hit, the blast's staging at a
   *  third of the size, a ray per point spent */
  burst: {
    pool: 'energy', cells: [ATLAS.ray], life: [0.16, 0.26], size: [0.16, 0.26], grow: 0.6,
    speed: [5, 9], rise: 1, gravity: 0, drag: 4, spin: 0,
    ramp: [0xffffff, 0xa0ffc0, 0x3fe07a], alpha: [1, 0], fadeIn: 0, erode: [0.4, 1], stretch: 0.2, pop: 0,
    jitter: 0.05, lift: 0.35,
  } satisfies PuffDef,
  flash: {
    pool: 'energy', cells: [ATLAS.star], life: [0.12, 0.18], size: [0.5, 0.7], grow: 1.4,
    speed: [0, 0], rise: 0, gravity: 0, drag: 0, spin: 3,
    ramp: [0xffffff, 0xd0ffe0, 0x4dff88], alpha: [1, 0], fadeIn: 0, erode: [0.3, 1], stretch: 0, pop: 0.2,
    jitter: 0, lift: 0.4,
  } satisfies PuffDef,
  /** embers per unit at NO charge and at FULL, and per second at rest */
  wake: { perUnit: [2, 12] as const, rest: 2 },
  /** the trail's drawn length at no charge, as a fraction of the row's
   *  `trail`; all of it at full — the tail IS the readout */
  tail: 0.35,
  /** rays per point of charge spent on a contact */
  hit: { rays: 5 },
  ring: 0x4dff88,
};

const RIFT = {
  /** the shimmer: glints that hang a moment off the ball, rose-white */
  glint: {
    pool: 'energy', cells: [ATLAS.spark], life: [0.2, 0.35], size: [0.06, 0.1], grow: 1.3,
    speed: [0, 0.1], rise: 0.1, gravity: 0, drag: 0, spin: 0,
    ramp: [0xffffff, 0xffc0e8, 0xff7ad2], alpha: [1, 0], fadeIn: 0.3, erode: [1, 1], stretch: 0, pop: 0.3,
    jitter: 0.14, lift: 0.15,
  } satisfies PuffDef,
  /** THE PORTAL: rays thrown out of the wall in a fan, into the lane */
  ray: {
    pool: 'energy', cells: [ATLAS.ray], life: [0.22, 0.36], size: [0.26, 0.4], grow: 0.6,
    speed: [3.5, 7], rise: 0.8, gravity: 0, drag: 3, spin: 0,
    ramp: [0xffffff, 0xffb0e0, 0xff7ad2], alpha: [1, 0], fadeIn: 0, erode: [0.4, 1], stretch: 0.2, pop: 0,
    jitter: 0.04, lift: 0.3,
  } satisfies PuffDef,
  /** shards of the wall's skin, tumbling */
  shard: {
    pool: 'energy', cells: [ATLAS.shard], life: [0.3, 0.5], size: [0.08, 0.14], grow: 0.7,
    speed: [1.5, 3], rise: 1.5, gravity: -8, drag: 0.8, spin: 6,
    ramp: [0xffffff, 0xffc8ea, 0xff7ad2], alpha: [1, 0.5], fadeIn: 0, erode: [0.6, 1], stretch: 0, pop: 0,
    jitter: 0.05, lift: 0.2,
  } satisfies PuffDef,
  /** the flash at a mouth: the star, rose, gone in a fifth of a second */
  flash: {
    pool: 'energy', cells: [ATLAS.star], life: [0.14, 0.2], size: [0.7, 0.9], grow: 1.5,
    speed: [0, 0], rise: 0, gravity: 0, drag: 0, spin: 3,
    ramp: [0xffffff, 0xffd0ec, 0xff7ad2], alpha: [1, 0], fadeIn: 0, erode: [0.3, 1], stretch: 0, pop: 0.2,
    jitter: 0, lift: 0.4,
  } satisfies PuffDef,
  wake: { perUnit: 1.5, rest: 2 },
  /** both mouths of a rift: rays and shards off each wall, and the ring's
   *  reach on the road */
  portal: { rays: 10, shards: 6, ring: 1.3 },
  ring: 0xff7ad2,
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

/** THE SET'S DEBRIS (2026-09-22): what a prop throws when the ball answers
 *  it (`PropReact.throws`). All matter but the sparks — stuff, not light —
 *  and every one FALLS: a window's glass hard and fast, a case's clothes
 *  and a bin's paper fluttering (high drag, a spin, a slow fall), a tree's
 *  leaves drifting longest, the barricade's chips ballistic. Small, few and
 *  short, because a wall is struck every second and the lane is the
 *  picture. */
const DEBRIS: Record<DebrisKind, PuffDef> = {
  glass: {
    pool: 'matter', cells: [ATLAS.shard], life: [0.45, 0.75], size: [0.07, 0.13], grow: 0.9,
    speed: [2, 4], rise: 1.8, gravity: -11, drag: 0.6, spin: 9,
    ramp: [0xdfeaf0, 0xa9bcc6, 0x6f808a], alpha: [0.95, 0.7], fadeIn: 0, erode: [0.7, 1], stretch: 0, pop: 0,
    jitter: 0.25, lift: 0.3,
  },
  cloth: {
    pool: 'matter', cells: [ATLAS.shard], life: [0.9, 1.4], size: [0.16, 0.26], grow: 1,
    speed: [1.2, 2.2], rise: 2.4, gravity: -4, drag: 2.2, spin: 5,
    ramp: [0x8a6a58, 0x6a5a6e, 0x4a4c5e], alpha: [1, 0.8], fadeIn: 0, erode: [0.7, 1], stretch: 0, pop: 0.1,
    jitter: 0.2, lift: 0.3,
  },
  paper: {
    pool: 'matter', cells: [ATLAS.shard], life: [1.0, 1.6], size: [0.13, 0.22], grow: 1,
    speed: [1, 2], rise: 2, gravity: -2.5, drag: 2.6, spin: 6,
    ramp: [0xb8b2a0, 0x9a9484, 0x7a7466], alpha: [1, 0.75], fadeIn: 0, erode: [0.7, 1], stretch: 0, pop: 0.1,
    jitter: 0.2, lift: 0.3,
  },
  leaf: {
    pool: 'matter', cells: [ATLAS.shard], life: [1.6, 2.4], size: [0.12, 0.2], grow: 1,
    speed: [0.4, 1.2], rise: 0.2, gravity: -1.3, drag: 2.4, spin: 4,
    ramp: [0x6a5a2a, 0x5a4a22, 0x3e3218], alpha: [1, 0.8], fadeIn: 0, erode: [0.75, 1], stretch: 0, pop: 0.1,
    jitter: 1.1, lift: 0.3,
  },
  sparks: {
    pool: 'energy', cells: [ATLAS.ray], life: [0.3, 0.55], size: [0.06, 0.1], grow: 0.5,
    speed: [1.8, 3.6], rise: 0.6, gravity: -8, drag: 0.9, spin: 0,
    ramp: [0xfff8d8, 0xffc060, 0xff6a18], alpha: [1, 0.4], fadeIn: 0, erode: [0.6, 1], stretch: 0.26, pop: 0,
    jitter: 0.08, lift: 0.3,
  },
  chips: {
    pool: 'matter', cells: [ATLAS.shard], life: [0.35, 0.6], size: [0.06, 0.1], grow: 0.9,
    speed: [1.5, 3], rise: 1.6, gravity: -10, drag: 0.8, spin: 10,
    ramp: [0x9a9894, 0x7e7c78, 0x5e5c58], alpha: [1, 0.8], fadeIn: 0, erode: [0.75, 1], stretch: 0, pop: 0,
    jitter: 0.1, lift: 0.25,
  },
  grit: {
    pool: 'matter', cells: [ATLAS.soot], life: [0.5, 0.9], size: [0.2, 0.3], grow: 1.8,
    speed: [0.4, 1.2], rise: 0.5, gravity: -0.4, drag: 1.8, spin: 0.6,
    ramp: [0x8a7a5e, 0x6e624c, 0x5a503e], alpha: [0.38, 0.12], fadeIn: 0.1, erode: [0.3, 1], stretch: 0.1, pop: 0.12,
    jitter: 0.15, lift: 0.25,
  },
};

/** THE DE-REZ (the Last Lodge, 2026-09-22): a body falling into the void
 *  comes apart into PIXELS as it goes — squares of cold light shed off it
 *  and RISING, the simulation taking back what it drew, white to lavender
 *  to the Lodge's indigo — and a burst of them where the last of it goes */
const DEREZ = {
  pixel: {
    pool: 'energy', cells: [ATLAS.pixel], life: [0.6, 1.1], size: [0.15, 0.28], grow: 0.5,
    speed: [0.3, 1.2], rise: 0.9, gravity: 0, drag: 1.1, spin: 0,
    ramp: [0xffffff, 0x7ff0ff, 0x7040ff], alpha: [1, 0], fadeIn: 0, erode: [0.9, 1], stretch: 0, pop: 0.05,
    jitter: 0.3, lift: 0.2, grid: true,
  } satisfies PuffDef,
  /** pixels shed a second while it falls, and the burst as it goes */
  rate: 46,
  burst: 34,
};

export const VFX = {
  /** pool capacity per blend: a dead slot costs nothing, a live one is fill */
  pools: { energy: 640, matter: 320, marks: 24, sigils: 16 },
  /** THE SIGIL (2026-09-21): one baked alpha mark — rings, radial ticks, a
   *  triangle with a circle at each vertex, a centre dot — drawn flat on
   *  the road under the Void and where it unmakes a body. Its own texture
   *  rather than an atlas cell because a 64 px cell cannot hold a ring
   *  with ticks, and its own pool because a mark that TURNS is not a mark
   *  the marks pool knows. Sheikah rune circles rather than pentagrams. */
  sigilPx: 128,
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
  arc: ARC,
  void: VOID,
  comet: COMET,
  rift: RIFT,
  dust: DUST,
  ichor: ICHOR,
  blast: BLAST,
  debris: DEBRIS,
  derez: DEREZ,
  /** the most puffs any one call may spawn, so a flood of events cannot
   *  spend a whole pool on one tick */
  maxPerCall: 40,
};
