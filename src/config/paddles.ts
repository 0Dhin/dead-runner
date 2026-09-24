import type { SoundKey } from './audio.ts';
import type { Earned } from './earned.ts';
import { DEG } from './units.ts';

/** Paddle variants — `paddles`, a row each. The Cordon is the one every night
 *  is tuned against; the rest are sidegrades (see `PaddleDef`). */
export type PaddleKind = 'cordon' | 'barrier' | 'blade' | 'net' | 'ram' | 'gate' | 'frame' | 'beacon' | 'door' | 'mattress' | 'hands';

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
 * EVERY SHIELD IS A SIDEGRADE OF THE CORDON, AND HANDS ARE THE FLOOR
 * (2026-09-24). Every shield row is measured even with the Cordon, so a
 * shield changes the SKILL being tested and not the player's strength —
 * the same law a place follows; strength stays in the perks and the marks,
 * which multiply whatever row is held (`RunMods.paddle` × `w`). Every
 * shield is a trade. HANDS are not a shield: a bearer with no shield
 * catches with two hands on a catch half as wide, with NO PIPS between
 * the horde and his lives (`pips` 0), and it is where every player begins
 * and falls back to when the fallen has their shield. The roguelike's one
 * downgrade, on purpose — the first shield is a relief, and a lost one is
 * a loss. Scrap buys progression in the story and never on a ranked board
 * (docs/decisions/2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md).
 *
 * Two bounds every row keeps, held by `test/paddles.test.ts`: `slide` is
 * above zero (a body held on it must always work its way off, or a board can
 * deadlock), and `w` times the widest perk stack still leaves a brute an end
 * to get round (`test/horde.test.ts` on the paddle sealing the lane).
 *
 * A ROW IS AN OBJECT (2026-09-22). Five rows shipped as one riot shield in
 * five paints — the Figma's colour treatments — and from this camera, which
 * sees a shield's BACK and its top, five backs with the same dark cross on
 * them were one shield. So a row carries a BUILD (`build`, the survivors'
 * `gear` rule on the shield: a kit of boxes in the shield's own frame), the
 * MATERIAL its catch sounds of (`voice`, a row of the audio table) and what
 * a catch THROWS (`fx`), and it is what a survivor on Halloway Street would
 * actually have picked up: the checkpoint's riot shield, a road-works
 * barrier, a length of guardrail, a cargo net, the dead cruiser's door. The
 * sim's box is untouched by any of it — the front face is still the box's
 * front edge, and the ball still meets a box `w` wide.
 */
export interface PaddleDef extends Earned {
  name: string;
  /** the trade in five words or fewer: what a tile and a slot say under
   *  the name (2026-09-21, `BallDef.hook` has why) */
  hook: string;
  /** what it does for you, on its page — at most two sentences, in the
   *  player's words, never why it was built */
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
  /** THE PIPS a row carries at most (2026-09-24): the shield's rim is the
   *  shield's, so HANDS carry none and every body through costs a life.
   *  Absent, the sheet's (`breach.shield`), which a perk may raise */
  pips?: number;
  /** WEIGHT (2026-09-22): how the bar ANSWERS THE THUMB, one number with
   *  three effects. 1 is the Cordon, which moves exactly as it always did.
   *  Above 1 a row is HEAVY: it caps a little lower (`PADDLE.maxSpeed`
   *  over the root of the weight — the cap is what costs a bar balls, the
   *  lag is what a thumb feels, so the cap is the milder of the two) and
   *  takes `PADDLE.lag` × (weight − 1) seconds to get up to
   *  pace on every reversal, braking early so it never overshoots the
   *  thumb — a beat behind, then there; the bearer leans harder for it.
   *  Below 1 a row is LIGHT: no lag, a higher cap, and the thumb's drag
   *  carries it further than the thumb moved (`main.ts`, the drag's gain
   *  over the weight) — quick and twitchy. The skill a heavy row tests is
   *  anticipation and a light one precision. Never over `PADDLE.heaviest`,
   *  so heavy stays a character and never a handicap. The Door's english
   *  rides the bar's own speed, so a heavy door swung hard bends the ball
   *  more for free. */
  weight: number;
  /** the shield's colour — and the bearer's helmet, which is the one accent
   *  the body takes from the row. The cel ramp lights it, so the lit top
   *  and the shaded back are the hour's to draw, not two paints */
  body: number;
  /** the one emissive strip, the shield's top rim. A drop state recolours
   *  it, a breach puts a segment of it out; the body is never emissive.
   *  NO TWO ROWS SHARE ONE: from above the rim is the loudest thing on a
   *  shield, and the Cordon and the Ram shipped with the same pale blue */
  edge: number;
  /** WHAT IT IS MADE OF (`render/paddle.ts` draws it) */
  build: ShieldBuild;
  /** WHAT A CATCH SOUNDS OF: a row of the audio table for the catch, and
   *  one for a held catch on a sticky row (`audio/plan.ts`). The ball row's
   *  note is laid over it as over every contact */
  voice: { catch: SoundKey; hold?: SoundKey };
  /** WHAT A CATCH THROWS (`render/fx.ts`), over the ring every row draws */
  fx: { catch: CatchFx };
  /** AN ACTIVE: charges a tap spends while a ball is in flight. ONE VERB —
   *  a pulse that shoves and staggers every body within `radius` of the bar
   *  and sends it back up the lane at `force` — because a verb is the one
   *  thing here that is a code path rather than a number, and a second one
   *  is a decision to take on its own. `charges` is what a board opens with
   *  and the most it holds; one comes back every `recharge` seconds. The
   *  charges are drawn as the shield's SIDE FRAMES (`render.paddle.shield.cap`),
   *  so they never collide with the blast canisters on the bearer's back. */
  active?: { charges: number; recharge: number; radius: number; force: number; stagger: number };
  /** THE GATE (2026-09-22): the bar's width FOLLOWS THE RALLY. `w` is the
   *  full width; with no clean catches it stands at `from` of that, and
   *  every catch of a rally opens it toward full at `at` catches
   *  (`Sim.streak`, which any lost ball resets — and the gate folds). The
   *  wings move at `rate` units a second, so a fold is a few ticks and
   *  never a snap. The skill being tested is consistency: the rally counter
   *  became a thing the shield answers. Strength stays even: the mean
   *  width over a rally is about the Cordon's. */
  unfold?: { from: number; at: number; rate: number };
  /** THE FRAME (2026-09-22): the middle `hole` units of the bar are OPEN to
   *  the ball — it passes straight through — and the two panels either
   *  side of it are the shield. Bodies still lean on the whole bar, since
   *  none fits the gap. Wider than the Cordon, and the skill is aiming
   *  from the ends and never the middle, which is where every instinct
   *  puts the catch. Scaled with the width by a perk, so the panels keep
   *  their proportions. */
  hole?: number;
  /** THE BEACON (2026-09-22): the horde is DRAWN to the shield. Added to
   *  every body's own `track` when it decides where to drift (`Sim.decide`),
   *  so a crowd that would have milled about its lanes walks toward you
   *  instead: it clumps for the ball, and it presses your line. The cost is
   *  inside the verb. The row's `glow` is what the player sees of it. */
  lure?: number;
  /** THE DOOR (2026-09-22): a catch ON THE MOVE bends the return the way
   *  the bar was moving — `per` radians for every unit a second of the
   *  bar's own speed, to `max` — and never over `PADDLE.maxReturn`. The
   *  skill is the flick; the price is a flatter still catch. */
  english?: { per: number; max: number };
  /** THE MATTRESS (2026-09-22): the ball never comes off it faster than
   *  this fraction of the ball row's own top speed. A rally still climbs,
   *  and tops out lower — never frantic. It was a NEGATIVE gain with a
   *  floor first, and no number on the table could pay for that: a ball
   *  that never picks up pace at all measured 60 lives and 302 through
   *  against the Cordon's 35 and 180, because a shield's whole worth to the
   *  crowd is contacts a second. */
  ceiling?: number;
  /** A SHIELD THAT IS A LIGHT (the Beacon): thrown onto the road and the
   *  bodies near it through the term the balls use (`SceneLight.glows`,
   *  `render/view.ts`), in the row's rim colour, fading with the lamps as
   *  theirs does. `reach` in units, `height` where the light sits, `gain`
   *  on the bodies; `pool` the size of its pool on the road and `poolGain`
   *  its strength. Under the ball's brightness, which the shots measure. */
  glow?: { reach: number; height: number; gain: number; pool: number; poolGain: number };
}

/** what a catch throws: nothing but the ring, sparks off steel, dust off
 *  wood and cloth, splinters off a frame */
export type CatchFx = 'ring' | 'sparks' | 'dust' | 'splinters';

/** a part's paint: the row's body, its rim colour, the dark structure, or
 *  a colour of its own */
export type PartColour = 'body' | 'edge' | 'frame' | number;

/**
 * A PART of a shield's build: one box in the SHIELD'S FRAME — x across from
 * the middle, y up from the road, z back from the face toward the bearer,
 * in arena units, stated at the row's own `w`. The face (z 0) is the sim's
 * front edge and the ball meets it there, so nothing stands in front of it
 * by more than a hair (`test/paddles.test.ts`). The rig scales every x by
 * the LIVE width over the row's — a perk that widens the shield keeps its
 * proportions — and a part that `span`s is drawn as the live width less
 * that margin, so a plank stays a plank at any width and a handle stays a
 * handle.
 */
export interface ShieldPart {
  at: [number, number, number];
  size: [number, number, number];
  /** the part runs the shield's width: drawn `span` narrower than the live
   *  width, whatever `size[0]` says */
  span?: number;
  colour: PartColour;
  /** turned about its own centre, radians about x, y, z — a hazard stripe */
  rot?: [number, number, number];
  /** drawn UNLIT in the lights draw, glowing: a lamp, a reflector. Under
   *  the ball's brightness like the rim (`npm run shots` reads it) */
  lit?: boolean;
}

/**
 * WHAT A ROW IS MADE OF. Height is where the rim sits and where the free
 * hand rests between boards; the handles are where both hands are solved
 * to (`solveArm`); the RIM is still the pips on every object — two spans
 * clear of the helmet, odd left and even right — but a row may say whether
 * they are a lit strip (a riot shield's edge) or a row of LAMPS (a road
 * barrier's, which the set already lies about knocked over); the CAPS are
 * the end frames, dark, lit for an active's charges, and they stand the
 * object's full height — a door's window pillars, a barrier's posts.
 */
export interface ShieldBuild {
  height: number;
  /** where the hands take it, on the back: half the spread between them
   *  about where the bearer STANDS, and how high up */
  handles: { spread: number; height: number };
  rim: 'strip' | 'lamps';
  /** the dark structure's colour, if not the rig's (`render.paddle.shield.frame`) */
  frame?: number;
  caps: boolean;
  parts: ShieldPart[];
  /** HOW MUCH IT GIVES on a catch: a multiplier on the absorb — the kick
   *  back into the bearer and his own flinch. A mattress sinks, a net
   *  gives, a rail barely moves. 1 is the riot shield's. */
  give?: number;
  /** A DOOR SWINGS (the Door): the object yaws about a hinge at `hinge`
   *  (x, the row's frame) with the bearer's sprung lean, the free edge
   *  trailing the move by up to `max` radians and rocking back through
   *  neutral as it stops — the english, drawn. Presentation: the sim's
   *  box does not turn, so `max` stays small enough that the free end
   *  never drifts more than a ball off the face. */
  swing?: { hinge: number; max: number };
}

/** WHAT EVERY PADDLE SHARES — where it sits and how fast it moves. Its
 *  size, its rebound rule and its look are the ROW's (`paddles`). */
export const PADDLE = {
  /** Raised from 0.9 when the breach line moved below it: the horde needs
   *  somewhere to BE once it is past the paddle, or a body that beats you
   *  vanishes in the frame it got through. This leaves ~1.5 units of floor
   *  under the paddle, two or three bodies deep. */
  y: 2.2,
  /** units/s the paddle may move toward a pointer target — fast enough to
   *  feel direct, bounded so it never teleports through a ball. A row's is
   *  this over the root of its `weight` */
  maxSpeed: 40,
  /** THE LAG A HEAVY ROW CARRIES (`PaddleDef.weight`): seconds to full
   *  pace per unit of weight over 1 — so the heaviest row allowed
   *  (`heaviest`) takes `lag` × (`heaviest` − 1) on a reversal, and a
   *  row at 1 none at all, which is the rule as it always was. It brakes
   *  at the same rate, early, so it arrives on the thumb and never past
   *  it. Held by `test/paddles.test.ts` */
  lag: 0.2,
  /** …and the most weight a row may carry: 80 ms of lag at 1.4, which is
   *  a character and not a handicap. A phone reads more as the app */
  heaviest: 1.4,
  /** units/s under keyboard control */
  keySpeed: 13,
  /** THE OFFSET RULE STAYS A RULE: never over the horizontal. The most a
   *  return may be bent to, a row's own angle and its english together
   *  (`PaddleDef.english`, the Door) */
  maxReturn: 78 * DEG,
};

/** a diagonal hazard stripe, painted on a plank's face */
const stripe = (x: number, y: number, z: number, h: number): ShieldPart =>
  ({ at: [x, y, z], size: [0.07, h, 0.012], colour: 'frame', rot: [0, 0, 0.6] });

/** THE PADDLES, one row each (`PaddleDef`). The Cordon is the paddle the
 *  game shipped with, number for number, so a night on it replays as it
 *  always did; the other nine are its sidegrades, each carrying one trade,
 *  and `hands` the bare floor under all of them —
 *  and each an OBJECT of its own since 2026-09-22 (`ShieldBuild`). Every
 *  build is authored for THIS camera, which looks down on the back of the
 *  thing from behind the bearer: what says which row it is has to be on the
 *  back, the top and the silhouette. The front is the portrait's. */
export const PADDLES: Record<PaddleKind, PaddleDef> = {
  // THE RIOT SHIELD, the checkpoint's own. Seven boxes: the panel, a grip
  // rib and two handles, two struts and a foot on its back — exactly what
  // the rig drew before a row had a build, so the baseline picture is the
  // picture it was
  cordon: {
    name: 'The Cordon',
    hook: 'Wide and even.',
    line: 'What was left of the checkpoint. No trick.',
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1,
    body: 0x5a6790, edge: 0xaebbe8,
    build: {
      height: 0.8, handles: { spread: 0.34, height: 0.6 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.4, 0.035], size: [0, 0.8, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.6, 0.085], size: [0, 0.06, 0.03], span: 0.26, colour: 'frame' },
        { at: [-0.34, 0.6, 0.105], size: [0.05, 0.13, 0.05], colour: 'frame' },
        { at: [0.34, 0.6, 0.105], size: [0.05, 0.13, 0.05], colour: 'frame' },
        { at: [-0.87, 0.4, 0.082], size: [0.045, 0.78, 0.025], colour: 'frame' },
        { at: [0.87, 0.4, 0.082], size: [0.045, 0.78, 0.025], colour: 'frame' },
        { at: [0, 0.03, 0.082], size: [0, 0.05, 0.025], span: 0.16, colour: 'frame' },
        // the face: the clear window at the top, and the white band across
        // the middle a riot shield wears — the portrait's, never seen in play
        { at: [0, 0.6, -0.005], size: [0, 0.28, 0.014], span: 0.34, colour: 0x7787b0 },
        { at: [0, 0.3, -0.006], size: [0, 0.07, 0.016], span: 0.3, colour: 0xe4e8ee },
      ],
    },
    voice: { catch: 'shieldCatch' },
    fx: { catch: 'ring' },
    // FOUND AT THE FIRST SHELTER (2026-09-24): a bearer with no shield is
    // handed the checkpoint's at the first shelter they reach, which is
    // the Street's second board — so night one is played bare-handed up
    // to it and never past it. Bought back like any lost shield after
    find: true,
  },
  // THE ROAD-WORKS BARRIER: two planks in hazard stripes on the cordon's
  // own posts, and its pips are the amber lamps along its top — the same
  // lamps that lie knocked over at the barricade's gaps. The blocker:
  // kill-on-contact is the upgrade `Sim.blockAtPaddle` was written to
  // take; the trade is a narrower bar and a flatter angle, so you clear
  // the line by standing in the way and not by aiming. Shares a hue
  // family with the sodium lamps — the night test is the one to watch
  barrier: {
    name: 'The Barrier',
    hook: 'Hurts what leans on it.',
    line: 'A body leaning on it is hurt, and slides off slower. Narrower, with a flatter angle.',
    w: 1.9, h: 0.34, maxAngle: 54 * DEG, gain: 0.25, slide: 0.7, contact: 1.2, sticky: false, weight: 1.15,
    body: 0xe0a92c, edge: 0xffd97a,
    build: {
      height: 0.66, handles: { spread: 0.34, height: 0.5 }, rim: 'lamps', caps: true,
      parts: [
        { at: [0, 0.55, 0.035], size: [0, 0.22, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.2, 0.035], size: [0, 0.16, 0.07], span: 0.14, colour: 'body' },
        // the stripes, on the back for the camera and the front for the
        // portrait; the lower plank's on the back alone
        stripe(-0.6, 0.55, 0.077, 0.2), stripe(-0.3, 0.55, 0.077, 0.2), stripe(0, 0.55, 0.077, 0.2),
        stripe(0.3, 0.55, 0.077, 0.2), stripe(0.6, 0.55, 0.077, 0.2),
        stripe(-0.6, 0.55, -0.006, 0.2), stripe(-0.3, 0.55, -0.006, 0.2), stripe(0, 0.55, -0.006, 0.2),
        stripe(0.3, 0.55, -0.006, 0.2), stripe(0.6, 0.55, -0.006, 0.2),
        stripe(-0.45, 0.2, 0.077, 0.14), stripe(0, 0.2, 0.077, 0.14), stripe(0.45, 0.2, 0.077, 0.14),
        // the feet, back along the road
        { at: [-0.85, 0.03, 0.14], size: [0.08, 0.06, 0.28], colour: 'frame' },
        { at: [0.85, 0.03, 0.14], size: [0.08, 0.06, 0.28], colour: 'frame' },
      ],
      give: 0.8,
    },
    voice: { catch: 'catchPlank' },
    fx: { catch: 'dust' },
    // A FEAT'S LINE IS SHORT (2026-09-21): it is the note under a locked
    // tile, where "Put a hundred and fifty of them down" was cut at
    // "fifty…". Words to ten, numerals past it
    unlock: { stat: 'kills', n: 150, line: 'Put down 150' },
  },
  // THE GUARDRAIL: a length of W-beam off the carriageway's edge — two
  // lips proud of a valley, on two posts, and nothing under it — the
  // lowest object on the table, which is what narrow and steep look like.
  // Sharper angles and more speed on every catch: the skill being tested
  // is tracking a fast ball. Its edge is the one place teal survives on a
  // paddle, because on this row the edge IS the identity
  blade: {
    name: 'The Blade',
    hook: 'Narrow, steep and fast.',
    line: 'Narrow and steep, and the ball comes off it faster with every catch.',
    w: 1.6, h: 0.3, maxAngle: 72 * DEG, gain: 0.45, slide: 1.1, contact: 0, sticky: false, weight: 0.7,
    body: 0x4a525c, edge: 0x35e0c8,
    build: {
      height: 0.6, handles: { spread: 0.34, height: 0.36 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.53, 0.03], size: [0, 0.14, 0.06], span: 0.14, colour: 'body' },
        { at: [0, 0.36, 0.055], size: [0, 0.16, 0.035], span: 0.14, colour: 0x363c44 },
        { at: [0, 0.19, 0.03], size: [0, 0.14, 0.06], span: 0.14, colour: 'body' },
        { at: [-0.6, 0.3, 0.11], size: [0.08, 0.6, 0.08], colour: 'frame' },
        { at: [0.6, 0.3, 0.11], size: [0.08, 0.6, 0.08], colour: 'frame' },
        { at: [-0.6, 0.36, 0.085], size: [0.04, 0.04, 0.02], colour: 0x9aa0a8 },
        { at: [0.6, 0.36, 0.085], size: [0.04, 0.04, 0.02], colour: 0x9aa0a8 },
        // the reflectors along the top lip, the road's side
        { at: [-0.5, 0.53, -0.005], size: [0.08, 0.08, 0.014], colour: 0xffb040 },
        { at: [0, 0.53, -0.005], size: [0.08, 0.08, 0.014], colour: 0xe8ecf0 },
        { at: [0.5, 0.53, -0.005], size: [0.08, 0.08, 0.014], colour: 0xffb040 },
      ],
      give: 0.6,
    },
    voice: { catch: 'catchRail' },
    fx: { catch: 'sparks' },
    unlock: { stat: 'deepest', n: 5, line: 'Reach 03:00 in a night' },
  },
  // THE NET: a cargo net strung on a bar, top and bottom, and you can see
  // the road through it — the ball lands in it and STAYS, which is the
  // one object on the table whose look says its verb. Every catch holds
  // the ball and a tap serves it from where it sits. The cost is time: the
  // horde walks while you hold and an open pierce window keeps burning.
  // Re-serves at ARRIVAL speed plus the gain, not the launch speed — a
  // reset every catch would be a slower ball for ever, which is strength,
  // and this row is meant to be nerve and aim
  net: {
    name: 'The Net',
    hook: 'Holds every catch.',
    line: 'Every catch holds the ball. Tap to serve it from where it sits, while the horde keeps walking.',
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: true, weight: 0.8,
    body: 0xd8d2c4, edge: 0xe8dcc0,
    build: {
      height: 0.8, handles: { spread: 0.34, height: 0.6 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.76, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [0, 0.03, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [-0.8, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [-0.6, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [-0.4, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [-0.2, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.2, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.4, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.6, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0.8, 0.4, 0.04], size: [0.025, 0.7, 0.025], colour: 'body' },
        { at: [0, 0.22, 0.04], size: [0, 0.025, 0.025], span: 0.14, colour: 'body' },
        { at: [0, 0.4, 0.04], size: [0, 0.025, 0.025], span: 0.14, colour: 'body' },
        { at: [0, 0.58, 0.04], size: [0, 0.025, 0.025], span: 0.14, colour: 'body' },
      ],
      give: 1.5,
    },
    voice: { catch: 'catchNet', hold: 'holdNet' },
    fx: { catch: 'ring' },
    find: true,
  },
  // THE CRUISER'S DOOR — the dead patrol car on the pavement is the set's,
  // and this is its door, window frame and all, the glass long gone so the
  // road shows through the top of it; the pillars are the caps, and they
  // light while a charge is held. The one row with an ACTIVE, and the one
  // row scrap buys. A tap while the ball is up shoves the crowd back; the
  // charges come back on a clock, and while they are gone the bar is a
  // narrower, flatter Cordon. Patrol blue, cool against the lamps like
  // Blue Steel, and saturated where that is not; the rim went from the
  // Cordon's own pale blue to a deep strobe blue (2026-09-22)
  ram: {
    name: 'The Ram',
    hook: 'Shoves the crowd back.',
    line: 'Tap while the ball is up to shove the crowd back, two charges and slow to return. Narrower, and flatter.',
    w: 1.9, h: 0.36, maxAngle: 56 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1.3,
    body: 0x2b58a8, edge: 0x3d7dff,
    build: {
      height: 1.0, handles: { spread: 0.34, height: 0.45 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.3, 0.035], size: [0, 0.6, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.975, 0.035], size: [0, 0.05, 0.05], span: 0.14, colour: 'body' },
        // the door card and the inner handle, the camera's side
        { at: [0, 0.22, 0.085], size: [0, 0.2, 0.03], span: 0.4, colour: 0x1a2438 },
        { at: [0.4, 0.42, 0.095], size: [0.16, 0.045, 0.05], colour: 0xc8ccd4 },
        // the outside: the livery band, the handle, the rubbing strip
        { at: [0, 0.45, -0.005], size: [0, 0.09, 0.016], span: 0.2, colour: 0xe4e8ee },
        { at: [0.55, 0.42, -0.006], size: [0.16, 0.035, 0.02], colour: 0xc8ccd4 },
        { at: [0, 0.16, -0.005], size: [0, 0.035, 0.016], span: 0.3, colour: 'frame' },
      ],
      give: 0.8,
    },
    voice: { catch: 'catchDoor' },
    fx: { catch: 'sparks' },
    active: { charges: 2, recharge: 12, radius: 2.4, force: 4.5, stagger: 0.5 },
    cost: 500,
  },
  // THE GATE: a shop's folding security grille — thirteen galvanised bars
  // on three rails, and as the rally opens it the bars spread, which is
  // exactly what a concertina gate does (every x in a build rides the live
  // width, so the picture unfolds for free). Half the Cordon's width with
  // no catches, wider than it at eight in a row, shut again by a lost
  // ball. The skill being tested is consistency, and the cost is the
  // opening: every rally starts narrow
  gate: {
    name: 'The Gate',
    hook: 'Unfolds with the rally.',
    line: 'A folding gate. Narrow to start, it opens wider with every clean catch, and a lost ball folds it shut.',
    w: 2.6, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1.1,
    body: 0x8a949c, edge: 0xb4ffc0,
    unfold: { from: 0.5, at: 8, rate: 2.5 },
    build: {
      height: 0.86, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.815, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [0, 0.035, 0.04], size: [0, 0.05, 0.05], span: 0.14, colour: 'frame' },
        { at: [0, 0.42, 0.05], size: [0, 0.035, 0.03], span: 0.14, colour: 'frame' },
        { at: [-1.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-1.0, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.8, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.6, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.4, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [-0.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.4, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.6, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [0.8, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [1.0, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
        { at: [1.2, 0.42, 0.04], size: [0.045, 0.74, 0.045], colour: 'body' },
      ],
      give: 1.2,
    },
    voice: { catch: 'catchGate' },
    fx: { catch: 'sparks' },
    unlock: { stat: 'perfect', n: 5, line: '5 boards with none through' },
  },
  // THE FRAME: a front-room sash in green paint, the glass gone from the
  // middle pane so the road shows through it — and the ball goes through
  // it too. Wider than the Cordon by the width of the gap; the two panes
  // either side are the shield, and a catch in the middle is a ball
  // straight through. The skill is aiming from the ends.
  //
  // MEASURED (2026-09-22): 43 lives and 239 through against the Cordon's 35
  // and 180, and no number moves it — a wider angle is worse (72°: 52 and
  // 266, because the DEAD CONE scales with the angle), a narrower one too
  // (50°: 47 and 244), a smaller gap no better (0.5: 45 and 253), and a
  // contact price paid back barely registers (0.9/s: 42 and 231). The cost
  // is structural: no catch can be nearer the centre than the gap plus the
  // ball, so no return is steeper than 24° and a body walking straight at
  // you cannot be shot until it is at the bar. What pays for it is the
  // WIDTH, 2.6 for the ball and for the crowd — and the reference never
  // misses a ball, so the instrument cannot feel it, exactly as it cannot
  // feel the Blade's narrowness (which measures EASIER, 29 and 155, for the
  // same reason in reverse). Read the two as mirror images of the Cordon;
  // the gate for the row is a person playing it. At a pane's width (0.85,
  // the second pass, asked for so the opening could be SEEN) the same
  // reference reads 57 and 299: the cone is 30° now, and the row is the
  // hardest on the table for a player who cannot lead a ball round it
  frame: {
    name: 'The Frame',
    hook: 'Open in the middle.',
    line: 'A window frame with the glass gone from the middle. Wide, and a ball into the centre pane goes straight through.',
    w: 2.6, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1,
    body: 0x4a6b52, edge: 0xc9a0ff,
    // THE GAP IS A PANE WIDE (2026-09-22, the second pass): at 0.6 the whole
    // opening sat behind the bearer, who covers the middle of every shield
    // from this camera. 0.85 is a window pane, its mullions stand at its
    // edges either side of him, and the top and bottom rails run across it
    // — so he carries it by the rails from the middle, as he would, and the
    // opening shows past his shoulders. The glass that was in it lies on
    // the sill
    hole: 0.85,
    build: {
      height: 0.86, handles: { spread: 0.5, height: 0.45 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.82, 0.035], size: [0, 0.07, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.04, 0.035], size: [0, 0.07, 0.07], span: 0.14, colour: 'body' },
        { at: [-0.455, 0.43, 0.035], size: [0.06, 0.78, 0.07], colour: 'body' },
        { at: [0.455, 0.43, 0.035], size: [0.06, 0.78, 0.07], colour: 'body' },
        { at: [-0.86, 0.43, 0.035], size: [0.74, 0.035, 0.05], colour: 'body' },
        { at: [0.86, 0.43, 0.035], size: [0.74, 0.035, 0.05], colour: 'body' },
        { at: [-0.86, 0.43, 0.03], size: [0.74, 0.71, 0.012], colour: 0x9fc4d8 },
        { at: [0.86, 0.43, 0.03], size: [0.74, 0.71, 0.012], colour: 0x9fc4d8 },
        { at: [0, 0.09, -0.008], size: [0, 0.05, 0.024], span: 0.06, colour: 'body' },
        // the broken pane, on the sill
        { at: [-0.2, 0.11, 0.03], size: [0.09, 0.06, 0.012], colour: 0x9fc4d8, rot: [0, 0, 0.4] },
        { at: [0.05, 0.1, 0.03], size: [0.07, 0.05, 0.012], colour: 0x9fc4d8, rot: [0, 0, -0.6] },
        { at: [0.28, 0.11, 0.03], size: [0.1, 0.07, 0.012], colour: 0x9fc4d8, rot: [0, 0, 0.9] },
      ],
    },
    voice: { catch: 'catchFrame' },
    fx: { catch: 'splinters' },
    cost: 1000,
  },
  // THE BEACON: a bus shelter's advertising panel with its light still on
  // — a tube along the top under the pips, a poster on the face, the
  // timetable on the back — and the one shield that throws light of its
  // own onto the road and the bodies near it (`glow`). The horde is drawn
  // to it: every body's drift pulls toward the shield, so the crowd clumps
  // for the ball and presses your line. The Cordon's numbers otherwise;
  // the cost is the verb's own
  beacon: {
    name: 'The Beacon',
    hook: 'Draws the horde.',
    line: 'A shelter panel, still lit. The horde comes to the light: it clumps for the ball, and it presses your line.',
    // MEASURED: the lure alone came out EASIER than the Cordon (28 lives
    // and 162 through), because a crowd that walks straight at the bar is
    // a crowd the ball meets head-on; the price is a smooth panel a body
    // gets round in half the time (slide 1.8), for 36 and 188
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.8, contact: 0, sticky: false, weight: 0.9,
    // the panel is grey-blue, not white: a near-white panel lit by its own
    // light out-shouted the ball at night (0.98 against 0.96, measured by
    // the shots' ball test), and the glow on things came down with it
    body: 0xa9bccb, edge: 0xe8f4ff,
    lure: 0.5,
    glow: { reach: 3.5, height: 0.9, gain: 0.3, pool: 2.4, poolGain: 0.35 },
    build: {
      height: 0.9, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: true,
      parts: [
        { at: [0, 0.47, 0.035], size: [0, 0.86, 0.05], span: 0.14, colour: 'body' },
        { at: [0, 0.03, 0.035], size: [0, 0.05, 0.06], span: 0.14, colour: 'frame' },
        // the tube, lit, under the rim
        { at: [0, 0.82, 0.055], size: [0, 0.04, 0.04], span: 0.3, colour: 'edge', lit: true },
        // the poster on the face, and the timetable on the back
        { at: [0, 0.45, -0.006], size: [0, 0.62, 0.014], span: 0.34, colour: 0x2f5a8a },
        { at: [0, 0.6, -0.008], size: [0, 0.12, 0.012], span: 0.5, colour: 0xf0f4f6 },
        { at: [0.5, 0.3, -0.008], size: [0.4, 0.2, 0.012], colour: 0xff9a3c },
        { at: [-0.55, 0.55, 0.07], size: [0.42, 0.3, 0.012], colour: 0xf4f6f8 },
        { at: [-0.55, 0.62, 0.078], size: [0.34, 0.03, 0.006], colour: 0x2f5a8a },
      ],
    },
    voice: { catch: 'catchPanel' },
    fx: { catch: 'ring' },
    find: true,
  },
  // THE DOOR: a front door off its hinges — four panels, a letterbox and a
  // knocker on the face, the handle and the hinges on the back, the
  // fanlight over it lit from the hall (the pips). A catch on the move
  // bends the return the way you were moving: the skill is the flick, and
  // the price is a flatter catch standing still
  door: {
    name: 'The Door',
    hook: 'Bends with the swing.',
    line: 'Somebody’s front door. A catch on the move sends the ball the way you were moving; standing still, it is flatter than the Cordon.',
    // THE HEAVIEST ROW, and measured down from 1.4 (47 lives and 238
    // through — a bar still moving at the catch bends the ball, so a heavy
    // door's lag and its english compound on a reference that never
    // arrives early) to 1.3, for 42 and 210
    w: 2.2, h: 0.34, maxAngle: 50 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false, weight: 1.3,
    body: 0x8a5a2b, edge: 0xffb070,
    english: { per: 0.9 * DEG, max: 24 * DEG },
    build: {
      // …AND IT SWINGS: on its hinges, the free edge trailing the move, so
      // the english is drawn as well as felt
      height: 1.0, handles: { spread: 0.34, height: 0.5 }, rim: 'strip', caps: true,
      swing: { hinge: -0.93, max: 5 * DEG },
      parts: [
        { at: [0, 0.47, 0.035], size: [0, 0.94, 0.07], span: 0.14, colour: 'body' },
        { at: [0, 0.965, 0.035], size: [0, 0.05, 0.06], span: 0.14, colour: 'body' },
        { at: [-0.42, 0.7, -0.005], size: [0.6, 0.26, 0.014], colour: 0x6e4520 },
        { at: [0.42, 0.7, -0.005], size: [0.6, 0.26, 0.014], colour: 0x6e4520 },
        { at: [-0.42, 0.28, -0.005], size: [0.6, 0.38, 0.014], colour: 0x6e4520 },
        { at: [0.42, 0.28, -0.005], size: [0.6, 0.38, 0.014], colour: 0x6e4520 },
        { at: [0, 0.5, -0.008], size: [0.3, 0.06, 0.02], colour: 0xd4a84a },
        { at: [0, 0.8, -0.008], size: [0.1, 0.12, 0.016], colour: 0xd4a84a },
        { at: [0.62, 0.5, 0.095], size: [0.05, 0.14, 0.06], colour: 0xd4a84a },
        { at: [-0.93, 0.25, 0.08], size: [0.04, 0.12, 0.03], colour: 'frame' },
        { at: [-0.93, 0.72, 0.08], size: [0.04, 0.12, 0.03], colour: 'frame' },
      ],
    },
    voice: { catch: 'catchOak' },
    fx: { catch: 'splinters' },
    unlock: { stat: 'hits', n: 500, line: 'Land 500 hits' },
  },
  // THE MATTRESS: a striped mattress, and the one object with no frame at
  // all (no caps). The ball tops out slower on it — a rally still climbs,
  // and never gets frantic — and bodies sink into it and slide off slow.
  // Wider and thicker than the Cordon. The skill is patience: a slower
  // ball is easier to catch and slower to kill with, and the horde walks
  // at the same pace
  mattress: {
    name: 'The Mattress',
    hook: 'Never gets frantic.',
    line: 'A mattress: the ball never comes off it at full pace, and bodies sink into it. Wide, and slower to kill with.',
    w: 2.4, h: 0.44, maxAngle: 62 * DEG, gain: 0.25, slide: 0.6, contact: 0, sticky: false, weight: 1.3,
    body: 0x8fa3c2, edge: 0xff9ad2,
    ceiling: 0.8,
    build: {
      height: 0.7, handles: { spread: 0.34, height: 0.4 }, rim: 'strip', caps: false,
      parts: [
        { at: [0, 0.35, 0.09], size: [0, 0.66, 0.18], span: 0, colour: 'body' },
        { at: [0, 0.68, 0.09], size: [0, 0.04, 0.19], span: 0, colour: 0x5f6f8a },
        { at: [0, 0.02, 0.09], size: [0, 0.04, 0.19], span: 0, colour: 0x5f6f8a },
        // the ticking, back and front
        { at: [-0.9, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.6, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.3, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.3, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.6, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.9, 0.35, 0.185], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.9, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.6, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [-0.3, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.3, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.6, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        { at: [0.9, 0.35, -0.005], size: [0.06, 0.6, 0.012], colour: 0xe8ecf0 },
        // the tufting, between the stripes on the back
        { at: [-0.75, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [-0.25, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.25, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.75, 0.2, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [-0.75, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [-0.25, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.25, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
        { at: [0.75, 0.5, 0.185], size: [0.035, 0.035, 0.014], colour: 0x5f6f8a },
      ],
      give: 1.8,
    },
    voice: { catch: 'catchMattress' },
    fx: { catch: 'dust' },
    unlock: { stat: 'nights', n: 8, line: 'Walk 8 nights' },
  },
  // HANDS (2026-09-24): no shield at all. The bearer catches the ball on a
  // catch half the Cordon's, light and precise, and nothing stands
  // between the horde and his lives — NO PIPS — which is what makes the
  // Cordon at the first shelter a relief and a shield lost to the fallen a
  // loss. The floor of the table, never a trade: every player starts here
  // and comes back here. Open from the start, unbuyable, never lost. The
  // build is EMPTY — the rig draws the bearer bare, arms out to the ball
  // (`render/paddle.ts`) — and a catch is a slap of skin
  hands: {
    name: 'Bare hands',
    hook: 'Nothing but your hands.',
    line: 'No shield. A catch is two hands on the ball, held and thrown again, and every body through is a life.',
    // 1.1 MEASURED (2026-09-24, `scripts/levels.ts --paddle hands --human`):
    // at 0.9 the reference that can miss lost two of its three lives on the
    // Street's first board, before any shelter; at 1.1 — half the Cordon —
    // it clears the two boards a new player plays bare-handed with nothing
    // lost, and every board after still costs it what a shield would not.
    // STICKY (the same day, the user's call: "catching the ball similar to
    // how the net does"): a pair of hands HOLDS what it catches and throws
    // it again on a tap, the Net's rule — the catch costs time, not pace,
    // and a throw is aimed. Re-measured with the hold on the same walk:
    // 1.1 still clears the two bare boards with nothing lost (13 over the
    // night, against 19 at 1.0 and 11 at 0.9 — the reference taps a held
    // ball at once, so the hold is a thumb's gain the instrument cannot
    // feel, and the width stays where the thumb was measured)
    w: 1.1, h: 0.34, maxAngle: 58 * DEG, gain: 0.2, slide: 1.6, contact: 0, sticky: true, weight: 0.8,
    pips: 0,
    body: 0xd9b58f, edge: 0xf2d9bd,
    build: { height: 0.5, handles: { spread: 0.2, height: 0.5 }, rim: 'strip', caps: false, parts: [] },
    voice: { catch: 'catchHands', hold: 'holdHands' },
    fx: { catch: 'dust' },
  },
};
