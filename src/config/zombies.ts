export type ZombieType = 'walker' | 'runner' | 'brute';

/** WHAT WORKS AGAINST A BODY: a row of another table and why, in the
 *  player's words. The horde's page draws these as rows that open the
 *  row named, so the bestiary teaches by pointing at the collection. */
export interface Counter {
  kind: 'ball' | 'paddle' | 'drop' | 'perk';
  id: string;
  why: string;
}

export interface ZombieDef {
  // ── the bestiary (W14, 2026-09-17): what the collection says of it. The
  // words live on the row so a new body is a row and its page is free ──
  name: string;
  /** its place in the crowd, three or four words: "the mass of the horde" */
  role: string;
  /** how it behaves, as the player sees it — not how the sim decides it */
  line: string;
  /** how to spot it: build, colour, eyes, gait */
  tell: string;
  /** how to hold the line against it */
  counter: string;
  /** the rows that work against it, each opening its own page */
  counters: Counter[];
  /** an unknown body until one is put down: a question mark and a hint on
   *  the horde's page, never a dashed box */
  hidden?: boolean;
  // ── the sim's numbers ──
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
 *  whether a mass forms at all are the same dial.
 *
 *  HITS AND PACE, 2026-09-19 — the two dials pull opposite ways, and it
 *  is worth knowing which is which. HP IS THE DIFFICULTY: taking the
 *  walker to 2 and the brute to 4 took street Hard from clearing all ten
 *  levels at 0.3 lives to losing three of them at 1.0 (measured with the
 *  reference player over every level of both places). PACE IS THE LENGTH,
 *  AND IT GIVES DIFFICULTY BACK: the breach line is where lives go, so a
 *  slower body arrives later and breaches less — at −40 % the same boards
 *  ran 62 → 73 s and every one of those three losses turned back into a
 *  clear. So the walker and the brute are down 25 % here, which is the
 *  most that leaves the board's opening alone (first contact 6–16 s →
 *  7–18 s; the horde walks in from `spawn.at` above the ceiling and that
 *  wait is dead air), and the RUNNER is untouched: a slow mass with fast
 *  things in it is the read, and the runner is what the lives are spent
 *  on now. `drift` and `orbit` came down with the pace for 2026-09-13's
 *  reason — a walker whose sideways travel keeps its old cap against a
 *  slower forward one is a walker sliding left and right, which is the
 *  read that cut was made to kill. */
export const ZOMBIES: Record<ZombieType, ZombieDef> = {
  // The shambler. Slow, stops often, barely tracks — the horde's body.
  walker: {
    name: 'Walker',
    role: 'The mass of the horde',
    line: 'Slow, and in no hurry. Hangs back in the crowd, then comes on when it decides to.',
    tell: 'Sallow and stooped, with red eyes. It stops more than it walks, and most of any crowd is these.',
    counter: 'Let it come. It stands more than it walks, so aim where it is rather than where it is going. Two hits, and the first one takes an arm off it.',
    counters: [
      { kind: 'drop', id: 'pierce', why: 'Threads a whole rank of them in one flight.' },
      { kind: 'ball', id: 'frost', why: 'Chills the crowd it stands in.' },
      { kind: 'ball', id: 'wildfire', why: 'One alight, and the crowd it stands in catches.' },
    ],
    r: 0.42, hp: 2, speed: 0.51, drift: 0.22, idleFrac: 0.3, decideMin: 1.8, decideMax: 4.6,
    spread: 1.5, track: 0.12, paceVary: 0.18, stagger: 0.45, knock: 2.2, score: 50,
    mass: 1, orbit: 0.05, orbitFlip: 0.4, holdNear: 5.2, holdFar: 9.8, pressChance: 0.24, holdSeconds: 12,
    height: 1.6, girth: 1, palette: [0x7c8a5a, 0x555045, 0x93a56f, 0x5a6247], eyes: 0xff2a2a,
  },
  // The runner. Rarely stops, cuts across lanes, and actually comes for you.
  runner: {
    name: 'Runner',
    role: 'The fast one',
    line: 'Fast, and comes in on a curve. Flinches away from a ball that nearly hits it.',
    tell: 'Lighter and quicker than the rest, with amber eyes. It cuts across the lane and rarely stands still.',
    counter: 'It gives up waiting early and curves in. Catch it wide and early; a near miss startles it, which buys a moment.',
    counters: [
      { kind: 'ball', id: 'frost', why: 'Half pace for two seconds is a runner caught.' },
      { kind: 'paddle', id: 'blade', why: 'A fast ball for a fast body.' },
      { kind: 'paddle', id: 'net', why: 'Hold the ball, and serve it to where the runner is going to be.' },
    ],
    r: 0.32, hp: 1, speed: 1.23, drift: 1.17, idleFrac: 0.1, decideMin: 0.9, decideMax: 2.2,
    spread: 2.6, track: 0.42, paceVary: 0.22, stagger: 0.3, knock: 3.0, score: 80,
    // light, and it comes in on a curve rather than straight down the alley
    mass: 0.7, orbit: 0.9, orbitFlip: 0.55, holdNear: 4.0, holdFar: 7.0, pressChance: 0.55, holdSeconds: 5,
    height: 1.35, girth: 0.85, palette: [0x8b7355, 0x5d4738, 0xb8956a, 0x6b5344], eyes: 0xffb02a,
  },
  // The brute. Never stops, never swerves, and everything queues behind it.
  brute: {
    name: 'Brute',
    role: 'The heavy',
    line: 'Heavy. Holds near the front and takes four hits; the crowd parts around it.',
    tell: 'A head taller and broader, grey, with orange eyes. It never swerves, and everything queues behind it.',
    counter: 'Four hits, or one that hits for four. Do not let it reach the shield: it leans, and the crowd behind it follows.',
    counters: [
      { kind: 'ball', id: 'ember', why: 'Hits for a whole brute. One in one.' },
      { kind: 'ball', id: 'bowling', why: 'Ploughs through it and on into what queues behind.' },
      { kind: 'drop', id: 'blast', why: 'Takes everything around the hit.' },
      { kind: 'paddle', id: 'barrier', why: 'Hurts a body leaning on it.' },
    ],
    r: 0.6, hp: 4, speed: 0.33, drift: 0.15, idleFrac: 0.04, decideMin: 3.5, decideMax: 7,
    spread: 0.9, track: 0, paceVary: 0.1, stagger: 0.6, knock: 1.1, score: 200,
    // heavy, straight, and it goes to the front — the crowd parts around it
    mass: 3.4, orbit: 0, orbitFlip: 0, holdNear: 3.4, holdFar: 5.2, pressChance: 0.8, holdSeconds: 3,
    // the kit's charcoal, lifted a step: its moonlit yard had more fill than this black stage
    height: 2.05, girth: 1.4, palette: [0x5c5d63, 0x45464c, 0x7c7d84, 0x46474d], eyes: 0xff5a2a,
  },
};

export const HORDE = {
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
  /** 1/s the shove from a hit bleeds off */
  knockDecay: 3.5,
  /** …and the cap on accumulated shove velocity, units/s */
  knockMax: 4.5,
  /** 1/s at which overlapping bodies push apart. Bodies are solid to each
   *  other and to nothing else: the ball's rebound never sees this (plan §3).
   *  It is what turns 24 separate walkers into a crowd — and what makes the
   *  slow brute a wall the walkers behind it queue up against. */
  separate: 11,
};
