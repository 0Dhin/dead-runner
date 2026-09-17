// The kit page: every component in every state, at 393 wide on the base
// black, so it can be held against the Figma kit stage and photographed.
// Dev only — Vite builds `index.html` alone, so this never ships.

import { el } from '../el.ts';
import {
  button, chip, row, group, footnote, sectionHeader, segmented, tabBar, navBar,
  tile, shelf, mapNode, toggle, statusBar, homeIndicator, logotype,
  type ButtonStyle, type Tone, type TileState, type NodeType,
} from './index.ts';

const BUTTONS: ButtonStyle[] = ['filled', 'tinted', 'gray', 'plain', 'destructive'];
const TONES: Tone[] = ['tint', 'neutral', 'state', 'danger', 'gold', 'perk'];
const TILES: TileState[] = ['owned', 'equipped', 'locked', 'hidden', 'new'];
const NODES: NodeType[] = ['start', 'horde', 'brutes', 'cache', 'shelter', 'nest', 'dawn'];

const NOTE: Record<TileState, string> = {
  owned: 'Tap to equip',
  equipped: 'In your loadout',
  locked: '400 scrap',
  hidden: '1 of 3 so far',
  new: 'Tap to equip',
};
const NOTE_TONE: Record<TileState, Tone | undefined> = {
  owned: undefined,
  equipped: 'state',
  locked: 'tint',
  hidden: undefined,
  new: undefined,
};

function bay(name: string, ...kids: (Node | null)[]): HTMLElement {
  return el('section', 'bay',
    el('h2', { class: 'bay__name t-caption', text: name }),
    el('div', 'bay__body', ...kids),
  );
}

const app = el('div', 'kit-page',
  bay('v3 / Status bar + Home indicator', statusBar(), homeIndicator()),

  bay('v3 / Button',
    ...BUTTONS.map((style) => button({ text: 'Play Tonight', style })),
    el('div', 'gap'),
    ...BUTTONS.map((style) => el('div', 'left', button({ text: 'Equip', style, small: true }))),
  ),

  bay('v3 / Chip', el('div', 'chips', ...TONES.map((tone) => chip('Equipped', tone)))),

  bay('v3 / Section header', sectionHeader({ title: 'Tonight', action: { text: 'See all', onTap: () => {} } })),

  bay('v3 / Row',
    group(
      row({ kind: 'navigation', title: 'Continue run', subtitle: 'Board 3 of 7 · 02:00 · 2 lives', detail: 'Detail', icon: dot(), onTap: () => {} }),
      row({ kind: 'value', title: 'Continue run', subtitle: 'Board 3 of 7 · 02:00 · 2 lives', detail: 'Detail', icon: dot() }),
      row({ kind: 'toggle', title: 'Continue run', subtitle: 'Board 3 of 7 · 02:00 · 2 lives', on: true, icon: dot() }),
      row({ kind: 'plain', title: 'Continue run', subtitle: 'Board 3 of 7 · 02:00 · 2 lives', icon: dot() }),
    ),
    footnote('Contracts and the daily reset at 00:00 in your own time zone.'),
  ),

  bay('v3 / Segmented',
    segmented({ labels: ['Balls', 'Shields', 'Perks'], selected: 0 }),
    segmented({ labels: ['Balls', 'Shields', 'Perks'], selected: 1 }),
    segmented({ labels: ['Night', 'Predawn', 'Morning'], selected: 0, disabled: [2] }),
  ),

  bay('v3 / Tab bar',
    tabBar('tonight', () => {}),
    tabBar('collection', () => {}),
    tabBar('contracts', () => {}),
    tabBar('settings', () => {}),
  ),

  bay('v3 / Nav bar',
    navBar({ kind: 'large', title: 'Collection', back: { text: 'Home', onTap: () => {} } }),
    navBar({ kind: 'inline', title: 'Loadout', back: { text: 'Home', onTap: () => {} }, action: { text: 'Done', onTap: () => {} } }),
  ),

  bay('v3 / Tile', el('div', 'tiles', ...TILES.map((state) => tile({
    name: state === 'hidden' ? 'Unknown ball' : 'Ember',
    line: state === 'hidden' ? 'Survive the night three times to reveal.' : 'More damage, but a shorter glow.',
    state,
    note: NOTE[state],
    noteTone: NOTE_TONE[state],
    colour: state === 'new' ? 'var(--tint)' : undefined,
  })))),

  bay('v3 / Shelf', shelf(TILES.map((state) => tile({
    name: state === 'hidden' ? 'Unknown ball' : 'Ember',
    line: state === 'hidden' ? 'Survive the night three times to reveal.' : 'More damage, but a shorter glow.',
    state,
    note: NOTE[state],
    noteTone: NOTE_TONE[state],
  })))),

  bay('v3 / Node', el('div', 'nodes', ...NODES.map((t, i) => mapNode(t, i === 0 ? 'taken' : i === 1 ? 'here' : 'ahead')))),

  bay('v3 / Toggle', el('div', 'chips', toggle(true), toggle(false))),

  bay('v3 / Logotype', logotype()),
);


/** the Row's leading slot stands in for an SF-Symbol-style glyph */
function dot(): HTMLElement {
  return el('span', { class: 'row-dot' });
}

document.body.append(app);
