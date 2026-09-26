// What a level is, said the same way twice: W6's node preview on the map and
// the level sheet off a place's itinerary (docs/screens/board-preview.md), so
// the two never disagree about what a Nest is. Read straight off the
// generated board (`boardFor`): the horde named is the horde you meet.

import { CONFIG } from '../../config.ts';
import { clamp } from '../../math.ts';
import { boardFor } from '../../meta/board.ts';
import { paysFor, type NightNode } from '../../meta/night.ts';
import { el } from '../el.ts';
import { count } from '../format.ts';
import { chip, group, mapNode, row, type Tone } from '../kit/index.ts';
import type { SheetChrome } from '../shell.ts';
import './level.css';

/** what a node pays: the one chip a row is allowed, and the line saying what
 *  it means */
const PAYS: Record<string, { text: string; tone: Tone; line: string } | null> = {
  none: null,
  perk: { text: 'Draft', tone: 'perk', line: 'A perk, drafted from three. It lasts until dawn.' },
  find: { text: 'Find', tone: 'tint', line: 'A find — or, with nothing left to find, balls for the bag — and a drop to carry on.' },
  shield: { text: `+${CONFIG.night.pay.shield} shield`, tone: 'state', line: `${CONFIG.night.pay.shield} shield pips back.` },
  trade: { text: 'Trader', tone: 'tint', line: 'A trader: balls, pips and a drop, for what the night has earned.' },
};

/** threat as five pips, a preview's only number */
export function pips(threat: number): HTMLElement {
  const lit = clamp(Math.round(threat / 1.8), 1, 5);
  return el('div', { class: 'lv-pips', 'aria-label': `threat ${lit} of 5` },
    ...Array.from({ length: 5 }, (_, i) => el('i', i < lit ? 'on' : '')));
}

/** what walks in, as a line, off the generated board */
export function hordeLine(node: NightNode, seed: number): string {
  const counts = { walker: 0, runner: 0, brute: 0 };
  for (const w of boardFor(seed, node).waves) counts[w.type] += w.count;
  const parts: string[] = [];
  const say = (n: number, one: string): void => { if (n) parts.push(count(n, one)); };
  say(counts.walker, 'walker');
  say(counts.runner, 'runner');
  say(counts.brute, 'brute');
  return parts.join(' · ');
}

/** what stands in the board's lane: a broken cordon carries the danger tone */
function hazardRow(node: NightNode, seed: number): HTMLElement | null {
  const enc = boardFor(seed, node);
  if (!enc.hazardLine) return null;
  return row({
    kind: 'plain',
    title: 'The lane',
    subtitle: enc.hazardLine,
    // the cordon starts boarded and fails under hits, so "Weak" — unless it is
    // open from the first tick, a place's drop
    chip: enc.gap ? chip(enc.gap.open ? 'Drop' : 'Weak', 'danger') : undefined,
  });
}

/** the hard road's row leads: the price and the pay together */
function hardRoadRow(): HTMLElement {
  const HR = CONFIG.night.hardRoad;
  // the sheet's head already wears the Hard road chip
  return row({
    kind: 'plain',
    title: 'The hard road',
    subtitle: `Far more of them, for ${HR.score}× the score and ${HR.scrap} scrap on clearing it.`,
  });
}

/** a special in its own words: the light is about to change */
function specialRow(node: NightNode): HTMLElement | null {
  if (!node.special) return null;
  const s = CONFIG.specials[node.special];
  return row({ kind: 'plain', title: s.name, subtitle: s.line, chip: chip('Special', 'perk') });
}

/** The facts of a level, in the order both screens say them. `bodyCount` is
 *  not a row: "15 bodies" beside "15 walkers" is one fact twice. */
export function levelRows(node: NightNode, seed: number, bare = false): (HTMLElement | null)[] {
  const pay = paysOf(node, bare);
  return [
    node.hard ? hardRoadRow() : null,
    specialRow(node),
    row({ kind: 'value', title: 'Threat', detail: pips(node.threat) }),
    row({ kind: 'plain', title: 'What walks in', subtitle: hordeLine(node, seed) }),
    hazardRow(node, seed),
    row({ kind: 'plain', title: 'What it pays', subtitle: pay ? pay.line : 'Nothing but the road on.' }),
  ];
}

/** what a level pays, in `PAYS`'s words (`paysFor`) */
const paysOf = (node: NightNode, bare = false): (typeof PAYS)[string] => PAYS[paysFor(node, bare)];

/** the chip a level's head wears: the hard road's outranks what it pays */
function levelChip(node: NightNode, bare = false): HTMLElement | null {
  const pay = paysOf(node, bare);
  return node.hard ? chip('Hard road', 'danger') : pay ? chip(pay.text, pay.tone) : null;
}

/** The road not taken at a fork, as a row that opens its own sheet: what
 *  makes routing a decision rather than a tap. The map's and a place's. */
export function otherRoadRow(other: NightNode, seed: number, bare: boolean, onTap: () => void): HTMLElement {
  const def = CONFIG.night.types[other.type];
  // the other road's hazard rides its subtitle
  const hz = boardFor(seed, other).hazardLine;
  return group(row({
    kind: 'navigation',
    title: other.hard ? `${def.label} · the hard road` : def.label,
    subtitle: hz ? `${hordeLine(other, seed)} · ${hz}` : hordeLine(other, seed),
    chip: levelChip(other, bare) ?? undefined,
    onTap,
  }));
}

/** a level's sheet: headed by the node as the map draws it, its name, where,
 *  and its chip, the hard road's head underlined toward the danger */
export function levelChrome(node: NightNode, where: string, onClose: () => void, bare = false): SheetChrome {
  return {
    title: CONFIG.night.types[node.type].label, line: where,
    art: mapNode(node.type, 'ahead'), trail: levelChip(node, bare),
    tone: node.hard ? 'danger' : undefined, onClose,
  };
}
