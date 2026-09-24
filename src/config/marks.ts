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
 * in the story, never on a ranked board (docs/decisions/2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md);
 * the Lodge's kit carries no marks. Hands have no marks: they are no row.
 *
 * MEASURED (`npm run counters -- --marks --seeds 6`: every row at every mark
 * against ITSELF as written, on the same 342 boards, on the reference that
 * can miss; `test/marks.test.ts` holds every dial to the largest the
 * instrument saw under the ceiling). THE CEILING is every row's — a row at
 * its last mark stays under a third stronger — and every ladder here is
 * under it. THE FLOOR IS A BALL'S: mark III is felt, beyond two standard
 * errors and at least 8 % cheaper, and every ball's verb registered when
 * it was the verb that was turned — the Standard −9/−18 %, the Ember
 * −6/−12, the Frost −12/−14, the Bowling −13/−13, the Lantern −10/−12, the
 * Wildfire −22/−20, the Arc −12/−11, the Void −13/−24, the Comet −14/−12,
 * the Rift −10/−13 (mark II / mark III). What did NOT register, and is not
 * a mark: knock on any ball (the Bowling at ×2.1 read 0 %; the Ember at
 * ×2 −8 %; the Mattress at ×1.2 +8 %), and the Ember's `vs` (a brute is
 * already down in one). A SHIELD'S MARKS ARE THE THUMB'S: the reference
 * cannot feel width (CLAUDE.md has said so since the Blade) — ×1.32 read
 * −9 % on the Blade and −12 % on the Door — and rarely spends a pip (a
 * fourth and fifth on the Frame, −3 %); the Ram's charges (four more, −2 %)
 * and the Blade's gain (×1.5, 0 %) it never runs out of. So a shield's
 * ladder is a tenth of width and a pip, held to the ceiling and to costing
 * nothing, and what it is worth is a player's to feel — except the Cordon
 * (−10/−11 %) and the Barrier (−9/−14 %), which registered.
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
    { name: 'Live', line: 'The charge jumps one more body.', mods: { arc: 1 }, cost: 250, boards: 6 },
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
