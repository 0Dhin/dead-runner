// What a level is, said the same way twice: W6's road preview on the map and
// the level sheet off a place's itinerary (docs/screens/board-preview.md), so
// the two never disagree about what a Nest is. Read straight off the
// generated board (`boardFor`): the horde named is the horde you meet.
//
// A level is three facts at a glance — how hard, what walks in, what it pays
// — and a line only for what is out of the ordinary. At a fork both roads
// stand side by side, since the choice is between them.

import { CONFIG, ZOMBIE_TYPES, type Pay, type ZombieType } from '../../config.ts';
import { clamp } from '../../math.ts';
import { boardFor } from '../../meta/board.ts';
import { paysFor, type NightNode } from '../../meta/night.ts';
import { portrait, portraitPlate, standColour } from '../art.ts';
import { el } from '../el.ts';
import { count, num } from '../format.ts';
import { chip, mapNode, type Tone } from '../kit/index.ts';
import type { SheetChrome } from '../shell.ts';
import './level.css';

interface Paid { text: string; tone: Tone | 'plain'; sub: string }

/** what a node pays: the word, in its tone, and the half-line its PAYS
 *  fact says. Dawn pays no board of its own: it is where the night banks. */
const PAYS: Record<Pay | 'dawn', Paid> = {
  none: { text: 'Nothing', tone: 'plain', sub: 'but the road on' },
  perk: { text: 'Perk', tone: 'perk', sub: 'one of three, till dawn' },
  find: { text: 'Find', tone: 'tint', sub: 'and a drop to carry' },
  shield: { text: `+${CONFIG.night.pay.shield} shield`, tone: 'state', sub: 'pips back' },
  trade: { text: 'Trader', tone: 'tint', sub: 'balls, pips and a drop' },
  dawn: { text: 'Dawn', tone: 'gold', sub: 'the night banked' },
};

/** what a level pays, in `PAYS`'s words (`paysFor`) */
const paysOf = (node: NightNode, bare: boolean): Paid => PAYS[node.type === 'dawn' ? 'dawn' : paysFor(node, bare)];

/** the pips a threat lights, of five: a preview's only measure of how hard */
const litOf = (threat: number): number => clamp(Math.round(threat / 1.8), 1, 5);

function pips(threat: number): HTMLElement {
  const lit = litOf(threat);
  return el('div', { class: 'lv-pips', 'aria-label': `threat ${lit} of 5` },
    ...Array.from({ length: 5 }, (_, i) => el('i', i < lit ? 'on' : '')));
}

/** how many of each kind walk in, off the generated board, as the kinds
 *  that come and their words ("6 walkers · 6 runners · 3 brutes") */
function hordeOf(node: NightNode, seed: number): { counts: Record<ZombieType, number>; kinds: ZombieType[]; words: string } {
  const counts: Record<ZombieType, number> = { walker: 0, runner: 0, brute: 0, warden: 0 };
  for (const w of boardFor(seed, node).waves) counts[w.type] += w.count;
  const kinds = ZOMBIE_TYPES.filter((t) => counts[t] > 0);
  return { counts, kinds, words: kinds.map((t) => count(counts[t], t)).join(' · ') };
}

/** …as the horde itself: each kind's portrait over its count */
function hordeFaces(node: NightNode, seed: number): HTMLElement {
  const h = hordeOf(node, seed);
  return el('div', { class: 'lv-horde', 'aria-label': h.words },
    ...h.kinds.map((t) => el('span', 'lv-horde__kind',
      portraitPlate(portrait('horde', t), standColour(t)),
      el('span', { class: 'lv-horde__n t-footnote-sb', text: num(h.counts[t]) }),
    )));
}

/** the hard road's scrap and score, under what it pays */
const hardPay = (): string => `+${CONFIG.night.hardRoad.scrap} scrap · ${CONFIG.night.hardRoad.score}× score`;

/** what it pays, as a word in its colour and a half-line: the hard road's
 *  scrap and score ride under it */
function paysFact(node: NightNode, bare: boolean): HTMLElement {
  const pay = paysOf(node, bare);
  return el('div', 'lv-pays',
    el('span', { class: `lv-pays__word t-headline lv-tone--${pay.tone}`, text: pay.text }),
    el('span', { class: `lv-pays__sub t-caption${node.hard ? ' lv-tone--tint' : ''}`, text: node.hard ? hardPay() : pay.sub }),
  );
}

/** one of a level's facts: its name small, the fact under it */
const fact = (name: string, body: HTMLElement): HTMLElement =>
  el('div', 'lv-fact', el('div', { class: 'lv-fact__name t-caption', text: name }), body);

