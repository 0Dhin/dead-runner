// WHAT A LEVEL IS, said the same way twice: W6's node preview on the map,
// and the level sheet a place's page opens off its itinerary (2026-09-20).
//
// A level is one node of a place's tree — a board at a depth, of a type, at
// an hour, on the safe or the hard road (docs/systems/night-and-board.md) — and the facts a
// player wants about one before walking it are the same on both screens:
// what it costs, what walks in, what stands in the lane, what it pays. Two
// screens writing those rows separately would be two screens that disagree
// about what a Nest is, so the rows are built here and each screen adds
// only what is its own: the map adds who holds it and the road not taken
// tonight; the page adds your record on it.
//
// Everything is read STRAIGHT OFF THE GENERATED BOARD (`boardFor`), so the
// horde a preview names is the horde you actually meet, never a description
// of one.

import { CONFIG } from '../../config.ts';
import { clamp } from '../../math.ts';
import { boardFor } from '../../meta/board.ts';
import type { NightNode } from '../../meta/night.ts';
import { el } from '../el.ts';
import { chip, mapNode, row, type Tone } from '../kit/index.ts';
import './level.css';

/** What a node pays: the one chip a row is allowed, and the line that says
 *  what the chip means. Showing what it pays is half of what makes a fork a
 *  decision — the other half is showing the road not taken. */
export const PAYS: Record<string, { text: string; tone: Tone; line: string } | null> = {
  none: null,
  perk: { text: 'Draft', tone: 'perk', line: 'A perk, drafted from three. It lasts until dawn.' },
  find: { text: 'Find', tone: 'tint', line: 'A find — or, with nothing left to find, balls for the pack — and a drop to carry on.' },
  // the chip says what it is worth, not what it is called
  shield: { text: `+${CONFIG.night.pay.shield} shield`, tone: 'state', line: `${CONFIG.night.pay.shield} shield pips back.` },
  trade: { text: 'Trader', tone: 'tint', line: 'A trader: balls, pips and a drop, for what the night has earned.' },
};

/** threat as five pips — a preview's only number, because a threat of 6.4
 *  means nothing to a player and four pips out of five does */
export function pips(threat: number): HTMLElement {
  const lit = clamp(Math.round(threat / 1.8), 1, 5);
  return el('div', { class: 'lv-pips', 'aria-label': `threat ${lit} of 5` },
    ...Array.from({ length: 5 }, (_, i) => el('i', i < lit ? 'on' : '')));
}

/** what walks in, as a line. Straight off the generated board, so it is the
 *  horde you are actually about to meet rather than a description of one. */
export function hordeLine(node: NightNode, seed: number): string {
  const counts = { walker: 0, runner: 0, brute: 0 };
  for (const w of boardFor(seed, node).waves) counts[w.type] += w.count;
  const parts: string[] = [];
  const say = (n: number, one: string): void => { if (n) parts.push(`${n} ${one}${n === 1 ? '' : 's'}`); };
  say(counts.walker, 'walker');
  say(counts.runner, 'runner');
  say(counts.brute, 'brute');
  return parts.join(' · ');
}

/** what stands in the board's lane, if anything — a broken cordon carries
 *  the danger tone, an obstacle stays plain */
export function hazardRow(node: NightNode, seed: number): HTMLElement | null {
  const enc = boardFor(seed, node);
  if (!enc.hazardLine) return null;
  return row({
    kind: 'plain',
    // "the lane", because this row is on the Park too
    title: 'The lane',
    subtitle: enc.hazardLine,
    // the cordon starts BOARDED and fails under hits, so the warning is
    // about weakness, not a hole that is already there — unless the gap is
    // OPEN from the first tick, which is a place's drop and says so
    chip: enc.gap ? chip(enc.gap.open ? 'Drop' : 'Weak', 'danger') : undefined,
  });
}

/** THE HARD ROAD'S ROW, said before anything else on it: a fork is only a
 *  decision if both halves are on screen, so the price and the pay are one
 *  row and they lead (docs/systems/night-and-board.md) */
export function hardRoadRow(): HTMLElement {
  const HR = CONFIG.night.hardRoad;
  return row({
    kind: 'plain',
    title: 'The hard road',
    subtitle: `Far more of them, for ${HR.score}× the score and ${HR.scrap} scrap on clearing it.`,
    chip: chip('Danger', 'danger'),
  });
}

/** a SPECIAL, in its own words — the light is about to change, and a player
 *  must never meet that as a surprise */
export function specialRow(node: NightNode): HTMLElement | null {
  if (!node.special) return null;
  const s = CONFIG.specials[node.special];
  return row({ kind: 'plain', title: s.name, subtitle: s.line, chip: chip('Special', 'perk') });
}

/** THE FACTS OF A LEVEL, in the order both screens say them: the hard road's
 *  price, the special, the threat, what walks in, what stands in the lane,
 *  what it pays. `bodyCount` is deliberately NOT a row: "15 bodies" beside
 *  "15 walkers" is the same fact twice, and a preview that repeats itself
 *  reads as having less to say than it does. */
export function levelRows(node: NightNode, seed: number): (HTMLElement | null)[] {
  const pay = PAYS[CONFIG.night.types[node.type].pays];
  return [
    node.hard ? hardRoadRow() : null,
    specialRow(node),
    row({ kind: 'value', title: 'Threat', detail: pips(node.threat) }),
    row({ kind: 'plain', title: 'What walks in', subtitle: hordeLine(node, seed) }),
    hazardRow(node, seed),
    row({ kind: 'plain', title: 'What it pays', subtitle: pay ? pay.line : 'Nothing but the road on.' }),
  ];
}

/** the chip a level's head wears: THE HARD ROAD'S OUTRANKS WHAT IT PAYS,
 *  and that is the point — the first thing a player reads about this road
 *  is that it is the dangerous one. What it pays is a row below. */
export function levelChip(node: NightNode): HTMLElement | null {
  const pay = PAYS[CONFIG.night.types[node.type].pays];
  return node.hard ? chip('Hard road', 'danger') : pay ? chip(pay.text, pay.tone) : null;
}

/** the head of a level's sheet: the node as the map draws it, its name, and
 *  where it is — one shape for both screens */
export function levelHead(node: NightNode, where: string): HTMLElement {
  return el('div', 'lv-head',
    mapNode(node.type, 'ahead'),
    el('div', 'lv-head__name',
      el('h2', { class: 't-title-2', text: CONFIG.night.types[node.type].label }),
      el('div', { class: 'lv-head__where t-footnote', text: where }),
    ),
    levelChip(node),
  );
}

/** the sheet's body: the head, its rows, and the foot, tinted a shade toward
 *  the danger when it is the hard road */
export function levelSheetBody(node: NightNode, ...parts: (Node | null)[]): HTMLElement {
  return el('div', `lv${node.hard ? ' lv--hard' : ''}`, ...parts);
}
