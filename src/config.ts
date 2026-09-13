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
 * A BALL VARIANT — gameplay numbers and looks in one row.
 *
 * THE VISUAL GRAMMAR, which every ball obeys so that a new one reads as part
 * of the same game rather than a sticker on it:
 *
 *   core   an opaque, lit, faceted solid. Carries the variant's IDENTITY, and
 *          it is the only part whose hue should differ much between variants.
 *   glow   an additive, unlit shell around the core, and the colour of the
 *          trail. Same hue family as the core — this is the part that says
 *          "energy", and making it a foreign colour is what would break the
 *          set. Cheap: additive geometry, because the render budget forbids a
 *          post-processing bloom pass.
 *   trail  the same glow colour, tapering in BOTH size and opacity.
 *
 * So a variant is distinguished by hue, facet count and how far its glow
 * reaches — never by a different KIND of visual effect. A state the ball is
 * in (pierce, blast) tints the GLOW and leaves the core alone, so an upgraded
 * ball still reads as itself while it is empowered.
 *
 * Nothing here changes a collision: `CONFIG.ball.r` is the hit shape for every
 * variant, and the stretch and squash below are presentation only (plan §2 —
 * a pretty mesh never changes a rebound).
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
        waves: [
          { type: 'walker', count: 5, at: 0.5, gap: 1.1, from: 0.14, to: 0.86 },
          { type: 'walker', count: 5, at: 8, gap: 1.2, from: 0.1, to: 0.9 },
        ],
      },
      {
        name: 'Runners',
        seed: 202,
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
    /** world units of floor kept visible beside the arena */
    margin: 0.3,
    /** …and above/below the PLAY area. The corridor above (`lead`) is what the
     *  HUD sits over, so the top margin is nearly nothing. */
    marginTop: 0.3,
    marginBottom: 0.5,
    /** how much of the entry corridor the camera shows above the ball's
     *  ceiling: the distance over which a body walks out of the dark and into
     *  play. Less than `spawn.at`, so nothing pops into existence on screen. */
    lead: 2.7,
    /** …and how far floor, grid and walls actually reach, so the set has no
     *  visible far edge */
    corridor: 9.5,
    /** How far through its derived range the fade actually runs (stage.ts
     *  works out the range itself from the live camera). 1 puts full black
     *  exactly at the top of the visible corridor; below 1 brings the
     *  darkness closer, above 1 pushes it off screen. */
    fogSpan: 0.95,
    exposure: 1.1,
    colors: {
      floor: 0x0a0b0f,
      grid: 0x1a1d26,
      wall: 0x2a2e3a,
      paddle: 0x35e0c8,
      ball: 0xfff4d6,
      breach: 0xff3b3b,
      band: 0x223140,
      /** the ball's ceiling — the sill the horde steps over and the ball does not */
      sill: 0x4a5468,
      walker: 0x6fa05f,
      runner: 0xc2b34a,
      brute: 0x9a5a48,
      corpse: 0x3a3d45,
      multi: 0x4fd1ff,
      pierce: 0xc07cff,
      blast: 0xff9a3c,
      stagger: 0xffffff,
    },
    trail: 8,
  },
};
