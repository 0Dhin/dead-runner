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
// 9 m × 24 m street. Bodies walk IN from beyond the ceiling (spawn.at) — the
// ball stops at h, they do not.

const DEG = Math.PI / 180;
/** THE LANE'S LENGTH. 20 until the camera came down (2026-09-16): the low
 *  camera spent a third of a phone's frame on the corridor and the sky, so
 *  the play area grew into it — the ball's ceiling sits a quarter of the
 *  way down the phone now. Everything in the sim derives from it. What it
 *  changes in play: a body spawns `spawn.at` above the ceiling whatever
 *  the length, so it reaches the ball's box at the same 5.3–11.4 s it did
 *  (measured, three calibration boards × four seeds, both lengths); what
 *  it has more of is the walk from there to the breach line — four units,
 *  about six seconds for a walker — so a body is in play longer before it
 *  threatens the line, and flights to the sill are a fifth longer. The
 *  paces stayed: a longer board is a longer board, and hurried gaits were
 *  the alternative. */
const ARENA_H = 24;
/** how far the set runs past the ceiling — the corridor the horde walks in
 *  from, and the street's far end (`render.corridor`, the junction) */
const CORRIDOR = 14;

export type ZombieType = 'walker' | 'runner' | 'brute';
/** Ball variants. One today; upgrades add rows, not code paths. */
export type BallKind = 'standard' | 'ember' | 'frost' | 'bowling' | 'lantern';
/** Paddle variants — `paddles`, a row each. The Cordon is the one every night
 *  is tuned against; the rest are sidegrades (see `PaddleDef`). */
export type PaddleKind = 'cordon' | 'barrier' | 'blade' | 'net' | 'ram';
export type SurvivorKind = 'sentry' | 'keeper' | 'relief';
export type DropKind = 'multi' | 'pierce' | 'blast';

/** One drop, as a row — the player's words for it, and the silhouette it
 *  cuts in the street. WHAT SAYS "PICKUP" is everything the rows share (the
 *  ground ring, the bob, the glow, one fall speed); WHICH pickup is the
 *  row's form and motion, because colour alone fails small, fogged, and
 *  colourblind. The colours stay in `render.colors` and tokens.css under
 *  the one-colour-both-halves rule. */
export interface DropRowDef {
  name: string;
  /** the line on W8's picker card. Say what it does, not how it feels. */
  line: string;
  /** the silhouette `render/view.ts` cuts: a cluster of three orbiting orbs
   *  (the split, drawn as an object), a lance (the through-shot), or a
   *  canister — the SAME canister the bearer carries on his back, so the
   *  pickup and the readout it becomes are one object. */
  form: 'cluster' | 'lance' | 'canister';
  /** rad/s about the vertical — the motion signature that still reads when
   *  the silhouette is too small to. The cluster's orbs ORBIT at this rate. */
  spin: number;
  /** Hz of a scale pulse, 0 for none — the blast's heartbeat */
  pulse: number;
}
/** The places a board is set in. One today; `scenes` grows a row per place. */
export type SceneKind = 'street' | 'park';
/** Every prop the set can stand up. The box lists are `render/set/props.ts`. */
export type PropKind =
  | 'kerb' | 'jersey' | 'sandbags' | 'hoarding' | 'car' | 'van' | 'police'
  | 'dash'
  | 'cases' | 'binspill' | 'dumpsterdown'
  | 'window' | 'windowwarm'
  | 'lamp' | 'signal' | 'floodlight'
  | 'bin' | 'dumpster' | 'barricade' | 'cone' | 'hydrant' | 'bench' | 'newsbox'
  | 'rooftop' | 'vent' | 'tank' | 'hatch' | 'skylight'
  // THE PARK (2026-09-18): the terrace's edge and what stands beyond it
  | 'railing' | 'balustrade' | 'edging' | 'retaining' | 'steps' | 'rubble' | 'globelamp'
  | 'tree' | 'poplar' | 'treebare' | 'treefar' | 'bush' | 'hedge' | 'bandstand' | 'fountain' | 'flowerbed' | 'tent' | 'cot' | 'noticeboard'
  | 'gate' | 'obelisk' | 'roundabout' | 'kiosk' | 'tuft' | 'leaves';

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

/**
 * HOW A ROW IS EARNED — the shape a paddle and a ball share, and the one
 * `unlockedIn` reads: ONE of a feat off a counter the profile already keeps
 * (the contracts' shape, so a row can never name a new thing to measure), a
 * scrap price, or a find on the road. None of them: open from the start. A
 * `hidden` feat row is the shelf's question mark until its feat is done,
 * with the feat and its progress written under it.
 */
export interface Earned {
  unlock?: { stat: ContractStat; n: number; line: string };
  cost?: number;
  find?: boolean;
  hidden?: boolean;
}

/**
 * A BALL is a row, the same shape of table as `paddles` (2026-09-16): the
 * sim copies its numbers onto `Sim.ball` at a board's opening and never
 * reads the row by name again; the renderer reads its look; the meta reads
 * how it is earned. EVERY ROW IS A SIDEGRADE, the paddles' law: a row
 * changes the skill being tested — pace, control, momentum — and never the
 * player's strength, which stays in the perks. The Standard is the ball the
 * game shipped with, number for number.
 *
 * A row's VERBS are the two below (`chill`, `plough`) and its numbers; a
 * third verb is a decision, not a row. None of it changes a collision —
 * `CONFIG.ball.r` is the hit shape for every row, and the stretch, squash
 * and roll are presentation only (plan §2).
 *
 * THE LOOK is one material for the whole set (`render/ball.ts`): a row
 * brings its two colours, how far its light reaches, whether it is cut or
 * smooth and how strong its seam is — never a different kind of effect. A
 * STATE (pierce, blast) tints the glow and never the core, so an upgraded
 * ball still reads as itself.
 */
export interface BallDef extends Earned {
  name: string;
  /** one line of what it changes, in the player's words */
  line: string;
  // ── the sim's numbers, copied onto `Sim.ball` at the opening ──
  /** damage one contact does to a body */
  damage: number;
  /** launch speed, and the most the catches can take it to (units/s) */
  speed: number;
  cap: number;
  /** multiplier on the shove a hit gives a body (`ZombieDef.knock`) */
  knock: number;
  /** multiplier on the paddle's speed gain per catch — the row's pace */
  gain: number;
  /** multiplier on the chance a kill drops something */
  drops: number;
  /** CHILL: a body it hits walks at `pace` of its speed for `seconds` */
  chill?: { seconds: number; pace: number };
  /** PLOUGH: it does not rebound off a body it puts down — it carries on
   *  through the kill. A body it merely hurts still returns it. */
  plough?: boolean;
  // ── how it looks ──
  /** the lit centre: the identity */
  core: number;
  /** the shade side, the rim, the trail and the light it throws: the energy */
  glow: number;
  /** how far the halo reaches, as a multiple of the ball's radius */
  halo: number;
  /** 0..1 — how strongly the halo shows */
  glowOpacity: number;
  /** icosahedron subdivisions: 0 is 20 hard facets, 3 is a sphere */
  facets: number;
  /** flat-shaded, so the facets read as cut faces (ice); else smooth */
  cut?: boolean;
  /** 0..1 — how strongly the seam band shows. The seam is what makes a
   *  rolling ball read as rolling: a smooth sphere spins invisibly */
  seam: number;
  /** trail samples kept behind it */
  trail: number;
  /** turns per second at cap speed, rolling about the axis across its path */
  spin: number;
  /** multiplier on how far its light reaches the road and the bodies it
   *  passes (`ballFx.light`) */
  light: number;
}

/**
 * A PADDLE is a row, the same shape of table as `balls` and `zombies`: the
 * sim's box, drawn as a shield-bearer (`render/paddle.ts`). PADDLE IS THE
 * CODE'S WORD AND SHIELD IS THE PLAYER'S: every string that reaches the
 * screen — the collection's shelf, the loadout slot, the sheet, the find,
 * the perks' lines — says shield; `paddles`, `Sim.paddle`, `Profile.paddle`
 * and `?paddle=` stay, because renaming a save field is a migration for
 * nothing. The
 * sim reads its numbers once at a board's opening and could not name it if
 * it tried (`Sim.startBoard`), the renderer reads its colours, and the meta
 * reads how it is earned. Adding a paddle is adding a row.
 *
 * EVERY ROW IS A SIDEGRADE, NEVER AN UPGRADE. Everyone walks the same seeded
 * night and scrap buys rows and never power (docs/night.md), so a paddle may
 * change the SKILL being tested and not the player's strength — the same law
 * a place follows. Strength stays in the perks, which multiply whatever row
 * is held (`RunMods.paddle` × `w`). Every row is a trade.
 *
 * Two bounds every row keeps, held by `test/paddles.test.ts`: `slide` is
 * above zero (a body held on it must always work its way off, or a board can
 * deadlock), and `w` times the widest perk stack still leaves a brute an end
 * to get round (`test/horde.test.ts` on the paddle sealing the lane).
 */
export interface PaddleDef extends Earned {
  name: string;
  /** the line under it on the shelf. What it does, in the player's words */
  line: string;
  w: number;
  h: number;
  /** outgoing angle from vertical at the paddle's edge — the offset rule's reach */
  maxAngle: number;
  /** speed added per catch (units/s), capped by ball.cap */
  gain: number;
  /** How fast a body held on it works its way off, units/s. Without it the
   *  paddle is a perfect wall and a board can DEADLOCK: a body balanced on
   *  a stationary paddle never breaches and never dies, so the encounter
   *  never ends — `test/horde.test.ts` catches exactly that, and every row
   *  keeps it above zero. It is also the better read: a body that leans,
   *  slides to the end and comes round looks like a crowd meeting a barrier,
   *  and it keeps the paddle a delay you keep repositioning rather than a
   *  wall you park once. */
  slide: number;
  /** damage per second to a body leaning on it. Spent a whole point at a
   *  time through the same path a ball hit takes, so it staggers and shoves
   *  — and never per tick, which would score and flinch 120 times a second */
  contact: number;
  /** a catch HOLDS the ball; a tap serves it from where it sits, by the
   *  offset rule, at the speed it arrived with. Tap already launches an
   *  attached ball, so it costs no new input */
  sticky: boolean;
  /** the shield's colour — and the bearer's helmet, which is the one accent
   *  the body takes from the row. The cel ramp lights it, so the lit top
   *  and the shaded back are the hour's to draw, not two paints */
  body: number;
  /** the one emissive strip, the shield's top rim. A drop state recolours
   *  it, a breach puts a segment of it out; the body is never emissive */
  edge: number;
  /** AN ACTIVE: charges a tap spends while a ball is in flight. ONE VERB —
   *  a pulse that shoves and staggers every body within `radius` of the bar
   *  and sends it back up the lane at `force` — because a verb is the one
   *  thing here that is a code path rather than a number, and a second one
   *  is a decision to take on its own. `charges` is what a board opens with
   *  and the most it holds; one comes back every `recharge` seconds. The
   *  charges are drawn as the shield's SIDE FRAMES (`render.paddle.shield.cap`),
   *  so they never collide with the blast canisters on the bearer's back. */
  active?: { charges: number; recharge: number; radius: number; force: number; stagger: number };
}

/**
 * A SURVIVOR is a row (2026-09-17): who stands behind the shield. The
 * renderer reads the build, the kit and the motion (`render/paddle.ts`, lit
 * by the hour the way the horde's is), the sim reads the one verb a row may
 * carry, the meta reads how it is earned, the collection reads the words —
 * the same readers a ball or a shield has, plus the rig's. Three rows: the
 * Sentry the game shipped with, and two that make the table a table.
 *
 * EVERY ROW IS A SIDEGRADE (decided 2026-09-18, with the Keeper): a
 * survivor changes what the PERSON does — the horde's relationship to you,
 * what your body does at the moments the shield and ball are not the thing
 * — and never the player's strength, which stays in the perks. A strength
 * axis on a character row would have made the daily unfair between players
 * who own different rows, and scrap never buys power.
 *
 * A VERB on a survivor is the sim's, the way a paddle's active is
 * (`PaddleDef.active`): the Keeper's `dive`. The Relief carries none — it
 * is INPUT, never sim: the app hands the reference player the thumb on a
 * board the player has already held by hand (`relief`, `main.ts`), and the
 * sim never learns who is driving. A third verb is a decision, not a row.
 *
 * THE MODEL IS THE ROW'S TOO: a build on the horde's morph rule, a kit of
 * boxes hung on named bones (`gear`), a per-bone reshaping (`morph` — the
 * Keeper's gloves, the Relief's tracked base), and the motion tics that
 * make a body read as itself (`motion`). The camera looks at the bearer
 * from behind and above, so every row's identity is on its back, its
 * shoulders and the top of its head.
 */
export interface SurvivorDef extends Earned {
  name: string;
  /** who they are, in the player's words */
  line: string;
  /** jacket, trousers, gloves — the bearer's three palette slots (head and
   *  torso; pelvis, thighs and shins; forearms and hands), lit by the hour.
   *  A bone the morph gives its own colour (a face, a sock) is relit too. */
  palette: [number, number, number];
  ability?: { name: string; line: string };
  /** height in arena units (the prim rig is 1.75 at scale 1) and the width
   *  multiplier on its boxes — the horde's own two morph numbers */
  build: { height: number; girth: number };
  /** the eyes' paint: a dark visor, a face's dark eyes. A row with a `visor`
   *  draws a LIT bar over them while it is driving (`render/paddle.ts`). */
  eyes: number;
  /** THE RELIEF'S READOUT: the sensor bar lit while the unit holds the
   *  watch, dimmed while the thumb does, dark on an overrun. The one
   *  emissive thing on a body, and it says who is in control. */
  visor?: { lit: number; dim: number };
  /** boxes hung on named bones, at scale 1, in the bone's frame. `'row'`
   *  is the shield row's colour — the one accent a body takes from the kit */
  gear: SurvivorGear[];
  /** per-bone reshaping, by bone name (`render/body.ts`): a size, a box
   *  offset, a pivot, a colour of its own, or hidden. Metres at scale 1. */
  morph?: Record<string, BoneMorph>;
  motion: SurvivorMotion;
  /** THE DIVE (the Keeper): a ball about to miss the shield's edge by up to
   *  `reach` while the shield is moving toward it at `speed` or more is
   *  SAVED — caught at the edge, by the offset rule — and the bearer is down
   *  for `down` seconds: the paddle is frozen and blocks no body. A save
   *  with a real price, auto-triggered off the drag's own speed, so it costs
   *  no new gesture. */
  dive?: { reach: number; speed: number; down: number };
  /** THE RELIEF: on a board whose place and hour band the player has
   *  cleared by hand, the reference player (`sim/autopilot.ts`) holds the
   *  shield; on any other it hands over. A board it holds banks nothing —
   *  no score, no finds, no draft (`Run.finish`). */
  relief?: true;
}

export interface SurvivorGear {
  bone: string;
  offset: [number, number, number];
  size: [number, number, number];
  color: number | 'row';
}

export interface BoneMorph {
  size?: [number, number, number];
  offset?: [number, number, number];
  pivot?: [number, number, number];
  color?: number;
  hide?: true;
}

/**
 * HOW A BODY MOVES, as a table — the tics that make the Relief a machine
 * and the Keeper a keeper without a pose generator per row. The rig reads
 * these every frame; a base pose takes `stance`, and each event picks its
 * envelope off the row.
 */
export interface SurvivorMotion {
  /** the brace: thigh forward, knee back, feet splayed (radians). The riot
   *  line's low wide stance; a keeper's set; a machine's none */
  stance: { thigh: number; knee: number; wide: number };
  /** breathing amplitude on the trunk, 1 the Sentry's, 0 a machine's */
  breathe: number;
  /** THE SIDE-STEP: its width standing off and how much wider it gets by
   *  2.5 units/s (metres at scale 1), and the cadence past which the feet
   *  stop pretending and the bearer skids — a riot line's measured step, a
   *  keeper's athletic one, a servo's short quick shuffle */
  stride: { step: number; gain: number; cadenceMax: number };
  /** 1/s the pose eases toward its targets — a living body 18, a servo 30 */
  ease: number;
  /** what a catch does to the body: the absorb's magnitude, and its ring
   *  (attack seconds, decay 1/s, hz) — a body gives and rings down through
   *  the knees, a machine takes it stiff and short */
  absorb: number;
  ring: [number, number, number];
  /** a breach: 'glance' over the shoulder it went past, 'snap' the head
   *  round to it and hold — a machine reacts, it does not flinch */
  breach: 'glance' | 'snap';
  /** a lost ball: the shoulders 'slump', or nothing */
  loss: 'slump' | 'none';
  /** the idle break: a re-'grip' of the shield, or a stepped 'scan' of the
   *  street with the head */
  idle: 'grip' | 'scan';
  /** 1/s the head tracks what it watches — 5 a person, 14 a sensor */
  look: number;
  /** the ready bounce on the toes (metres at scale 1), a keeper's set
   *  position; 0 for none */
  bounce: number;
  /** weight shifting hip to hip at rest, 1 a person, 0 a machine */
  sway: number;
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
  /** …and `face` (2026-09-18) says what a placed prop LOOKS AT, as a sim
   *  point, instead of the yaw that would point it there: a bench that is
   *  meant to face the bandstand says so, and the angle is solved rather
   *  than hand-written and unreadable. A prop's front is its +z. */
  | (Tilt & { rule: 'place'; kind: PropKind; x: number; y: number; yaw?: number; face?: [number, number]; paint?: number; light?: boolean; flicker?: boolean })
  | (Range & Tilt & { rule: 'repeat'; kind: PropKind; x: number; every: number; mirror?: boolean; yaw?: number; lights?: number[]; flicker?: number[]; scale?: [number, number] })
  /** THE BARRICADE LINE. `kinds` is drawn from for both sides unless a side
   *  names its own (`left`, `right` — the Park's railing on one side and
   *  balustrade on the other); `fallen` is what lies in the BOARD's gap,
   *  where the line lays nothing: the street's toppled jersey, the park's
   *  flight of steps. Placed at the lane's edge, centred on the span. */
  | (Range & { rule: 'line'; kinds: PropKind[]; left?: PropKind[]; right?: PropKind[]; gap: [number, number]; fallen?: { kind: PropKind; roll?: number; x?: number }; trip?: PropKind[] })
  /** THE TREELINE: the Park's junction — trees across the lane's end at
   *  `at`, from `reach` beyond either kerb, one every `every` units with
   *  some depth to the row, so the promenade ends in a wood rather than in
   *  mid-air. Silhouettes in the haze, like the street's fronts. */
  | { rule: 'treeline'; at: number; reach: number; kinds: PropKind[]; every: [number, number]; depth: number; scale?: [number, number] }
  /** …`scale` (2026-09-18) on a `repeat`, `scatter` or `treeline`: each
   *  placement at its own size in that range — a stand of trees is not
   *  one tree stamped, and a matrix scale is free */
  | (Range & { rule: 'scatter'; kinds: PropKind[]; count: number; band: [number, number]; paints?: number[]; side?: 'left' | 'right'; scale?: [number, number] })
  /** an ANCHOR placed like a scatter, with SATELLITES at offsets in its own
   *  frame (x across, z along, before its yaw), each with a chance of being
   *  there — bins beside a dumpster, cones round a sawhorse: things that
   *  are found together, so the pavement reads as used, not sprinkled */
  | (Range & { rule: 'cluster'; anchor: PropKind; around: { kind: PropKind; at: [number, number]; yaw?: number; chance?: number }[]; count: number; band: [number, number]; side?: 'left' | 'right' })
  /** low fronts behind the pavement. Under this camera a building is its
   *  ROOF, so a facade is mostly its roof: a surface of its own colour
   *  (`roofPaints`) with a parapet, and clutter from `roof` at `roofDensity`
   *  pieces per square unit */
  | (Range & { rule: 'facade'; setback: number; depth: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number; roofPaints: number[]; roof: PropKind[]; roofDensity: number })
  /** THE JUNCTION: fronts ACROSS the lane at `at`, facing the player, from
   *  `reach` beyond either kerb — the street ends at a cross street rather
   *  than in mid-air. Blocks side by side of `width`, `depth` deep and
   *  `height` tall, windows on the face toward the player, a parapet and a
   *  roof. No roof clutter: it stands in the haze and is a silhouette. */
  | { rule: 'crossing'; at: number; reach: number; depth: number; width: [number, number]; height: [number, number]; paints: number[]; litChance: number; roofPaints: number[] };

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
  /** amplitude of grain STRETCHED along the lane — wear polish and tar
   *  drag, the directional term that makes a surface read as driven.
   *  0/absent for none (pavement is walked, not driven). */
  streak?: number;
  /** grout lines per tile edge (0 for none), and how dark they cut */
  lines?: number;
  lineDepth?: number;
  /** MOWN STRIPES across the tile (along the lane), and how far they step
   *  the value up and down — a park lawn's cue, 0 for none */
  stripes?: number;
  stripeDepth?: number;
}

