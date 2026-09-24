/**
 * THE MARKS (2026-09-24) — a row's own upgrades, the roguelike's RPG layer.
 *
 * Every ball and every shield has two marks past the row as written —
 * Cordon II, Ember III on its page — and each one DEEPENS WHAT THE ROW IS
 * FOR rather than adding a flat number: the Frost's chill lasts longer, the
 * Arc jumps one more body, the Ram carries another charge. A mark is a
 * permanent share of the run's bag (`RunMods`, the same dials a night's
 * perks turn for one night), folded in for every board played on that row
 * and on no other (`Run.mods`); the sim reads the bag at a board's opening
 * and never learns a mark exists.
 *
 * A MARK IS EARNED BY USE AND PAID IN SCRAP: it is bought only once the row
 * has cleared `boards` boards (the record per row, `ProfileStats.balls` and
 * `.paddles`), so scrap alone never marks a ball nobody throws, and a row
 * you play is the row that grows. This is strength — scrap buys progression
 * in the story, never on a ranked board (docs/brief.md, *The roguelike*);
 * the Lodge's kit carries no marks. Every mark is measured on the reference
 * that can miss (`npm run counters -- --marks`) and held to a ceiling:
 * a row at its last mark stays under a third stronger than the row as
 * written. Hands have no marks: they are no row.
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

/** every row's marks, in order — the first is mark II, the second mark III */
export const MARKS: Record<Exclude<BallKind | PaddleKind, 'hands'>, [MarkDef, MarkDef]> = {
  // ── balls ────────────────────────────────────────────────────────────
  standard: [
    { name: 'Steady', line: 'A fifth more kills leave something behind.', mods: { drops: 1.2 }, cost: 250, boards: 6 },
    { name: 'Old faithful', line: 'Every hit shoves a little harder.', mods: { knock: 1.2 }, cost: 600, boards: 15 },
  ],
  ember: [
    { name: 'Banked', line: 'Every hit shoves harder.', mods: { knock: 1.25 }, cost: 250, boards: 6 },
    { name: 'White heat', line: 'Half again as many of its kills leave something behind.', mods: { drops: 1.5 }, cost: 600, boards: 15 },
  ],
  frost: [
    { name: 'Deep', line: 'What it hits stays slow a third longer.', mods: { chill: 1.3 }, cost: 250, boards: 6 },
    { name: 'Permafrost', line: 'What it hits stays slow well over half again as long.', mods: { chill: 1.6 }, cost: 600, boards: 15 },
  ],
  bowling: [
    { name: 'Loaded', line: 'Every hit shoves them a third harder.', mods: { knock: 1.3 }, cost: 250, boards: 6 },
    { name: 'Sixteen pound', line: 'Every hit shoves them far harder.', mods: { knock: 1.6 }, cost: 600, boards: 15 },
  ],
  lantern: [
    { name: 'Trimmed', line: 'A fifth more of its kills leave something behind.', mods: { drops: 1.2 }, cost: 250, boards: 6 },
    { name: 'Full wick', line: 'Half again as many of its kills leave something behind.', mods: { drops: 1.5 }, cost: 600, boards: 15 },
  ],
  wildfire: [
    { name: 'Tinder', line: 'Its fire burns a quarter longer and catches further.', mods: { burn: 1.25 }, cost: 250, boards: 6 },
    { name: 'Inferno', line: 'Its fire burns half again as long and catches further still.', mods: { burn: 1.5 }, cost: 600, boards: 15 },
  ],
  arc: [
    { name: 'Live', line: 'The charge jumps one more body.', mods: { arc: 1 }, cost: 250, boards: 6 },
    { name: 'Grounded', line: 'The charge jumps two more bodies.', mods: { arc: 2 }, cost: 600, boards: 15 },
  ],
  void: [
    { name: 'Deeper', line: 'It pulls them in a fifth harder.', mods: { pull: 1.2 }, cost: 250, boards: 6 },
    { name: 'Event horizon', line: 'It pulls them in half again as hard.', mods: { pull: 1.5 }, cost: 600, boards: 15 },
  ],
  comet: [
    { name: 'Long tail', line: 'Its charge builds half again as high.', mods: { charge: 1.5 }, cost: 250, boards: 6 },
    { name: 'Periapsis', line: 'Its charge builds twice as high.', mods: { charge: 2 }, cost: 600, boards: 15 },
  ],
  rift: [
    { name: 'Wider', line: 'Every hit shoves a fifth harder.', mods: { knock: 1.2 }, cost: 250, boards: 6 },
    { name: 'Torn', line: 'A third more of its kills leave something behind.', mods: { drops: 1.3 }, cost: 600, boards: 15 },
  ],
  // ── shields ──────────────────────────────────────────────────────────
  cordon: [
    { name: 'Braced', line: 'A little wider.', mods: { paddle: 1.08 }, cost: 250, boards: 6 },
    { name: 'Reinforced', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  barrier: [
    { name: 'Spiked', line: 'Hurts what leans on it half again as fast.', mods: { contact: 1.5 }, cost: 250, boards: 6 },
    { name: 'Live rail', line: 'Hurts what leans on it twice as fast.', mods: { contact: 2 }, cost: 600, boards: 15 },
  ],
  blade: [
    { name: 'Honed', line: 'A fifth faster off the rail on every catch.', mods: { paddleGain: 1.2 }, cost: 250, boards: 6 },
    { name: 'Long rail', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 600, boards: 15 },
  ],
  net: [
    { name: 'Spread', line: 'A little wider.', mods: { paddle: 1.08 }, cost: 250, boards: 6 },
    { name: 'Double mesh', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  ram: [
    { name: 'Charged', line: 'One more shove.', mods: { charges: 1 }, cost: 250, boards: 6 },
    { name: 'Battering', line: 'Two more shoves.', mods: { charges: 2 }, cost: 600, boards: 15 },
  ],
  gate: [
    { name: 'Oiled', line: 'A little wider when it is open.', mods: { paddle: 1.08 }, cost: 250, boards: 6 },
    { name: 'Barred', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  frame: [
    { name: 'Wide sash', line: 'A tenth wider, opening and all.', mods: { paddle: 1.1 }, cost: 250, boards: 6 },
    { name: 'Double glazed', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  beacon: [
    { name: 'Bright', line: 'A little wider.', mods: { paddle: 1.08 }, cost: 250, boards: 6 },
    { name: 'Floodlit', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 600, boards: 15 },
  ],
  door: [
    { name: 'On the latch', line: 'Every hit shoves a fifth harder.', mods: { knock: 1.2 }, cost: 250, boards: 6 },
    { name: 'Double door', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 600, boards: 15 },
  ],
  mattress: [
    { name: 'Sprung', line: 'A fourth pip, and it refills with the rest.', mods: { shield: 4 }, cost: 250, boards: 6 },
    { name: 'King size', line: 'A tenth wider.', mods: { paddle: 1.1 }, cost: 600, boards: 15 },
  ],
};

/** a row's marks, or none for one that has none (hands) */
export const marksOf = (row: string): readonly MarkDef[] => (MARKS as Record<string, readonly MarkDef[]>)[row] ?? [];
