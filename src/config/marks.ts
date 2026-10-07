/**
 * The marks: two upgrades past every ball and shield row as written, each a
 * permanent share of the run's mods (`RunMods`) folded in for boards played
 * on that row alone (`Run.mods`). A mark deepens what the row is for, never a
 * flat stat, and is bought only after `boards` clears on the row; the
 * Lodge's kit carries none, since a mark is strength. `knock`
 * registered on no ball, so no mark turns it. Every dial is held under the
 * measured ceiling by `test/marks.test.ts` — see docs/measurements/marks.md.
 */
import type { BallKind } from './balls.ts';
import type { PaddleKind } from './paddles.ts';
import type { RunMods } from './perks.ts';

export interface MarkDef {
  /** the mark's own name, after the row's — "Cordon II · Braced" */
  name: string;
  /** what it does, in the player's words, one sentence */
  line: string;
  /** what it adds to the bag, on boards played on this row */
  mods: Partial<RunMods>;
  /** its price */
  cost: number;
  /** boards CLEARED on the row before it may be bought */
  boards: number;
}

/** every row's marks, in order — the first is mark II, the second mark III,
 *  and mark III is BOTH folded (a dial multiplies, a hop or a charge adds) */
export const MARKS: Record<Exclude<BallKind | PaddleKind, 'hands'>, [MarkDef, MarkDef]> = {
  // ── balls ────────────────────────────────────────────────────────────
  standard: [
    { name: 'Steady', line: 'Half again as many of its kills leave something behind.', mods: { drops: 1.5 }, cost: 250, boards: 6 },
    { name: 'Old faithful', line: 'A third more of its kills leave something behind, on top of that.', mods: { drops: 1.3 }, cost: 600, boards: 15 },
  ],
  ember: [
    { name: 'Banked', line: 'Twice as many of its kills leave something behind.', mods: { drops: 2 }, cost: 250, boards: 6 },
    { name: 'White heat', line: 'Half again as many more of its kills leave something behind.', mods: { drops: 1.6 }, cost: 600, boards: 15 },
  ],
  frost: [
    { name: 'Deep', line: 'What it hits stays slow well over a third longer.', mods: { chill: 1.4 }, cost: 250, boards: 6 },
    { name: 'Permafrost', line: 'What it hits stays slow a third longer again.', mods: { chill: 1.3 }, cost: 600, boards: 15 },
  ],
  bowling: [
    { name: 'Loaded', line: 'Everything it hits takes twice the blow.', mods: { vs: 2 }, cost: 250, boards: 6 },
    { name: 'Sixteen pound', line: 'Every blow lands half again as hard on top of that.', mods: { vs: 1.5 }, cost: 600, boards: 15 },
  ],
  lantern: [
    { name: 'Trimmed', line: 'Well over half again as many of its kills leave something behind.', mods: { drops: 1.6 }, cost: 250, boards: 6 },
    { name: 'Full wick', line: 'Half again as many more of its kills leave something behind.', mods: { drops: 1.5 }, cost: 600, boards: 15 },
  ],
  wildfire: [
    { name: 'Tinder', line: 'Its fire burns a third longer and catches a third further.', mods: { burn: 1.35 }, cost: 250, boards: 6 },
    { name: 'Inferno', line: 'Its fire burns a third longer and further again.', mods: { burn: 1.3 }, cost: 600, boards: 15 },
  ],
  arc: [
    { name: 'Live', line: 'The charge jumps three more bodies.', mods: { arc: 3 }, cost: 250, boards: 6 },
    { name: 'Grounded', line: 'A third more of its kills leave something behind.', mods: { drops: 1.4 }, cost: 600, boards: 15 },
  ],
  void: [
    { name: 'Deeper', line: 'It pulls them in well over a third harder.', mods: { pull: 1.4 }, cost: 250, boards: 6 },
    { name: 'Event horizon', line: 'It pulls them in a third harder again.', mods: { pull: 1.3 }, cost: 600, boards: 15 },
  ],
  comet: [
    { name: 'Long tail', line: 'Half again as many of its kills leave something behind.', mods: { drops: 1.5 }, cost: 250, boards: 6 },
    { name: 'Periapsis', line: 'Its charge builds three times as high.', mods: { charge: 3 }, cost: 600, boards: 15 },
  ],
  rift: [
    { name: 'Wider', line: 'A third more of its kills leave something behind.', mods: { drops: 1.4 }, cost: 250, boards: 6 },
    { name: 'Torn', line: 'A third more of its kills leave something behind, on top of that.', mods: { drops: 1.4 }, cost: 600, boards: 15 },
  ],
  // ── shields ──────────────────────────────────────────────────────────
  cordon: [
    { name: 'Braced', line: 'A little wider.', mods: { paddle: 1.08 }, cost: 250, boards: 6 },
    { name: 'Reinforced', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  barrier: [
    { name: 'Spiked', line: 'Hurts what leans on it three times as fast.', mods: { contact: 3 }, cost: 250, boards: 6 },
    { name: 'Live rail', line: 'Hurts what leans on it twice as fast again.', mods: { contact: 2 }, cost: 600, boards: 15 },
  ],
  blade: [
    { name: 'Honed', line: 'A fifth more steer off the rail on every catch.', mods: { paddleGain: 1.2 }, cost: 250, boards: 6 },
    { name: 'Long rail', line: 'A tenth longer.', mods: { paddle: 1.1 }, cost: 600, boards: 15 },
  ],
  net: [
    { name: 'Spread', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 250, boards: 6 },
    { name: 'Double mesh', line: 'A fourth pip, and a tenth wider again.', mods: { shield: 4, paddle: 1.1 }, cost: 600, boards: 15 },
  ],
  ram: [
    { name: 'Charged', line: 'One more shove.', mods: { charges: 1 }, cost: 250, boards: 6 },
    { name: 'Battering', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 600, boards: 15 },
  ],
  gate: [
    { name: 'Oiled', line: 'A tenth wider when it is open.', mods: { paddle: 1.1 }, cost: 250, boards: 6 },
    { name: 'Barred', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  frame: [
    { name: 'Wide sash', line: 'A tenth wider, opening and all.', mods: { paddle: 1.1 }, cost: 250, boards: 6 },
    { name: 'Double glazed', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  beacon: [
    { name: 'Bright', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 250, boards: 6 },
    { name: 'Floodlit', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  door: [
    { name: 'On the latch', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 250, boards: 6 },
    { name: 'Double door', line: 'A tenth wider again.', mods: { paddle: 1.1 }, cost: 600, boards: 15 },
  ],
  mattress: [
    { name: 'Sprung', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 250, boards: 6 },
    { name: 'King size', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 600, boards: 15 },
  ],
};

/** a row's marks, or none for one that has none (hands) */
export const marksOf = (row: string): readonly MarkDef[] => (MARKS as Record<string, readonly MarkDef[]>)[row] ?? [];
