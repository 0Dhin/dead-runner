// Central tuning surface for the whole game. Nothing in sim/ or render/ owns a
// magic number; if you find yourself typing one, it belongs here.
//
// ARENA UNITS. The arena is a flat rectangle CONFIG.arena.w wide and
// CONFIG.arena.h deep — PORTRAIT: taller than wide, the phone held upright in
// one hand. x runs left → right; y runs from the paddle's edge (0) up to the
// ball's ceiling (h). The renderer maps y onto world −Z so "up the arena" is
// away from the camera. Times are seconds; the sim converts them to ticks once
// at construction so nothing in the step loop does that math.
//
// A zombie's body is a 1.75-unit adult (the prim rig in render/body.ts) at
// `height / 1.75`, so one arena unit is about a metre and the arena is a
// 9 m × 20 m alley. Bodies walk IN from beyond the ceiling (spawn.at) — the
// ball stops at h, they do not.

const DEG = Math.PI / 180;

export type ZombieType = 'walker' | 'runner' | 'brute';
/** Ball variants. One today; upgrades add rows, not code paths. */
export type BallKind = 'standard';
export type DropKind = 'multi' | 'pierce' | 'blast';
/** The places a board is set in. One today; `scenes` grows a row per place. */
export type SceneKind = 'street';
/** Every prop the set can stand up. The box lists are `render/set/props.ts`. */
export type PropKind =
  | 'kerb' | 'jersey' | 'sandbags' | 'hoarding' | 'car' | 'van'
  | 'dash'
  | 'lamp' | 'signal'
  | 'bin' | 'dumpster' | 'barricade' | 'cone' | 'hydrant' | 'bench' | 'newsbox' | 'rooftop';

export interface ZombieDef {
  /** collision radius — the ONE hit shape the ball ever sees (plan §2) */
  r: number;
  hp: number;
  /** forward walking pace, arena units/s. Its own speed, not a formation's. */
  speed: number;
  /** hard cap on lateral drift, units/s — the bound that keeps it a fair target */
  drift: number;
  /** 0..1 — how much of its time this type spends standing rather than walking */
  idleFrac: number;
  /** seconds between re-decisions (pause or walk, and where to drift next) */
  decideMin: number;
  decideMax: number;
  /** how far either side of its entry lane it may wander */
  spread: number;
  /** 0..1 — how much a new drift target is pulled toward the paddle. Small:
   *  intent, not pathfinding (plan §2 guardrail). */
  track: number;
  /** How heavily it leans on anything it walks into. A separation is split
   *  between the pair by the INVERSE of this, so a brute barely notices a
   *  walker and the walker is shoved out of its way. */
  mass: number;
  /** A sideways drive carried while advancing, units/s, sign per body and
   *  flipped now and then — it arcs in rather than marching straight down.
   *  Bounded by `drift` like everything else lateral. */
  orbit: number;
  /** chance, per decision, that the arc reverses */
  orbitFlip: number;
  /** Where this type stops advancing and MILLS: a body draws its own hold
   *  line in this band, walks to it, and joins the crowd there. The band is
   *  narrow on purpose — wide, and the "crowd" is just bodies scattered down
   *  the alley; narrow, and a real mass forms that separation then spreads
   *  sideways. Brutes draw near the line and are the vanguard; walkers hang
   *  back in the mass. */
  holdNear: number;
  holdFar: number;
  /** chance, per decision while holding, that it gives up holding and presses
   *  on toward the line by itself */
  pressChance: number;
  /** …and the seconds after which it presses whether it rolled one or not.
   *  The guarantee that a board cannot stall. */
  holdSeconds: number;
  /** ±fraction of `speed` a given body of this type may be off by */
  paceVary: number;
  /** seconds a non-lethal hit freezes it */
  stagger: number;
  /** velocity, units/s, the hit shoves it at (decays — see horde.knockDecay) */
  knock: number;
  score: number;
  /** presentation: body height in arena units (the prim rig is 1.75 at scale 1) */
  height: number;
  /** presentation: width multiplier on the rig's boxes */
  girth: number;
  /** presentation: the four rot-palette slots (head/torso, pelvis/thighs, forearms/hands, accent) */
  palette: [number, number, number, number];
  /** presentation: eye glow */
  eyes: number;
}

/**
 * A BALL VARIANT — gameplay numbers and looks in one row. Adding a ball is
 * adding a row here; `docs/architecture.md` has the shape of it and why.
 *
 * THE ONE RULE when you do: a variant differs by hue, facet count and how far
 * its glow reaches, never by a different KIND of effect. That shared shape of
 * light is what makes a set of balls a set.
 *
 * None of it changes a collision — `CONFIG.ball.r` is the hit shape for every
 * variant, and the stretch and squash are presentation only (plan §2).
 */
