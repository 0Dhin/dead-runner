// THE FULL GAME — the locked pages and the unlock sheet (2026-09-22).
//
// The game is free to play with one purchase (`config/economy.ts`,
// `Profile.full`, `app/store.ts`). On the free side two of the four tabs are
// locked, and a locked tab is not a dead one: visible chrome is tappable
// chrome, so Collection and Contracts open a PAGE that says what is behind
// them — the real shelves, drawn from the tables, every tile locked and
// every tap landing on the sheet — with one Filled button. The sheet is the
// purchase's whole surface: what the full game holds, that what you have
// earned comes with you, and the price and button asked from the store —
// on the web, where there is nothing to buy, a note that the stores are
// coming and nothing to press.
//
// NOTHING HERE SELLS. The rows say what there is; the numbers are the
// tables' own; and the one sentence about scrap is a fact the player
// would otherwise have no way to learn, since the balance is off the nav
// bar on the free side.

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

/**
 * THE UNLOCK SHEET. One purchase, said in three rows and a line; the
 * button is the store's to name and to price, and where the store has
 * nothing to sell (the web) the sheet says so and offers nothing but the
 * way out. Restore is offered wherever a purchase can be made, because a
 * reinstalled phone is the commonest reason to see this sheet twice.
 */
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

/** THE GATE: the card at the top of a locked page — what is behind it in a
 *  sentence, the scrap banked toward it if any, and the page's one button.
 *  The button opens the sheet, and says "About" rather than "Unlock" where
 *  there is nothing to unlock with. */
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

/**
 * THE COLLECTION, LOCKED: the gate, and then the real shelves — every row
 * of every table as its own tile, each with its way in written under it,
 * exactly as the hub draws them — so a free player learns what a shield is
 * before they own a second one. Every tile opens the sheet. Nothing is
 * Equipped here: the free game plays the day's kit, not a chosen row.
 */
export const lockedCollection: Page = (c) => {
  const p = c.profile;
  const peek = { onOpen: () => c.shell.push(() => unlockSheet(c)) };
  return betweenPage(c, { id: 'collection', title: 'Collection' },
    gateCard(c, 'The collection is in the full game',
      `${PADDLE_KINDS.length} shields, ${BALL_KINDS.length} balls and ${SURVIVOR_KINDS.length} survivors, every one a different way to hold the line. Earned, found on the road, or bought with scrap.`),
    sectionHeader({ title: `Shields · ${PADDLE_KINDS.length}` }),
    shelf(paddleTiles(p, null, peek)),
    sectionHeader({ title: `Balls · ${BALL_KINDS.length}` }),
    shelf(ballTiles(p, null, peek)),
    sectionHeader({ title: `Survivors · ${SURVIVOR_KINDS.length}` }),
    shelf(survivorTiles(p, null, peek)),
    footnote('A row changes the skill being tested, never your strength.'),
  );
};

/**
 * THE CONTRACTS, LOCKED: the gate, and the first step of a few chains as
 * plain rows — what a contract asks and what it pays — so the tab says
 * what it is for rather than showing an empty list.
 */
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
