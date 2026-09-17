// W14 THE HORDE — the bestiary — and W14b, a body's own page (docs/ui.md,
// reworked 2026-09-17 in the collection's shape).
//
// A PLACE TO LEARN. The roster leads: every kind of body drawn as itself
// (`bodyArt`, the rig's silhouette in the row's own rot palette with its
// eyes lit), its place in the crowd, how many hits it takes and what it is
// worth, each row opening a page. Under it, HOW THE HORDE WORKS — the four
// rules of the crowd that the game never says aloud while a ball is in
// flight: no formation, the mass, the commit, the line.
//
// A body's page is W13's rhythm cut for a body: how it MOVES against the
// walker as paired bars (pace, toughness, weight, size, how much it comes
// for you, how far it wanders), how to spot it and how to hold the line
// against it in the row's own words, WHAT WORKS AGAINST IT as rows that open
// the ball, shield or drop named (`ZombieDef.counters`) — the bestiary
// pointing at the collection — and your record with it.
//
// EVERYTHING HERE IS READ OFF THE ROW (`CONFIG.zombies`): a new body is a
// row with its words, and the roster, the page and the art come free. A
// `hidden` row is a question mark and a hint until one is put down.

import { CONFIG, type Counter, type ZombieDef, type ZombieType } from '../../config.ts';
import { el } from '../el.ts';
import { cssHex, num } from '../format.ts';
import { chip, footnote, group, row, sectionHeader } from '../kit/index.ts';
import { ballPage, dropsPage, itemScreen, paddlePage, perkPage, trade, type Stat } from './item.ts';
import { betweenPage, openPage, type Between, type Page } from './between-shell.ts';

/** the walker: the body every other is measured against */
const BASE: ZombieType = 'walker';
/** the table as its row type: `satisfies` keeps the literal shape, and a
 *  literal without `hidden` has no `hidden` to read */
const ZOMBIES = CONFIG.zombies as Record<ZombieType, ZombieDef>;

/** A BODY DRAWN AS ITSELF: six boxes in the row's palette, eyes lit,
 *  scaled by the row's height and girth against the walker's, on a stand in
 *  the kind's hit-ring colour (`render.colors`, the stats page's bar). */
export function bodyArt(type: ZombieType): HTMLElement {
  const def = ZOMBIES[type];
  const base = ZOMBIES[BASE];
  const ring = (CONFIG.render.colors as Record<string, number>)[type] ?? CONFIG.render.colors.corpse;
  return el('span', {
    class: 'ld-zombie',
    style: [
      `--skin:${cssHex(def.palette[0])}`, `--cloth:${cssHex(def.palette[1])}`, `--hands:${cssHex(def.palette[2])}`,
      `--eyes:${cssHex(def.eyes)}`, `--ring:${cssHex(ring)}`,
      `--h:${(def.height / base.height).toFixed(3)}`, `--g:${(def.girth / base.girth).toFixed(3)}`,
    ].join(';'),
    'aria-hidden': true,
  },
    el('i', 'ld-zombie__head'),
    el('i', 'ld-zombie__chest'),
    el('i', 'ld-zombie__arm ld-zombie__arm--l'),
    el('i', 'ld-zombie__arm ld-zombie__arm--r'),
    el('i', 'ld-zombie__leg ld-zombie__leg--l'),
    el('i', 'ld-zombie__leg ld-zombie__leg--r'),
  );
}

/** a body is MET once one has been put down */
const met = (c: Between, t: ZombieType): boolean => (c.profile.stats.killsBy[t] ?? 0) > 0;
const hits = (n: number): string => `${n} ${n === 1 ? 'hit' : 'hits'}`;

/** THE FOUR RULES OF THE CROWD — the horde as the sim actually runs it,
 *  said once, in the player's words. A place to learn what a rally never
 *  has time to teach. */
const RULES: { title: string; line: string }[] = [
  { title: 'No formation', line: 'Every body walks its own walk: its own pace, its own mind, its own moment to come on. No two crowds come at you the same way.' },
  { title: 'The mass', line: 'They gather partway down the lane and mill there, then peel off one at a time. The heavy ones go to the front, and the rest queue behind.' },
  { title: 'The commit', line: 'A body that gives up waiting comes straight for the line, and faster. The breach line glows as one gets close, and burns when it commits.' },
  { title: 'The shield, and the line', line: `A body that reaches the shield leans on it and slides off the end; the shield never gives. One that crosses the line costs a shield pip, and at no pips, a life. ${CONFIG.breach.shield} pips, ${CONFIG.run.lives} lives.` },
];

// ── W14 ───────────────────────────────────────────────────────────────────