export interface BallDef {
  /** damage one contact does to a body */
  damage: number;
  /** opaque lit centre: the identity */
  core: number;
  /** additive shell and trail: the energy */
  glow: number;
  /** how far the glow reaches, as a multiple of the ball's radius */
  halo: number;
  /** 0..1 — how strongly the glow shell shows */
  glowOpacity: number;
  /** icosahedron subdivisions: 0 is 20 hard facets, 2 is nearly smooth. Low
   *  keeps it in the same faceted language as the drops and the prim bodies. */
  facets: number;
  /** trail samples kept behind it */
  trail: number;
  /** turns per second at cap speed — spin is what makes the facets read */
  spin: number;
}

/** the stretch of lane a rule runs over; omitted, the whole set */
interface Range { from?: number; to?: number }

/**
 * How a scene is DRESSED: a short list of rules the dresser runs in order,
 * from a `Prng` seeded by the encounter, so a board always looks the same and
 * two boards in one place never look identical. Positions are sim units:
 * x across the lane (0..arena.w), y up it (0 at the paddle's edge). Every
 * rule that runs UP the lane takes `from`/`to`; omitted, they are the whole
 * set, from the apron below the paddle to the end of the corridor, so a rule
 * that means "all of it" cannot fall out of step with `render.corridor`.
 *
 *  place    one prop, exactly there — the authored landmarks
 *  repeat   a prop every `every` units up the lane; `mirror` flips it to the
 *           far side on alternate steps, `lights` names the steps that get a
 *           REAL point light (the pool of light is free; the light is not),
 *           `flicker` the ones that stutter
 *  line     THE BARRICADE: pieces laid end to end along the lane's edge, both
 *           sides, each flush to the line so the ball visibly meets it.
 *           `kinds[0]` is the fallback where a piece would stand through
 *           something already placed
 *  scatter  `count` of a kind on the pavement bands either side (`band` is
 *           distance out from the pavement's inner edge), rejection placed so
 *           nothing overlaps, `paints` a palette the prop's paint slot is
 *           drawn from (else the prop's own)
 *  facade   a run of low building fronts behind the pavement, segment widths
 *           and heights drawn from ranges, some windows lit
 */
export type DressRule =
  | { rule: 'place'; kind: PropKind; x: number; y: number; yaw?: number; paint?: number; light?: boolean; flicker?: boolean }
  | (Range & { rule: 'repeat'; kind: PropKind; x: number; every: number; mirror?: boolean; yaw?: number; lights?: number[]; flicker?: number[] })
  | (Range & { rule: 'line'; kinds: PropKind[]; gap: [number, number] })
  | (Range & { rule: 'scatter'; kinds: PropKind[]; count: number; band: [number, number]; paints?: number[] })
  | (Range & { rule: 'facade'; setback: number; depth: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number });

/** One procedural ground surface: how big a tile is on the ground, and how
 *  much variation is in it. */
export interface GrainDef {
  /** tile size in arena units */
  period: number;
  /** amplitude of the slow mottling, and of the per-texel grit */
  coarse: number;
  fine: number;
  /** fraction of texels that are a bright or dark fleck */
  specks: number;
  /** grout lines per tile edge (0 for none), and how dark they cut */
  lines?: number;
  lineDepth?: number;
}

/** A place. Everything about the picture that is not the game: ground,
 *  light, fog, what stands beside the lane and what the horde walks out of.
 *  The arena, camera, paddle, ball and breach line are the same in every
 *  scene — a scene changes the set, never the game. */
