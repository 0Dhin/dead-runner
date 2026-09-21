import type { Earned } from './earned.ts';
import { DEG } from './units.ts';

/** Paddle variants — `paddles`, a row each. The Cordon is the one every night
 *  is tuned against; the rest are sidegrades (see `PaddleDef`). */
export type PaddleKind = 'cordon' | 'barrier' | 'blade' | 'net' | 'ram';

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

/** WHAT EVERY PADDLE SHARES — where it sits and how fast it moves. Its
 *  size, its rebound rule and its look are the ROW's (`paddles`). */
export const PADDLE = {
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
};

/** THE PADDLES, one row each (`PaddleDef`). The Cordon is the paddle the
 *  game shipped with, number for number, so a night on it replays as it
 *  always did; the other three are the Figma's colour treatments that
 *  passed its night, morning and ball tests, each carrying one trade. */
export const PADDLES: Record<PaddleKind, PaddleDef> = {
  cordon: {
    name: 'The Cordon',
    hook: 'Wide and even.',
    line: 'What was left of the checkpoint. No trick.',
    w: 2.2, h: 0.34, maxAngle: 62 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false,
    body: 0x5a6790, edge: 0xaebbe8,
  },
  // the blocker. Kill-on-contact is the upgrade `Sim.blockAtPaddle` was
  // written to take; the trade is a narrower bar and a flatter angle, so
  // you clear the line by standing in the way and not by aiming. Shares a
  // hue family with the sodium lamps — the night test is the one to watch
  barrier: {
    name: 'The Barrier',
    hook: 'Hurts what leans on it.',
    line: 'A body leaning on it is hurt, and slides off slower. Narrower, with a flatter angle.',
    w: 1.9, h: 0.34, maxAngle: 54 * DEG, gain: 0.25, slide: 0.7, contact: 1.2, sticky: false,
    body: 0xe0a92c, edge: 0xffd97a,
    // A FEAT'S LINE IS SHORT (2026-09-21): it is the note under a locked
    // tile, where "Put a hundred and fifty of them down" was cut at
    // "fifty…". Words to ten, numerals past it
    unlock: { stat: 'kills', n: 150, line: 'Put down 150' },
  },
  // narrow, steep, fast: sharper angles and more speed on every catch. The
  // skill being tested is tracking a fast ball. Its edge is the one place
  // teal survives on a paddle, because on this row the edge IS the identity
  blade: {
    name: 'The Blade',
    hook: 'Narrow, steep and fast.',
    line: 'Narrow and steep, and the ball comes off it faster with every catch.',
    w: 1.6, h: 0.3, maxAngle: 72 * DEG, gain: 0.45, slide: 1.1, contact: 0, sticky: false,
    body: 0x4a525c, edge: 0x35e0c8,
    unlock: { stat: 'deepest', n: 5, line: 'Reach 03:00 in a night' },
  },
  // every catch holds the ball and a tap serves it from where it sits. The
  // cost is time: the horde walks while you hold and an open pierce window
  // keeps burning. Re-serves at ARRIVAL speed plus the gain, not the launch
  // speed — a reset every catch would be a slower ball for ever, which is
  // strength, and this row is meant to be nerve and aim
  net: {
    name: 'The Net',
    hook: 'Holds every catch.',
    line: 'Every catch holds the ball. Tap to serve it from where it sits, while the horde keeps walking.',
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
    hook: 'Shoves the crowd back.',
    line: 'Tap while the ball is up to shove the crowd back, two charges and slow to return. Narrower, and flatter.',
    w: 1.9, h: 0.36, maxAngle: 56 * DEG, gain: 0.25, slide: 1.1, contact: 0, sticky: false,
    body: 0x2b58a8, edge: 0xa9c8ff,
    active: { charges: 2, recharge: 12, radius: 2.4, force: 4.5, stagger: 0.5 },
    cost: 240,
  },
};