export const hordePage: Page = (c, here) => {
  const types = Object.keys(ZOMBIES) as ZombieType[];
  const known = types.filter((t) => met(c, t)).length;
  const cost = CONFIG.board.cost;
  return betweenPage(c, { id: 'horde', title: 'The horde', back: 'Collection', tab: 'collection' },
    el('div', 'bt-collected',
      el('div', 'bt-collected__head',
        el('div', { class: 'bt-collected__n t-large-title', text: `${known} of ${types.length}` }),
        el('div', { class: 'bt-collected__c t-footnote', text: `${num(c.profile.stats.kills)} put down` }),
      ),
      el('div', { class: 'bt-collected__l t-subhead', text: 'kinds of body met. A kind is met the first time you put one down.' }),
      el('div', 'bt-collected__bar', el('i', { style: `width: ${Math.round((known / Math.max(1, types.length)) * 100)}%` })),
    ),
    sectionHeader({ title: 'What walks in' }),
    // one grouped list, ordered as the table is: the mass first, the heavy
    // last. A hidden body not yet met is tertiary text with a hint — never
    // a dashed box (docs/ui.md)
    group(...types.map((t) => {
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
    footnote(`Points are what one is worth put down. A board spends its threat on bodies, and a brute costs it what ${cost.brute / cost.walker} walkers do.`),
    sectionHeader({ title: 'How the horde works' }),
    group(...RULES.map((r) => row({ kind: 'plain', title: r.title, subtitle: r.line }))),
    footnote(`About ${Math.round(CONFIG.drops.chance * 100)} in a hundred kills leave a drop behind. Every body that is put down stays on the floor until the board ends.`),
  );
};

// ── W14b · a body ─────────────────────────────────────────────────────────

const BODY_STATS: Stat<ZombieDef>[] = [
  { key: 'speed', label: 'Pace', fmt: 'mult' },
  { key: 'hp', label: 'Hits to put down', fmt: 'abs' },
  { key: 'mass', label: 'Weight in the crowd', fmt: 'mult' },
  { key: 'r', label: 'Size', fmt: 'mult' },
  { key: 'track', label: 'Comes for you', fmt: 'mult' },
  { key: 'drift', label: 'Wanders', fmt: 'mult' },
];

/** a counter's row: the thing named, drawn as a chip of its kind, opening
 *  its own page — the bestiary pointing at the collection */
function counterRow(c: Between, here: Page[], k: Counter): HTMLElement | null {
  const open = (page: Page): (() => void) => () => openPage(c, here, page);
  let title: string | undefined;
  let onTap: (() => void) | undefined;
  let kind = '';
  if (k.kind === 'ball' && Object.hasOwn(CONFIG.balls, k.id)) {
    title = CONFIG.balls[k.id as keyof typeof CONFIG.balls].name; kind = 'Ball';
    onTap = open(ballPage(k.id as keyof typeof CONFIG.balls));
  } else if (k.kind === 'paddle' && Object.hasOwn(CONFIG.paddles, k.id)) {
    title = CONFIG.paddles[k.id as keyof typeof CONFIG.paddles].name; kind = 'Shield';
    onTap = open(paddlePage(k.id as keyof typeof CONFIG.paddles));
  } else if (k.kind === 'drop' && Object.hasOwn(CONFIG.drops.kinds, k.id)) {
    title = CONFIG.drops.kinds[k.id as keyof typeof CONFIG.drops.kinds].name; kind = 'Drop';
    onTap = open(dropsPage);
  } else if (k.kind === 'perk' && Object.hasOwn(CONFIG.perks, k.id)) {
    title = CONFIG.perks[k.id].name; kind = 'Perk';
    onTap = open(perkPage(k.id));
  }
  if (!title) return null; // a row the table no longer has: the page says less, never wrong
  return row({ kind: 'navigation', title, subtitle: k.why, chip: chip(kind, 'neutral'), onTap });
}

export const bodyPage = (type: ZombieType): Page => (c, here) => {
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
  const ring = (CONFIG.render.colors as Record<string, number>)[type];
  return itemScreen(c, {
    id: `body-${type}`, back: 'The horde', name: def.name, line: def.line, art: bodyArt(type), colour: ring,
    chip: { text: hits(def.hp), tone: 'neutral' },
    eyebrow: `Body · ${def.role.toLowerCase()} · ${num(def.score)} points`,
    body: [
      sectionHeader({ title: isBase ? 'The baseline · every body is measured against it' : `How it moves · against the ${ZOMBIES[BASE].name.toLowerCase()}` }),
      trade(ZOMBIES, def, ZOMBIES[BASE], BODY_STATS, isBase),
      sectionHeader({ title: 'Holding the line against it' }),
      group(
        row({ kind: 'plain', title: 'How to spot it', subtitle: def.tell }),
        row({ kind: 'plain', title: 'What to do', subtitle: def.counter }),
      ),
      sectionHeader({ title: 'What works against it' }),
      group(...def.counters.map((k) => counterRow(c, here, k)).filter((r): r is HTMLElement => r !== null)),
      sectionHeader({ title: 'Your record' }),
      group(
        row({ kind: 'value', title: 'Put down', detail: seen ? `${num(kills)} · ${Math.round((kills / all) * 100)} % of everything` : 'None yet' }),
        row({ kind: 'value', title: 'Worth', detail: `${num(def.score)} points each` }),
        row({ kind: 'value', title: 'Cost to a board', subtitle: 'A board spends its threat on bodies', detail: `${CONFIG.board.cost[type]} of its budget` }),
      ),
      footnote(seen ? 'Counted from every night you have played.' : 'Not yet met. It walks in on the nights ahead.'),
    ],
    foot: null,
  });
};
