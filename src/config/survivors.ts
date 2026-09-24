import type { Earned } from './earned.ts';
import type { BoneMorph, ClothPiece } from './zombies.ts';

export type SurvivorKind = 'sentry' | 'keeper' | 'relief';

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
 * from behind and above, so every row's identity is on the top of its head,
 * its shoulders, its arms and its legs — AND NEVER ON ITS BACK, WHICH IS THE
 * PACK'S (2026-09-24, `render.paddle.packs`): every bearer wears one of the
 * three tiers there, the satchel hanging behind the right hip and the frame
 * pack's bedroll under the shoulder blades, so a number or a band on the
 * back was half hidden on every row.
 */
export interface SurvivorDef extends Earned {
  name: string;
  /** what they bring, in five words or fewer — the slot's and the tile's
   *  line (2026-09-21, `BallDef.hook` has why) */
  hook: string;
  /** who they are, in the player's words — at most two sentences */
  line: string;
  /** jacket, trousers, gloves — the bearer's three palette slots (the
   *  torso and arms; pelvis, thighs and shins; forearms and hands), lit by
   *  the hour. A bone the morph gives its own colour (a sock) is relit too. */
  palette: [number, number, number];
  /** the face and the nape: skin where a row shows it, the jacket's colour
   *  (a balaclava, a machine's plate) where it says nothing */
  skin?: number;
  ability?: { name: string; line: string };
  /** height in arena units (the prim rig is 1.75 at scale 1) and the width
   *  multiplier on its boxes — the horde's own two morph numbers — and how
   *  soft its edges are (`bevel`, a multiplier on every bevel in the body,
   *  1 a person's; a machine is crisp) */
  build: { height: number; girth: number; bevel?: number };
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
   *  offset, a pivot, a taper, a bevel, a colour of its own, or hidden.
   *  Metres at scale 1. The three CLOTH bones — `hair`, `strap`, `tail` —
   *  are zero until a morph sizes them. */
  morph?: Record<string, BoneMorph>;
  motion: SurvivorMotion;
  /** WHAT SWINGS (2026-09-23): each cloth bone the row sized, how freely it
   *  swings and whether it HANGS (`ClothPiece`, the horde's own) — a
   *  ponytail hangs plumb whatever the head does, an antenna stands on its
   *  base and only whips */
  cloth?: Partial<Record<'hair' | 'strap' | 'tail', ClothPiece>>;
  /** THE DIVE (the Keeper): a ball about to miss the shield's edge by up to
   *  `reach` while the shield is moving toward it at `speed` or more is
   *  SAVED — caught at the edge, by the offset rule — and the bearer is down
   *  for `down` seconds: the paddle is frozen and blocks no body. A save
   *  with a real price, auto-triggered off the drag's own speed, so it costs
   *  no new gesture. */
  dive?: { reach: number; speed: number; down: number };
  /** THE RELIEF: on a board whose LEVEL the player has cleared by hand at
   *  that difficulty (`heldByHand`), the reference player (`sim/autopilot.ts`) holds the
   *  shield; on any other it hands over. A board it holds banks nothing —
   *  no score, no finds, no draft (`Run.finish`). */
  relief?: true;
}