/** A level at a glance: how hard, what walks in, what it pays. */
export function levelFacts(node: NightNode, seed: number, bare = false): HTMLElement {
  return el('div', 'lv-facts',
    fact('Threat', pips(node.threat)),
    fact('Walks in', hordeFaces(node, seed)),
    fact('Pays', paysFact(node, bare)),
  );
}

/** A fork's two roads side by side, each a card of the same three facts;
 *  the one this sheet is about is picked, and a tap on the other puts its
 *  sheet in this one's place. The hard road's card is headed in red. */
export function forkCards(roads: NightNode[], at: NightNode, seed: number, bare: boolean, onPick: (node: NightNode) => void): HTMLElement {
  return el('div', { class: 'lv-fork', role: 'radiogroup', 'aria-label': 'The two roads' },
    ...roads.map((node) => {
      const picked = node.id === at.id;
      const special = node.special ? CONFIG.specials[node.special].name : null;
      const name = CONFIG.night.types[node.type].label;
      const pay = paysOf(node, bare);
      return el('button', {
        class: `lv-road${picked ? ' is-picked' : ''}${node.hard ? ' is-hard' : ''}`,
        type: 'button',
        role: 'radio',
        'aria-checked': picked ? 'true' : 'false',
        // the card said once, rather than every piece of it read out
        'aria-label': `${name}${node.hard ? ', the hard road' : ''}: threat ${litOf(node.threat)} of 5, ${hordeOf(node, seed).words}, pays ${pay.text}${node.hard ? `, ${hardPay()}` : ''}${special ? `, ${special}` : ''}`,
        onclick: () => { if (!picked) onPick(node); },
      },
        el('span', 'lv-road__head',
          mapNode(node.type, 'ahead', undefined, node.hard),
          el('span', 'lv-road__name',
            el('span', { class: 'lv-road__title t-headline', text: name }),
            node.hard ? el('span', { class: 'lv-road__kind t-caption', text: 'Hard road' }) : null,
          ),
          el('span', { class: 'lv-road__tick', 'aria-hidden': true }),
        ),
        pips(node.threat),
        hordeFaces(node, seed),
        paysFact(node, bare),
        special ? el('span', { class: 'lv-road__special t-caption', text: special }) : null,
      );
    }));
}

/** A line for something out of the ordinary: a mark, the thing in a few
 *  words, then the rest, and a chip where one says it best. */
export function note(o: { tone: Tone | 'plain'; lead: string; text?: string; chip?: HTMLElement | null; art?: HTMLElement | null }): HTMLElement {
  return el('div', 'lv-note',
    o.art ?? el('span', { class: `lv-note__mark lv-tone--${o.tone}`, 'aria-hidden': true }),
    el('p', 'lv-note__text t-subhead',
      el('span', { class: 'lv-note__lead', text: o.text ? `${o.lead} ` : o.lead }),
      o.text ? el('span', { class: 'lv-note__rest', text: o.text }) : null,
    ),
    o.chip ?? null,
  );
}

/** the notes every level may carry: its special, in its own words, and what
 *  stands in its lane — a broken cordon in the danger tone */
export function levelNotes(node: NightNode, seed: number): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (node.special) {
    const s = CONFIG.specials[node.special];
    out.push(note({ tone: 'perk', lead: `${s.name}.`, text: s.line }));
  }
  const enc = boardFor(seed, node);
  if (enc.hazardLine) {
    // the cordon starts boarded and fails under hits, so "Weak" — unless it is
    // open from the first tick, a place's drop
    out.push(note({
      tone: enc.gap ? 'danger' : 'plain', lead: 'The lane.', text: enc.hazardLine,
      chip: enc.gap ? chip(enc.gap.open ? 'Drop' : 'Weak', 'danger') : null,
    }));
  }
  return out;
}

/** the notes, as one card, or nothing when a level has none */
export function notes(lines: (HTMLElement | null)[]): HTMLElement | null {
  const kept = lines.filter((l): l is HTMLElement => l !== null);
  return kept.length ? el('div', 'lv-notes', ...kept) : null;
}

/** the chip a level's head wears: the hard road's, and nothing else — what
 *  it pays is one of its facts */
const levelChip = (node: NightNode): HTMLElement | null => node.hard ? chip('Hard road', 'danger') : null;

/** a level's sheet: headed by the node as the map draws it, its name, where,
 *  and its chip, the hard road's head underlined toward the danger */
export function levelChrome(node: NightNode, where: string, onClose: () => void): SheetChrome {
  return {
    title: CONFIG.night.types[node.type].label, line: where,
    art: mapNode(node.type, 'ahead', undefined, node.hard), trail: levelChip(node),
    tone: node.hard ? 'danger' : undefined, onClose,
  };
}
