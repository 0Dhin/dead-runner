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
  | 'kerb' | 'jersey' | 'sandbags' | 'hoarding' | 'car' | 'van' | 'police'
  | 'dash'
  | 'lamp' | 'signal' | 'floodlight'
  | 'bin' | 'dumpster' | 'barricade' | 'cone' | 'hydrant' | 'bench' | 'newsbox'
  | 'rooftop' | 'vent' | 'tank' | 'hatch' | 'skylight';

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
/** A TILT, on a `place` or `repeat`: pitch about the prop's x and roll about
 *  its z, radians, and/or a random PITCH up to `lean` either way — along the
 *  lane, never across it, so a post beside the lane cannot lean into the
 *  ball's box. A tilted thing is dropped until its lowest corner touches
 *  the ground. */
export interface Tilt {
  pitch?: number;
  roll?: number;
  lean?: number;
}
export type DressRule =
  | (Tilt & { rule: 'place'; kind: PropKind; x: number; y: number; yaw?: number; paint?: number; light?: boolean; flicker?: boolean })
  | (Range & Tilt & { rule: 'repeat'; kind: PropKind; x: number; every: number; mirror?: boolean; yaw?: number; lights?: number[]; flicker?: number[] })
  | (Range & { rule: 'line'; kinds: PropKind[]; gap: [number, number] })
  | (Range & { rule: 'scatter'; kinds: PropKind[]; count: number; band: [number, number]; paints?: number[] })
  /** an ANCHOR placed like a scatter, with SATELLITES at offsets in its own
   *  frame (x across, z along, before its yaw), each with a chance of being
   *  there — bins beside a dumpster, cones round a sawhorse: things that
   *  are found together, so the pavement reads as used, not sprinkled */
  | (Range & { rule: 'cluster'; anchor: PropKind; around: { kind: PropKind; at: [number, number]; yaw?: number; chance?: number }[]; count: number; band: [number, number] })
  /** low fronts behind the pavement. Under this camera a building is its
   *  ROOF, so a facade is mostly its roof: a surface of its own colour
   *  (`roofPaints`) with a parapet, and clutter from `roof` at `roofDensity`
   *  pieces per square unit */
  | (Range & { rule: 'facade'; setback: number; depth: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number; roofPaints: number[]; roof: PropKind[]; roofDensity: number });

/** One procedural ground surface: how big a tile is on the ground, and how
 *  much variation is in it. */
export interface GrainDef {
  /** tile size in arena units */
  period: number;
  /** amplitude of the slow mottling, and of the per-texel grit */
  coarse: number;
  fine: number;
  /** how far the slow mottling also pulls the HUE warm and cool — the
   *  painter's trick that keeps a flat surface from reading as one flat
   *  grey. 0 for none. */
  tint?: number;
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
  /** THE PLACE'S LAMPS: what colour they burn and how hard at full — the
   *  sky says how far on they are (`SkyDef.lamps`). Every lamp the dresser
   *  grants a real light (`repeat.lights`, `place.light`) is baked into the
   *  ground, added onto whatever stands in its reach, and throws a shadow; a
   *  glow without one is painted light, and painted light casts nothing. */
  lamp: { color: number; gain: number };
  /** soft dark blotches on the ground: how many, and their size range; and
   *  the four faint tyre tracks down the lane where the traffic ran, at
   *  this darkness (0 for none) */
  stains: { count: number; size: [number, number]; opacity: number; tracks: number };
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
  dress: DressRule[];
}

/** THE LIGHT OF THE HOUR. A row is one moment of the day; `CONFIG.sky.frames`
 *  is the whole day as keyframes, and `render/sky.ts` blends between the two
 *  either side of the clock. A place says what stands where and what colour
 *  its lamps are; the sky says everything about the LIGHT — so the same
 *  street is a different picture at midnight and at nine. Every number here
 *  is written straight into a live light, a fog, a ramp or a uniform, which
 *  is what makes the clock free to turn every frame. */