export interface SceneDef {
  /** shown on the card when a board opens somewhere new */
  name: string;
  ground: {
    /** the lane's surface and its flanks */
    road: number;
    pavement: number;
    /** the strip between the lane's edge and the pavement, at road height:
     *  where the barricade stands and the kerb behind it */
    gutter: number;
    /** how far beyond the gutter the pavement runs, and how high it stands */
    pavementWidth: number;
    pavementHeight: number;
    /** the two surfaces' procedural grain — see `render/set/ground.ts` */
    roadGrain: GrainDef;
    pavementGrain: GrainDef;
  };
  /** THE KEY. `elevation` is degrees above the horizon and is what makes the
   *  shadows: low is long and raking, high is short and flat. `azimuth` is
   *  degrees around, 0 being straight down the arena from beyond the horde,
   *  90 from the right — so a low azimuth backlights the horde and throws
   *  their shadows toward the player. */
  key: { color: number; intensity: number; elevation: number; azimuth: number };
  fill: { sky: number; ground: number; intensity: number };
  fog: number;
  /** the real point lights the dresser may hand out (`repeat.lights`,
   *  `place.light`). These are also the only lamps that throw a shadow: a
   *  pool without a light behind it is painted light, and painted light
   *  casts nothing. */
  lamp: { color: number; intensity: number; distance: number };
  /** The cel ramp's shade floor HERE (see `render/cel.ts`). 0.45 is the soft
   *  read the kit was drawn with — shadows as colour; down near 0.25 the
   *  terminator hardens and the place turns eerie. */
  shade: number;
  /** soft dark blotches on the ground: how many, and their size range */
  stains: { count: number; size: [number, number]; opacity: number };
  /** the one thing that moves: scraps skittering up the lane on the wind */
  litter: { count: number; color: number; speed: [number, number] } | null;
  /** low ground mist drifting through a stretch of the lane, lit by whatever
   *  colour the place's lamps are */
  haze: { count: number; color: number; size: [number, number]; from: number; to: number } | null;
  /** THE BACKLIGHT — something burning up the street, past where the camera
   *  can see. Never drawn, only its light: a spill on the road at the top of
   *  the corridor and a glow in the air over it. The fog is already taking
   *  bodies to black up there, so what this buys is the SILHOUETTE — the
   *  horde walks out of a glow instead of out of nothing. It is a row here
   *  and not a prop because nothing may stand in the corridor, and because
   *  the point is that you never see what is burning. */
  backlight: { y: number; height: number; color: number; radius: number; halo: number } | null;
  /** HOW THE HORDE READS HERE. The rot palettes in `zombies` are the horde's
   *  identity and never change — a place only declares the LIGHT it stands
   *  them in. One row per scene rather than a re-authored palette per scene,
   *  for the same reason `zombies` is a table: a walker has to be the same
   *  walker wherever it is walking.
   *
   *  `tint` MULTIPLIES, normalised so its own brightness is 1 and `gain` is
   *  the only brightness dial. That is the difference between a light and a
   *  wash: blending toward a pale blue was tried first and turned the rot
   *  greens to grey-white, because mixing in white is exactly desaturation.
   *  A multiply leaves saturation where it was and only shifts the hue.
   *
   *  Their EYES are unlit and take none of this, in any scene. That is what
   *  keeps the horde legible when a place is dark, and it is why `gain` can
   *  stay modest: the eyes carry the read, the bodies carry the mood. */
  bodies: { tint: number; gain: number };
  dress: DressRule[];
}

/** One group walking in together. The authoring surface for an encounter. */
export interface WaveDef {
  type: ZombieType;
  count: number;
  /** seconds after the encounter starts that the first of the group appears */
  at: number;
  /** seconds between each body of the group appearing */
  gap: number;
  /** the band of the arena's width this group walks in through, 0..1 */
  from: number;
  to: number;
}

export interface EncounterDef {
  name: string;
  seed: number;
  /** where it is set. The renderer reads this; the sim never does. */
  scene: SceneKind;
  waves: WaveDef[];
}

