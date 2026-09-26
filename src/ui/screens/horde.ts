// W14 The horde — the bestiary — and W14b a body's own page
// (docs/screens/horde.md). The roster, then the four rules of the crowd; a
// body's page is W13's rhythm (paired bars against the walker, how to spot
// and hold it, what works against it, your record). Everything is read off
// the row (`CONFIG.zombies`), so a new body is a row with its words.

import { CONFIG, ZOMBIE_TYPES, type Counter, type ZombieDef, type ZombieType } from '../../config.ts';
import { portrait, portraitPlate, standColour } from '../art.ts';
import { el } from '../el.ts';
import { count, num } from '../format.ts';
import { chip, group, row, sectionHeader } from '../kit/index.ts';
import { ballPage, dropsPage, itemScreen, paddlePage, perkPage, trade, type From, type Stat } from './item.ts';
import { betweenPage, openPage, type Between, type Page } from './between-shell.ts';

/** the walker: the body every other is measured against */
const BASE: ZombieType = 'walker';
const ZOMBIES = CONFIG.zombies;

/** A body as itself: photographed in the studio, on a stand in the kind's
 *  ring colour, in the frame the whole table shares (so the brute is a head
 *  taller). `big` is a page's hero; the default is a row's icon. */
export const bodyArt = (type: ZombieType, big = false): HTMLElement =>
  portraitPlate(portrait('horde', type), standColour(type), big ? 'ld-portrait--big' : '');

/** a body is MET once one has been put down */
const met = (c: Between, t: ZombieType): boolean => (c.profile.stats.killsBy[t] ?? 0) > 0;
const hits = (n: number): string => count(n, 'hit');

/** the four rules of the crowd as the sim runs them, in the player's words */
const RULES: { title: string; line: string }[] = [
  { title: 'No formation', line: 'Every body walks its own walk. No two crowds come at you the same way.' },
  { title: 'The mass', line: 'They gather partway down the lane and mill there, then peel off one at a time. The heavy ones go to the front.' },
  { title: 'The commit', line: 'A body that gives up waiting comes straight for the line, faster. The line glows as one gets close, and burns when it commits.' },
  { title: 'The shield, and the line', line: 'A body that reaches the shield leans on it and slides off; the shield never gives. One that crosses the line costs a pip, and at no pips, a life.' },
];

// ── W14 ───────────────────────────────────────────────────────────────────

export const hordePage: Page = (c, here) => {
  const known = ZOMBIE_TYPES.filter((t) => met(c, t)).length;
  return betweenPage(c, { id: 'horde', title: 'The horde', back: 'Camp', tab: 'camp' },
    el('div', 'bt-collected',
      el('div', 'bt-collected__head',
        el('div', { class: 'bt-collected__n t-large-title', text: `${known} of ${ZOMBIE_TYPES.length}` }),
        el('div', { class: 'bt-collected__c t-footnote', text: `${num(c.profile.stats.kills)} put down` }),
      ),
      el('div', { class: 'bt-collected__l t-subhead', text: 'met' }),
      el('div', 'bt-collected__bar', el('i', { style: `width: ${Math.round((known / Math.max(1, ZOMBIE_TYPES.length)) * 100)}%` })),
    ),
    sectionHeader({ title: 'What walks in' }),
    // ordered as the table is; a hidden body not yet met is a hint in
    // tertiary text, never a dashed box
    group(...ZOMBIE_TYPES.map((t) => {
      const def = ZOMBIES[t];
      if (def.hidden && !met(c, t)) {
        return row({ kind: 'plain', title: 'Unknown body', subtitle: 'Not yet met. Put one down and it is here.', dim: true });
      }
      return row({
        kind: 'navigation',
        title: def.name,
        subtitle: def.role,
        icon: bodyArt(t),
        chip: chip(hits(def.hp), 'neutral'),
        detail: `${num(def.score)} pts`,
        onTap: () => openPage(c, here, bodyPage(t)),
      });
    })),
    sectionHeader({ title: 'How the horde works' }),
    group(...RULES.map((r) => row({ kind: 'plain', title: r.title, subtitle: r.line }))),
  );
};

// ── W14b · a body ─────────────────────────────────────────────────────────

