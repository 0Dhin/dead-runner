// W24 The full game — the locked tabs and the unlock sheet
// (docs/screens/full-game.md). A locked tab is not a dead one: Collection and
// Contracts open a page with the real shelves, every tile landing on the
// sheet. Nothing here sells: the rows say what there is, the numbers are the
// tables' own. On the web there is nothing to buy, and the sheet says so.

import { BALL_KINDS, CONFIG, CONTRACT_IDS, PADDLE_KINDS, PLACES, SURVIVOR_KINDS, TIERS } from '../../config.ts';
import { freePlace } from '../../meta/profile.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import { button, footnote, group, row, scrap, sectionHeader, shelf } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballTiles, paddleTiles, survivorTiles } from './loadout.ts';
import { betweenPage, type Between, type Page } from './between-shell.ts';
import './between.css';

/** the places the purchase opens, named — everything not in the free game */
const paidPlaces = (): string => {
  const names = PLACES.filter((k) => !freePlace(k)).map((k) => CONFIG.scenes[k].name);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? 'the places';
};

/** what a locked place, tier or page says, everywhere it says it */
export const IN_FULL_GAME = 'In the full game';

/** The unlock sheet: one purchase in three rows and a line, the button the
 *  store's to name and price. Restore wherever a purchase can be made (a
 *  reinstalled phone is the commonest reason to see this twice). */
export function unlockSheet(c: Between): Screen {
  const price = c.store.price;
  return {
    id: 'unlock',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => c.shell.pop(),
    body: el('div', 'bt-sheet',
      el('div', 'bt-sheet__head',
        el('h2', { class: 'bt-sheet__title t-title-2', text: 'The full game' }),
        el('div', { class: 'bt-sheet__line t-footnote', text: 'One purchase. Everything below, for good.' }),
      ),
      group(
        row({ kind: 'plain', title: 'The places', subtitle: `${paidPlaces()}, each at ${TIERS.length} difficulties.` }),
        row({ kind: 'plain', title: 'The collection', subtitle: `${PADDLE_KINDS.length} shields, ${BALL_KINDS.length} balls and ${SURVIVOR_KINDS.length} survivors to earn, find and equip.` }),
        row({ kind: 'plain', title: 'Contracts', subtitle: `${CONTRACT_IDS.length} standing contracts, and three new dailies every day.` }),
      ),
      footnote(c.profile.scrap > 0
        ? `Everything you have earned comes with you, ${num(c.profile.scrap)} scrap included.`
        : 'Everything you have earned comes with you: your records, your best nights, your scrap.'),
      ...(price
        ? [
          button({
            text: `Unlock the full game · ${price}`, style: 'filled', role: 'primary',
            onTap: () => { c.shell.pop(); c.store.onUnlock(); },
          }),
          button({ text: 'Restore a purchase', style: 'plain', onTap: () => { c.shell.pop(); c.store.onRestore(); } }),
        ]
        : [footnote('Coming to the App Store and Google Play.')]),
      button({ text: 'Not now', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
    ),
  };
}

/** the gate at the top of a locked page: what is behind it, the scrap banked
 *  toward it, and one button — "About" where there is nothing to unlock with */
function gateCard(c: Between, title: string, line: string): HTMLElement {
  return el('div', 'bt-gate',
    el('div', { class: 'bt-gate__eyebrow t-section', text: 'The full game' }),
    el('h2', { class: 'bt-gate__title t-title-2', text: title }),
    el('p', { class: 'bt-gate__line t-subhead', text: line }),
    c.profile.scrap > 0
      ? el('p', { class: 'bt-gate__fact t-footnote' }, scrap(c.profile.scrap), ' banked toward it.')
      : null,
    button({
      text: c.store.price ? 'Unlock the full game' : 'About the full game',
      style: 'filled', role: 'primary',
      onTap: () => c.shell.push(() => unlockSheet(c)),
    }),
  );
}

/** The collection, locked: the gate and the real shelves, every tile opening
 *  the sheet. Nothing is Equipped: the free game plays the day's kit. */
export const lockedCollection: Page = (c) => {
  const p = c.profile;
  const peek = { onOpen: () => c.shell.push(() => unlockSheet(c)) };
  return betweenPage(c, { id: 'collection', title: 'Collection' },
    gateCard(c, 'The collection is in the full game',
      `${PADDLE_KINDS.length} shields, ${BALL_KINDS.length} balls and ${SURVIVOR_KINDS.length} survivors, every one a different way to hold the line. Earned, found on the road, or bought with scrap.`),
    sectionHeader({ title: `Shields · ${PADDLE_KINDS.length}` }),
    shelf(paddleTiles(p, null, peek)),
    sectionHeader({ title: `Balls · ${BALL_KINDS.length}` }),
    shelf(ballTiles(p, peek)),
    sectionHeader({ title: `Survivors · ${SURVIVOR_KINDS.length}` }),
    shelf(survivorTiles(p, null, peek)),
    footnote('A row changes the skill being tested, never your strength.'),
  );
};

/** The contracts, locked: the gate and the first step of a few chains, so the
 *  tab says what it is for. */
export const lockedContracts: Page = (c) => {
  const heads = CONTRACT_IDS.filter((id) => !CONFIG.contracts[id].after).slice(0, 5);
  return betweenPage(c, { id: 'contracts', title: 'Contracts' },
    gateCard(c, 'Contracts are in the full game',
      `${CONTRACT_IDS.length} standing contracts and three new dailies every day, each paying scrap toward the collection.`),
    sectionHeader({ title: 'What they ask' }),
    group(...heads.map((id) => row({
      kind: 'plain',
      title: CONFIG.contracts[id].name,
      subtitle: CONFIG.contracts[id].line,
      detail: scrap(CONFIG.contracts[id].pay, { sign: '+' }),
      dim: true,
    }))),
    footnote('Progress counts from your very first night, whether or not the tab is open.'),
  );
};