/** A place. Everything about the picture that is not the game: ground,
 *  light, fog, what stands beside the lane and what the horde walks out of.
 *  The arena, camera, paddle, ball and breach line are the same in every
 *  scene — a scene changes the set, never the game. */
export interface SceneDef {
  /** shown on the card when a board opens somewhere new */
  name: string;
  /** THE ONE RULE OF THE LANE, in the player's words (W19), and the place's
   *  story in a line or two — copy the collection reads off the row */
  rule: string;
  story: string;
  /** …AND THE RULE ITSELF, AS A HAZARD (2026-09-18). A place changes the
   *  set, never the game, so the one thing it may change about play is a
   *  row of the board's own hazard vocabulary, merged onto EVERY board
   *  played here by the generator (`meta/board.ts`, `laneOf`): the Park's
   *  terrace, open from the first tick. `line` is W6's preview of it. */
  lane?: { gap: WallGapDef; trip?: { from: number; to: number }; line: string };
  /** …with, on the open wall's side, a stretch a BODY goes over but the
   *  ball rebounds off (`EncounterDef.trip`): a knee-high edging the dead
   *  trip on. The dresser lays the line rule's `trip` pieces across it. */
  /** HOW MUCH HORDE THIS PLACE BRINGS (2026-09-18): every board played
   *  here spends `budget` times the threat's budget and may have `cap`
   *  bodies scheduled at once (the street's are `board.maxBodies`), up to
   *  the live pool. Open ground comes as a crowd — the Park's whole point —
   *  and a crowd is bodies on the BOARD, not a picture of them beside it: a
   *  far crowd of silhouettes beyond the ceiling and at the fences was
   *  built and cut the same day (two draws for something that read as
   *  clutter, and nothing to hit). `pace` stretches every wave's arrival —
   *  when each walks on and the gap between them — because a crowd fed as
   *  fast as it is put down is a short round however big it is: a ball
   *  puts down one a contact, and in a dense crowd every flight is a
   *  contact. The clear rate is measured, not reasoned (`test/park.test.ts`). */
  horde?: { budget: number; cap: number; pace: number };
  ground: {
    /** the lane's surface and its flanks */
    road: number;
    pavement: number;
    /** THE DROP (the Park's terrace): the LEFT flank sits this far BELOW
     *  the road instead of `pavementHeight` above it — a sunken garden the
     *  ball rolls into and a body falls into. Everything that asks how high
     *  the ground is at an x asks `groundHeightAt`, never `pavementHeight`
     *  alone. The right flank is unchanged. */
    drop?: { depth: number };
    /** the strip between the lane's edge and the pavement, at road height:
     *  where the barricade stands and the kerb behind it */
    gutter: number;
    /** how far beyond the gutter the pavement runs, and how high it stands */
    pavementWidth: number;
    pavementHeight: number;
    /** the two surfaces' procedural grain — see `render/set/ground.ts` */
    roadGrain: GrainDef;
    pavementGrain: GrainDef;
    /** THE ROAD MACRO (`roadMacroTexture`, 2026-09-17): one composed,
     *  non-repeating layer over the whole street — washes, pours, the
     *  wheels' worn bands, kerb grime, wandering cracks — times the grain
     *  tile. Composition the tile could never carry. */
    macro: { wash: number; washTint: number; pour: number; tracks: number; gutter: number; cracks: number; crackDepth: number };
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
  /** THE STREET BREATHES (`render/set/life.ts`, 2026-09-17): how much
   *  ambient life this place has — rats in its gutters, bats over its far
   *  lane, steam off its grates (sim x, y per vent). Presentation only,
   *  gameplay-blind; the motion's own numbers are `set.life`'s. */
  life: { rats: number; bats: boolean; steam: [number, number][] };
  /** the one thing that moves: scraps skittering up the lane on the wind */
  litter: { count: number; color: number; speed: [number, number] } | null;
  /** LOW GROUND MIST drifting through a stretch of the lane, lit by whatever
   *  colour the place's lamps are. Named `mist` and not `haze` because
   *  `SkyDef.haze` is the DISTANCE haze — a different thing at the other end
   *  of the lane — and `SkyDef.mist` is already this one's colour. */
  mist: { count: number; color: number; size: [number, number]; from: number; to: number } | null;
  /** THE BACKLIGHT — something burning up the street, past where the camera
   *  can see. Never drawn, only its light: a spill on the road at the top of
   *  the corridor and a glow in the air over it. The fog is already taking
   *  bodies to black up there, so what this buys is the SILHOUETTE — the
   *  horde walks out of a glow instead of out of nothing. It is a row here
   *  and not a prop because nothing may stand in the corridor, and because
   *  the point is that you never see what is burning. */
  backlight: { y: number; height: number; color: number; halo: number; pool: { y: number; radius: number } } | null;
  dress: DressRule[];
}

/** THE NIGHT'S SKY (2026-09-18): a CAST over the hour's light, the whole
 *  night's, drawn from the date (`meta/night.ts`) so everyone who opens the
 *  app that day sees the same moon — a blood moon is a thing to talk
 *  about, not a thing that happens to you. A row is per-channel multipliers
 *  on the hour's colours ([1, 1, 1] leaves a colour alone; over 1 lifts a
 *  channel), applied by how far on the LAMPS are, so a cast belongs to the
 *  dark hours and the morning is the morning. Red is the breach's language
 *  and the walkers' eyes, so the blood moon is WINE — the road stays dark,
 *  the line stays the one pure red on the ground, and `npm run shots`
 *  measures the ball under it like any other hour. */
export type SkyVariantKind = 'clear' | 'blood' | 'frost';
export interface SkyVariant {
  /** the player's line for it, on the board's card; empty says nothing */
  line: string;
  key: [number, number, number];
  intensity: number;
  fill: [number, number, number];
  fog: [number, number, number];
  haze: [number, number, number];
  shadow: [number, number, number];
  mist: [number, number, number];
  bodies: [number, number, number];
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
  /** HOW DARK THE KEY'S CAST SHADOW GETS, 0..1 (three's `shadow.intensity`),
   *  BY THE HOUR. 1 takes the key away completely and leaves the hemisphere
   *  fill, which IS a colour at every hour — so a shadow comes out blue by
   *  day and indigo at night without anything tinting it, the same rule
   *  `render/shadow.ts` states for the sprites. It was one number (0.86)
   *  for the whole day until 2026-09-16, and by day that was a slab: at
   *  noon the fill is bright and the world's shadows should be too, the
   *  way BotW's are — light, blue, and soft. Night keeps 0.86, since the
   *  dark is the reveal. The cel ramp's shade floor (`shade`) is a
   *  stylisation a cast shadow does not go through; a little deeper than
   *  the form shadow is right, too much reads as a hole in the road. */
  shadowStrength: number;
  /** …and how SOFT its edge is: three's `shadow.radius`, the PCF taps'
   *  spread in shadow-map texels — the same tap count at any value, so the
   *  whole range costs the same. Tighter at night under a moon, wider by
   *  day under a sky.
   *
   *  THE BAND IS MEASURED AND THE FLOOR IS REAL. It was a single fixed 5,
   *  found by A/B on a frozen night frame (2026-09-16): at 1, three's
   *  default, the map's texels draw their own edges and every shadow in the
   *  game — the bearer's, a lamp post's, a truck's — has visible
   *  stair-steps, which is what "a second, low-quality shadow beside the
   *  lamps' soft sprites" turned out to mean; 3 still steps; 8 washes out
   *  the contact at the feet; 5 reads as penumbra. So the hour's range is
   *  authored INSIDE 4.5–6.5 and never under it — the day/night difference
   *  is a shade of penumbra, not a licence to go hard. A phone's map is
   *  1024 (`render.perf.tiers`), whose texels are coarser still, so the
   *  floor matters more there, not less. */
  shadowSoft: number;
}

/**
 * WHAT A RUN CARRIES INTO A BOARD, as a bag of numbers.
 *
 * The sim applies this at `startBoard` and has no idea a perk exists: it
 * reads six floats, the way it reads any other tuning. That is what keeps
 * "the sim never knows about the meta" true while a draft is changing how the
 * board plays — a perk is a row that writes into this bag, never a branch in
 * the sim. Growing the pool means growing THIS vocabulary a float at a time,
 * never adding a branch: each new float is a dial on something already drawn.
 */
export interface RunMods {
  /** multiplier on the paddle's width */
  paddle: number;
  /** how many pips the shield refills to */
  shield: number;
  /** blast charges the board opens with */
  blast: number;
  /** seconds of pierce the board opens with */
  pierce: number;
  /** multiplier on the chance a kill drops something */
  drops: number;
  /** multiplier on the ball's knock — how hard a hit shoves a body back */
  knock: number;
}

/** The counters a contract may be written against. Every one of them is a
 *  number the profile keeps anyway — a contract never introduces something
 *  new to measure, which is what stops the table growing code. */
export type ContractStat = 'boards' | 'kills' | 'dawns' | 'nests' | 'deepest' | 'collection';

export interface ContractDef {
  name: string;
  line: string;
  stat: ContractStat;
  /** the number that completes it */
  n: number;
  /** …and what it pays, once */
  pay: number;
}

/** How often a perk turns up in a draft, and the label the screens hang on
 *  it. Rarity lives on PERKS ONLY — never on a shield or a ball, which are
 *  sidegrades by law and would be lied about by a rarity frame. Perks are
 *  the game's one strength axis, and the draft is seeded per (run, node),
 *  so a rarer tier is the same rare sight for everyone on the same night.
 *  On screen a tier is A CHIP AND A TONE, never a border or a bigger card
 *  (`ui/kit/chip.ts`). */
export type PerkTier = 'common' | 'scarce' | 'prized';

/** Where a perk SHOWS — the surface you watch it work on. `shield` is the
 *  bar and its bearer, `ball` is what the ball does to a body, `night` is
 *  the run's ledger (lives, scrap, what falls). Every screen that names a
 *  perk leads with this glyph, so a perk met in a draft is recognisable on
 *  the shelf and in the pause sheet. */
export type PerkSlot = 'shield' | 'ball' | 'night';

/** A perk: one row, one line of copy, and what it writes into `RunMods`.
 *  Perks vanish at dawn; scrap does not (docs/night.md).
 *
 *  THE VISIBLE-FOOTPRINT RULE (2026-09-16): every row must land on
 *  something DRAWN — a wider bar, a harder shove, a canister on the pack, a
 *  fourth pip. A perk the player cannot see working is a number they forget
 *  they took; an economy perk earns its place by paying at a moment the
 *  player watches (a life landing, scrap banking), not by a hidden rate. */
export interface PerkDef {
  name: string;
  /** the line under it on the draft card. Say what it does, not how it feels */
  line: string;
  /** how often the draft deals it (`night.tierWeight`) */
  tier: PerkTier;
  /** where it shows — the glyph every surface leads with */
  slot: PerkSlot;
  /** written into the run's bag for every board after it is taken */
  mods?: Partial<RunMods>;
  /** …or paid once, on taking it, because a life is not a per-board number */
  once?: { lives?: number; scrap?: number };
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

/** A solid the board stands in the lane: a circle the ball rebounds off and
 *  the horde flows around. A block that names a `prop` is drawn as that prop
 *  at its centre; one that does not is physics only — the extra circles a
 *  long prop (a car) needs. */
export interface LaneBlockDef {
  x: number;
  y: number;
  r: number;
  prop?: PropKind;
}

/** A barrier ACROSS the lane: an axis-aligned box from `x0` to `x1` at `y`,
 *  `board.hazard.barHalf` thick. Solid to the ball and to the horde, with
 *  the paddle's own slide rule so a body always works its way round the
 *  open end — a bar may touch ONE wall and never both. */
export interface LaneBarDef {
  x0: number;
  x1: number;
  y: number;
}

/** A stretch of wall the cordon has FAILED at: the ball sails out through it
 *  and is lost, exactly as it is below the paddle. Sides only — the far end
 *  is the horde's door and its wall is invisible, and a gap in an invisible
 *  wall cannot be telegraphed. */
export interface WallGapDef {
  wall: 'left' | 'right';
  from: number;
  to: number;
  /** OPEN FROM THE FIRST TICK — no planks, nothing to knock down: a drop
   *  rather than a failing cordon. A place's own rule (`SceneDef.lane`) is
   *  one of these; a layout's gap never is, because a gap that starts open
   *  is an ambush unless the whole place is built to say it. */
  open?: boolean;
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
  /** WHAT STANDS IN THE WAY — the board's, never the scene's ("a scene
   *  changes the set, never the game"). The sim collides with these; the
   *  dresser draws them (`BoardLayout` is where they come from). */
  blocks?: LaneBlockDef[];
  bars?: LaneBarDef[];
  gap?: WallGapDef;
  /** THE TRIP (the Park's edging, 2026-09-18): on the gap's side of the
   *  lane, the stretch where a body whose centre crosses the edge FALLS
   *  while the ball still rebounds — a wall to the ball and a knee-high
   *  trip to the dead. The gap is where the ball goes too; this is the
   *  longer stretch where only they do. Needs a `gap` to say which side. */
  trip?: { from: number; to: number };
  /** the hazard said in the player's words, for W6's preview */
  hazardLine?: string;
  /** THE SKY THIS BOARD IS PLAYED UNDER (`CONFIG.sky.variants`): a named
   *  cast over the hour's light. Since 2026-09-18 it is a SPECIAL's, not the
   *  date's — a clear night is clear. The renderer reads it; the sim never does. */
  sky?: SkyVariantKind;
  /** …and the rest of a special's picture, both overrides on the place's own
   *  (`CONFIG.specials`): how far on the lamps are as a fraction of the
   *  hour's (the blackout), and where the murk begins past the ball's
   *  ceiling and how deep it closes (the fog). Renderer only. */
  lamps?: number;
  fog?: { from: number; depth: number };
  /** which special this is, for the board card's line and W6's preview */
  special?: SpecialKind;
  /** THE HARD ROAD'S PAY (`night.hardRoad.score`): every point this board
   *  scores, times this. A NUMBER on the board, the way a hazard is — the
   *  sim spends it and never learns a road was hard. */
  scoreMult?: number;
}

/** An arrangement of hazards a board can carry, the `shapes` law applied to
 *  what stands still: a threat band, a weight beside its band-mates, and
 *  what it puts in the lane. `clear` rows keep hazards occasional; a `gap`
 *  row carries its own `threat`, which the generator spends FROM the body
 *  budget — a broken cordon is danger already paid for. */
export interface BoardLayout {
  name: string;
  /** the player's line for W6's preview. A clear layout has none. */
  line?: string;
  minThreat: number;
  maxThreat: number;
  weight: number;
  /** how far the whole layout may slide from its authored spot, one seeded
   *  draw per board — the same offset for every block, or a car would tear
   *  apart */
  jitter?: number;
  /** effective threat the hazard itself carries, rebated off the budget */
  threat?: number;
  blocks?: LaneBlockDef[];
  bars?: LaneBarDef[];
  gap?: WallGapDef;
}

/** A node on the night's map, and the `Node` component's variants
 *  (docs/ui.md). Every one of them is a BOARD — the type changes what it
 *  pays and how its threat sits, never whether you play it, which is what
 *  keeps "a board is where difficulty lives" literally true. */
export type NodeType = 'start' | 'horde' | 'brutes' | 'cache' | 'shelter' | 'nest' | 'dawn';

/** What clearing a node hands the run. The table, not a code path. */
export type Pay = 'none' | 'perk' | 'find' | 'shield';

/** a place designed and not yet built: what the collection shows locked */
export interface ComingPlace {
  name: string;
  /** its one rule of the lane, in a line */
  rule: string;
  /** the place before it in the chain, by name — "Beat The Park to open".
   *  Derived copy, so a place's way in is said in one shape everywhere. */
  after: string;
}

export interface NodeDef {
  /** shown on the map and in the node preview */
  label: string;
  /** added to the depth's threat. A shelter is a breath; a nest is the spike */
  threat: number;
  pays: Pay;
  /** WHICH TYPES THIS ONE MAY BE OFFERED AGAINST AT A FORK. A fork is only a
   *  decision if the two roads are different things — pressure against pay.
   *  The route generator used to DRAW the second road from this list; since
   *  2026-09-18 a campaign names both roads by hand and this is the law they
   *  are held to instead (`test/night.test.ts`), which is why nothing in
   *  `src/` reads it. Keep it: it is the rule a new campaign will be checked
   *  against, and the check is worth more than the draw was. */
  against: NodeType[];
  /** the shape picker prefers an arrangement that spends on this, when the
   *  threat is high enough to afford one. It is a lean, not a guarantee:
   *  a Brutes node at low threat is still a board */
  favours?: ZombieType;
}

/** One push of a board's budget: a share of it, what it is made of, when it
 *  walks in and through which band of the arena's width. The authoring
 *  surface is the SHAPE; the counts come from the threat (`meta/board.ts`). */
export interface PushShape {
  share: number;
  /** weights by type, spent most expensive first — a mix of 1 brute to 4
   *  walkers is `{ brute: 0.5, walker: 0.5 }` by BUDGET, not by head count */
  mix: Partial<Record<ZombieType, number>>;
  at: number;
  gap: number;
  from: number;
  to: number;
}

/** An arrangement a board can be built in. The threat says how much walks in;
 *  a shape says in what order and from where. */
export interface BoardShape {
  name: string;
  /** THE TIDE (2026-09-18): a STREAMING shape may schedule more bodies than
   *  the live pool holds — the sim queues the rest and re-arms a slot as its
   *  body dies (`Sim.scheduleHorde`), up to `board.maxTotal`. Density is
   *  arrival time, and a long board is a long board. */
  stream?: boolean;
  /** …spending this many times the threat's budget, because a siege is
   *  more bodies over more time, not harder bodies */
  budget?: number;
  /** only drawn in these places — the tide belongs to open ground */
  places?: SceneKind[];
  /** its odds beside its band-mates, 1 unless said */
  weight?: number;
  /** the threat BAND this arrangement is allowed in. A brute opener at threat
   *  1 is not a hard board, it is the only board; and a trickle of walkers at
   *  threat 7 is not a hard board either — it is just a long one, which is
   *  how a difficulty dial turns into a queue. Both ends are needed. */
  minThreat: number;
  maxThreat: number;
  pushes: PushShape[];
}

/** HOW HARD A NIGHT IS ASKED TO BE (2026-09-18). Three rows, and every one
 *  of them is ZOMBIES: more of them, heavier kinds, arriving closer together.
 *  Never a wider shield, a faster ball or another life — difficulty is the
 *  board's, exactly as threat is (docs/levels.md), and the sim never learns
 *  the tier's name; it reads the waves the tier bought. */
export type Tier = 'easy' | 'medium' | 'hard';

export interface DifficultyDef {
  name: string;
  /** the line under the picker, in the player's words */
  line: string;
  /** added to every level's threat — harder KINDS, since the shapes are
   *  banded by threat and the dear ones are only allowed high up */
  threat: number;
  /** × the threat's budget: MORE bodies */
  budget: number;
  /** bodies scheduled at once on a street board. A place with a crowd of
   *  its own (`SceneDef.horde.cap`) scales by the same RATIO against Easy's,
   *  and neither ever passes the live pool */
  cap: number;
  /** every shape streams (the tide's law, for everyone): the total is what
   *  the budget bought and the crowd is arrival time */
  stream: boolean;
  /** × every arrival gap. Under 1 is denser — the other half of a crowd */
  pace: number;
}

/** A SPECIAL ROUND: a level that looks like nothing else on the map
 *  (2026-09-18). It may change the PICTURE without limit and exactly ONE
 *  number of the horde, which is the place's own one-rule budget applied to
 *  a level. Never the paddle, the ball, the lives or the drops. It only ever
 *  sits on a HARD ROAD or on Dawn, so it is a thing you walked into with
 *  your eyes open — the rule the hazards already keep. */
export type SpecialKind = 'blood' | 'blackout' | 'fog' | 'frost';

export interface SpecialDef {
  name: string;
  /** the board card's line, and W6's */
  line: string;
  /** the cast over the hour's light (`CONFIG.sky.variants`) */
  sky?: SkyVariantKind;
  /** how far on the lamps are, as a fraction of the hour's own */
  lamps?: number;
  /** the murk, overriding the place's: where it begins past the ball's
   *  ceiling, and how deep it closes. Nothing in play may ever be fogged */
  fog?: { from: number; depth: number };
  /** …AND THE ONE NUMBER OF PLAY */
  horde?: { budget?: number; pace?: number; favours?: ZombieType };
}

/** ONE LAYER OF A PLACE'S TREE — one level, or two at a fork. */
export interface LayerDef {
  /** the safe road's type, and the only road when the layer does not fork */
  type: NodeType;
  /** …and the hard road's. Present is what MAKES the layer a fork, so the
   *  diamond law (`docs/night.md`) is a fact about this table. A fork's two
   *  roads must be different kinds of thing — the hard one is named in the
   *  safe one's `against` list, and `test/night.test.ts` holds it. */
  hard?: NodeType;
  /** a SPECIAL on this layer: the hard road's where it forks, this level's
   *  where it does not — and where it does not, it may only be Dawn */
  special?: SpecialKind;
  /** pin an arrangement on this level by name (`CONFIG.board.shapes`) — the
   *  Park's Dawn is always the tide, rather than usually */
  shape?: string;
}

/** A PLACE'S CAMPAIGN: its seven levels, and the clock they sit on. Adding
 *  a place is adding a `scenes` row and one of these (docs/levels.md). */
export interface CampaignDef {
  /** the clock this place's night runs on: when it opens, and how many hours
   *  to its dawn. Inside `night.from`/`night.span`, which stay the canonical
   *  night the hour bands and the stats dial are stated in */
  from: number;
  span: number;
  layers: LayerDef[];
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