// what a player can see a body do
const BODY_STATS: Stat<ZombieDef>[] = [
  { key: 'speed', label: 'Pace', fmt: 'mult' },
  { key: 'hp', label: 'Hits to put down', fmt: 'abs' },
  { key: 'r', label: 'Size', fmt: 'mult' },
  { key: 'track', label: 'Comes for you', fmt: 'mult' },
];

/** a counter's row: the thing named, opening its own page, whose back names
 *  the body it was opened from */
function counterRow(c: Between, here: Page[], k: Counter, from: From): HTMLElement | null {
  const open = (page: Page): (() => void) => () => openPage(c, here, page);
  let title: string | undefined;
  let onTap: (() => void) | undefined;
  let kind = '';
  if (k.kind === 'ball' && Object.hasOwn(CONFIG.balls, k.id)) {
    title = CONFIG.balls[k.id as keyof typeof CONFIG.balls].name; kind = 'Ball';
    onTap = open(ballPage(k.id as keyof typeof CONFIG.balls, from));
  } else if (k.kind === 'paddle' && Object.hasOwn(CONFIG.paddles, k.id)) {
    title = CONFIG.paddles[k.id as keyof typeof CONFIG.paddles].name; kind = 'Shield';
    onTap = open(paddlePage(k.id as keyof typeof CONFIG.paddles, from));
  } else if (k.kind === 'drop' && Object.hasOwn(CONFIG.drops.kinds, k.id)) {
    title = CONFIG.drops.kinds[k.id as keyof typeof CONFIG.drops.kinds].name; kind = 'Drop';
    onTap = open(dropsPage(from));
  } else if (k.kind === 'perk' && Object.hasOwn(CONFIG.perks, k.id)) {
    title = CONFIG.perks[k.id].name; kind = 'Perk';
    onTap = open(perkPage(k.id, from));
  }
  if (!title) return null; // a row the table no longer has: the page says less, never wrong
  return row({ kind: 'navigation', title, subtitle: k.why, chip: chip(kind, 'neutral'), onTap });
}

const bodyPage = (type: ZombieType): Page => (c, here) => {
  const def = ZOMBIES[type];
  const seen = met(c, type);
  if (def.hidden && !seen) {
    return itemScreen(c, {
      id: `body-${type}`, back: 'The horde', name: 'Unknown body', line: 'Put one down and it is here.',
      art: el('div', { class: 'it-unknown t-large-title', text: '?' }), chip: null, eyebrow: 'Body · not yet met', body: [], foot: null,
    });
  }
  const kills = c.profile.stats.killsBy[type] ?? 0;
  const all = Math.max(1, c.profile.stats.kills);
  const isBase = type === BASE;
  const ring = standColour(type);
  return itemScreen(c, {
    id: `body-${type}`, back: 'The horde', name: def.name, line: def.line, art: bodyArt(type, true), colour: ring,
    chip: { text: hits(def.hp), tone: 'neutral' },
    eyebrow: `Body · ${def.role.toLowerCase()} · ${num(def.score)} points`,
    body: [
      sectionHeader({ title: isBase ? 'The baseline' : `Against the ${ZOMBIES[BASE].name.toLowerCase()}` }),
      trade(ZOMBIES, def, ZOMBIES[BASE], BODY_STATS, isBase, `the ${ZOMBIES[BASE].name.toLowerCase()}`),
      sectionHeader({ title: 'Holding the line against it' }),
      group(
        row({ kind: 'plain', title: 'How to spot it', subtitle: def.tell }),
        row({ kind: 'plain', title: 'What to do', subtitle: def.counter }),
      ),
      sectionHeader({ title: 'What works against it' }),
      group(...def.counters.map((k) => counterRow(c, here, k, { back: def.name, tab: 'camp' })).filter((r): r is HTMLElement => r !== null)),
      sectionHeader({ title: 'Your record' }),
      group(
        row({ kind: 'value', title: 'Put down', detail: seen ? `${num(kills)} · ${Math.round((kills / all) * 100)} % of everything` : 'None yet' }),
        row({ kind: 'value', title: 'Worth', detail: `${num(def.score)} points each` }),
      ),
    ],
    foot: null,
  });
};