export const CONFIG = {
  sim: {
    /** gameplay tick rate. 120 keeps a 16 u/s ball moving ≤ 0.13 u per tick,
     *  well under a runner's 0.32 radius — the swept tests catch tunnelling
     *  regardless, but small steps keep the paddle rule feeling exact. */
    hz: 120,
    /** a ball resolves at most this many surfaces in one tick (corner pile-ups) */
    maxContactsPerStep: 6,
    /** frame-loop safety: after a hitch, step at most this many ticks then drop
     *  the remainder rather than spiral */
    maxStepsPerFrame: 8,
  },

  arena: { w: 9, h: 20 },

  spawn: {
    /** how far ABOVE the ball's ceiling a body appears. It walks down from
     *  there into play, so nothing is ever simply placed on the board. Deep
     *  enough to be inside the fog when it appears (see render.lead). */
    at: 4.5,
    /** ± jitter on that, so a group does not materialise on one line */
    jitter: 1.1,
    /** ± jitter on the entry lane, in arena units */
    laneJitter: 0.35,
    /** seconds after entering before a body may first decide to stand still —
     *  it walks in, rather than appearing and immediately stopping */
    grace: 2.5,
  },

  /** THE GROUND YOU ARE DEFENDING: y in [breach.y, top] — the strip the
   *  paddle patrols and the horde is trying to cross. Lit faintly on the floor.
   *
   *  Until 2026-09-13 this was "the thumb's control band", which no ordinary
   *  zombie was ever alive inside (plan §2). That guardrail is gone: the line
   *  moved BELOW the paddle and the paddle became solid to bodies, so blocking
   *  them with it is now the point. See docs/brief.md. */
  band: { top: 2.9 },

  /** The breach line sits above the band. A live zombie whose centre crosses
   *  it leaves the board and costs one shield pip; a breach at zero pips costs
   *  a life and refills the pips. */
  breach: {
    // Low, and BELOW the paddle. Far enough under it that a body which gets
    // past is visibly past for a moment, rather than blinking out on contact.
    y: 0.5,
    shield: 3,
    /** How far above the line a body starts colouring the line's warning glow.
     *  Must stay comfortably clear of `commitAt` or the glow has no ramp: at
     *  4.5 against a 3.2 commit it sat at 0.29 and then snapped to full the
     *  instant anything committed, which reads as a light switch, not a
     *  warning. */
    warn: 5.5,
    /** …and how far above it a body COMMITS: the per-body telegraph. It gathers
     *  for `commitWindup`, then drives across at `commitSpeed`. This replaced a
     *  whole-formation beat, so the warning is now per body and legible. */
    // 3.2 puts the windup about 1.3 above the paddle's top edge: far enough
    // that the coil is a warning you can still slide the paddle across for,
    // rather than something that happens once the body is already on it.
    commitAt: 3.2,
    commitWindup: 0.55,
    commitSpeed: 1.8,
  },

  paddle: {
    /** Raised from 0.9 when the breach line moved below it: the horde needs
     *  somewhere to BE once it is past the paddle, or a body that beats you
     *  vanishes in the frame it got through. This leaves ~1.5 units of floor
     *  under the paddle, two or three bodies deep. */
    y: 2.2,
    w: 2.2,
    h: 0.34,
    /** units/s the paddle may move toward a pointer target — fast enough to
     *  feel direct, bounded so it never teleports through a ball */
    maxSpeed: 40,
    /** units/s under keyboard control */
    keySpeed: 13,
    /** outgoing angle from vertical at the paddle's edge */
    maxAngle: 62 * DEG,
    /** speed added per paddle hit (units/s), capped by ball.cap */
    gain: 0.25,
  },

  ball: {
    r: 0.17,
    speed: 10,
    cap: 16,
    /** after any wall/zombie rebound |vy| is at least this fraction of speed —
     *  the classic anti-stall so the ball never crawls sideways forever */
    minVertical: 0.22,
    /** launch direction spread either side of straight up */
    launchSpread: 25 * DEG,
    /** the ball is lost once its centre drops below this */
    loseY: -0.6,
    maxBalls: 6,
    /** seconds after the last ball is lost before a fresh one is served */
    respawn: 0.7,
  },

  /** The ball variants, one row each — the same shape of table as `zombies`,
   *  which is how this codebase already describes a family of things whose
   *  numbers differ and whose code does not. */
  balls: {
    standard: {
      damage: 1,
      core: 0xfff4d6,
      glow: 0xffd9a0,
      halo: 3.0,
      glowOpacity: 0.55,
      facets: 1,
      trail: 16,
      spin: 1.6,
    },
  } satisfies Record<BallKind, BallDef>,

  /** How a ball's STATE shows, on top of whatever variant it is. These tint
   *  the glow and never the core, so an upgraded ball still reads as itself.
   *  Presentation only. */
  ballFx: {
    /** speed at which the stretch along the direction of travel is full */
    stretchAt: 16,
    /** …and how long it gets, as a multiple of its width. The classic
     *  readability aid: at cap speed the ball is a 6 mm dot on a phone, and
     *  the brief's guardrail is that it must always answer "where is it
     *  going?" Volume is preserved, so it thins as it lengthens. */
    stretch: 1.3,
    /** how far a contact squashes it along the normal, and how fast that eases
     *  back. Impact deformation is most of what reads as "weight". */
    squash: 0.45,
    squashEase: 9,
    /** Seconds between trail samples. Time-based, not per-frame, so the tail
     *  is the same LENGTH OF HISTORY at 30 fps as at 120 — a per-frame ring
     *  would make the trail shorter on a slower phone, which is the opposite
     *  of what you want. `trail` samples at this spacing is how far back it
     *  reaches: 16 × 12 ms ≈ 0.2 s of flight. */
    trailStep: 0.012,
    /** a contact also flares the glow this much, decaying at `flashEase` */
    flash: 1.5,
    flashEase: 6,
  },

  /** What a body does between decisions, shared by every type.
   *  Palettes are the rot palettes from the dead kit's zombie / tiny / tank
   *  rows: sallow green over rotted cloth, rust-brown, charcoal.
   *
   *  PACE, 2026-09-13: `speed` is down 15 % on every type and
   *  `breach.commitSpeed` with it — forward travel is the only thing that
   *  reaches the line, so it is the only dial that buys the player time.
   *  `drift` and `orbit` came down 10 %, and together: `orbit` is measured
   *  against the `drift` cap, so cutting the cap alone lets a runner's arc
   *  saturate it and clamps its steering out entirely. 25 % was tried first
   *  and broke the crowd — the hold bands sit at fixed depths, so pace and
   *  whether a mass forms at all are the same dial. */
  zombies: {
    // The shambler. Slow, stops often, barely tracks — the horde's body.
    walker: {
      r: 0.42, hp: 1, speed: 0.68, drift: 0.4, idleFrac: 0.3, decideMin: 1.8, decideMax: 4.6,
      spread: 1.5, track: 0.12, paceVary: 0.18, stagger: 0.45, knock: 2.2, score: 50,
      mass: 1, orbit: 0.09, orbitFlip: 0.4, holdNear: 5.2, holdFar: 9.8, pressChance: 0.24, holdSeconds: 12,
      height: 1.6, girth: 1, palette: [0x7c8a5a, 0x555045, 0x93a56f, 0x5a6247], eyes: 0xff2a2a,
    },
    // The runner. Rarely stops, cuts across lanes, and actually comes for you.
    runner: {
      r: 0.32, hp: 1, speed: 1.23, drift: 1.17, idleFrac: 0.1, decideMin: 0.9, decideMax: 2.2,
      spread: 2.6, track: 0.42, paceVary: 0.22, stagger: 0.3, knock: 3.0, score: 80,
      // light, and it comes in on a curve rather than straight down the alley
      mass: 0.7, orbit: 0.9, orbitFlip: 0.55, holdNear: 4.0, holdFar: 7.0, pressChance: 0.55, holdSeconds: 5,
      height: 1.35, girth: 0.85, palette: [0x8b7355, 0x5d4738, 0xb8956a, 0x6b5344], eyes: 0xffb02a,
    },
    // The brute. Never stops, never swerves, and everything queues behind it.
    brute: {
      r: 0.6, hp: 3, speed: 0.44, drift: 0.2, idleFrac: 0.04, decideMin: 3.5, decideMax: 7,
      spread: 0.9, track: 0, paceVary: 0.1, stagger: 0.6, knock: 1.1, score: 200,
      // heavy, straight, and it goes to the front — the crowd parts around it
      mass: 3.4, orbit: 0, orbitFlip: 0, holdNear: 3.4, holdFar: 5.2, pressChance: 0.8, holdSeconds: 3,
      // the kit's charcoal, lifted a step: its moonlit yard had more fill than this black stage
      height: 2.05, girth: 1.4, palette: [0x5c5d63, 0x45464c, 0x7c7d84, 0x46474d], eyes: 0xff5a2a,
    },
  } satisfies Record<ZombieType, ZombieDef>,

  horde: {
    /** 1/s at which a body's forward speed eases toward what it wants */
    speedEase: 2.6,
    /** …and its lateral speed. Slower, so a change of mind reads as a turn. */
    latEase: 3.4,
    /** how hard it steers at its drift target (1/s, before the drift cap) */
    steer: 1.6,
    /** A standing body still shuffles sideways, but only at this fraction of
     *  its drift. It used to be 0.35, which put most of a paused walker's
     *  motion into sliding sideways with no forward travel at all — the
     *  "they just walk left and right" read, in its last hiding place. */
    idleDrift: 0.22,
    /** a body that has given up holding walks this much faster — it has
     *  decided, and the change of pace is what says so */
    pressBoost: 1.18,
    /** How close the ball has to pass for a body to notice and shrink from
     *  it. Presentation and a small cower only: it never changes the ball. */
    nearRadius: 0.8,
    nearCooldown: 0.55,
    /** …and the sideways velocity that cower is worth, units/s */
    nearCower: 1.0,
    /** How fast a body pressed against the paddle slides along it, units/s.
     *
     *  Without this the paddle is a perfect wall and a board can DEADLOCK: a
     *  body balanced on a stationary paddle never breaches and never dies, so
     *  the encounter never ends. `test/horde.test.ts` catches exactly that.
     *
     *  It is also the better read. A body that leans on the paddle, slides to
     *  the nearer end and comes round it looks like a crowd meeting a barrier,
     *  and it keeps the paddle a delay you have to keep repositioning rather
     *  than a wall you park once. */
    paddleSlide: 1.1,
    /** 1/s the shove from a hit bleeds off */
    knockDecay: 3.5,
    /** …and the cap on accumulated shove velocity, units/s */
    knockMax: 4.5,
    /** 1/s at which overlapping bodies push apart. Bodies are solid to each
     *  other and to nothing else: the ball's rebound never sees this (plan §3).
     *  It is what turns 24 separate walkers into a crowd — and what makes the
     *  slow brute a wall the walkers behind it queue up against. */
    separate: 11,
  },

  drops: {
    /** chance a kill drops a modifier */
    chance: 0.28,
    fallSpeed: 2.4,
    r: 0.26,
    weights: { multi: 4, pierce: 3, blast: 3 } satisfies Record<DropKind, number>,
    /** pierce: every ball passes through zombies for this long */
    pierceTime: 8,
    /** multi: extra balls spawned per live ball */
    multiCount: 2,
    multiSplit: 22 * DEG,
    /** blast: the next zombie contact detonates — area damage around the hit */
    blastRadius: 1.9,
    blastDamage: 3,
  },

  /** THE PLACES, one row each — the same shape of table as `zombies` and
   *  `balls`. A board names its row; the dresser (`render/set/dress.ts`)
   *  builds the set from the rules with the board's own seed. What the camera
   *  can show decides where the effort goes: under the orthographic pitch a
   *  phone sees the lane, half a unit of kerb either side, and the corridor,
   *  so the road, the light that falls on it and the far end carry the
   *  picture; pavements and fronts are for the wide screens.
   *
   *  Palette rule: nothing here may sit near a zombie palette
   *  (`zombies[].palette`) or the game colours below — the horde and the ball
   *  stay the brightest things in the frame. */
  scenes: {
    street: {
      name: 'Halloway Street',
      ground: {
        road: 0x2c2e37,
        pavement: 0x2a2b30,
        gutter: 1.1,
        pavementWidth: 3.5,
        pavementHeight: 0.13,
        roadGrain: { period: 2.4, coarse: 0.22, fine: 0.1, specks: 0.012 },
        pavementGrain: { period: 1.2, coarse: 0.12, fine: 0.06, specks: 0.004, lines: 2, lineDepth: 0.35 },
      },
      // Moonlight and sodium: a COLD key so the whole street reads blue-grey,
      // and every warm thing in it is a lamp. The first cut lit key and lamps
      // both sodium and the picture was brown mush — one cold, one warm is
      // the rule, and bodies walking through the pools is the payoff.
      //
      // The moon sits LOW (24°) and up the arena, a little to the left: the
      // horde is rim-lit as it comes on, and everything standing rakes a
      // shadow down the street toward the player. A body's shadow therefore
      // arrives out of the fog before the body does, which is the eerie read
      // and a fair telegraph at the same time.
      key: { color: 0xb8c4ee, intensity: 3.7, elevation: 24, azimuth: 335 },
      fill: { sky: 0x39415e, ground: 0x0d0a08, intensity: 0.4 },
      fog: 0x07080d,
      lamp: { color: 0xffa040, intensity: 26, distance: 10 },
      shade: 0.3,
      stains: { count: 14, size: [1.0, 2.4], opacity: 0.55 },
      litter: { count: 14, color: 0x8f8a7a, speed: [0.35, 0.9] },
      haze: { count: 4, color: 0x6a5238, size: [4, 7], from: 14, to: 27 },
      // Something is burning further up Halloway Street. It is never on
      // screen — it sits past the fog, and all it does is put a glow behind
      // the horde as it walks in.
      // Far enough past the top of the frame (22.7) that only the SKIRT of
      // it is ever on screen: a warm wash the horde walks out of, not a
      // sunset. Centred any nearer and it blows the top of the picture out.
      backlight: { y: 27, height: 1.8, color: 0x8f3f14, radius: 11, halo: 6 },
      // moonlight: a cool light on the rot palettes, and a lift so the horde
      // is not the darkest thing on a street full of lamps
      bodies: { tint: 0xdde5f7, gain: 1.15 },
      dress: [
        // the pavement's edge, laid stone by stone so the kerb has joints
        { rule: 'repeat', kind: 'kerb', x: -0.85, every: 1 },
        { rule: 'repeat', kind: 'kerb', x: 9.85, every: 1 },
        { rule: 'repeat', kind: 'dash', x: 4.5, every: 3 },
        // Four lamps on the kerb, alternating sides, arms over the barricade.
        // Three get real lights: the two over the ground where the crowd
        // mills, and the corridor one the horde walks in under — the one that
        // stutters. Placed before the line so no car stands through a post.
        { rule: 'repeat', kind: 'lamp', x: -0.9, from: 2.5, to: 24, every: 6.5, mirror: true, lights: [1, 2, 3], flicker: [3] },
        // The far end is light, not geometry (see props.ts): a dead signal on
        // the corner, blinking amber onto the road where the bodies appear.
        { rule: 'place', kind: 'signal', x: -0.9, y: 19.6 },
        // THE BARRICADE — what the ball hits. Mostly concrete, with sandbags,
        // plywood and the odd abandoned car worked into it.
        { rule: 'line', kinds: ['jersey', 'jersey', 'jersey', 'sandbags', 'hoarding', 'car', 'jersey', 'sandbags', 'van'], gap: [0, 0.12] },
        { rule: 'facade', setback: 4.6, depth: 8, width: [2.6, 5.5], height: [3.2, 6.5], paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.14 },
        { rule: 'scatter', kinds: ['car', 'van'], count: 2, band: [1.0, 2.4] },
        { rule: 'scatter', kinds: ['dumpster'], count: 3, band: [0.6, 2.4] },
        { rule: 'scatter', kinds: ['bin', 'bin', 'newsbox'], count: 7, band: [0.3, 2.6] },
        { rule: 'scatter', kinds: ['cone', 'cone', 'barricade', 'hydrant', 'bench'], count: 9, band: [0.3, 2.6] },
      ],
    },
  } satisfies Record<SceneKind, SceneDef>,

  /** THE SET's presentation numbers — the ones that are the same wherever a
   *  board is played. What differs by place is a row in `scenes`. */
  set: {
    /** how bright a light pool draws, against the additive quad's white …*/
    poolGain: 0.5,
    /** …and the ground mist, which has to stay under the bodies that walk in it */
    hazeGain: 0.16,
    /** …and the halo in the air at a light's own source. Lower than the pool:
     *  it is over the set rather than on it, and it is what would bloom. */
    haloGain: 0.34,
    /** what a lamp's lens shows while its light is out: a dead bulb, not a hole */
    lensOff: 0.08,
    /** THE CAST SHADOW every standing thing throws — the props' baked once
     *  by the dresser, the horde's re-aimed every frame, both from the one
     *  piece of maths in `shadowAt`. Without one a thing is pasted on the
     *  road rather than standing on it; with a low key they are most of what
     *  makes the place eerie. */
    shadow: {
      /** how dark one is where it meets its caster */
      opacity: 0.8,
      /** The key's share of a shadow against the lamps'. Under 1, so a body
       *  out in the moonlight throws a fainter shadow than one under a lamp,
       *  and walking into a pool of light deepens its own shadow. */
      keyWeight: 0.55,
      /** distance at which a lamp's pull on a shadow is half — the dial that
       *  decides how far from a lamp a body's shadow keeps swinging round it */
      lampFalloff: 5,
      /** never longer than this however low the light, nor shorter than this,
       *  so everything keeps a mark under it even directly beneath a lamp */
      maxLength: 4.6,
      minLength: 0.45,
      /** how much wider than its caster a shadow spreads */
      spread: 0.16,
    },
    /** A sodium lamp on its way out: dropouts and dips rolled at this rate,
     *  with those chances, and a faint hum in between. */
    flickerHz: 24,
    flickerDrop: 0.1,
    flickerDip: 0.16,
    /** a dead signal's flash: this period, on for this fraction of it */
    blinkPeriod: 1.4,
    blinkDuty: 0.4,
    /** …and how far a fire wanders below full. The SHAPE of the wander is
     *  three sines in `scenery.ts`, the way the cel ramp's band shape is
     *  fixed and only its floor is a scene's to move. */
    fireDepth: 0.26,
  },

  /** Fixed pool sizes. They are here rather than in sim.ts because the
   *  RENDERER has to agree with them exactly: a body's instance block is its
   *  sim slot, so a renderer sized from a different number silently draws one
   *  body's bones into another's block. They were three separate 32s and two
   *  separate 8s until 2026-09-13. Nothing here is a per-board tuning knob;
   *  these are the sizes every array is allocated at, once, at construction. */
  pools: {
    /** live zombies — no encounter may schedule more than this */
    zombies: 32,
    drops: 8,
    /** frozen bodies kept on the floor; the 24-zombie encounter must fit (plan §3) */
    corpses: 32,
    /** THE SET. Boxes under the cel material, boxes that glow, soft ground
     *  decals, additive light pools, drifting scraps, and real point lights.
     *  Allocated once; a scene swap rewrites and never grows them. The
     *  dresser refuses a scene that would not fit rather than drawing part
     *  of one. */
    props: 960,
    lit: 128,
    decals: 160,
    practicals: 24,
    litter: 20,
    haze: 6,
    lights: 3,
  },

  score: {
    hit: 10,
    clearBonus: 500,
    lifeBonus: 200,
  },

  run: {
    lives: 3,
    encounters: [
      {
        name: 'Shamblers',
        seed: 101,
        scene: 'street',
        waves: [
          { type: 'walker', count: 5, at: 0.5, gap: 1.1, from: 0.14, to: 0.86 },
          { type: 'walker', count: 5, at: 8, gap: 1.2, from: 0.1, to: 0.9 },
        ],
      },
      {
        name: 'Runners',
        seed: 202,
        scene: 'street',
        waves: [
          { type: 'walker', count: 6, at: 0.5, gap: 1.0, from: 0.12, to: 0.88 },
          { type: 'runner', count: 4, at: 7, gap: 0.9, from: 0.2, to: 0.8 },
          { type: 'walker', count: 3, at: 14, gap: 1.1, from: 0.1, to: 0.9 },
          { type: 'runner', count: 3, at: 20, gap: 0.8, from: 0.25, to: 0.75 },
        ],
      },
      {
        name: 'Brutes',
        seed: 303,
        scene: 'street',
        waves: [
          { type: 'brute', count: 3, at: 0.5, gap: 2.2, from: 0.22, to: 0.78 },
          { type: 'walker', count: 6, at: 3, gap: 0.9, from: 0.1, to: 0.9 },
          { type: 'runner', count: 5, at: 10, gap: 0.8, from: 0.15, to: 0.85 },
          { type: 'walker', count: 5, at: 17, gap: 1.0, from: 0.1, to: 0.9 },
          { type: 'runner', count: 5, at: 24, gap: 0.9, from: 0.2, to: 0.8 },
        ],
      },
    ] as EncounterDef[],
  },

  input: {
    /** touch drag: arena units the paddle moves per arena unit the finger
     *  moves — 1 is direct; a little over feels responsive on a small screen */
    dragGain: 1.15,
    /** a press shorter than this with less movement than tapSlop is a tap */
    tapMs: 220,
    tapSlop: 12,
  },

  render: {
    maxPixelRatio: 2,
    /** camera pitch from straight-down. 0 is pure top-down; a slight pitch
     *  gives bodies a silhouette without breaking the breakout read. Never
     *  changes during play. */
    pitch: 34 * DEG,
    /** World units kept visible beside the lane. 0.65 shows the whole
     *  barricade the ball bounces off on a phone; it was 0.3 until the street
     *  arrived, and each 0.1 here costs about 1 % of the ball's size on a
     *  width-bound screen, which is most tall phones. */
    margin: 0.65,
    /** …and above/below the PLAY area. The corridor above (`lead`) is what the
     *  HUD sits over, so the top margin is nearly nothing. */
    marginTop: 0.3,
    marginBottom: 0.5,
    /** how much of the entry corridor the camera shows above the ball's
     *  ceiling: the distance over which a body walks out of the dark and into
     *  play. Less than `spawn.at`, so nothing pops into existence on screen. */
    lead: 2.7,
    /** …and how far the set actually reaches, so it has no visible far edge */
    corridor: 9.5,
    /** …and how far it runs the other way, below the paddle's edge: the floor
     *  a tall phone shows under the breach line */
    apron: 3,
    /** How far through its derived range the fade actually runs (stage.ts
     *  works out the range itself from the live camera). 1 puts full black
     *  exactly at the top of the visible corridor; below 1 brings the
     *  darkness closer, above 1 pushes it off screen. */
    fogSpan: 0.95,
    exposure: 1.1,
    /** seconds over which a settled corpse sinks toward the floor's colour.
     *  The evidence of the fight stays; it stops competing with the living. */
    corpseFade: 10,
    colors: {
      paddle: 0x35e0c8,
      breach: 0xff3b3b,
      band: 0x223140,
      /** the ball's ceiling — the sill the horde steps over and the ball does not */
      sill: 0x4a5468,
      walker: 0x6fa05f,
      runner: 0xc2b34a,
      brute: 0x9a5a48,
      corpse: 0x3a3d45,
      /** what flies off the wall when the ball hits it */
      chip: 0x8e8c88,
      multi: 0x4fd1ff,
      pierce: 0xc07cff,
      blast: 0xff9a3c,
      stagger: 0xffffff,
    },
  },
};