  arena: { w: 9, h: ARENA_H },

  spawn: {
    /** how far ABOVE the ball's ceiling a body appears. It walks down from
     *  there into play, so nothing is ever simply placed on the board. Deep
     *  enough to be inside the fog when it appears: the murk's close
     *  (`render.fog.from + depth`) may not pass this less `jitter`. It is a
     *  SIM number — a camera pass moves the fog to it, never it to the fog
     *  (2026-09-16: a unit more of walk moved the crowd's worst overlap
     *  past the horde test's tolerance, and first contact by a second). */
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
    /** the most pips a perk may ever grant (`CONFIG.perks.plate`). The HUD
     *  builds this many and hides the ones the run has not earned, because a
     *  pip is a DOM node built once, not a string rewritten every frame. */
    shieldMax: 4,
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

  /** WHAT EVERY PADDLE SHARES — where it sits and how fast it moves. Its
   *  size, its rebound rule and its look are the ROW's (`paddles`). */
  paddle: {
    /** Raised from 0.9 when the breach line moved below it: the horde needs
     *  somewhere to BE once it is past the paddle, or a body that beats you
     *  vanishes in the frame it got through. This leaves ~1.5 units of floor
     *  under the paddle, two or three bodies deep. */
    y: 2.2,
    /** units/s the paddle may move toward a pointer target — fast enough to
     *  feel direct, bounded so it never teleports through a ball */
    maxSpeed: 40,
    /** units/s under keyboard control */
    keySpeed: 13,
  },

  /** THE PADDLES, one row each (`PaddleDef`). The Cordon is the paddle the
   *  game shipped with, number for number, so a night on it replays as it
   *  always did; the other three are the Figma's colour treatments that
   *  passed its night, morning and ball tests, each carrying one trade. */
  paddles: {
    cordon: {
      name: 'The Cordon',
      line: 'What is left of the checkpoint. Every night is tuned against it.',
      w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false,
      body: 0x5a6790, edge: 0xaebbe8,
    },
    // the blocker. Kill-on-contact is the upgrade `Sim.blockAtPaddle` was
    // written to take; the trade is a narrower bar and a flatter angle, so
    // you clear the line by standing in the way and not by aiming. Shares a
    // hue family with the sodium lamps — the night test is the one to watch
    barrier: {
      name: 'The Barrier',
      line: 'A body leaning on it is hurt, and slides off slower. Narrower, and it throws a flatter angle.',
      w: 1.9, h: 0.34, maxAngle: 54 * DEG, gain: 0.25, slide: 0.7, contact: 1.2, sticky: false,
      body: 0xe0a92c, edge: 0xffd97a,
      unlock: { stat: 'kills', n: 150, line: 'Put a hundred and fifty of them down' },
    },
    // narrow, steep, fast: sharper angles and more speed on every catch. The
    // skill being tested is tracking a fast ball. Its edge is the one place
    // teal survives on a paddle, because on this row the edge IS the identity
    blade: {
      name: 'The Blade',
      line: 'Narrow and steep, and the ball comes off it faster with every catch.',
      w: 1.6, h: 0.3, maxAngle: 72 * DEG, gain: 0.45, slide: 1.1, contact: 0, sticky: false,
      body: 0x4a525c, edge: 0x35e0c8,
      unlock: { stat: 'deepest', n: 5, line: 'Reach 03:00 in one night' },
    },
    // every catch holds the ball and a tap serves it from where it sits. The
    // cost is time: the horde walks while you hold and an open pierce window
    // keeps burning. Re-serves at ARRIVAL speed plus the gain, not the launch
    // speed — a reset every catch would be a slower ball for ever, which is
    // strength, and this row is meant to be nerve and aim
    net: {
      name: 'The Net',
      line: 'Every catch holds the ball. Tap to serve it from where it sits — while the horde keeps walking.',
      w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: true,
      body: 0xd8d2c4, edge: 0xf2eee4,
      find: true,
    },
    // the one row with an ACTIVE, and the one row scrap buys. A tap while
    // the ball is up shoves the crowd back; the charges come back on a
    // clock, and while they are gone the bar is a narrower, flatter Cordon.
    // Patrol blue — the dead cruiser on the pavement is the set's — cool
    // against the lamps like Blue Steel, and saturated where that is not
    ram: {
      name: 'The Ram',
      line: 'Tap while the ball is up to shove the crowd back. Two charges, slow to return. Narrower, and flatter.',
      w: 1.9, h: 0.36, maxAngle: 56 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false,
      body: 0x2b58a8, edge: 0xa9c8ff,
      active: { charges: 2, recharge: 12, radius: 2.4, force: 4.5, stagger: 0.5 },
      cost: 240,
    },
  } as Record<PaddleKind, PaddleDef>,

  /** THE SURVIVORS, one row each (`SurvivorDef`): who stands behind the
   *  shield. Every row is a sidegrade — a different way to hold the line.
   *
   *    The Sentry  the one the game shipped with. No trick and no edge.
   *    The Keeper  an amateur goalkeeper, gloves and all: THE DIVE. A ball
   *                about to miss the shield's edge by a hand's width, with
   *                the thumb already moving hard toward it, is saved — and
   *                she is down for half a second, the line open behind
   *                her. Dramatic saves with a real price. Found on the road.
   *    The Relief  the unit that takes the watch you have already stood: a
   *                humanoid riot-control automaton. On a board
   *                whose place and hour you have cleared by hand it plays
   *                itself (the reference player), banks nothing, and hands
   *                over on any board you have not. Your thumb outranks it.
   *                Hidden until you have reached dawn once by hand.
   *
   *  Not taken: the Warden (a whistle at the serve that gathered the street
   *  toward her) — a good verb, and the third; two are the table.
   *
   *  Gear and morph offsets are metres at scale 1 in the bone's own frame
   *  (`render/body.ts`: +Y up the bone, the face at −Z, so +Z is the back
   *  — the side this camera sees, which is why a row's detail goes on its
   *  back: rams, plates, a ponytail, a number). The pack the blast
   *  canisters ride in is on every row, because the canisters are drawn
   *  against it. */
  survivors: {
    sentry: {
      name: 'The Sentry',
      line: 'The one left on the cordon when the rest pulled out. No trick and no edge: the shield, the ball, and nerve.',
      palette: [0x3a4553, 0x262a31, 0x5c5145],
      build: { height: 1.72, girth: 1.05 },
      eyes: 0x0d1014,
      gear: [
        // the helmet: a shell over the top half of the head, a shade wider,
        // in the shield's colour — the one accent the body carries
        { bone: 'head', offset: [0, 0.19, 0.005], size: [0.275, 0.13, 0.29], color: 'row' },
        { bone: 'chest', offset: [0, 0.13, 0.165], size: [0.3, 0.2, 0.09], color: 0x23272e },
      ],
      motion: {
        stance: { thigh: 0.9, knee: 1.5, wide: 0.32 },
        breathe: 1, stride: { step: 0.2, gain: 0.14, cadenceMax: 4.5 }, ease: 18, absorb: 1, ring: [0.04, 7, 19],
        breach: 'glance', loss: 'slump', idle: 'grip', look: 5, bounce: 0, sway: 1,
      },
    },
    keeper: {
      name: 'The Keeper',
      line: 'Sunday-league goalkeeper, still in her gloves. What gets past the shield’s edge, she dives for — and pays for.',
      // ONE LINE, and the numbers carry the rest. An ability's line is the
      // subtitle of a SLOT ROW on the loadout and in the collection, where
      // three sentences wrapped to five lines and pushed the screen's own
      // button off the foot (2026-09-18); the page it opens says how far
      // past the edge and how long down, in its own rows
      ability: { name: 'The dive', line: 'A ball slipping past the shield’s edge is caught — and she is down for half a second after.' },
      // a keeper's purple over black shorts, the socks in the shirt's colour
      // (the shins' own paint), the gloves a pale grey-cream held under
      // the ball's brightness — the ball test reads the whole rig
      palette: [0x5d3f8c, 0x1e1e24, 0xb3ab9c],
      build: { height: 1.84, girth: 1.0 },
      eyes: 0x14100e,
      gear: [
        // a cap worn BACKWARD in the shield's colour: the peak faces the
        // camera, which is the one place a peak can be seen from up here
        { bone: 'head', offset: [0, 0.2, 0.01], size: [0.25, 0.075, 0.27], color: 'row' },
        { bone: 'head', offset: [0, 0.19, 0.19], size: [0.2, 0.025, 0.12], color: 'row' },
        { bone: 'chest', offset: [0, 0.13, 0.165], size: [0.3, 0.2, 0.09], color: 0x23272e },
        // her hair: the mass at the back under the cap, and a ponytail down
        // the nape — the silhouette cue this camera can see
        { bone: 'head', offset: [0, 0.135, 0.15], size: [0.15, 0.06, 0.09], color: 0x3a2418 },
        { bone: 'head', offset: [0, 0.09, 0.165], size: [0.055, 0.2, 0.055], color: 0x3a2418 },
        // the collar
        { bone: 'chest', offset: [0, 0.245, 0], size: [0.17, 0.04, 0.17], color: 0x7a5cad },
        // the 1 on her back, on the small of it below the pack: a bar, its
        // flag, its foot
        { bone: 'belly', offset: [0, 0.095, 0.113], size: [0.055, 0.17, 0.012], color: 0xe6e2d8 },
        { bone: 'belly', offset: [-0.038, 0.165, 0.113], size: [0.036, 0.03, 0.012], color: 0xe6e2d8 },
        { bone: 'belly', offset: [0, 0.02, 0.113], size: [0.12, 0.028, 0.012], color: 0xe6e2d8 },
        // elbow pads on the back of each elbow, and the hoops on her socks
        { bone: 'foreArmL', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
        { bone: 'foreArmR', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
        { bone: 'shinL', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
        { bone: 'shinL', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
        { bone: 'shinR', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
        { bone: 'shinR', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      ],
      morph: {
        head: { color: 0x9a7a62 },
        shinL: { color: 0x5d3f8c }, shinR: { color: 0x5d3f8c },
        foreArmL: { size: [0.115, 0.25, 0.125] }, foreArmR: { size: [0.115, 0.25, 0.125] },
        // the gloves: big blocky keeper's gloves, the fingers moved down
        // to the bigger palm's edge
        handL: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
        handR: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
        indexL: { size: [0.036, 0.085, 0.045], offset: [0, -0.042, 0], pivot: [-0.05, -0.13, 0] },
        indexR: { size: [0.036, 0.085, 0.045], offset: [0, -0.042, 0], pivot: [0.05, -0.13, 0] },
        fingersL: { size: [0.08, 0.09, 0.045], offset: [0, -0.045, 0], pivot: [0.02, -0.13, 0] },
        fingersR: { size: [0.08, 0.09, 0.045], offset: [0, -0.045, 0], pivot: [-0.02, -0.13, 0] },
        thumbL: { size: [0.042, 0.075, 0.048], offset: [0, -0.037, 0], pivot: [-0.075, -0.055, -0.01] },
        thumbR: { size: [0.042, 0.075, 0.048], offset: [0, -0.037, 0], pivot: [0.075, -0.055, -0.01] },
      },
      motion: {
        // a keeper's SET: wider than the riot line, less deep, on the toes
        stance: { thigh: 0.72, knee: 1.22, wide: 0.44 },
        breathe: 1, stride: { step: 0.24, gain: 0.16, cadenceMax: 4.2 }, ease: 24, absorb: 1, ring: [0.04, 7, 19],
        breach: 'glance', loss: 'slump', idle: 'grip', look: 6, bounce: 0.022, sway: 1,
      },
      dive: { reach: 0.55, speed: 9, down: 0.55 },
      find: true,
    },
    relief: {
      name: 'The Relief',
      line: 'The unit that takes the watch you have already stood. It holds a street you have held, and hands over one you have not.',
      // …and the same for the unit: the watches it may stand are a list on
      // its page, not a clause in a row
      ability: { name: 'Takes the watch', line: 'It plays any place and hour you have cleared by hand, and banks nothing. Your thumb outranks it.' },
      // gunmetal plate, a darker frame, pale hydraulics. A person's height
      // and near a person's width: the unit stands in for one
      palette: [0x4a5160, 0x2c3138, 0x8a9099],
      build: { height: 1.74, girth: 1.04 },
      eyes: 0x0b0d10,
      visor: { lit: 0xcfe6ff, dim: 0x2a3540 },
      gear: [
        // the crest along the crown, in the shield's colour: the kit's accent
        { bone: 'head', offset: [0, 0.245, 0], size: [0.08, 0.05, 0.21], color: 'row' },
        // a hood over the back bar
        { bone: 'head', offset: [0, 0.155, 0.11], size: [0.2, 0.025, 0.05], color: 0x1f2329 },
        // the rack the canisters ride on, deeper than a pack
        { bone: 'chest', offset: [0, 0.13, 0.165], size: [0.32, 0.2, 0.1], color: 0x23272e },
        // the antenna, off the rack's corner, and its tip
        { bone: 'chest', offset: [0.145, 0.36, 0.145], size: [0.025, 0.4, 0.025], color: 0x1f2329 },
        { bone: 'chest', offset: [0.145, 0.57, 0.145], size: [0.05, 0.03, 0.05], color: 0x7d6a3a },
        // a hydraulic spine down the waist's back
        { bone: 'belly', offset: [0, 0.085, 0.115], size: [0.06, 0.15, 0.025], color: 0x8a9099 },
        // unit bands on the pauldrons, painted, never lit
        { bone: 'shoulderL', offset: [0, 0.08, 0], size: [0.2, 0.02, 0.2], color: 0x7d6a3a },
        { bone: 'shoulderR', offset: [0, 0.08, 0], size: [0.2, 0.02, 0.2], color: 0x7d6a3a },
        // the elbow and knee actuators
        { bone: 'foreArmL', offset: [0, 0.01, 0], size: [0.14, 0.06, 0.14], color: 0x1f2329 },
        { bone: 'foreArmR', offset: [0, 0.01, 0], size: [0.14, 0.06, 0.14], color: 0x1f2329 },
        { bone: 'shinL', offset: [0, 0.01, 0], size: [0.17, 0.08, 0.19], color: 0x1f2329 },
        { bone: 'shinR', offset: [0, 0.01, 0], size: [0.17, 0.08, 0.19], color: 0x1f2329 },
        // the rams on the back of each thigh, and the calf plates
        { bone: 'thighL', offset: [0, -0.2, 0.095], size: [0.05, 0.3, 0.05], color: 0x8a9099 },
        { bone: 'thighR', offset: [0, -0.2, 0.095], size: [0.05, 0.3, 0.05], color: 0x8a9099 },
        { bone: 'shinL', offset: [0, -0.21, 0.085], size: [0.13, 0.3, 0.03], color: 0x4a5160 },
        { bone: 'shinR', offset: [0, -0.21, 0.085], size: [0.13, 0.3, 0.03], color: 0x4a5160 },
      ],
      morph: {
        // a plated trunk over a waist joint
        pelvis: { size: [0.34, 0.18, 0.26] },
        belly: { size: [0.26, 0.17, 0.22] },
        chest: { size: [0.42, 0.27, 0.28] },
        neck: { size: [0.13, 0.09, 0.13] },
        // a boxy head. The eyes are two bars: one across its face, and
        // one across its BACK — the side this camera sees — so the lit
        // visor is a readout and not a rumour
        head: { size: [0.21, 0.23, 0.21] },
        eyeL: { size: [0.19, 0.05, 0.02], offset: [0.055, 0.03, 0.025] },
        eyeR: { size: [0.19, 0.05, 0.02], offset: [-0.055, 0.03, 0.245] },
        maw: { hide: true }, jaw: { hide: true },
        shoulderL: { size: [0.19, 0.15, 0.19] }, shoulderR: { size: [0.19, 0.15, 0.19] },
        armL: { size: [0.09, 0.33, 0.09] }, armR: { size: [0.09, 0.33, 0.09] },
        foreArmL: { size: [0.12, 0.25, 0.12] }, foreArmR: { size: [0.12, 0.25, 0.12] },
        handL: { size: [0.09, 0.09, 0.055] }, handR: { size: [0.09, 0.09, 0.055] },
        // piston legs on flat rubber feet
        thighL: { size: [0.14, 0.43, 0.16] }, thighR: { size: [0.14, 0.43, 0.16] },
        shinL: { size: [0.12, 0.4, 0.14] }, shinR: { size: [0.12, 0.4, 0.14] },
        footL: { size: [0.13, 0.07, 0.3], color: 0x1a1d22 }, footR: { size: [0.13, 0.07, 0.3], color: 0x1a1d22 },
      },
      motion: {
        // a mech's crouch: knees bent, feet planted wide, and it never
        // breathes; a short quick servo shuffle for a step
        stance: { thigh: 0.42, knee: 0.75, wide: 0.3 },
        breathe: 0, stride: { step: 0.16, gain: 0.06, cadenceMax: 6 }, ease: 30, absorb: 0.35, ring: [0.025, 14, 30],
        breach: 'snap', loss: 'none', idle: 'scan', look: 14, bounce: 0, sway: 0,
      },
      relief: true,
      unlock: { stat: 'dawns', n: 1, line: 'Reach dawn once to reveal' },
      hidden: true,
    },
  } as Record<SurvivorKind, SurvivorDef>,

  ball: {
    r: 0.17,
    /** after any wall/zombie rebound |vy| is at least this fraction of speed —
     *  the classic anti-stall so the ball never crawls sideways forever.
     *  Launch speed and the cap are the ROW's (`balls[].speed`, `.cap`). */
    minVertical: 0.22,
    /** launch direction spread either side of straight up */
    launchSpread: 25 * DEG,
    /** the ball is lost once its centre drops below this */
    loseY: -0.6,
    maxBalls: 6,
    /** seconds after the last ball is lost before a fresh one is served */
    respawn: 0.7,
  },

  /** THE BALLS, one row each, every one a SIDEGRADE (`BallDef`). Each was
   *  drawn against the Figma's ball sheet (W4) and given one trade:
   *
   *    Standard  the baseline. Everything is tuned against it.
   *    Ember     hits for a whole brute, so one drops in one — for PACE: it
   *              launches faster and caps higher, the harder ball to track.
   *              The sheet's trade was a shorter glow; sight is the brief's
   *              guardrail and the ball test exists so the ball is never
   *              the thing you cannot see, so pace is the honest cost.
   *    Frost     chills what it hits: two seconds at half pace with a longer
   *              stagger — for being slow itself, capped low. Control
   *              against pace. Cut ice, flat-shaded.
   *    Bowling   heavy: ploughs through a body it puts down instead of
   *              rebounding, and shoves hard — for a low launch and a low
   *              cap. Momentum against speed. Pewter, not dark: a dark ball
   *              on a dark road fails the ball test before it fails taste.
   *    Lantern   the hidden one, off the `dawns` counter: lights the road
   *              and the bodies it passes furthest, and what it puts down
   *              drops more — for half the gain a catch gives, so it is
   *              slow to gather pace.
   *
   *  Not taken: the sheet's Scatter (splits into three after a saved breach)
   *  — a split is a state the multi drop already owns, "a saved breach" is
   *  an event the game does not have, and three balls is strength, not
   *  skill. */
  balls: {
    standard: {
      name: 'Standard',
      line: 'The baseline. Longest sight, no tricks.',
      damage: 1, speed: 10, cap: 16, knock: 1, gain: 1, drops: 1,
      core: 0xfff4d6, glow: 0xffd9a0, halo: 2.4, glowOpacity: 0.42,
      facets: 3, seam: 0.3, trail: 14, spin: 1.4, light: 1,
    },
    ember: {
      name: 'Ember',
      line: 'Drops a brute in one. Fast off the shield, and faster with every catch.',
      // 3 until the brute took four hits (2026-09-19). One-shotting a brute
      // IS this row's trade — the line, the shelf and the brute's own page
      // all say so — so the number follows the promise rather than the
      // other way round. It is still one hit per body, which is what keeps
      // it a sidegrade: what it buys is pace, and pace is what it pays.
      damage: 4, speed: 12, cap: 18, knock: 1, gain: 1, drops: 1,
      core: 0xffb24a, glow: 0xff6a1a, halo: 2.6, glowOpacity: 0.5,
      facets: 3, seam: 0.35, trail: 18, spin: 1.8, light: 1.1,
      cost: 400,
    },
    frost: {
      name: 'Frost',
      line: 'What it hits walks at half pace for two seconds. Slow, and it stays slow.',
      damage: 1, speed: 9, cap: 13, knock: 0.8, gain: 1, drops: 1,
      chill: { seconds: 2, pace: 0.5 },
      core: 0xe4f7ff, glow: 0x7fd4ff, halo: 2.4, glowOpacity: 0.45,
      facets: 1, cut: true, seam: 0, trail: 12, spin: 1.0, light: 0.9,
      find: true,
    },
    bowling: {
      name: 'Bowling',
      line: 'Heavy. Ploughs through what it puts down and shoves what it does not. It never gets fast.',
      damage: 1, speed: 8, cap: 12, knock: 1.8, gain: 1, drops: 1,
      plough: true,
      core: 0xc9ced8, glow: 0xa9bfff, halo: 2.0, glowOpacity: 0.32,
      facets: 3, seam: 0.55, trail: 10, spin: 0.8, light: 0.6,
      cost: 600,
    },
    lantern: {
      name: 'Lantern',
      line: 'Lights the road and everything on it, and what it puts down drops more. Slow to gather pace.',
      damage: 1, speed: 10, cap: 15, knock: 1, gain: 0.5, drops: 1.5,
      core: 0xfffbe8, glow: 0xffe07a, halo: 3.4, glowOpacity: 0.6,
      facets: 3, seam: 0.2, trail: 16, spin: 1.2, light: 2.4,
      unlock: { stat: 'dawns', n: 3, line: 'Reach dawn three times to reveal' },
      hidden: true,
    },
  } as Record<BallKind, BallDef>,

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
    /** THE LIGHT IT THROWS INTO THE WORLD (2026-09-16). The energy used to
     *  be a halo three radii wide in the air, in front of everything, and it
     *  flattened the ball into a smear; now the halo hugs the ball and the
     *  energy lands where light lands — a pool on the road under it, and lamp
     *  light on the bodies it passes, through the same per-instance float
     *  the street lamps use. `reach` is in units; the row's `light` scales
     *  both; and all of it fades with the hour's `lamps`, because light on a
     *  noon road is nothing and ought to cost nothing. */
    light: { reach: 2.1, gain: 0.55, pool: 1.5, poolGain: 0.5 },
    /** the sphere's shading: how far below the lit side the shade side sits
     *  (a floor, so the ball never goes dark — it is its own light), the
     *  fresnel rim in the glow colour, the one hot specular dot toward the
     *  key, and the seam band's half-width in normal space */
    shade: 0.5,
    rim: 0.6,
    highlight: 0.9,
    seamWidth: 0.14,
    /** A WAITING BALL IS DRAWN IN THE BEARER'S HAND at its true depth — no
     *  lift — and a serve blends it from the hand onto the sim's own ball
     *  over `serveBlend`, which reads as the throw; the lift ramps in over
     *  `liftIn` after that, by which time the ball is a unit up the lane.
     *  (`render.paddle.shield.hold` has why it is in the hand at all.) */
    liftIn: 0.2,
    serveBlend: 0.16,
  },

  /** THE DROPS' FINISH (2026-09-16): a drop is drawn in the ball's own
   *  material (`energyMaterial`) — the core banded against the hour's key,
   *  the shade side in its own glow, the fresnel rim, the hot dot — so a
   *  pickup and the thing you track speak one lighting language. The old
   *  finish was white-emissive MeshStandard plastic that washed colourless
   *  at night and took the street light like a prop, which is the opposite
   *  of what an energy object is. */
  dropFx: {
    /** how far the core is lifted from the glow toward white: the body
     *  colour, derived rather than authored so a drop can never drift off
     *  its own token (`render.colors`, tokens.css) */
    coreLift: 0.66,
    /** the halo, as a multiple of the drop's radius — deliberately under
     *  the ball's (2.0–3.4): a pickup glows, the ball SHINES, and the
     *  horde and the ball stay the loudest things in the frame */
    halo: 1.8,
    /** …and how strong. Constant across the hours like the ball's */
    haloOpacity: 0.34,
    /** the light it lays on the road, as a multiple of the drop's radius —
     *  the same soft additive sprite the ball's pool is, never an opaque
     *  disc, which read as a game token stuck to the street */
    pool: 2.6,
    poolOpacity: 0.5,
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
  zombies: {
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
    /** …AND THE FLOOR BETWEEN TWO OF THEM, seconds (2026-09-19). The roll is
     *  per KILL, so the drop economy scales with the size of the horde while
     *  a board's LENGTH does not — measured with the reference player, a
     *  street board runs 48–55 s whatever it holds, so the same rate that
     *  gives an opening board 1.6 drops gave the Park on Hard 31 of them,
     *  one every four seconds, fifteen of which were multi-balls. With
     *  `maxBalls` at 6 that board spends its whole length at the ball cap,
     *  where every flight is a contact: more bodies were buying more balls
     *  to kill them with, which is a difficulty dial pointing backwards.
     *
     *  A FLOOR is the fix rather than a smaller `chance`, because the rate
     *  is only wrong where the horde is big. Measured three ways over every
     *  level of both places: a flat cut to 0.10 fixes the Park and starves
     *  the street (Easy to 0.5 a board — most early boards show none), and
     *  normalising the roll per board is worse still (Hard loses nine of
     *  ten, its own first level included). Six seconds was measured against
     *  the rate it replaced and kept once the budgets moved with it: at the
     *  shipped tuning it halves what a board gives up — with the floor
     *  taken out and nothing else changed, street Easy runs 2.7 drops a
     *  board against 1.6, park Hard 11.8 against 4.5 — and the budgets
     *  carry the other half. Against where this started (street 1.6 / 4.9 /
     *  12.6 and park 9.8 / 16.8 / 31.1), the street's Easy is UNCHANGED at
     *  1.6 and everything else is down two to seven times. It gates the
     *  ROLL and never a carried find, which falls at the opening by
     *  right. */
    floor: 6,
    fallSpeed: 2.4,
    r: 0.26,
    /** MULTI IS THE ONE THAT COMPOUNDS — it splits every ball IN PLAY, so
     *  what it is worth goes up with how many have already landed, and on a
     *  big board that is the difference between a rally and a shotgun. 4
     *  until 2026-09-19, when the floor above went in and the weight came
     *  down with it: the two together are what stop a crowd from arming the
     *  player faster than it arrives. */
    weights: { multi: 2, pierce: 3, blast: 3 } satisfies Record<DropKind, number>,
    /** THE DROPS AS A TABLE (`DropRowDef`): name, line, silhouette, motion.
     *  Both halves read it — the renderer for the shape in the street, W8
     *  for the words on the picker — so a drop met in play and a drop named
     *  on a screen are the same thing twice. The pierce lance is
     *  needle-still on purpose: three motion signatures are fast spin,
     *  stillness, and a heartbeat, and stillness is one of them. */
    kinds: {
      multi: {
        name: 'Multi-ball', line: 'Splits every ball in play the moment you catch it.',
        form: 'cluster', spin: 3.0, pulse: 0,
      },
      pierce: {
        name: 'Pierce', line: 'Eight seconds of a ball that does not stop at the first body.',
        form: 'lance', spin: 0.6, pulse: 0,
      },
      blast: {
        name: 'Blast', line: 'One charge. The next contact takes everything around it.',
        form: 'canister', spin: 0, pulse: 1.4,
      },
    } satisfies Record<DropKind, DropRowDef>,
    /** pierce: every ball passes through zombies for this long */
    pierceTime: 8,
    /** multi: extra balls spawned per live ball */
    multiCount: 2,
    multiSplit: 22 * DEG,
    /** blast: the next zombie contact detonates — area damage around the hit.
     *  Charges are held up to `blastMax`, which is also how many canisters
     *  the bearer's pack carries (`render/bearer.ts`). */
    blastMax: 3,
    blastRadius: 1.9,
    // 3 until the brute took four hits (2026-09-19): the brute's page lists
    // blast among its answers, and an answer that leaves it standing on one
    // hp is not one. It is area damage, so this is the one number here that
    // is spent on everything within the radius at once.
    blastDamage: 4,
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
      rule: 'The baseline. Every board is tuned against it.',
      story: 'An evacuation corridor, cordoned down the lane. What fled is nosed at you; the checkpoint on the apron is the last line, and your shield is what is left of it.',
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
        // the tile is GRIT ONLY since the macro arrived (2026-09-17): the
        // washes, hue and composition live in `macro`; blob and tint here
        // would fight it at two scales
        roadGrain: { period: 2.4, coarse: 0.09, fine: 0.16, specks: 0.03, tint: 0.04, streak: 0.09 },
        macro: { wash: 0.12, washTint: 0.14, pour: 0.055, tracks: 0.1, gutter: 0.18, cracks: 5, crackDepth: 0.17 },
        pavementGrain: { period: 1.2, coarse: 0.12, fine: 0.06, specks: 0.004, lines: 2, lineDepth: 0.35, tint: 0.06 },
      },
      // Sodium. The sky is cold at night (`sky.frames`) and every warm thing
      // in the street is one of these — one cold, one warm is the rule; the
      // first cut lit key and lamps both sodium and the picture was brown
      // mush. The gain is how hard a lamp burns at full; the hour dims it.
      lamp: { color: 0xffa040, gain: 1.0 },
      // tracks and gutter grime moved INTO the road macro (2026-09-17):
      // decals multiplied the hour's shadow colour and could double-darken
      // under the baked bands; the stains keep only the blotches
      stains: { count: 14, size: [1.0, 2.4], opacity: 0.55, tracks: 0 },
      life: { rats: 5, bats: true, steam: [[-0.55, 8.0], [9.55, 19.5]] },
      litter: { count: 14, color: 0x8f8a7a, speed: [0.35, 0.9] },
      mist: { count: 9, color: 0x6a5238, size: [4, 8], from: ARENA_H - 8, to: ARENA_H + 8 },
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
      // …and it burns BEHIND THE JUNCTION now (2026-09-16): the glow in the
      // air sits well past the far fronts, so their roofline cuts it and
      // nothing else does — a billboard is tilted toward the camera, and
      // one centred on the fronts had its lower half in front of them,
      // which drew a straight line across a phone. Its light on the road is
      // a separate pool, short of the road's end, where the old one ran out
      // of ground and drew the same line in orange.
      backlight: { y: ARENA_H + CORRIDOR + 14, height: 10, color: 0x8f3f14, halo: 14, pool: { y: ARENA_H + 6, radius: 7 } },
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
        // the road's history (2026-09-17): a couple of repaving patches and
        // a few tar snakes, seeded per board — the surface stops being one
        // statistical stretch. Surface, never signage (the arrows lesson).
        // patches AND tar were tried on the road and CUT (2026-09-17): a
        // cel-lit box on the Lambert road cannot hold a near-road value
        // across every hour, and both read as objects. The road's history —
        // pours, wear, cracks — is BAKED now (`ground.macro`); the arrows
        // lesson generalises to anything on the road that reads as a thing.
        // left in a hurry: two windows still lit on the fronts, the blue of
        // a screen in a dark room, riding the flicker
        { rule: 'place', kind: 'window', x: -4.62, y: 8.6, flicker: true },
        { rule: 'place', kind: 'window', x: 13.62, y: 18.2, yaw: Math.PI, flicker: true },
        { rule: 'place', kind: 'windowwarm', x: -4.62, y: 21.4 },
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
        { rule: 'repeat', kind: 'lamp', x: -0.9, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5], flicker: [3], lean: 0.05 },
        // A dead signal on the corner, blinking amber onto the road where the
        // bodies appear — the far end used to be light and nothing else.
        { rule: 'place', kind: 'signal', x: -0.9, y: ARENA_H - 0.4 },
        // THE BARRICADE — what the ball hits. Mostly concrete, with sandbags,
        // plywood and the odd abandoned car worked into it.
        { rule: 'line', kinds: ['jersey', 'jersey', 'jersey', 'sandbags', 'hoarding', 'car', 'jersey', 'sandbags', 'van'], gap: [0, 0.12] },
        {
          rule: 'facade', setback: 4.6, depth: 8, width: [2.6, 5.5], height: [3.2, 6.5],
          paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.14,
          roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30, 0x302c2a], roof: ['rooftop', 'vent', 'vent', 'tank', 'hatch', 'skylight'], roofDensity: 0.09,
        },
        // THE JUNCTION the street runs into: fronts across the lane at the
        // corridor's end, facing the player, tall enough to make a roofline
        // against the backlight. In the haze, so a silhouette (`fog.hazeMax`).
        {
          rule: 'crossing', at: ARENA_H + CORRIDOR, reach: 16, depth: 9, width: [3.5, 8], height: [6, 15],
          paints: [0x2b2320, 0x262a30, 0x2e2a26, 0x1f2226, 0x30282a], litChance: 0.12, roofPaints: [0x2a2a2e, 0x33302c, 0x2c2e30],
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
    // THE PARK (2026-09-18). Open ground, where the street is a canyon: a
    // tarmac promenade along a raised terrace. The park's iron railings run
    // down the RIGHT, flush to the path, and the ball rebounds off their
    // plinth honestly; on the LEFT the terrace DROPS to a sunken garden
    // behind a stone balustrade, and where the balustrade is down a flight
    // of steps goes over the edge — the one rule of the lane (`lane`):
    // whatever goes over is gone, the ball or a body. THE FICTION is the
    // muster point: the evacuation was told to gather here, the tents and
    // cots on the apron are what it left, and the horde came in across the
    // great lawn at the far end, where the promenade opens onto the field —
    // and it comes as a CROWD (`horde`), against the city burning beyond
    // the trees. Water was designed for
    // the open side and not taken (2026-09-18): a drop reads from this
    // camera as a lip, a dark garden below, and a body going over it.
    park: {
      name: 'The Park',
      rule: 'The terrace drops on the left. A ball down the steps costs the rally, not a life; a body shoved into the edging goes over.',
      story: 'The muster point. Everyone was told to gather on the lawn; the tents on the apron are what they left. The horde came in across the field, and it is still coming.',
      // THE RULE, MEASURED (2026-09-18): a three-unit hole mid-lane cost the
      // reference player 1.4 to 2 balls a board against none on the street
      // — a night-ender, and nearly no body ever went over it. So the ball
      // is lost only down a SHORT flight of steps near the shield, where a
      // loss is a wide return the player could have kept off the edge, and
      // the long stretch above it is a knee-high edging the ball rebounds
      // off and a shoved body trips over. The trade is honest both ways:
      // the edge takes what you push into it, and only the stair takes you.
      // …AND A BALL DOWN THE STEPS COSTS THE RALLY, NOT A LIFE (`Sim.loseBall`):
      // with the hole by the shield the reference still lost a ball a board,
      // every one of them a ricochet coming down that nobody could have
      // played — zero serves, measured over thirty boards. A life a board is
      // a night-ender; a rally a board is the tempo the tide is there to
      // punish. The line says so, because a lives mark that does not drop
      // has to have been promised.
      lane: {
        gap: { wall: 'left', from: 3.6, to: 5.2, open: true },
        trip: { from: 5.2, to: 20 },
        line: 'The terrace drops on the left. The steps by the shield take the ball, not a life; the edging above takes anything shoved into it.',
      },
      // the horde you can SEE: a mass on the lawn beyond the ceiling, in
      // the murk, silhouetted against the fire — never in play
      // THE CROWD IS ON THE BOARD: open ground brings more horde than the
      // street and up to eighty of them at once, and its rounds are the
      // longest in the game — 68 to 280 s against the street's 40 to 98,
      // because a ball puts down about one a contact. Measured against the
      // reference player like the drop was.
      //
      // 3 / 90 / 1.4 until 2026-09-19, when the walker went to two hits and
      // the brute to four and the Park failed every tier's band, its Easy
      // included. A BUDGET IS A CLAIM ABOUT WORK, and the second hit
      // doubled the work behind every point, so 1.3 × two hits is close to
      // the 3 × one hit this was tuned at. What it is NOT is a smaller
      // siege: the DAWN still walks in more bodies than the live pool
      // (`shapes.tide` carries 2.2 of its own, held by `test/park.test.ts`),
      // because a siege that fits in the pool is a big board and not a
      // siege. The PACE went the other way — 1.4 → 2.6, every arrival gap
      // near twice as long — which is where the length came from, and
      // stretching it further stopped helping: past about 2.6 the horde
      // arrives as a dribble of single bodies pressing the line alone,
      // which the shield cannot be in two places for, and Easy started
      // losing levels again (measured over a dozen sweeps).
      horde: { budget: 1.3, cap: 80, pace: 2.6 },
      ground: {
        // tarmac path, a touch warmer than the road; the flanks are GRASS,
        // and the left one is the garden nine tenths of a unit down
        road: 0x4c4b4e,
        pavement: 0x3d4a2e,
        gutter: 1.1,
        pavementWidth: 9,
        pavementHeight: 0.08,
        drop: { depth: 0.9 },
        // walked, not driven: no streak, more grit (gravel in the tarmac)
        roadGrain: { period: 1.6, coarse: 0.08, fine: 0.2, specks: 0.05, tint: 0.03, streak: 0 },
        macro: { wash: 0.1, washTint: 0.1, pour: 0.04, tracks: 0, gutter: 0.1, cracks: 4, crackDepth: 0.14 },
        // grass: a big soft mottle with a strong warm/cool pull, no lines,
        // and the mower's stripes along the lane
        pavementGrain: { period: 2.0, coarse: 0.18, fine: 0.14, specks: 0.03, tint: 0.16, stripes: 2, stripeDepth: 0.18 },
      },
      // globe lamps on iron posts: mercury, cold green-white — the park's
      // one cold light against the street's sodium, and against the fire
      lamp: { color: 0xcfe9c4, gain: 0.85 },
      stains: { count: 6, size: [1.0, 2.0], opacity: 0.4, tracks: 0 },
      life: { rats: 2, bats: true, steam: [] },
      // leaves on the wind, not scraps
      litter: { count: 22, color: 0x7a5828, speed: [0.25, 0.7] },
      mist: { count: 10, color: 0x4a5a48, size: [4, 8], from: ARENA_H - 8, to: ARENA_H + 8 },
      // the city burning beyond the treeline: a wider fire than the street's,
      // because the whole far end is sky here and the crowd stands against it
      backlight: { y: ARENA_H + CORRIDOR + 14, height: 11, color: 0x9a3a12, halo: 18, pool: { y: ARENA_H + 6, radius: 8 } },
      dress: [
        // the path's kerb on the right; the terrace's lip on the left, a
        // retaining wall the lower lawn meets, its cap at path height
        { rule: 'repeat', kind: 'kerb', x: 9.85, every: 1 },
        { rule: 'repeat', kind: 'retaining', x: -1.35, every: 2 },
        // THE LINE: railings on the right, the balustrade on the left, and
        // the steps down where the board's gap is
        { rule: 'line', kinds: ['railing'], left: ['balustrade'], right: ['railing'], gap: [0, 0.05], fallen: { kind: 'steps', x: -0.55 }, trip: ['edging'] },
        { rule: 'repeat', kind: 'globelamp', x: -0.7, from: 2.5, every: 6.5, mirror: true, lights: [0, 1, 2, 3, 4, 5], flicker: [4], lean: 0.03 },
        // THE MUSTER POINT, on the apron: two tents, the cots dragged out of
        // them, a sawhorse, and the floodlight still burning up the path
        // (the apron is three units, so the tents sit at its foot and the
        // lane test's rule — nothing above the loss line — holds)
        { rule: 'place', kind: 'tent', x: 1.5, y: -2.45, yaw: 0.15 },
        { rule: 'place', kind: 'tent', x: 7.4, y: -2.5, yaw: -0.1 },
        { rule: 'place', kind: 'floodlight', x: 4.6, y: -2.9, yaw: 0.1 },
        { rule: 'place', kind: 'cot', x: 4.1, y: -1.7, yaw: 1.4 },
        { rule: 'place', kind: 'cot', x: 5.9, y: -1.8, yaw: -1.2 },
        { rule: 'place', kind: 'barricade', x: 2.7, y: -2.3, yaw: 1.5 },
        { rule: 'place', kind: 'noticeboard', x: 10.7, y: 0.6, yaw: -0.4 },
        // leaves drifted against the path's edges, a few, worn
        { rule: 'repeat', kind: 'leaves', x: 0.9, from: 1, to: ARENA_H + 8, every: 3.7, mirror: true, yaw: 0.4 },
        // THE RIGHT LAWN: an AVENUE of oaks along the railing (their crowns
        // over the lawn, never the path; their shadows across it), the
        // hedge along its back, the kiosk and the memorial beyond, benches
        // on the strip, grass in the grain.
        // THE LAWN WAS A WALL (2026-09-18): nine trees on one flank — four
        // oaks at 6.5, five more scattered behind them — closed into one
        // unbroken mass of foliage the moment the crowns grew. An avenue is
        // trees you can see the path BETWEEN, so it is three at 9, with two
        // behind; the hedge stops at the near half so the far one opens onto
        // the field rather than fencing it. (The oaks stand a unit further
        // out than they did: a grown crown reaches its radius plus half a
        // leaf box, and nothing may stand over the lane — `test/park.test.ts`
        // walks every box.)
        { rule: 'repeat', kind: 'tree', x: 13.0, from: 4, to: ARENA_H + 1, every: 9, lean: 0.04, scale: [0.85, 1.1] },
        { rule: 'repeat', kind: 'hedge', x: 13.6, from: -3, to: 11, every: 4 },
        { rule: 'place', kind: 'kiosk', x: 15.6, y: 6.5, yaw: -0.5 },
        { rule: 'place', kind: 'obelisk', x: 15.2, y: 21, yaw: 0.2 },
        { rule: 'scatter', kinds: ['poplar', 'tree'], count: 2, band: [5.6, 8.6], from: -3, to: ARENA_H + 3, side: 'right', scale: [0.8, 1.2] },
        // bushes at the stand's edge, the kit's scatter rule
        { rule: 'scatter', kinds: ['bush'], count: 3, band: [4.4, 8.6], from: 4, to: ARENA_H + 4, side: 'right', scale: [0.8, 1.3] },
        // A BENCH FACES THE PATH, evenly along it, which is what a
        // promenade's benches do — they were scattered at any angle on a
        // band, so they stood at nothing in particular and some of them
        // sat with their backs to the walk
        { rule: 'repeat', kind: 'bench', x: 11.4, from: 5, to: ARENA_H, every: 7.5, yaw: -Math.PI / 2 },
        { rule: 'scatter', kinds: ['bin'], count: 2, band: [0.5, 2.2], from: 0, to: ARENA_H + 2, side: 'right' },
        // THE GRASS IS CLUMPY (2026-09-18): tufts in clumps of up to five,
        // and a few loose — a field is not random (the kit's grass lesson,
        // and Ghost of Tsushima's: uniform scatter reads as a golf course)
        { rule: 'cluster', anchor: 'tuft', around: [{ kind: 'tuft', at: [0.32, 0.12], chance: 0.9 }, { kind: 'tuft', at: [-0.26, 0.3], chance: 0.85 }, { kind: 'tuft', at: [0.1, -0.34], chance: 0.8 }, { kind: 'tuft', at: [-0.3, -0.18], chance: 0.6 }], count: 9, band: [0.3, 8.6], from: -3, to: ARENA_H + 6 },
        { rule: 'scatter', kinds: ['tuft'], count: 8, band: [0.3, 8.6], from: -3, to: ARENA_H + 6 },
        // THE SUNKEN GARDEN: the bandstand with its festoon still lit, a dry
        // fountain, the playground, the beds, bare trees and an oak or two —
        // below the terrace, in the dark, where the fallen land
        { rule: 'place', kind: 'bandstand', x: -5.6, y: 13.5, yaw: 0.3 },
        { rule: 'place', kind: 'fountain', x: -4.8, y: 24.5 },
        // the playground is the roundabout alone now (2026-09-18): the
        // swings and the slide were thin uprights, and a thin upright seen
        // from this camera down in the garden is a loose stick
        { rule: 'place', kind: 'roundabout', x: -6.2, y: 5.5 },
        // …and the garden's benches LOOK AT SOMETHING (`face`): two at the
        // bandstand across the grass, one at the fountain. Placed before
        // the scatters below, so the beds and the bare trees keep off them.
        { rule: 'place', kind: 'bench', x: -3.4, y: 11.6, face: [-5.6, 13.5] },
        { rule: 'place', kind: 'bench', x: -8.0, y: 11.4, face: [-5.6, 13.5] },
        { rule: 'place', kind: 'bench', x: -2.9, y: 23.2, face: [-4.8, 24.5] },
        { rule: 'scatter', kinds: ['flowerbed'], count: 4, band: [2.0, 7.5], from: 9, to: ARENA_H + 6, side: 'left' },
        { rule: 'scatter', kinds: ['treebare', 'tree', 'treebare'], count: 5, band: [4, 8.4], from: -3, to: ARENA_H + 4, side: 'left', scale: [0.8, 1.15] },
        { rule: 'scatter', kinds: ['bush'], count: 3, band: [2.4, 8], from: 0, to: ARENA_H + 4, side: 'left', scale: [0.7, 1.1] },
        { rule: 'scatter', kinds: ['bin'], count: 2, band: [1.8, 6], from: 9, to: ARENA_H + 4, side: 'left' },
        // THE FIELD: the promenade opens onto the great lawn through the
        // park gate, trees loose across the lawn, and the wood the whole
        // thing ends at — the park's junction, a roofline of canopies
        // against the fire
        { rule: 'place', kind: 'gate', x: 4.5, y: ARENA_H + CORRIDOR - 3.5 },
        // a STAND on the great lawn: bigger trees, the way the kit's scatter
        // grows a stand's trees, with the cheap far tree among them
        { rule: 'scatter', kinds: ['tree', 'treefar', 'poplar'], count: 5, band: [3, 8.5], from: ARENA_H + 4, to: ARENA_H + CORRIDOR - 2, scale: [1.0, 1.35] },
        { rule: 'treeline', at: ARENA_H + CORRIDOR - 1, reach: 18, kinds: ['treefar', 'treefar', 'poplar'], every: [2.2, 3.4], depth: 3, scale: [0.9, 1.3] },
      ],
    },
  } as Record<SceneKind, SceneDef>,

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
        shadow: 0x0c0e1a,
        bodies: { tint: 0xdde5f7, gain: 1.3 },
        shadowStrength: 0.86, shadowSoft: 4.5,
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
        shadow: 0x0c0e1a,
        bodies: { tint: 0xdde5f7, gain: 1.3 },
        shadowStrength: 0.86, shadowSoft: 4.5,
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
        shadow: 0x1c2230,
        bodies: { tint: 0xd8dce8, gain: 1.08 },
        shadowStrength: 0.8, shadowSoft: 5,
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
        fog: 0x2a2a36,
        haze: 0xc09a86,
        fogSpan: 1.05,
        shade: 0.4,
        lamps: 0.35,
        mist: 0x525866,
        shadow: 0x283052,
        bodies: { tint: 0xffe4cc, gain: 1.0 },
        shadowStrength: 0.74, shadowSoft: 5.5,
      },
      // MORNING — the sun has colour still but is up; lamps are off and the
      // street is a street
      {
        hour: 8.5,
        key: { color: 0xffeecf, intensity: 5.4, elevation: 36, azimuth: 40 },
        fill: { sky: 0x9ab0d8, ground: 0x5a5048, intensity: 1.65 },
        fog: 0x434e62,
        haze: 0xb4c0cc,
        fogSpan: 1.2,
        shade: 0.45,
        lamps: 0,
        mist: 0x50586a,
        shadow: 0x3a4a72,
        bodies: { tint: 0xffffff, gain: 1.0 },
        shadowStrength: 0.62, shadowSoft: 6,
      },
      // DAY — high and white; short flat shadows
      {
        hour: 12,
        key: { color: 0xfff3dd, intensity: 5.5, elevation: 56, azimuth: 165 },
        fill: { sky: 0xb0c4e0, ground: 0x76685a, intensity: 2.6 },
        fog: 0x5c687e,
        haze: 0xd0dae4,
        fogSpan: 1.25,
        shade: 0.48,
        lamps: 0,
        mist: 0x5a6272,
        shadow: 0x4a5c8a,
        bodies: { tint: 0xffffff, gain: 1.0 },
        shadowStrength: 0.55, shadowSoft: 6.5,
      },
      // MID-AFTERNOON — authored (2026-09-16), because the blend from noon to
      // five swung the key square across the canyon on its way round and a
      // facade's shadow crossed the whole lane. Kept high and nearer the
      // lane's axis, so the shadow is a strip along one kerb.
      {
        hour: 15,
        key: { color: 0xfff0d4, intensity: 5.0, elevation: 44, azimuth: 300 },
        fill: { sky: 0xa8bcd8, ground: 0x72665a, intensity: 2.4 },
        fog: 0x56617a,
        haze: 0xcad4e0,
        fogSpan: 1.22,
        shade: 0.47,
        lamps: 0,
        mist: 0x586070,
        shadow: 0x445890,
        bodies: { tint: 0xffffff, gain: 1.0 },
        shadowStrength: 0.58, shadowSoft: 6.5,
      },
      // the afternoon runs the morning backward; the sun crosses to the left
      {
        hour: 17,
        key: { color: 0xffe0b8, intensity: 4.4, elevation: 26, azimuth: 325 },
        fill: { sky: 0x98a8cc, ground: 0x584a40, intensity: 2.0 },
        fog: 0x4e5468,
        haze: 0xbcc0ca,
        fogSpan: 1.2,
        shade: 0.44,
        lamps: 0,
        mist: 0x525a68,
        shadow: 0x3c4470,
        bodies: { tint: 0xfff4e6, gain: 1.0 },
        shadowStrength: 0.64, shadowSoft: 6,
      },
      // DUSK — the lamps come on into a sky that is still not black
      {
        hour: 19,
        key: { color: 0xd8a890, intensity: 2.2, elevation: 12, azimuth: 330 },
        fill: { sky: 0x606c90, ground: 0x2a201c, intensity: 1.3 },
        fog: 0x1d1b26,
        haze: 0x4e4757,
        fogSpan: 1,
        shade: 0.36,
        lamps: 0.6,
        mist: 0x3c3846,
        shadow: 0x262038,
        bodies: { tint: 0xe8dcd8, gain: 1.05 },
        shadowStrength: 0.76, shadowSoft: 5,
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
        shadow: 0x0c0e1a,
        bodies: { tint: 0xdde5f7, gain: 1.3 },
        shadowStrength: 0.86, shadowSoft: 4.5,
      },
    ] as SkyDef[],
    /** THE CAST A SPECIAL BRINGS (`SkyVariant`). It was drawn per DATE until
     *  2026-09-18 — a weighted roll, the whole night's — and a level you can
     *  learn cannot also be a different colour each time you walk it, so the
     *  weights went with the daily: a clear night is clear, and a cast now
     *  belongs to a special round you chose to walk into (`CONFIG.specials`).
     *  Authored against the night frames and gated by the lamps, so the
     *  morning is always the morning. */
    variants: {
      clear: { line: '', key: [1, 1, 1], intensity: 1, fill: [1, 1, 1], fog: [1, 1, 1], haze: [1, 1, 1], shadow: [1, 1, 1], mist: [1, 1, 1], bodies: [1, 1, 1] },
      // WINE, not red: the moon a dusky rose, the sky plum, the murk and
      // the haze pulled toward maroon and kept dark, the shadows violet.
      // The breach line and the eyes keep pure red to themselves.
      blood: {
        line: 'A blood moon.',
        key: [1.12, 0.5, 0.52], intensity: 1.12, fill: [1.25, 0.6, 0.7], fog: [1.6, 0.65, 0.72], haze: [1.9, 0.6, 0.68],
        shadow: [1.4, 0.55, 0.78], mist: [1.4, 0.65, 0.72], bodies: [1.06, 0.9, 0.9],
      },
      // a hard cold moon: everything a step bluer and brighter, the murk
      // paler, the shadows deeper indigo — the night the frost came
      frost: {
        line: 'A hard frost.',
        key: [0.86, 0.98, 1.22], intensity: 1.12, fill: [0.85, 1.0, 1.28], fog: [0.95, 1.1, 1.35], haze: [0.85, 1.0, 1.3],
        shadow: [0.8, 0.92, 1.3], mist: [0.95, 1.08, 1.3], bodies: [0.9, 1.0, 1.1],
      },
    } as Record<SkyVariantKind, SkyVariant>,
  },

  /** THE SET's presentation numbers — the ones that are the same wherever a
   *  board is played. What differs by place is a row in `scenes`. */
  set: {
    /** how bright a light pool draws, against the additive quad's white …*/
    poolGain: 0.5,
    /** …and the ground mist, which has to stay under the bodies that walk in it */
    mistGain: 0.16,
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
       *  plateau. Under Neutral, with a real core, the same number printed
       *  four orange discs over a predawn street and the road disappeared
       *  under them. Down again from 3 when the core got its own colour
       *  (below), because a skirt that carries the whole brightness is the
       *  stain. */
      ground: 3.0,
      things: 0.7,
      /** A POOL IS A SKIRT AND A CORE (2026-09-16), and the two are what
       *  stop it reading as paint. The skirt is `(1 − d/reach)^skirt`, a
       *  PEAK: falling from the first step out and gone at the hood, with no
       *  level ground anywhere — and the core is a gaussian of `radius`
       *  under the head: bright, tight, and in a colour of its own, the
       *  sodium pulled `mix` of the way to `hot`, a yellower sodium, so a
       *  pool goes from amber under the head to orange at its edge. NEVER
       *  toward white: the core was pulled 60 % to white once, and orange-
       *  white multiplied into a blue-grey road is pink-grey, which is what
       *  bleach looks like on asphalt (2026-09-16). A pool stays saturated
       *  all the way in, the way sodium does.
       *  The lightmap carries skirt and core by group in its four channels;
       *  a THING standing in the pool takes the two as one number
       *  (`things` is the core's weight in it), normalised so that under
       *  the head is 1. `gain` is the core's brightness against the skirt's
       *  `ground`.
       *
       *  What this replaced: one taper over the whole reach (`rim`, 1.0),
       *  which was itself the fix for a plateau — the physical term
       *  `h²/(h²+d²)` barely falls inside a 3-unit hood 4.2 up. A taper
       *  covering the reach gave a disc with a soft edge and no core, and a
       *  disc with a soft edge is a description of a stain. A DOME
       *  `(1 − (d/reach)²)` was tried on the way here and photographed as
       *  four brown discs at predawn: level near the head is a plateau
       *  whatever the edge does. Anything flat anywhere reads as paint. The
       *  pool is also ROUND now (`props.lamp` no longer stretches it along
       *  the lane): the stretch read as a smear down the road.
       *
       *  The brightness is against the road's albedo through a Lambert
       *  divide by π, which is why `ground` is not 1.
       *
       *  `flatten` is how far the road's GRAIN fades where the light is
       *  full. Glare on lit asphalt flattens its speckle; a lit patch with
       *  the same mottle as the dark road beside it reads as a mark on the
       *  surface, not light on it — and that mottle, with the grey, was the
       *  stain. */
      skirt: 1.5,
      core: { radius: 0.8, gain: 1.3, hot: 0xffcf66, mix: 0.7, things: 0.6 },
      flatten: 0.75,
      /** the lightmap's grain. Eight texels a unit is soft enough to hide
       *  the texel and sharp enough to keep a kerb's edge in a pool. */
      texelsPerUnit: 8,
    },
    /** THE RIM — a sky-coloured light on every face that is edge-on to the
     *  camera, which on a box world is the sides of everything. What
     *  separates a body from a bright road by day, and what BotW does with
     *  a fresnel; here it is the sky's fill colour at this gain, falling
     *  off by this power. */
    rim: { gain: 0.45, power: 3 },
    /** THE GROUNDING (2026-09-17): everything cel-lit darkens toward the
     *  hour's shadow hue over its last `h` units above the road — painted
     *  contact occlusion, `k` of the way at the ground plane. The other
     *  half of the painterly pass beside the tinted ramp (`cel.ts`). */
    grounding: { k: 0.32, h: 0.5 },
    /** THE FOLIAGE (2026-09-18, after the dead kit's tree). A leaf box is
     *  lit by the normal of its CROWN's surface where it sits, not by its
     *  own six faces (`cel.ts`, `PropBox.leaf`, `PropDef.crown`) — the
     *  trick that turns a heap of cards, or boxes, into one volume with a
     *  light side and a shade side under the cel ramp. `blend` is how far
     *  the crown's normal replaces the box's (1 loses the facets entirely;
     *  a prop may override it). `lot` and `hue` are the per-box paint
     *  jitter a crown takes at dress time — light or dark, warm or cool —
     *  so a crown is a hundred greens rather than one. `sway` is a crown's
     *  lean on the wind at its top, in units, done in the vertex shader so
     *  it costs the CPU nothing; `swayHz` is the beat. */
    /** `hue` was 0.14 and is 0.05 (2026-09-18): a wide hue lot put a yellow
     *  box beside a mint one beside a teal one inside ONE crown, and at a
     *  hue that wide every box reads as its own object — a stack of painted
     *  crates. A crown is one colour with the LIGHT grading across it; the
     *  lot varies value, which reads as depth, and barely touches hue. */
    foliage: { blend: 0.9, lot: 0.13, hue: 0.05, sway: 0.08, swayHz: 1.4 },
    /** sides on a ROUND prop's cylinder (`PropBox.round`). Sixteen reads as
     *  a circle at every distance this camera sees a bandstand from, and is
     *  64 triangles an instance against a box's twelve — on the few dozen
     *  round things a board stands, nothing. */
    roundSides: 16,
    /** THE STREET BREATHES (`render/set/life.ts`): the motion tables for
     *  the ambient life a scene asks for (`SceneDef.life`). None of these
     *  may borrow a drop's motion signature — fast spin, stillness,
     *  heartbeat are taken (`drops.kinds`); a scamper, a flap and a slow
     *  rise are none of them. */
    life: {
      /** the rat: a dark box that waits, then dashes the gutter — u/s, the
       *  dash's length, the wait between, the serpentine's width */
      rats: {
        size: [0.13, 0.09, 0.3] as [number, number, number], color: 0x1d1c20,
        speed: [2.4, 3.4] as [number, number], run: [2.5, 6.5] as [number, number], wait: [1.5, 7] as [number, number], wobble: 0.09,
        /** a ball's glow this close BOLTS a rat away — read from the light
         *  the ball throws, never from the sim */
        fear: 2.4,
      },
      /** the flight: a loose handful crossing the far lane between long
       *  silences, wings as two boxes rolling counter-phase */
      bats: { wing: [0.38, 0.02, 0.13] as [number, number, number], color: 0x0e0e13, count: [3, 5] as [number, number], height: [5.2, 7.0] as [number, number], speed: [5.5, 8] as [number, number], every: [24, 46] as [number, number], band: [12, 24] as [number, number], flap: 21 },
      /** the grates: two soft quads per vent looping up `rise` units */
      steam: { size: [0.7, 1.5] as [number, number], rise: 1.7, speed: [0.3, 0.42] as [number, number], gain: 0.1, drift: 0.55 },
    },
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
      /** distance at which a lamp's pull on a shadow is half — the dial that
       *  decides how far from a lamp a body's shadow keeps swinging round it */
      lampFalloff: 5,
      /** HOW LONG ONE MAY GET, per unit of its caster's height, and the
       *  absolute ceiling over that.
       *
       *  `maxLength` alone used to be the whole rule, and it destroyed the
       *  one thing a cast shadow is FOR in a top-down game. Back when the
       *  key was in this maths, the low-sun frames put `1/tan(elevation)`
       *  past 8: a 1.35 runner wanted 11 units, a 1.6 walker 13 and a 2.05
       *  brute 16.7, and all three came out of the clamp at exactly 4.6.
       *  Every body on the street threw the same shadow and a brute stopped
       *  reading as big.
       *
       *  The key has its own depth map now and is not what these govern —
       *  but the failure was never about the key. It is what a flat ceiling
       *  does to any light low enough to reach it, and a lamp 4.2 up over a
       *  body several units away is one: `d·h/(lampHeight − h)` grows with
       *  the distance without bound, which is exactly the shape that hit the
       *  old clamp. Scaling by the caster keeps the three apart whatever the
       *  light is doing; the ceiling is what a TALL prop runs into (a 6.5
       *  facade would want 20), and `test/dress.test.ts` holds the field to
       *  both. */
      maxPerHeight: 3.2,
      maxLength: 7,
      /** …nor shorter than this, so everything keeps a mark under it even
       *  directly beneath a lamp */
      minLength: 0.45,
      /** how much wider than its caster a shadow spreads */
      spread: 0.16,
      /** The props' sprites are baked, and the LAMPS moving this far (0..1,
       *  `SkyDef.lamps`) is what gets them thrown again. It was the key
       *  moving in degrees, which stopped meaning anything the moment the
       *  key got a depth map — a sprite is a lamp's shadow now, so dawn
       *  switching the lamps off is the event it has to follow. 0.02 is
       *  about fifty re-throws across the whole dimming, which at a few
       *  dozen props is nothing and is smooth. */
      rethrow: 0.02,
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
    /** live zombies — no encounter may have more than this on the board at
     *  once. 32 until the Park (2026-09-18), 96 since the same evening:
     *  open ground brings the horde as a crowd, and a crowd is bodies on
     *  the board. The puppet mesh is sized from this — 96 live and 96 dead
     *  is 192 bodies of 29 boxes in the same two draw calls, and the shadow
     *  pass carries them too. Posing them is CPU: the dev readout's render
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
     *  26 boxes → 36); a park board stands ~1400 of it now that a crown is
     *  its own FOOTPRINT and the right lawn is an avenue, not a wall. */
    props: 2200,
    /** …and the ROUND things (`PropBox.round`), which are a cylinder
     *  geometry and so a mesh and a draw of their own. A bandstand is 12
     *  of them, a fountain 9, a roundabout 2. */
    round: 96,
    lit: 220,
    decals: 220,
    practicals: 32,
    litter: 26,
    mist: 14,
    /** real lamps a scene may grant. A caster slot, not a GPU light: since
     *  2026-09-14 a lamp is baked and summed, and the only point light in the
     *  scene is the breach's. */
    lights: 8,
  },

  score: {
    hit: 10,
    clearBonus: 500,
    lifeBonus: 200,
    /** THE VERDICT, by stars − 1 (2026-09-17). Stars alone are furniture; a
     *  named verdict gives them teeth, in the player's own glossary voice.
     *  The star rule is the sim's (`resolveOutcome`): 1 = cleared bleeding,
     *  2 = every life kept but bodies crossed (the shield ate them), 3 =
     *  nothing crossed the line at all. */
    verdicts: ['Still standing.', 'The shield held.', 'Not one through.'],
  },

  run: {
    lives: 3,
    /** THE CALIBRATION BOARDS. These three were the run until 2026-09-15;
     *  now the night generates its seven from a threat number and these are
     *  what the generator is tuned against — the fixed cases the autopilot
     *  clear-time test and the screenshot harness both stand on. `?cal=N`
     *  plays one. */
    calibration: [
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

  /** THE NIGHT — the route, and nothing else. It arranges places and boards;
   *  it owns no difficulty of its own (docs/night.md). Generated in
   *  `meta/night.ts` from the daily seed, so everyone walks the same one. */
  night: {
    /** the route's depth: seven boards between dusk and dawn */
    nodes: 7,
    /** THE CANONICAL NIGHT — 22:00, and ten hours to dawn. Every place's own
     *  clock (`CampaignDef.from`/`span`) sits INSIDE this one, and this is
     *  the frame the hour bands, `pastDusk` and the stats dial are stated
     *  in, so the Park's six hours land in the bands they always did. A board
     *  only drifts about 0.4 h while it is played (`sky.rate` is an hour to
     *  90 s), so most of a night passes BETWEEN boards, on the map. */
    from: 22,
    span: 10,
    /** threat = base + step·depth + the node type's bias + the hard road's +
     *  the difficulty's. One number per board, and it is the only difficulty
     *  dial there is. NO JITTER since 2026-09-18: a level is a fixed thing to
     *  be learned, and a jittered one is a different board every attempt. */
    threat: { base: 1, step: 0.9 },
    /** THE HARD ROAD, and it is meant to be a big deal (docs/levels.md): at a
     *  fork one road is considerably harder than the other, and it pays for
     *  it. The threat is ON TOP of the node type's own bias — more than a
     *  Nest's spike — and every point the board scores is multiplied. What it
     *  PAYS otherwise is the node type's, so a hard road needs no new screen. */
    hardRoad: { threat: 2, score: 1.5, scrap: 40 },
    types: {
      start: { label: 'Start', threat: -0.6, pays: 'none', against: [] },
      horde: { label: 'Horde', threat: 0, pays: 'perk', against: ['cache', 'shelter'] },
      brutes: { label: 'Brutes', threat: 1.1, pays: 'perk', against: ['cache', 'shelter'], favours: 'brute' },
      cache: { label: 'Cache', threat: -0.2, pays: 'find', against: ['horde', 'brutes', 'nest'] },
      shelter: { label: 'Shelter', threat: -1.1, pays: 'shield', against: ['horde', 'brutes', 'nest'] },
      // the one that unlocks the Underpass, so it is the one you choose to
      // fight rather than one the route hands you
      nest: { label: 'Nest', threat: 2, pays: 'find', against: ['horde', 'shelter'], favours: 'runner' },
      dawn: { label: 'Dawn', threat: 1.2, pays: 'none', against: [] },
    } as Record<NodeType, NodeDef>,
    /** THE DRAFT: how many cards a Take One offers. Three, and no Filled
     *  button on the screen — there is no default choice (docs/ui.md). */
    draft: 3,
    /** …and its odds by tier, weighted without replacement (`Run.draft`).
     *  6:3:1 — commons carry the draft, a prized row is the rare sight the
     *  shelf's copy promises ("Almost never offered"). Change one and the
     *  other has to follow. */
    tierWeight: { common: 6, scarce: 3, prized: 1 } as Record<PerkTier, number>,
    /** THE HOUR BANDS a place keeps a card for, in hours past dusk (`from`),
     *  so they are one number that only grows across a night rather than a
     *  clock that wraps at midnight. Three of them, which is what W19 draws
     *  as a row of three pips. A band a place cannot open at is shown and
     *  DISABLED, never hidden (docs/night.md). */
    bands: [
      { name: 'Night', from: 0, to: 4 },
      { name: 'The small hours', from: 4, to: 7 },
      { name: 'Morning', from: 7, to: 10 },
    ],
    /** THE PLACES STILL TO COME — the launch set in docs/night.md, as rows
     *  the collection shows locked with what opens each, so the screen
     *  teaches what there is to reach for before it is built. When a place is
     *  built it becomes a `scenes` row, a `campaigns` row and an `unlocks`
     *  row, and its line here goes. Nothing here is ever routed to; they are
     *  listed in the order the chain opens them. */
    coming: [
      { name: 'The Car Park', rule: 'Two pillars stand in the lane, so a safe return is no longer a straight one.', after: 'The Park' },
      { name: 'The Underpass', rule: 'The murk closes earlier, so you see less of the road ahead.', after: 'The Car Park' },
      { name: 'The Rooftop', rule: 'A parapet all round: nothing is lost wide. The horde comes from two edges.', after: 'The Underpass' },
    ] as ComingPlace[],
    /** THE ECONOMY, in the four places scrap comes from. Perks vanish at
     *  dawn; scrap does not — that sentence is the whole of it. */
    pay: {
      /** a skipped draft banks this */
      skip: 30,
      /** …a find you already own pays this instead of an item */
      duplicate: 45,
      /** …being overrun banks this for each board that was survived */
      overrun: 15,
      /** and a shelter gives back pips rather than currency */
      shield: 2,
      /** …AND A NIGHT YOU HAVE ALREADY BEATEN pays this much of what it
       *  banks. Without the daily's one-attempt rule the easiest place is a
       *  scrap farm otherwise, and scrap has to keep meaning "a choice"
       *  (docs/levels.md). Score is unaffected, and so are finds and perks:
       *  it is the CURRENCY that thins out, never the run. */
      repeat: 0.5,
    },
  },

  /** THE DIFFICULTIES — three rows, and the numbers are the horde's
   *  (docs/levels.md). Held to a measured clear rate per tier by
   *  `test/board.test.ts` and printed by `npm run levels`. */
  difficulty: {
    easy: { name: 'Easy', line: 'The night as it was tuned.', threat: 0, budget: 1, cap: 28, stream: false, pace: 1 },
    // BUDGETS ARE WORK, NOT HEAD COUNT (2026-09-19): 1.8 and 4.5 until the
    // walker took two hits and the brute four, which put half again as much
    // work behind every point without changing a single number here. Both
    // came down against `npm run levels` rather than by arithmetic — Hard
    // was losing four of the street's ten levels, three lives at a time,
    // and the reference does not miss balls.
    medium: { name: 'Medium', line: 'Nearly twice the horde, and heavier with it.', threat: 1, budget: 1.4, cap: 44, stream: false, pace: 0.85 },
    hard: { name: 'Hard', line: 'A crowd that does not stop. Very few hold it.', threat: 2.6, budget: 2.0, cap: 96, stream: true, pace: 0.5 },
  } as Record<Tier, DifficultyDef>,

  /** THE SPECIAL ROUNDS. A row is a picture and one number of the horde; the
   *  renderer reads `sky`, `lamps` and `fog` off the board it dresses. */
  specials: {
    blood: { name: 'Blood moon', line: 'The moon is wrong tonight. They come heavier.', sky: 'blood', horde: { budget: 1.3, favours: 'brute' } },
    // the lamps all but out: the ball and the breach line are the light, and
    // the ball test measures it like any hour
    blackout: { name: 'Blackout', line: 'The lamps are out. The ball is the only light you have.', lamps: 0.12, horde: { favours: 'runner' } },
    // THE MURK CLOSES EARLY — the Underpass's own rule, built before the
    // place is. It begins nearer the ceiling than the street's 1.2 and
    // closes in 1.4 units rather than 2.2, so the curtain is a unit further
    // down the lane and there is that much less road to read. Both ends are
    // bounded and both bounds are load-bearing: `from` must stay clear of the
    // SILL (at 0.4 the murk's leading edge and the one hard bright horizontal
    // the game draws landed on each other and read as a single cut across the
    // picture), and `from + depth` must not pass `spawn.at − jitter` (3.4) or
    // a body appears before the curtain has closed instead of walking out of
    // it. `test/sky.test.ts` holds every special to both.
    fog: { name: 'The murk', line: 'The fog is down the lane. You see less of the road ahead.', fog: { from: 0.9, depth: 1.0 }, horde: { pace: 0.85 } },
    frost: { name: 'Hard frost', line: 'A cold snap. They are quick tonight.', sky: 'frost', horde: { pace: 0.8, favours: 'runner' } },
  } as Record<SpecialKind, SpecialDef>,

  /** THE CAMPAIGNS — a place's seven levels, as a table (docs/levels.md).
   *
   * This is what replaced the seeded route on 2026-09-18. A night used to be
   * drawn from the DATE: the seed picked seven types, scattered them across
   * whatever places were open and jittered every threat, so "the Street" was
   * never a thing you could beat, only a thing you passed through. A place is
   * a set of levels now, the same seven every time, and beating one opens
   * the next place and this place's next difficulty.
   *
   * The SHAPE is unchanged and still a law rather than a lucky seed: seven
   * layers, layers 1, 3 and 5 forked, a fork opening from one node and
   * closing into one. `test/night.test.ts` holds this table to it.
   */
  campaigns: {
    street: {
      from: 22,
      span: 10,
      layers: [
        { type: 'start' },
        { type: 'shelter', hard: 'brutes' },
        { type: 'horde' },
        { type: 'cache', hard: 'nest', special: 'blood' },
        { type: 'horde' },
        { type: 'shelter', hard: 'brutes', special: 'blackout' },
        { type: 'dawn' },
      ] as LayerDef[],
    },
    // THE PARK IS THE CROWD (`scenes.park.horde`): three times the street's
    // budget, ninety at once, and waves stretched so the rounds are long.
    // Six hours rather than ten, and its Dawn is ALWAYS the tide — the
    // siege is what the place is for, so it is pinned rather than weighted.
    park: {
      from: 23,
      span: 6,
      layers: [
        { type: 'start' },
        { type: 'cache', hard: 'horde' },
        { type: 'horde' },
        { type: 'shelter', hard: 'nest', special: 'blood' },
        { type: 'brutes' },
        { type: 'cache', hard: 'horde', special: 'fog' },
        { type: 'dawn', shape: 'tide' },
      ] as LayerDef[],
    },
    // `satisfies`, NOT `as`: every place must have a campaign, and the cast
    // hid that. `nightFor` reads `CONFIG.campaigns[place]` for any
    // `SceneKind`, so a `scenes` row added without one here does not fail a
    // check — it throws out of `restoreNight()` at boot on a save naming it,
    // which is a fatal screen the player cannot clear, because the clear
    // happens after the restore. Adding the next place is meant to be two
    // rows; this is what makes forgetting the second a compile error
    // (found in review, 2026-09-18).
  } satisfies Record<SceneKind, CampaignDef>,

  /** WHAT OPENS A PLACE: BEATING THE ONE BEFORE IT, on Easy (2026-09-18).
   *  A LINE, not a set of feats — which is what makes the map a ladder you
   *  can see the next rung of, and keeps scrap meaning "a choice" since it
   *  never buys a place. A place with no row here is open from the start,
   *  which is Halloway Street and nothing else. Beating a place on Easy
   *  opens TWO things at once: the next place, and this place's Medium. */
  unlocks: {
    park: { after: 'street' },
  } as Partial<Record<SceneKind, { after: SceneKind }>>,

  /** THE CONTRACTS — Reminders-style tasks that pay in scrap, and the only
   *  thing in the game that asks a player to go and do something. Each names a
   *  counter the profile already keeps and a number to reach, so a new
   *  contract is a row and never a new thing to measure. */
  contracts: {
    nightwatch: { name: 'Nightwatch', line: 'Survive twelve boards.', stat: 'boards', n: 12, pay: 60 },
    cullers: { name: 'Cullers', line: 'Put two hundred of them down.', stat: 'kills', n: 200, pay: 80 },
    smallHours: { name: 'The small hours', line: 'Reach 03:00 in one night.', stat: 'deepest', n: 5, pay: 70 },
    firstLight: { name: 'First light', line: 'Walk one night all the way to dawn.', stat: 'dawns', n: 1, pay: 120 },
    // the one that steers at the collection: a contract selling the
    // collection, which is the healthiest kind of ad (docs/night.md). Its
    // counter is real and nothing increments it until W12 exists (P7).
    stocktake: { name: 'Stocktake', line: 'Look through what you have collected.', stat: 'collection', n: 1, pay: 40 },
  } as Record<string, ContractDef>,

  /** THE PERK POOL. A draft offers three of these and they last until dawn.
   *
   *  Every row either writes into `RunMods` — six floats the sim applies at
   *  a board's opening and could not name if it tried — or is paid once on
   *  taking it, because a life is not a per-board number. There is no perk
   *  whose effect is a branch somewhere, and there never should be: plan §8
   *  P9 fills this pool out to thirty rows and should not need to touch a
   *  line of the sim to do it. The way to those thirty is small/large/paired
   *  versions of the floats that exist, and a new float when a new dial is
   *  worth drawing — never a branch.
   *
   *  Ordered by tier, commons first. A tier is the draft's odds
   *  (`night.tierWeight`) and a label; a slot is the glyph every screen
   *  leads with. The widest width stack every row allows together must keep
   *  `w × stack + 4·widest-body ≤ arena.w` (test/paddles.test.ts) — a
   *  perfect wall stalls the encounter. */
  perks: {
    // ── common ──────────────────────────────────────────────────────────
    brace: { name: 'Brace', line: 'The shield is a fifth wider for the rest of the night.', tier: 'common', slot: 'shield', mods: { paddle: 1.2 } },
    // …and one that is both mods and once, which is why they are separate keys
    outrider: { name: 'Outrider', line: 'A wider shield and twenty scrap now.', tier: 'common', slot: 'shield', mods: { paddle: 1.1 }, once: { scrap: 20 } },
    // "of every board" was a lie the sim told: the window opened when the
    // board did, and the horde is still walking in. It is armed now and opens
    // at the first body the ball touches (`Sim.grantPierce`), so the copy says
    // what actually happens.
    lance: { name: 'Lance', line: 'Six seconds of pierce, from the first body you hit.', tier: 'common', slot: 'ball', mods: { pierce: 6 } },
    heft: { name: 'Heft', line: 'Every hit shoves them back harder.', tier: 'common', slot: 'ball', mods: { knock: 1.35 } },
    scavenger: { name: 'Scavenger', line: 'Half again as many kills leave something behind.', tier: 'common', slot: 'night', mods: { drops: 1.5 } },
    salvage: { name: 'Salvage', line: 'Forty scrap, banked before you walk on.', tier: 'common', slot: 'night', once: { scrap: 40 } },
    // ── scarce ──────────────────────────────────────────────────────────
    plate: { name: 'Plate', line: 'A fourth shield pip, and it refills with the rest.', tier: 'scarce', slot: 'shield', mods: { shield: 4 } },
    bulwark: { name: 'Bulwark', line: 'The shield is near half again as wide.', tier: 'scarce', slot: 'shield', mods: { paddle: 1.45 } },
    primed: { name: 'Primed', line: 'Every board opens with a blast already armed.', tier: 'scarce', slot: 'ball', mods: { blast: 1 } },
    bandolier: { name: 'Bandolier', line: 'Every board opens with two blasts armed.', tier: 'scarce', slot: 'ball', mods: { blast: 2 } },
    // the once-paid pair. A wide paddle every board and one more life are not
    // the same kind of thing, and a table that pretends they are ends up with
    // a "per board" life
    stitched: { name: 'Stitched', line: 'One more life, right now.', tier: 'scarce', slot: 'night', once: { lives: 1 } },
    gleaner: { name: 'Gleaner', line: 'Twice as many kills leave something behind.', tier: 'scarce', slot: 'night', mods: { drops: 2 } },
    // ── prized ──────────────────────────────────────────────────────────
    phalanx: { name: 'Phalanx', line: 'A wider shield, and a fourth pip that refills with the rest.', tier: 'prized', slot: 'shield', mods: { paddle: 1.3, shield: 4 } },
    juggernaut: { name: 'Juggernaut', line: 'Every hit shoves them back twice as hard.', tier: 'prized', slot: 'ball', mods: { knock: 2 } },
    lifeline: { name: 'Lifeline', line: 'Two more lives, right now.', tier: 'prized', slot: 'night', once: { lives: 2 } },
  } as Record<string, PerkDef>,

  /** THE BOARD GENERATOR — a threat number, and a table of arrangements to
   *  spend it in (`meta/board.ts`). The three boards in `run.calibration` are
   *  what these numbers are tuned against; a new kind of board is a new row
   *  here, never a code path (decided 2026-09-14, docs/night.md). */
  board: {
    /** what a body costs out of the budget. The whole of "which bodies" is
     *  this table against the shape's mix — no shape names a head count.
     *
     *  IT IS DANGER PER POINT, NOT HITS PER POINT (2026-09-19). The walker
     *  went to two hits and the brute to four, and the temptation was to
     *  re-price by WORK — a walker is twice the hitting, so it should cost
     *  twice. The measurement says the opposite: what fails a tier is never
     *  a walker board (they are long, and the reference grinds them down),
     *  it is a RUNNER board, because a runner is still one hit and still
     *  the thing that reaches the line. Hits went up everywhere except the
     *  runner, so the runner's danger per point went up with them, and the
     *  Park at Medium was losing its runner-heavy levels while its
     *  hundred-walker levels cleared. So the walker holds the unit — which
     *  is also what keeps a crowd a crowd — and the two that got harder to
     *  put down pay for it.
     *
     *  AND THE CALIBRATION IS THE CEILING ON HOW FAR THAT GOES. Re-pricing
     *  the other two makes the walker relatively cheaper, so the generator
     *  buys more of them at the same threat — at runner 2.5 the middle
     *  calibration board's implied threat bought 24 bodies against its own
     *  16, outside the band `test/board.test.ts` holds the generator to.
     *  2.2 is the most the runner can take with the reference still
     *  tracking; the brute's 4 → 5 is simply its fourth hit. */
    cost: { walker: 1, runner: 2.2, brute: 5 } as Record<ZombieType, number>,
    /** threat → budget, and the inverse is what "calibrated" means: the three
     *  authored boards spend 10, 24.4 and 48 points, which puts them at
     *  threat 1.0, 3.4 and 7.3 — the start of a night, its middle, and just
     *  under its dawn. `test/board.test.ts` holds the generator to them
     *  there. (10, 23 and 43 → 1.0, 3.2 and 6.5 until the cost table above
     *  re-priced the runner and the brute, 2026-09-19: the boards did not
     *  change, the money did.) */
    budget: { base: 4, per: 6 },
    /** no generated board may schedule more than this: the zombie pool is 32
     *  and the corpse pool is 32 with it, so a board that fills one leaves
     *  the floor with nowhere to lay the next kill down. */
    maxBodies: 28,
    /** …unless the shape STREAMS (`BoardShape.stream`) — or the DIFFICULTY
     *  does, which Hard always does: then this many in all, queued behind the
     *  live pool and walked in as slots free. The corpse ring reuses its
     *  oldest, so the floor never runs out. A place may raise the
     *  non-streaming cap for its own boards (`SceneDef.horde`). 600 since
     *  2026-09-18: the live pool is 96 and posing them is CPU, so "a crazy
     *  amount of zombies" can only mean more in TOTAL arriving closer
     *  together, never more on screen at once (docs/levels.md). */
    maxTotal: 600,
    /** …and none fewer than this, or a node is not a board */
    minBodies: 6,
    shapes: [
      {
        // the Shamblers board: two loose ranks, the whole width, nothing fast
        name: 'trickle',
        minThreat: 0,
        maxThreat: 3.2,
        pushes: [
          { share: 0.5, mix: { walker: 1 }, at: 0.5, gap: 1.1, from: 0.14, to: 0.86 },
          { share: 0.5, mix: { walker: 1 }, at: 8, gap: 1.2, from: 0.1, to: 0.9 },
        ],
      },
      {
        // the Runners board: a rank to settle into, then speed through it
        name: 'quickening',
        minThreat: 2,
        maxThreat: 5.5,
        pushes: [
          { share: 0.35, mix: { walker: 1 }, at: 0.5, gap: 1.0, from: 0.12, to: 0.88 },
          { share: 0.3, mix: { runner: 1 }, at: 7, gap: 0.9, from: 0.2, to: 0.8 },
          { share: 0.15, mix: { walker: 1 }, at: 14, gap: 1.1, from: 0.1, to: 0.9 },
          { share: 0.2, mix: { runner: 1 }, at: 20, gap: 0.8, from: 0.25, to: 0.75 },
        ],
      },
      {
        // both walls at once and nothing up the middle, so the paddle is
        // asked to cross the lane rather than to hold a line
        name: 'flanks',
        minThreat: 3,
        maxThreat: 5,
        pushes: [
          { share: 0.25, mix: { walker: 1 }, at: 0.5, gap: 0.9, from: 0.02, to: 0.3 },
          { share: 0.25, mix: { walker: 1 }, at: 0.5, gap: 0.9, from: 0.7, to: 0.98 },
          { share: 0.3, mix: { runner: 0.7, walker: 0.3 }, at: 9, gap: 0.8, from: 0.05, to: 0.95 },
          { share: 0.2, mix: { walker: 1 }, at: 18, gap: 1.0, from: 0.3, to: 0.7 },
        ],
      },
      {
        // the Brutes board BEFORE the night can afford an opener: one heavy
        // up front and a thin crowd behind it. Without this row a Brutes node
        // at the first fork bought walkers and runners — the map said Brutes
        // and the preview said "12 walkers · 5 runners" — because nothing
        // with a brute in it was allowed under threat 4. Capped at 4.2 so the
        // calibration at 4.5 (`test/board.test.ts`) sees the same pool it did.
        name: 'heavy',
        minThreat: 2.4,
        maxThreat: 4.2,
        pushes: [
          { share: 0.3, mix: { brute: 1 }, at: 0.5, gap: 2.0, from: 0.3, to: 0.7 },
          { share: 0.45, mix: { walker: 1 }, at: 4, gap: 1.0, from: 0.1, to: 0.9 },
          { share: 0.25, mix: { walker: 1 }, at: 13, gap: 1.1, from: 0.15, to: 0.85 },
        ],
      },
      {
        // the Brutes board: the heavy arrives first and the crowd comes in
        // around it, so the lane is already blocked when the speed turns up
        name: 'opener',
        minThreat: 4,
        maxThreat: 99,
        pushes: [
          { share: 0.28, mix: { brute: 1 }, at: 0.5, gap: 2.2, from: 0.22, to: 0.78 },
          { share: 0.16, mix: { walker: 1 }, at: 3, gap: 0.9, from: 0.1, to: 0.9 },
          { share: 0.23, mix: { runner: 1 }, at: 10, gap: 0.8, from: 0.15, to: 0.85 },
          { share: 0.13, mix: { walker: 1 }, at: 17, gap: 1.0, from: 0.1, to: 0.9 },
          { share: 0.2, mix: { runner: 1 }, at: 24, gap: 0.9, from: 0.2, to: 0.8 },
        ],
      },
      {
        // THE FLOOD: the late night as a crowd, not a queue. Walkers and
        // runners only, full width, arrival gaps half everyone else's —
        // the budget saturates the body cap fast and the street FILLS,
        // which is what "more and more of them" has to mean when the pool
        // is fixed: density is arrival time, not head count. CAPPED at 7.2
        // for the shapes' own band law: past that the 28-body cap means
        // the threat is not being spent, and a cheap arrangement has to
        // bow out (the cost test caught it undershooting at 6.5 before
        // the runner share came up).
        name: 'flood',
        minThreat: 5.5,
        maxThreat: 7.2,
        pushes: [
          { share: 0.25, mix: { walker: 1 }, at: 0.5, gap: 0.55, from: 0.05, to: 0.95 },
          { share: 0.3, mix: { runner: 1 }, at: 5, gap: 0.65, from: 0.15, to: 0.85 },
          { share: 0.2, mix: { walker: 1 }, at: 8.5, gap: 0.5, from: 0.05, to: 0.95 },
          { share: 0.25, mix: { walker: 0.5, runner: 0.5 }, at: 13, gap: 0.6, from: 0.1, to: 0.9 },
        ],
      },
      {
        // THE TIDE (2026-09-18), the Park's own: open ground lets the horde
        // come as a crowd that does not stop, so this STREAMS — twice the
        // threat's budget, queued behind the live pool and walked in as
        // slots free, walkers nearly all of it, full width, in four long
        // swells. A siege is more bodies over more time, never harder
        // bodies: with the park's own multiplier it is a hundred and more
        // at threat 6, over five minutes, and the brutes come last with the
        // runners so the end is the hard part. Deep-night only, park only,
        // and weighted so a park night usually has one.
        name: 'tide',
        stream: true,
        budget: 2.2,
        places: ['park'],
        weight: 2,
        minThreat: 4.5,
        maxThreat: 99,
        pushes: [
          { share: 0.2, mix: { walker: 1 }, at: 0.5, gap: 0.7, from: 0.05, to: 0.95 },
          { share: 0.25, mix: { walker: 0.85, runner: 0.15 }, at: 16, gap: 0.75, from: 0.05, to: 0.95 },
          { share: 0.25, mix: { walker: 1 }, at: 40, gap: 0.55, from: 0.05, to: 0.95 },
          { share: 0.3, mix: { walker: 0.55, runner: 0.25, brute: 0.2 }, at: 66, gap: 0.85, from: 0.1, to: 0.9 },
        ],
      },
      {
        // speed first and weight behind it: the runners are through before
        // the brutes are in reach, so clearing fast is the only way out
        name: 'vanguard',
        minThreat: 5,
        maxThreat: 99,
        pushes: [
          { share: 0.3, mix: { runner: 1 }, at: 0.5, gap: 0.7, from: 0.15, to: 0.85 },
          { share: 0.34, mix: { brute: 0.6, walker: 0.4 }, at: 6, gap: 1.6, from: 0.1, to: 0.9 },
          { share: 0.2, mix: { runner: 1 }, at: 15, gap: 0.8, from: 0.2, to: 0.8 },
          { share: 0.16, mix: { walker: 1 }, at: 23, gap: 0.9, from: 0.1, to: 0.9 },
        ],
      },
    ] as BoardShape[],

    /** THE LAYOUTS — what stands in the lane, the `shapes` law applied to
     *  hazards (2026-09-16). One row is drawn per generated board, weighted
     *  within the threat band, seeded like everything else; the calibration
     *  boards never carry one, because they are the tuning reference and
     *  the pinned pictures. `clear` at weight 10 is what keeps hazards
     *  OCCASIONAL — most boards are still an empty street, and no board
     *  below threat 2.2 ever has one, so a night starts clean and roughens
     *  as it deepens. Guardrails in `test/hazard.test.ts`: nothing in the
     *  paddle band or the commit band, the lane never sealed, a bar never
     *  touches both walls, a gap only where the barricade is real. */
    layouts: [
      { name: 'clear', minThreat: 0, maxThreat: 99, weight: 10 },
      {
        // the mid-lane props are LOW on purpose — the ball must never
        // vanish behind one (`render/set/props.ts`, the hazards section,
        // and the `hazard-sight` shots case)
        name: 'leavings', line: 'Dropped luggage sits mid-lane.',
        minThreat: 2.2, maxThreat: 99, weight: 3, jitter: 0.5,
        blocks: [{ x: 4.5, y: 12, r: 0.8, prop: 'cases' }],
      },
      {
        // the car is one prop and three circles: the drawn wreck is 4.5
        // long, and a single circle that size would round its ends off by
        // half a body
        name: 'wreck', line: 'A wreck blocks the middle of the street.',
        minThreat: 3.2, maxThreat: 99, weight: 3, jitter: 0.45,
        blocks: [
          { x: 4.2, y: 12.9, r: 0.8 },
          { x: 4.2, y: 11.4, r: 0.8, prop: 'car' },
          { x: 4.2, y: 9.9, r: 0.8 },
        ],
      },
      {
        name: 'strays', line: 'What they dropped narrows the lane.',
        minThreat: 3.8, maxThreat: 99, weight: 3, jitter: 0.4,
        blocks: [
          { x: 2.1, y: 13.6, r: 0.8, prop: 'cases' },
          { x: 6.9, y: 9.8, r: 0.75, prop: 'binspill' },
        ],
      },
      {
        // the dumpster's return: TIPPED, because upright it hid the ball
        // (the sight test read 0.11 behind 1.42 of steel). On its side it
        // is 0.95 at the shoulder and the `hazard-dumpster` case measures it.
        name: 'spill', line: 'A tipped dumpster spills across the lane.',
        minThreat: 3, maxThreat: 99, weight: 3, jitter: 0.45,
        blocks: [{ x: 4.3, y: 11.8, r: 0.95, prop: 'dumpsterdown' }],
      },
      {
        name: 'checkline', line: 'A barrier crosses half the street.',
        minThreat: 4.4, maxThreat: 99, weight: 2, jitter: 0.35,
        bars: [{ x0: 0, x1: 3.6, y: 12.4 }],
      },
      {
        name: 'pinch', line: 'Barriers pinch the lane from both sides.',
        minThreat: 5.2, maxThreat: 99, weight: 2, jitter: 0.3,
        bars: [{ x0: 0, x1: 2.9, y: 13.4 }, { x0: 6.1, x1: 9, y: 10.2 }],
      },
      // the failing cordon: BOARDED at the board's opening, and every ball
      // hit inside the span knocks planks down (`hazard.gapHits`); open, it
      // loses the ball like the bottom does. Rare (weight 1), deep (threat
      // 5+), and it pays for itself — its own threat is rebated off the
      // horde, so a gap board walks in lighter
      {
        name: 'brokenWest', line: 'The barricade on the left is failing.',
        minThreat: 5, maxThreat: 99, weight: 1, threat: 1.2,
        gap: { wall: 'left', from: 9.5, to: 12.5 },
      },
      {
        name: 'brokenEast', line: 'The barricade on the right is failing.',
        minThreat: 5, maxThreat: 99, weight: 1, threat: 1.2,
        gap: { wall: 'right', from: 8.5, to: 11.5 },
      },
    ] as BoardLayout[],

    /** the hazards' own tuning */
    hazard: {
      /** the most circles and bars one board may carry — the sim's arrays */
      maxBlocks: 4,
      maxBars: 2,
      /** half-thickness of a bar along the lane (a jersey is 0.6 wide) */
      barHalf: 0.35,
      /** u/s a body held on a bar slides toward the open end — the paddle's
       *  own no-deadlock rule (`PaddleDef.slide`), at a rubble pace */
      barSlide: 0.8,
      /** THE CORDON FAILS, IT DOES NOT START FAILED: ball hits inside the
       *  gap's span before its boards give way and the wall is open. Three,
       *  so the first crack is a warning, the second a threat, and the
       *  third the hole — the player can refuse to feed it, which is what
       *  makes a gap a skill test rather than an ambush. */
      gapHits: 3,
      /** THE DROP (a gap that is `open`, the Park's terrace): a body whose
       *  centre crosses the open edge FALLS — out of the fight, no corpse
       *  on the road, and worth this much of its row's score, because a
       *  shove is a skill and a crowd pushing its own over is not */
      fallScore: 0.5,
      /** …and how far from an open edge a body has to be for a HIT that
       *  shoves it toward the edge to tip it over — the shove alone moves a
       *  walker half a unit, so the edge would take almost nobody
       *  (measured: a fall every ten boards). At the rail a stagger is a
       *  fall; that is what a knee-high edging does to a body. */
      tripReach: 1.3,
      /** hazards keep this much lane clear of each wall (a ball's width and
       *  change), and stay between these y bounds: above the commit band,
       *  below where the horde walks in */
      wallClear: 1.0,
      yMin: 7,
      yMax: 16.5,
    },
  },

  input: {
    /** touch drag: arena units the paddle moves per arena unit the finger
     *  moves — 1 is direct; a little over feels responsive on a small screen */
    dragGain: 1.15,
    /** …and the player's choice on top of it (`Settings.drag`): a lighter
     *  or heavier hand, as a multiplier on `dragGain` */
    drag: { light: 0.8, normal: 1, heavy: 1.35 },
    /** a press shorter than this with less movement than tapSlop is a tap */
    tapMs: 220,
    tapSlop: 12,
    /** CSS px down the top of the screen that PAUSE instead of steering. The
     *  design has no pause button (docs/ui.md); the top edge is the gesture.
     *  Deep enough to hit with a thumb reaching, shallow enough that it is
     *  above everything the game is drawn in — the ball's ceiling is further
     *  down than this on every phone in `npm run shots`. */
    topEdge: 56,
    /** THE THUMB OUTRANKS THE RELIEF: a touch, a drag or a key takes the
     *  shield off the unit for as long as it lasts and this long after,
     *  then the unit resumes (`main.ts`). A MOUSE steers by hovering, so
     *  its hand is "on" while it is over the board and has moved within
     *  this long: park it, or take it off the board, and the unit has the
     *  shield back. Long enough to steer through a moment, short enough
     *  that lifting the thumb hands it back. */
    reliefGrace: 1.0,
    /** …and the unit waits this long before serving a board it holds, so
     *  the card saying it has the watch is read before the ball is up */
    reliefServe: 0.8,
  },

  render: {
    /** MOBILE. Two levers a phone feels and a picture does not — the game is
     *  cheap where phones are strong (36 draw calls, 80 k triangles, all of
     *  it instanced, lamps as attributes, the lightmap baked) and what costs
     *  on a phone is FILL and REFRESH. `npm run dev` on the LAN and the dev
     *  readout (`f`) is the test; nothing here can measure a battery. */
    perf: {
      /** frames RENDERED per second, at most. The loop runs at the display's
       *  rate, and every ProMotion iPhone and most Androids run 120 Hz —
       *  twice the GPU work and heat for a picture nobody can tell apart.
       *  The sim is fixed-step and does not care. The loop halves the
       *  display's rate when it is well over this (1.5×, so a 90 Hz screen
       *  keeps its 90 rather than juddering at 45), never thirds it. */
      fps: 60,
      /** THE QUALITY TIER, by the screen: a phone is a screen whose shorter
       *  CSS side is under this; everything else is `wide`. `?quality=`
       *  overrides. Decided at boot. */
      phoneUnder: 500,
      tiers: {
        /** the key's shadow map, square, texels a side — 2048 is ~2.7 cm a
         *  texel over the `keyShadow.extent` box and 4 M depth texels a
         *  frame, which is bandwidth a phone feels; 1024 is 5.5 cm, which
         *  on a body 25 px tall nobody sees. And the device pixel ratio the
         *  canvas is capped at: 2 on both for now — a 3× phone renders at
         *  two-thirds of native and the HUD is DOM, so it stays crisp;
         *  1.5 is the next step down if the readout on a device says so. */
        phone: { shadow: 1024, pixelRatio: 2 },
        wide: { shadow: 2048, pixelRatio: 2 },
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
      /** THE MENU DOLLY (2026-09-17): under Tonight's hero window the
       *  camera slides `slide` units down-lane — a pure translation, never
       *  a turn — so the window frames the mid-lane's lamps and wrecks
       *  instead of the fogged corridor the card happens to sit over. It
       *  eases in at `in` (1/s) while Tonight is up and home at `out` once
       *  play starts, quick enough that the thumb's mapping is settled
       *  before a serve matters. The punch-in stays the one camera move IN
       *  PLAY; a menu is not a rally. */
      menu: { slide: 7, in: 1.2, out: 5 },
    },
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
     *  and 710 bodies on 2026-09-16 at the phone's 42°, on the 24 lane):
     *
     *  · A corpse demands up to 1.12 before a ball on the road behind it
     *    draws in front (a brute's; a walker's 0.78, a runner's 0.55) — the
     *    ray from the ball has to get past the corpse's whole LENGTH now,
     *    not only its crest, because it leaves the road at 48° rather than
     *    the old camera's 56°.
     *  · A live body at contact range ALLOWS only 0.12 (a runner's trunk,
     *    the ball behind it; a walker's 0.45, a brute's 0.52) before the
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
    chromeLift: { far: 1.35, near: 0.08, reach: 0.5 },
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
      /** half-width of the shadow camera's box, world units, centred on the
       *  lane. It has to hold the casters AND the ground their shadows fall
       *  on: at the lowest key the arena allows, a 2-unit brute throws about
       *  eight units, so the box is the set plus that. */
      extent: 28,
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
       *  (`SkyDef.shadowSoft`), and that doc carries the A/B this entry was
       *  found by. */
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
     *  knocks a forearm off the LIVING body (wear you can read at a glance —
     *  a brute down both forearms is nearly done); a kill throws a part with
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
      /** chance a kill takes the head rather than a forearm */
      headChance: 0.4,
      /** …and that a second forearm rides along */
      extra: 0.35,
      /** seconds the landing eases from tumble to lying flat */
      settle: 0.16,
      /** seconds a thrown head's eyes take to go out */
      eyeFade: 1.1,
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
    /** THE PADDLE IS A SHIELD-BEARER (`render/paddle.ts`, `render/bearer.ts`):
     *  a survivor on the horde's own bone table, braced behind a riot shield
     *  whose front face is the sim's paddle box. THE PADDLE IS STILL THE HUD
     *  (docs/ui.md): the shield pips are the shield's own top rim in
     *  segments, the blast charges are canisters on the bearer's back, an
     *  active's charges are the shield's side frames, a drop state is the
     *  hue the lit rim takes — and a bearer with no pips left sags. Colours
     *  that mean a STATE live here once; a row carries only its shield's
     *  body and rim. */
    paddle: {
      /** THE SHIELD. Its base sits on the front edge of the sim's box and
       *  its top leans back toward the bearer by `tilt`, so the box's edge
       *  is where the ball meets it and the back face — the side the camera
       *  sees — is a surface to read state off. 0.8 tall: enough to stand
       *  behind, and under the ball's `chromeLift` at contact so the ball
       *  still draws over it the frame it strikes. */
      shield: {
        height: 0.8,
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
        /** the side frames: an active's charges, lit in the row's rim
         *  colour while held, else this */
        cap: { w: 0.07, dark: 0x0c0e12 },
        /** where the hands take it, on the back: half the spread between
         *  them, and how high up the panel */
        handles: { spread: 0.34, height: 0.6 },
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
      },
      /** THE BEARER. Height and build on the horde's table; the cloth is
       *  the SURVIVOR row's (`survivors[].palette`, jacket / trousers /
       *  gloves) and is lit by the hour the way the horde's rot palettes
       *  are, so the two are one world. The helmet takes the row's shield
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
      /** a catch flares the rim this much, decaying at `flashEase` */
      flash: 1.2,
      flashEase: 6,
      /** how far a drop state pulls the rim toward its own colour */
      stateMix: 0.85,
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
    },
  },
  /** THE STUDIO (`src/studio/`, `npm run studio`, 2026-09-18) — the camera the
   *  collection's art is shot with, and the one place in the game that makes a
   *  binary. Dev only: nothing under `src/studio/` is imported by the app, so
   *  a build never sees it; what ships is the PNGs it writes under
   *  `src/ui/art/`, recorded in `ASSETS.md`.
   *
   *  Everything here exists to make two shoots THE SAME PICTURE — a row's
   *  portrait has to be able to be re-taken next year and drop into the same
   *  hole. The subjects are `src/studio/subjects.ts`; the light is applied
   *  through the same six calls the scenery makes, so a portrait is the
   *  game's own material and never a second look. */
  studio: {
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
    frame: {
      body: { h: 2.54, floor: 0.27, aim: -0.16 },
      energy: { h: 1.73, floor: 0.40, aim: 0 },
    } as Record<string, { h: number; floor: number; aim: number }>,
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
     *  crowd is not clones (`render/puppet.ts`) — slot 0 draws 14 % dark and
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
     *  the shade side on a dark card, and `bodies` leaves the rot palettes at
     *  their authored value instead of tinting them into an hour. */
    sky: {
      key: { color: 0xfff3e0, intensity: 4.2, elevation: 44, azimuth: 214 },
      fill: { sky: 0x93a6c8, ground: 0x2a2724, intensity: 1.7 },
      shade: 0.44,
      /** the shade's hue, as `SkyDef.shadow` is: warm key, cool shadow */
      shadow: 0x2a3348,
      bodies: { tint: 0xfff4e6, gain: 1 },
      shadowStrength: 0.7, shadowSoft: 4.5,
    },
  },
};