export interface SurvivorGear {
  bone: string;
  offset: [number, number, number];
  size: [number, number, number];
  color: number | 'row';
  /** the shaped box (`render/shapebox.ts`): its bevel (metres at scale 1;
   *  a gear box's default is `GEAR_BEVEL`) and taper */
  bevel?: number;
  taper?: [number, number];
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
 *                whose level you have cleared by hand it plays
 *                itself (the reference player), banks nothing, and hands
 *                over on any board you have not. Your thumb outranks it.
 *                Hidden until you have reached dawn once by hand.
 *
 *  Not taken: the Warden (a whistle at the serve that gathered the street
 *  toward her) — a good verb, and the third; two are the table.
 *
 *  Gear and morph offsets are metres at scale 1 in the bone's own frame
 *  (`render/body.ts`: +Y up the bone, the face at −Z, so +Z is the back
 *  — the side this camera sees). A row's detail goes on the head, the
 *  shoulders, the arms, the legs and the HIPS (a belt, a number on the
 *  shorts) — never the chest's back or the small of it, which the pack
 *  covers (`render.paddle.packs`: the rig draws the worn tier there and
 *  the blast canisters ride it). */
export const SURVIVORS: Record<SurvivorKind, SurvivorDef> = {
  sentry: {
    name: 'The Sentry',
    hook: 'Nothing but nerve.',
    line: 'The one left on the cordon when the rest pulled out. No trick and no edge: the shield, the ball, and nerve.',
    palette: [0x3a4553, 0x262a31, 0x5c5145],
    // A PALE MAN (2026-09-24): the row had no skin, so the face, brow, jaw
    // and nape were painted the jacket's slate and he read as a helmet on a
    // uniform. Warm and pale, held under the ball test's ceiling by the
    // helmet and its neck guard, which cover most of what this camera sees
    // of a head
    skin: 0xe2bfa2,
    // SQUARE AND HEAVY (the character pass, 2026-09-23): a riot line's
    // armour is boxes, so the Sentry is the least bevelled person — a
    // barrel of a chest barely tapering to the waist, pauldrons, a radio at
    // the ribs and a baton at the hip swinging (the bedroll he carried rides
    // the rucksack now, `render.paddle.packs`)
    build: { height: 1.72, girth: 1.05, bevel: 0.75 },
    eyes: 0x0d1014,
    gear: [
      // the helmet: a shell over the top half of the head, a shade wider,
      // in the shield's colour — the one accent the body carries
      { bone: 'head', offset: [0, 0.215, 0.005], size: [0.305, 0.14, 0.32], color: 'row', bevel: 0.06 },
      // …and its NECK GUARD, the flap down the back of the neck: the riot
      // helmet's own silhouette, and from behind the only one it has. Dark
      // cloth, as a real one is — in the shield's colour it faced the noon
      // sun and the lens together and out-shone the Rift in the ball test
      { bone: 'head', offset: [0, 0.105, 0.162], size: [0.27, 0.11, 0.03], color: 0x232a33, bevel: 0.012, taper: [-0.12, 0] },
      // the pauldrons (the pack on his back is the rig's, one build a tier —
      // `render.paddle.packs`, 2026-09-24 — so the row keeps no pack and no
      // bedroll of its own)
      { bone: 'shoulderL', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 0x2b323c },
      { bone: 'shoulderR', offset: [0, 0.075, 0], size: [0.21, 0.07, 0.21], color: 0x2b323c },
      // the reflective band at the HIPS, a duty belt's: a riot line is read
      // from behind by it, and so is he. It sat across the small of the
      // back until the satchel hung over its right half (2026-09-24); the
      // pelvis is under every pack, and the rucksack's hip belt rides the
      // waist above it
      { bone: 'pelvis', offset: [0, 0.07, 0.118], size: [0.35, 0.045, 0.012], color: 0x8a9298, bevel: 0.004 },
    ],
    morph: {
      chest: { size: [0.43, 0.27, 0.28], taper: [-0.05, -0.02] },
      belly: { size: [0.34, 0.19, 0.24] },
      // the radio at the right ribs, under the arm (off the pack's corner
      // until the rucksack stood there), and the baton at the left hip
      strap: { size: [0.045, 0.1, 0.035], anchor: [0.5, 0.2, 0.15], pivot: [0.02, 0, 0], offset: [0, -0.07, 0.01], color: 0x16181c },
      tail: { size: [0.035, 0.3, 0.035], anchor: [-0.5, 0.15, 0.26], pivot: [-0.01, 0, 0], offset: [0, -0.14, 0.02], color: 0x121417 },
    },
    cloth: { strap: { swing: 1, hang: true }, tail: { swing: 0.6, hang: true } },
    motion: {
      stance: { thigh: 0.9, knee: 1.5, wide: 0.32 },
      breathe: 1, stride: { step: 0.2, gain: 0.14, cadenceMax: 4.5 }, ease: 18, absorb: 1, ring: [0.04, 7, 19],
      breach: 'glance', loss: 'slump', idle: 'grip', look: 5, bounce: 0, sway: 1,
    },
  },
  keeper: {
    name: 'The Keeper',
    hook: 'Dives for the ball.',
    line: 'Sunday-league goalkeeper, still in her gloves. What gets past the shield’s edge, she dives for, and pays for.',
    // ONE LINE, and the numbers carry the rest. An ability's line is the
    // subtitle of a SLOT ROW on the loadout and in the collection, where
    // three sentences wrapped to five lines and pushed the screen's own
    // button off the foot (2026-09-18); the page it opens says how far
    // past the edge and how long down, in its own rows
    ability: { name: 'The dive', line: 'A ball slipping past the shield’s edge is caught, and she is down for half a second after.' },
    // a keeper's purple over black shorts, the socks in the shirt's colour
    // (the shins' own paint), the gloves a pale grey-cream held under
    // the ball's brightness — the ball test reads the whole rig
    palette: [0x5d3f8c, 0x1e1e24, 0xb3ab9c],
    skin: 0x9a7a62,
    // AN ATHLETE'S V (the character pass): shoulders over a narrow waist,
    // and the ponytail on a spring of its own — it swings as she steps,
    // and whips when she stops
    build: { height: 1.84, girth: 1.0 },
    eyes: 0x14100e,
    gear: [
      // a cap worn BACKWARD in the shield's colour: the peak faces the
      // camera, which is the one place a peak can be seen from up here
      { bone: 'head', offset: [0, 0.235, 0.01], size: [0.285, 0.075, 0.305], color: 'row', bevel: 0.03 },
      { bone: 'head', offset: [0, 0.21, 0.205], size: [0.2, 0.025, 0.12], color: 'row', bevel: 0.01 },
      // (her pack is the rig's, one build a tier, 2026-09-24)
      // her hair: the mass at the back under the cap (the ponytail is the
      // `hair` bone, which swings)
      { bone: 'head', offset: [0, 0.15, 0.16], size: [0.16, 0.07, 0.09], color: 0x3a2418, bevel: 0.03 },
      // the collar
      { bone: 'chest', offset: [0, 0.245, 0], size: [0.17, 0.04, 0.17], color: 0x7a5cad },
      // the 1 on her SHORTS, low on their back and left of centre: a bar,
      // its flag, its foot. It was on the small of her back until the
      // satchel hung over its right half and the rucksack's bedroll over its
      // top (2026-09-24); the pelvis is the one stretch of her trunk no pack
      // reaches, and the number stays hers from behind
      { bone: 'pelvis', offset: [-0.075, 0.055, 0.118], size: [0.042, 0.125, 0.012], color: 0xe6e2d8 },
      { bone: 'pelvis', offset: [-0.104, 0.105, 0.118], size: [0.028, 0.024, 0.012], color: 0xe6e2d8 },
      { bone: 'pelvis', offset: [-0.075, 0.0, 0.118], size: [0.095, 0.022, 0.012], color: 0xe6e2d8 },
      // elbow pads on the back of each elbow, and the hoops on her socks
      { bone: 'foreArmL', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
      { bone: 'foreArmR', offset: [0, 0.005, 0.065], size: [0.12, 0.09, 0.05], color: 0x2a2a30 },
      { bone: 'shinL', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      { bone: 'shinL', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      { bone: 'shinR', offset: [0, -0.09, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
      { bone: 'shinR', offset: [0, -0.15, 0], size: [0.126, 0.025, 0.146], color: 0xe6e2d8 },
    ],
    morph: {
      chest: { size: [0.41, 0.25, 0.235], taper: [-0.24, -0.1] },
      belly: { size: [0.27, 0.19, 0.22] },
      shoulderL: { size: [0.17, 0.13, 0.16] }, shoulderR: { size: [0.17, 0.13, 0.16] },
      shinL: { color: 0x5d3f8c }, shinR: { color: 0x5d3f8c },
      foreArmL: { size: [0.115, 0.25, 0.125] }, foreArmR: { size: [0.115, 0.25, 0.125] },
      // the gloves: big blocky keeper's gloves — the mitt the table's hand
      // already is, grown
      handL: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
      handR: { size: [0.15, 0.13, 0.085], offset: [0, -0.065, 0] },
      fingersL: { size: [0.14, 0.1, 0.075], offset: [0, -0.05, 0], pivot: [0, -0.13, 0.004] },
      fingersR: { size: [0.14, 0.1, 0.075], offset: [0, -0.05, 0], pivot: [0, -0.13, 0.004] },
      thumbL: { size: [0.045, 0.08, 0.05], offset: [0, -0.04, 0], pivot: [-0.075, -0.055, -0.01] },
      thumbR: { size: [0.045, 0.08, 0.05], offset: [0, -0.04, 0], pivot: [0.075, -0.055, -0.01] },
      // the ponytail, tied under the cap's back and hanging down the nape
      hair: { size: [0.07, 0.25, 0.07], anchor: [0, 0.15, 0.5], pivot: [0, 0, 0.025], offset: [0, -0.115, 0.012], taper: [-0.5, -0.4], color: 0x4a2e1e, bevel: 0.026 },
    },
    cloth: { hair: { swing: 1, hang: true } },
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
    hook: 'Holds boards you have cleared.',
    line: 'A unit that stands the watch you have already stood. It plays any board you have cleared yourself, and hands you the shield the moment you touch the screen.',
    // …and the same for the unit: the watches it may stand are a list on
    // its page, not a clause in a row
    ability: { name: 'Takes the watch', line: 'Plays any board you have cleared yourself, at that difficulty. A board it holds counts for nothing.' },
    // gunmetal plate, a darker frame, pale hydraulics. A person's height
    // and near a person's width: the unit stands in for one
    palette: [0x4a5160, 0x2c3138, 0x8a9099],
    // CRISP (the character pass): a machine is the one body whose edges
    // are knife edges — the people are bevelled, the unit barely is — and
    // its antenna whips on its base when it stops
    build: { height: 1.74, girth: 1.04, bevel: 0.15 },
    eyes: 0x0b0d10,
    visor: { lit: 0xcfe6ff, dim: 0x2a3540 },
    gear: [
      // the crest along the crown, in the shield's colour: the kit's accent
      { bone: 'head', offset: [0, 0.245, 0], size: [0.08, 0.05, 0.21], color: 'row' },
      // a hood over the back bar
      { bone: 'head', offset: [0, 0.155, 0.11], size: [0.2, 0.025, 0.05], color: 0x1f2329 },
      // (the rack the canisters rode on is the rig's pack now, one build a
      // tier, 2026-09-24)
      // the antenna's tip, on the antenna (the `strap` bone, which whips)
      { bone: 'strap', offset: [0, 0.41, 0], size: [0.05, 0.03, 0.05], color: 0x7d6a3a },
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
      head: { size: [0.21, 0.23, 0.21], offset: [0, 0.12, 0], taper: [0, 0] },
      eyeL: { size: [0.19, 0.05, 0.02], anchor: [0, 0, -0.5], pivot: [0, -0.002, -0.005] },
      eyeR: { size: [0.19, 0.05, 0.02], anchor: [0, 0, 0.5], pivot: [0, -0.002, 0.005] },
      maw: { hide: true }, jaw: { hide: true }, brow: { hide: true },
      // the antenna, off the rack's corner, standing on its base
      strap: { size: [0.025, 0.4, 0.025], anchor: [0.345, 0.37, 0.5], pivot: [0, 0, 0.005], offset: [0, 0.2, 0], color: 0x1f2329 },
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
    cloth: { strap: { swing: 1, hang: false } },
    relief: true,
    unlock: { stat: 'dawns', n: 1, line: 'Reach dawn once' },
    hidden: true,
  },
};
