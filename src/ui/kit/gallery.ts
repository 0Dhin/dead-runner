// The kit page: every component in every state, at 393 wide on the base
// black, so it can be held against the Figma kit stage and photographed.
// Dev only — Vite builds `index.html` alone, so this never ships.

import { portrait, portraitPlate, standColour } from '../art.ts';

/** a row's portrait on its plate, for the slots */
const plate = (group: string, id: string): HTMLElement => portraitPlate(portrait(group, id), standColour(id));
import { el } from '../el.ts';
import { icon } from '../icon.ts';
import {
  button, chip, row, rowGap, group, footnote, field, sectionHeader, segmented, tabBar, navBar,
  tile, shelf, deck, poster, mapNode, toggle, statusBar, homeIndicator, logotype, stepper, slots, sheetHead,
  type ButtonStyle, type Tone, type TileState, type NodeType,
} from './index.ts';

const BUTTONS: ButtonStyle[] = ['filled', 'tinted', 'gray', 'plain', 'destructive'];
const TONES: Tone[] = ['tint', 'neutral', 'state', 'danger', 'gold', 'perk'];
const TILES: TileState[] = ['owned', 'equipped', 'locked', 'hidden', 'new'];
const NODES: NodeType[] = ['start', 'horde', 'brutes', 'cordon', 'cache', 'shelter', 'nest', 'trader', 'dawn'];

const NOTE: Record<TileState, string> = {
  owned: 'Tap to equip',
  equipped: 'Equipped',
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

  bay('v3 / Chip', el('div', 'chips', ...TONES.map((tone) => chip('Equipped', tone)), chip('Locked', 'neutral', icon('lock', 'k-chip__glyph')))),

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

  // a place on a list (`RowOpts.rank`, the standings): gold for the top three
  bay('v3 / Row · rank',
    group(
      row({ kind: 'value', rank: 1, title: 'Grey Heron 42', subtitle: 'Wave 14', detail: '48,120' }),
      row({ kind: 'value', rank: 3, title: 'Night Owl 7', subtitle: 'Wave 12', detail: '31,905', onTap: () => {} }),
      rowGap(),
      row({ kind: 'value', rank: 14, title: 'Quiet Warden 482', subtitle: 'Wave 9', detail: '12,340', chip: chip('You', 'tint'), mine: true }),
      row({ kind: 'value', rank: 15, title: 'Name hidden', subtitle: 'Wave 9', detail: '11,905', dim: true }),
    ),
  ),

  bay('v3 / Field',
    group(field({ value: '', placeholder: 'Quiet Warden 482', label: 'Your name' }).node),
    group(field({ value: 'Night Owl 7', label: 'Your name' }).node),
  ),

  // what is carried, as slots: a shield with its mark, a pack, a packed ball,
  // an empty slot
  bay('v3 / Slots',
    slots([
      { art: plate('shields', 'cordon'), name: 'The Cordon', note: 'Shield', mark: { text: 'II', tone: 'tint' }, onTap: () => {} },
      { art: plate('packs', 'backpack'), name: 'Backpack', note: 'Two balls more', onTap: () => {} },
      { art: plate('balls', 'frost'), name: 'Frost', onTap: () => {} },
      { art: null, name: 'Empty', empty: true, onTap: () => {} },
    ]),
  ),

  bay('v3 / Stepper',
    group(
      row({ kind: 'value', title: 'Dread', subtitle: 'Hungry · they come on faster', detail: stepper({ value: 2, max: 5, label: 'Dread', onStep: () => {} }) }),
      row({ kind: 'value', title: 'Dread', subtitle: 'Not open yet', dim: true, detail: stepper({ value: 0, max: 0, label: 'Dread', onStep: () => {} }) }),
    ),
  ),

  bay('v3 / Segmented',
    segmented({ labels: ['Balls', 'Shields', 'Perks'], selected: 0 }),
    segmented({ labels: ['Balls', 'Shields', 'Perks'], selected: 1 }),
    segmented({ labels: ['Night', 'Predawn', 'Morning'], selected: 0, disabled: [2] }),
  ),

  bay('v3 / Tab bar',
    tabBar('tonight', () => {}),
    tabBar('camp', () => {}),
    tabBar('contracts', () => {}),
    tabBar('settings', () => {}),
  ),

  bay('v3 / Nav bar',
    navBar({ kind: 'large', title: 'Camp', back: { text: 'Home', onTap: () => {} } }),
    navBar({ kind: 'inline', title: 'Loadout', back: { text: 'Home', onTap: () => {} }, action: { text: 'Done', onTap: () => {} } }),
  ),

  // the head a sheet is drawn with, in its three controls and its danger tone
  bay('v3 / Sheet head',
    el('div', 'sheet-bay', sheetHead({ title: 'Choose a shield', control: 'close' }, () => {}, 'kit-sheet-1')),
    el('div', 'sheet-bay', sheetHead({ title: 'Rucksack', trail: '4 of 6', control: 'done' }, () => {}, 'kit-sheet-2')),
    el('div', 'sheet-bay', sheetHead({ title: 'Give up the night?', line: 'Night 3 · board 2 of 6', control: 'none' }, () => {}, 'kit-sheet-3')),
    el('div', 'sheet-bay', sheetHead({ title: 'Brutes', line: 'Halloway Street · 00:00', art: mapNode('brutes', 'ahead', undefined, true), trail: chip('Hard road', 'danger'), tone: 'danger' }, () => {}, 'kit-sheet-4')),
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

  // Tonight's places: one open, the Lodge with its standings at the foot, one
  // shut behind the chain, one not built
  bay('v3 / Deck + Poster', el('div', 'deck-bay', deck({
    label: 'Places',
    names: ['Open', 'Standings', 'Shut', 'Empty'],
    start: 1,
    cards: [
      poster({ art: portrait('places', 'street'), eyebrow: '6 boards · 22:00–08:00', title: 'Halloway Street', corner: chip('New', 'tint'), line: 'The baseline. No tricks in the road — just the horde and the line.', fact: 'Beaten on Easy · best 14,600', factTone: 'gold', onTap: () => {} }).el,
      poster({
        art: portrait('places', 'illuminati'), eyebrow: 'Endless', title: 'The Last Lodge', corner: chip('Daily'),
        ranks: [
          { rank: 1, name: 'Iron Moth', score: '12,340' },
          { rank: 6, name: 'Quiet Warden 482', score: '4,550' },
          { rank: 7, name: 'You', score: '4,210', you: true },
        ],
        fact: '340 behind Quiet Warden 482',
        onTap: () => {},
      }).el,
      poster({ art: portrait('places', 'park'), eyebrow: '8 boards · 23:00–05:00', title: 'The Park', corner: chip('Locked', 'neutral', icon('lock', 'k-chip__glyph')), line: 'The terrace drops on the left.', fact: 'Beat Halloway Street on Easy to open', shut: true, onTap: () => {} }).el,
      poster({ art: null, eyebrow: 'Coming soon', title: 'Still to come', line: 'The Car Park, the Underpass and the Rooftop.', empty: true }).el,
    ],
  }).el)),

  bay('v3 / Node', el('div', 'nodes', ...NODES.map((t, i) => mapNode(t, i === 0 ? 'taken' : i === 1 ? 'here' : 'ahead')))),

  bay('v3 / Toggle', el('div', 'chips', toggle(true), toggle(false))),

  bay('v3 / Logotype', logotype(), logotype(54, { eyes: true })),
);


/** the Row's leading slot stands in for an SF-Symbol-style glyph */
function dot(): HTMLElement {
  return el('span', { class: 'row-dot' });
}

document.body.append(app);