export interface SkyDef {
  /** the clock, 0..24 */
  hour: number;
  /** THE KEY — moon or sun. `elevation` is degrees above the horizon and is
   *  what makes the shadows: low is long and raking, high is short and flat.
   *  `azimuth` is degrees around, 0 being straight down the arena from
   *  beyond the horde, 90 from the right — so a low azimuth backlights the
   *  horde and throws their shadows toward the player. Blended the short way
   *  round between frames.
   *
   *  THE TWO ARE NOT INDEPENDENT, and this is the rule the shadow map
   *  taught (2026-09-14; before it, nothing rendered the consequence). The
   *  set is a STREET CANYON: buildings 3.2–6.5 tall, set back 4.6 either
   *  side of a lane 9 wide. A key low in the sky and square ACROSS that
   *  canyon — azimuth near 90 or 270 — throws the near wall's shadow over
   *  the entire road, and then there is no sun in the picture at all,
   *  whatever the frame says its sun is doing. Sunrise was authored at
   *  11°/96 and came out as a second night.
   *
   *  So: the lower the key, the nearer its azimuth must run to the LANE'S
   *  OWN AXIS (0 or 180), where the light travels along the canyon and the
   *  walls shade their own side of it instead of all of it. Only a key high
   *  enough to clear the far wall can afford to come across. The day's arc
   *  still reads as an arc — 50 → 165 → 296 — it is simply a wider one. */
  key: { color: number; intensity: number; elevation: number; azimuth: number };
  fill: { sky: number; ground: number; intensity: number };
  /** THE MURK IN THE STREET: the colour of the air the horde walks out of,
   *  at road level. Not the same thing as `haze` and that is the point —
   *  one colour cannot both be the air in the lane and meet the sky without
   *  a seam, which is what it was being asked to do (`render/fog.ts`). */
  fog: number;
  /** …and THE HAZE the far end ends in, which IS the sky behind everything.
   *  The background is set to this, so whatever the murk resolves to up
   *  there has nothing to make an edge against. Keep it the value the top
   *  of the frame should be; keep `fog` the value the road should go. */
  haze: number;
  /** How far up the lane the murk takes to close, against `render.fog.depth`
   *  (see `render/fog.ts`). Under 1 brings it down the street toward the
   *  player, over 1 pushes it back. Night wants it close — the dark is the
   *  reveal — and day only a little further: what separates the two is the
   *  COLOUR of the murk, not how much of it there is. Aerial perspective is
   *  as strong at nine in the morning as it is at midnight. */
  fogSpan: number;
  /** The cel ramp's shade floor (see `render/cel.ts`). 0.45 is the soft
   *  read the kit was drawn with — shadows as colour; down near 0.25 the
   *  terminator hardens and the place turns eerie. */
  shade: number;
  /** how far on the place's lamps are, 0..1: their ground, their light on
   *  things, their halos and their lenses all take it */
  lamps: number;
  /** the colour of ground mist under this sky when no lamp is lighting it */
  mist: number;
  /** how much of the key the clouds take off the road as they pass, 0..1
   *  (`set.cloud`): the moon going behind them at night, a sky moving over
   *  the street by day.
   *
   *  AUTHORED OFF (2026-09-14), and the mechanism kept because one number
   *  brings it back. At `set.cloud.period` 34 the dominant blob is ~11
   *  units across and the road is 9 wide, so there was never a cloud
   *  PASSING — there was one permanent stain over the whole playfield, and
   *  at 0.4–0.5 it was moving the road's direct light by a quarter. It read
   *  as dirt. Two mottles at two scales on one surface is one too many, and
   *  the grain (which has a hue, and is tiled at 2.4 units) is the one that
   *  earns its keep. Anything above ~0.1 here wants `period` down near the
   *  arena's own width first, so a cloud can cross a board inside a board. */
  cloud: number;
  /** what a cast shadow MULTIPLIES the ground by at full darkness. Never
   *  black: blue by day and indigo at night is what makes a painted world
   *  read as painted (`render/shadow.ts`). */
  shadow: number;
  /** HOW THE HORDE READS UNDER THIS LIGHT. The rot palettes in `zombies`
   *  are the horde's identity and never change — an hour only declares the
   *  light it stands them in. `tint` MULTIPLIES, normalised so its own
   *  brightness is 1 and `gain` is the only brightness dial: that is the
   *  difference between a light and a wash. Blending toward a pale blue was
   *  tried first and turned the rot greens to grey-white, because mixing in
   *  white is exactly desaturation. Their EYES are unlit and take none of
   *  this at any hour, which keeps the horde legible when it is dark and is
   *  why `gain` can stay modest. */
  bodies: { tint: number; gain: number };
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
  /** …and when: the clock as the board opens, 0..24. It runs on from here
   *  at `sky.rate`, so a board that opens before dawn can see the sun up. */
  hour: number;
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
      // Real asphalt and paving, not night colours. The old 0x2c2e37 was a
      // road pre-darkened for a painted pool to sit on; now the road is lit
      // — by moon, lamp or sun — its albedo has to be a road's, or no sun
      // can lift it (2026-09-14).
      ground: {
        road: 0x4c4f58,
        pavement: 0x4a4b51,
        gutter: 1.1,
        pavementWidth: 3.5,
        pavementHeight: 0.13,
        roadGrain: { period: 2.4, coarse: 0.22, fine: 0.1, specks: 0.012, tint: 0.1 },
        pavementGrain: { period: 1.2, coarse: 0.12, fine: 0.06, specks: 0.004, lines: 2, lineDepth: 0.35, tint: 0.06 },
      },
      // Sodium. The sky is cold at night (`sky.frames`) and every warm thing
      // in the street is one of these — one cold, one warm is the rule; the
      // first cut lit key and lamps both sodium and the picture was brown
      // mush. The gain is how hard a lamp burns at full; the hour dims it.
      lamp: { color: 0xffa040, gain: 1.0 },
      stains: { count: 14, size: [1.0, 2.4], opacity: 0.55, tracks: 0.14 },
      litter: { count: 14, color: 0x8f8a7a, speed: [0.35, 0.9] },
      haze: { count: 7, color: 0x6a5238, size: [4, 8], from: 12, to: 27 },
      // Something is burning further up Halloway Street. It is never on
      // screen — it sits past the fog, and all it does is put a glow behind
      // the horde as it walks in.
      // Far enough past the top of the frame (22.7) that only the SKIRT of
      // it is ever on screen: a warm wash the horde walks out of, not a
      // sunset. Centred any nearer and it blows the top of the picture out.
      //
      // The radius is what decides whether that is true, and at 11 it was
      // not: the top of the frame sat 4.3 units from the centre, which is
      // 39 % of the way out — the body of the glow, not its skirt. It read
      // as a flat orange plate above the sill. It survived review only
      // because ACES was rolling it off; on the Neutral curve
      // (`render/stage.ts`) the same numbers blew out immediately, which is
      // what a tone map that does not desaturate is FOR — it stops hiding
      // things that are too bright. At 7 the frame's top edge is 61 % out
      // and the glow is a gradient into the corridor again.
      backlight: { y: 27, height: 1.8, color: 0x8f3f14, radius: 7, halo: 5 },
      // THE FICTION: an evacuation corridor was cordoned down the middle of
      // Halloway Street. Barriers line the route so the traffic could get
      // out, the traffic did not, and what it left is nosed toward the
      // player because that is the way people ran. The checkpoint on the
      // apron below the breach line is the last line of the cordon; the
      // paddle is what is left of it. The road itself stays plain — arrows
      // and a crossing were tried and read as clutter (2026-09-14).
      dress: [
        // the pavement's edge, laid stone by stone so the kerb has joints
        { rule: 'repeat', kind: 'kerb', x: -0.85, every: 1 },
        { rule: 'repeat', kind: 'kerb', x: 9.85, every: 1 },
        { rule: 'repeat', kind: 'dash', x: 4.5, every: 3 },
        // THE CHECKPOINT, on the apron: a sandbag wall across the lane with
        // a gate in the middle, and a floodlight on a generator aimed up
        // the street — cool light against the sodium, painted only
        { rule: 'place', kind: 'sandbags', x: 1.3, y: -1.9, yaw: Math.PI / 2 },
        { rule: 'place', kind: 'sandbags', x: 3.1, y: -1.9, yaw: Math.PI / 2 },
        { rule: 'place', kind: 'sandbags', x: 5.9, y: -1.9, yaw: Math.PI / 2 },
        { rule: 'place', kind: 'sandbags', x: 7.7, y: -1.9, yaw: Math.PI / 2 },
        { rule: 'place', kind: 'floodlight', x: 6.9, y: -2.7, yaw: 0.25 },
        // Four lamps on the kerb, alternating sides, arms over the barricade,
        // all of them real — the corridor one the horde walks in under is
        // the one that stutters. Placed before the line so no car stands
        // through a post.
        { rule: 'repeat', kind: 'lamp', x: -0.9, from: 2.5, to: 24, every: 6.5, mirror: true, lights: [0, 1, 2, 3], flicker: [3], lean: 0.05 },
        // The far end is light, not geometry (see props.ts): a dead signal on
        // the corner, blinking amber onto the road where the bodies appear.
        { rule: 'place', kind: 'signal', x: -0.9, y: 19.6 },
        // THE BARRICADE — what the ball hits. Mostly concrete, with sandbags,
        // plywood and the odd abandoned car worked into it.
        { rule: 'line', kinds: ['jersey', 'jersey', 'jersey', 'sandbags', 'hoarding', 'car', 'jersey', 'sandbags', 'van'], gap: [0, 0.12] },
        {
          rule: 'facade', setback: 4.6, depth: 8, width: [2.6, 5.5], height: [3.2, 6.5],
          paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.14,
          roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30, 0x302c2a], roof: ['rooftop', 'vent', 'vent', 'tank', 'hatch', 'skylight'], roofDensity: 0.09,
        },
        { rule: 'scatter', kinds: ['police'], count: 1, band: [1.0, 2.4], from: -1, to: 12 },
        { rule: 'scatter', kinds: ['car', 'van'], count: 2, band: [1.0, 2.4] },
        // what is found together: bins round a dumpster, a bus stop, a
        // patch of roadworks — then the rest, loose
        { rule: 'cluster', anchor: 'dumpster', around: [{ kind: 'bin', at: [1.25, 0.15] }, { kind: 'bin', at: [-1.2, -0.1], chance: 0.6 }], count: 2, band: [0.6, 2.2] },
        { rule: 'cluster', anchor: 'bench', around: [{ kind: 'newsbox', at: [1.35, 0], chance: 0.8 }, { kind: 'bin', at: [-1.3, 0.1] }], count: 2, band: [0.4, 2.4] },
        { rule: 'cluster', anchor: 'barricade', around: [{ kind: 'cone', at: [1.0, 0.7] }, { kind: 'cone', at: [-0.9, 0.5] }, { kind: 'cone', at: [0.2, -1.1], chance: 0.7 }], count: 2, band: [0.3, 2.4] },
        { rule: 'scatter', kinds: ['dumpster'], count: 1, band: [0.6, 2.4] },
        { rule: 'scatter', kinds: ['bin', 'newsbox'], count: 3, band: [0.3, 2.6] },
        { rule: 'scatter', kinds: ['cone', 'barricade', 'hydrant', 'bench'], count: 5, band: [0.3, 2.6] },
      ],
    },
  } satisfies Record<SceneKind, SceneDef>,

  /** THE DAY. Keyframes by hour, blended in `render/sky.ts`; a board opens
   *  at its encounter's `hour` and the clock runs on at `rate`. The run is
   *  authored to walk from night into morning — the first board is dark,
   *  the second sees the sun come up, the third is played by daylight.
   *
   *  Night is the picture the street was built for: the dark is the reveal,
   *  bodies walk out of black, the eyes carry the read. Day gives that up
   *  and has to earn its keep another way — a hard low sun across the lane
   *  at sunrise, and by morning a clean bright road the horde stands out on.
   *  The frames between are where the lamps die: halo first, then the
   *  ground, so a lamp reads as fading rather than being switched. */
  sky: {
    /** hours per second of play. 1/90 is about an hour a board — slow enough
     *  that nothing visibly moves, fast enough that a board opened before
     *  dawn ends in daylight. 0 freezes the clock. */
    rate: 1 / 90,
    frames: [
      // MIDNIGHT — moonlight and sodium. The moon sits LOW (24°) and up the
      // arena, a little to the left: the horde is rim-lit as it comes on,
      // and everything standing rakes a shadow down the street toward the
      // player, so a body's shadow arrives out of the fog before the body.
      {
        hour: 0,
        key: { color: 0xb8c4ee, intensity: 3.0, elevation: 24, azimuth: 335 },
        fill: { sky: 0x39415e, ground: 0x0d0a08, intensity: 0.4 },
        fog: 0x080a12,
        haze: 0x0d1120,
        fogSpan: 0.85,
        shade: 0.3,
        lamps: 1,
        mist: 0x1a1c26,
        // a cool light on the rot palettes, and a lift so the horde is not
        // the darkest thing on a street full of lamps
        cloud: 0,
        shadow: 0x0c0e1a,
        bodies: { tint: 0xdde5f7, gain: 1.3 },
      },
      // the small hours hold; the sky only starts to grey after four
      {
        hour: 4.2,
        key: { color: 0xb8c4ee, intensity: 3.0, elevation: 18, azimuth: 340 },
        fill: { sky: 0x39415e, ground: 0x0d0a08, intensity: 0.45 },
        fog: 0x080a12,
        haze: 0x0d1120,
        fogSpan: 0.85,
        shade: 0.3,
        lamps: 1,
        mist: 0x1a1c26,
        cloud: 0,
        shadow: 0x0c0e1a,
        bodies: { tint: 0xdde5f7, gain: 1.3 },
      },
      // PREDAWN — the moon is down and nothing has replaced it yet: a faint
      // grey-blue from everywhere, lamps still carrying the street
      {
        hour: 5.4,
        key: { color: 0x9aa6c8, intensity: 1.0, elevation: 12, azimuth: 30 },
        fill: { sky: 0x66708c, ground: 0x1a1714, intensity: 1.6 },
        fog: 0x171a26,
        haze: 0x3c4459,
        fogSpan: 1,
        shade: 0.36,
        lamps: 1,
        mist: 0x3a3e4a,
        cloud: 0,
        shadow: 0x1c2230,
        bodies: { tint: 0xd8dce8, gain: 1.08 },
      },
      // SUNRISE — a hard warm sun barely off the horizon, DOWN THE LANE and
      // a little to the right, so the horde is backlit walking out of it and
      // every shadow rakes straight at the player. The lamps are losing.
      //
      // It was 96° — square across the lane — and that is the frame the
      // canyon rule in `SkyDef.key` was written for: at 11° a 6.5-tall
      // facade 4.6 back throws 33 units, so across the lane meant the whole
      // road, and sunrise rendered as a second night. Down the lane is what
      // the geometry allows, and it is the better picture: a low sun on a
      // flat road gives it sin(12°) of itself whatever the azimuth, so the
      // road is dark at this hour no matter what — the drama has to come
      // from the silhouettes and the sky, and this is the aim that gives
      // both.
      {
        hour: 6.6,
        key: { color: 0xffb474, intensity: 4.2, elevation: 12, azimuth: 14 },
        fill: { sky: 0x8090b8, ground: 0x3a2c22, intensity: 1.8 },
        fog: 0x2e2230,
        haze: 0xb08a7c,
        fogSpan: 1.05,
        shade: 0.4,
        lamps: 0.35,
        mist: 0x584e5e,
        cloud: 0,
        shadow: 0x2c2846,
        bodies: { tint: 0xffe4cc, gain: 1.0 },
      },
      // MORNING — the sun has colour still but is up; lamps are off and the
      // street is a street
      {
        hour: 8.5,
        key: { color: 0xfff0d8, intensity: 5.4, elevation: 32, azimuth: 88 },
        fill: { sky: 0x9ab0d8, ground: 0x5a5048, intensity: 1.65 },
        fog: 0x434e62,
        haze: 0xb4c0cc,
        fogSpan: 1.2,
        shade: 0.45,
        lamps: 0,
        mist: 0x50586a,
        cloud: 0,
        shadow: 0x3a4a72,
        bodies: { tint: 0xffffff, gain: 1.0 },
      },
      // DAY — high and white; short flat shadows
      {
        hour: 12,
        key: { color: 0xffffff, intensity: 5.5, elevation: 56, azimuth: 165 },
        fill: { sky: 0xb0c4e0, ground: 0x6a6058, intensity: 2.6 },
        fog: 0x5c687e,
        haze: 0xd0dae4,
        fogSpan: 1.25,
        shade: 0.48,
        lamps: 0,
        mist: 0x5a6272,
        cloud: 0,
        shadow: 0x4a5c8a,
        bodies: { tint: 0xffffff, gain: 1.0 },
      },
      // the afternoon runs the morning backward; the sun crosses to the left
      {
        hour: 17,
        key: { color: 0xffe0b8, intensity: 4.4, elevation: 22, azimuth: 296 },
        fill: { sky: 0x98a8cc, ground: 0x584a40, intensity: 2.0 },
        fog: 0x4e5468,
        haze: 0xbcc0ca,
        fogSpan: 1.2,
        shade: 0.44,
        lamps: 0,
        mist: 0x525a68,
        cloud: 0,
        shadow: 0x3c4470,
        bodies: { tint: 0xfff4e6, gain: 1.0 },
      },
      // DUSK — the lamps come on into a sky that is still not black
      {
        hour: 19,
        key: { color: 0xd8a890, intensity: 2.2, elevation: 11, azimuth: 312 },
        fill: { sky: 0x606c90, ground: 0x2a201c, intensity: 1.3 },
        fog: 0x1d1b26,
        haze: 0x4e4757,
        fogSpan: 1,
        shade: 0.36,
        lamps: 0.6,
        mist: 0x3c3846,
        cloud: 0,
        shadow: 0x262038,
        bodies: { tint: 0xe8dcd8, gain: 1.05 },
      },
      // NIGHT again by nine; this and the midnight frame are the same look
      {
        hour: 21,
        key: { color: 0xb8c4ee, intensity: 3.0, elevation: 24, azimuth: 335 },
        fill: { sky: 0x39415e, ground: 0x0d0a08, intensity: 0.4 },
        fog: 0x080a12,
        haze: 0x0d1120,
        fogSpan: 0.85,
        shade: 0.3,
        lamps: 1,
        mist: 0x1a1c26,
        cloud: 0,
        shadow: 0x0c0e1a,
        bodies: { tint: 0xdde5f7, gain: 1.3 },
      },
    ] as SkyDef[],
  },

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
    /** WHAT A REAL LAMP DOES AT FULL, on top of the scene's own `lamp.gain`.
     *  One field (`set/light.ts`), three users: baked into the ground as a
     *  lightmap, added onto whatever stands in its reach, and aimed into the
     *  shadows. `ground` and `things` are the two brightnesses; they are
     *  separate because a road under a lamp and a face under it read
     *  differently at the same irradiance — the road is flat to the camera
     *  and takes it square, a body takes it on its top and shoulders. */
    lamp: {
      /** In the key's own units, which vary across the day (1.0 predawn to
       *  5.5 at noon) where a sodium lamp does not — so this is deliberately
       *  absolute, and a lamp IS brighter than the hour before dawn.
       *
       *  It was 5, and 5 was tuned against two things that are both gone: a
       *  filmic tone curve that compressed it, and a pool shape that was a
       *  plateau (`set.lamp.rim`). Under Neutral, with a real core, the same
       *  number printed four orange discs over a predawn street and the road
       *  disappeared under them. */
      ground: 3,
      things: 0.7,
      /** THE HOOD'S TAPER, as a fraction of the pool's reach.
       *
       *  This is what decides whether a pool reads as LIGHT or as a STAIN,
       *  and it is not obvious why. The physical term (`h²/(h²+d²)`) is
       *  honest but it is the wrong half of the curve here: a cobra head 4.2
       *  up with a 3-unit hood never gets far enough out for that term to
       *  fall much — it runs 1.0 down to about 0.66 across the whole pool.
       *  So the pool was a broad plateau with a soft cut at its rim, which
       *  is a description of a stain.
       *
       *  The taper is what has to supply the core, and it has to cover the
       *  WHOLE radius to do it: at 1 the pool is full under the head, half
       *  at half the reach, gone at the hood. It was 0.5 (a plateau, then a
       *  rim) and 0.33 before that, and 0.33 is recorded in `set/light.ts`
       *  as reading like "discs with an edge" — which it would, because a
       *  tighter rim on a plateau is a harder edge on the same plateau. The
       *  fix was in the other direction the whole time. */
      rim: 1,
      /** the lightmap's grain. Eight texels a unit is soft enough to hide
       *  the texel and sharp enough to keep a kerb's edge in a pool. */
      texelsPerUnit: 8,
    },
    /** CLOUD SHADOW on the ground: a tiling soft noise, this many units a
     *  tile, carried over the street at this wind (units a second, sim x
     *  and y). Its depth is the hour's (`SkyDef.cloud`). */
    cloud: { period: 34, wind: [0.28, 0.55] },
    /** THE RIM — a sky-coloured light on every face that is edge-on to the
     *  camera, which on a box world is the sides of everything. What
     *  separates a body from a bright road by day, and what BotW does with
     *  a fresnel; here it is the sky's fill colour at this gain, falling
     *  off by this power. */
    rim: { gain: 0.45, power: 3 },
    /** how much of a painted fire survives daylight — it is a fire, not a
     *  lamp, and does not go out at dawn; it just stops mattering */
    fireByDay: 0.3,
    /** THE CAST SHADOW every standing thing throws — the props' baked once
     *  by the dresser, the horde's re-aimed every frame, both from the one
     *  piece of maths in `shadowAt`. Without one a thing is pasted on the
     *  road rather than standing on it; with a low key they are most of what
     *  makes the place eerie. */
    shadow: {
      /** how dark one is where it meets its caster */
      opacity: 0.8,
      /** THE KEY'S SHARE OF A SPRITE SHADOW, and 0 since the key got a real
       *  depth map (`render.keyShadow`). It was 0.55 while the sprite was
       *  the only shadow in the game; leaving it up now would draw the key's
       *  shadow twice, once correctly and once as a blob beside it.
       *
       *  It is still read, and not deleted, because it is the other half of
       *  the `keyShadow.on` switch: turn the map off and put this back to
       *  0.55 and the old picture returns exactly. `aimKey` is still called
       *  for the same reason — the direction it writes is what a sprite
       *  falls back to where no lamp reaches. */
      keyWeight: 0,
      /** distance at which a lamp's pull on a shadow is half — the dial that
       *  decides how far from a lamp a body's shadow keeps swinging round it */
      lampFalloff: 5,
      /** HOW LONG ONE MAY GET, per unit of its caster's height, and the
       *  absolute ceiling over that.
       *
       *  `maxLength` alone used to be the whole rule, and it destroyed the
       *  one thing a cast shadow is FOR in a top-down game. At the low-sun
       *  frames `1/tan(elevation)` ran to 8, so a 1.35 runner wanted 11
       *  units, a 1.6 walker 13 and a 2.05 brute 16.7 — and all three came
       *  out of the clamp at exactly 4.6. Every body on the street threw the
       *  same shadow, and a brute stopped reading as big. Scaling the limit
       *  by the caster keeps the three apart whatever the light is doing.
       *  The ceiling stays as the outer bound (`test/dress.test.ts` holds
       *  the field to it). */
      maxPerHeight: 3.2,
      maxLength: 7,
      /** …nor shorter than this, so everything keeps a mark under it even
       *  directly beneath a lamp */
      minLength: 0.45,
      /** how much wider than its caster a shadow spreads */
      spread: 0.16,
      /** the props' shadows are baked; the key moving this many degrees
       *  (elevation and azimuth summed) is what gets them thrown again */
      rethrow: 0.4,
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
     *  decals, additive light pools, drifting scraps, and real lamps.
     *  Allocated once; a scene swap rewrites and never grows them. The
     *  dresser refuses a scene that would not fit rather than drawing part
     *  of one. */
    props: 1152,
    lit: 128,
    decals: 160,
    practicals: 24,
    litter: 20,
    haze: 10,
    /** real lamps a scene may grant. A caster slot, not a GPU light: since
     *  2026-09-14 a lamp is baked and summed, and the only point light in the
     *  scene is the breach's. */
    lights: 8,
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
        hour: 23.6,
        waves: [
          { type: 'walker', count: 5, at: 0.5, gap: 1.1, from: 0.14, to: 0.86 },
          { type: 'walker', count: 5, at: 8, gap: 1.2, from: 0.1, to: 0.9 },
        ],
      },
      {
        name: 'Runners',
        seed: 202,
        scene: 'street',
        // opens in the grey before dawn; the sun is up before it is over
        hour: 5.5,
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
        hour: 8.6,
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
       *  as a single cut across the picture. Keep this clear of the sill. */
      from: 0.9,
      /** …and over how many units it closes, at the hour's `fogSpan` of 1 */
      depth: 1.6,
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
     * both terms. Here both are pinned: the camera is a FIXED orthographic
     * one over a 9 × 20 arena, so the box below covers the whole visible
     * world and never moves, needs no cascade and no per-frame refit; and
     * everything in the scene is boxes, which is the friendliest geometry a
     * depth pass ever gets. The sibling kit spends ±45 m on 4096 for an
     * open world and calls that 2.2 cm a texel; `extent` 24 on 2048 is the
     * same density on a set a twentieth of the size.
     *
     * The LAMPS are still not GPU lights and still throw sprites
     * (`set/light.ts`) — eight of them is eight depth passes and that is
     * the budget rule doing its job. What the map replaces is the key's
     * share of the sprite, which is `set.shadow.keyWeight`, now 0.
     */
    keyShadow: {
      /** Off is the old picture exactly — set this false AND `keyWeight`
       *  back to 0.55, and the sprites carry the key again. Kept as a switch
       *  because this is the one thing here that can cost a phone real
       *  frames, and it has not been measured on one.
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
      /** depth map, square. 2048 is ~2.3 cm a texel over the box below. */
      size: 2048,
      /** half-width of the shadow camera's box, world units, centred on the
       *  lane. It has to hold the casters AND the ground their shadows fall
       *  on: at the lowest key the arena allows, a 2-unit brute throws about
       *  eight units, so the box is the set plus that. */
      extent: 24,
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
      intensity: 0.86,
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
      /** what a body leaves on the road — multiplied in, so it darkens
       *  whatever it lies on rather than painting over it */
      blood: 0x5e1010,
      multi: 0x4fd1ff,
      pierce: 0xc07cff,
      blast: 0xff9a3c,
      stagger: 0xffffff,
    },
  },
};
