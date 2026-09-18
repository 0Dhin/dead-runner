// W7 Take one, and W8 The find — the two screens between boards (docs/ui.md,
// plan §8 P5).
//
// W7 has NO FILLED BUTTON, and that is the design settling a fight for us:
// there is no default choice in a draft, so nothing on the screen may look
// like one. Each card carries its own Small Tinted *Take* in its header —
// top right, where the design draws it, not under the line with dead space
// beside it; Skip is Gray, which is the neutral role banking scrap shares
// with leaving a run.
//
// W8 is the one permanent moment in a run, so it is the one with a flourish —
// a halo of two soft rings and nothing else. No effects: a screen that earns
// its weight by being still is worth more here than one that animates.
//
// On both, the action is pinned to the FOOT. It sat under the content, which
// put it at a different height on every screen of the night.

import { CONFIG, type DropKind, type PerkTier } from '../../config.ts';
import { type Run, foundRow } from '../../meta/run.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import { button, chip, footnote, segmented, type Tone } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballArt, dropArt, paddleArt, perkGlyph } from './loadout.ts';
import './draft.css';

export interface DraftActions {
  /** answered — the run walks on to the map */
  onDone(): void;
}

export interface FindActions extends DraftActions {
  /** an item entered the permanent pool: the profile writes it down */
  onKeep(id: string): void;
}

// ── W7 ────────────────────────────────────────────────────────────────────

/** a tier ON SCREEN is a chip and a tone, never a border or a bigger card
 *  (`ui/kit/chip.ts`); a common carries no label at all, because "Common"
 *  on two of three cards is noise. Scarce borrows the perk violet, prized
 *  the gold — meanings already in force, no new colour. */
const TIER_CHIP: Record<PerkTier, { text: string; tone: Tone } | null> = {
  common: null,
  scarce: { text: 'Scarce', tone: 'perk' },
  prized: { text: 'Prized', tone: 'gold' },
};

export function takeOne(run: Run, a: DraftActions): Screen {
  const cards = run.draft().map((id) => {
    const def = CONFIG.perks[id];
    const tier = TIER_CHIP[def.tier];
    // the card leads with the perk's FOOTPRINT — the glyph every surface
    // that names a perk leads with, so a card met here is recognisable on
    // the collection's shelf and in the pause sheet
    return el('div', 'dr-card',
      el('div', 'dr-card__head',
        perkGlyph(def.slot),
        el('h3', { class: 'dr-card__name t-headline', text: def.name }),
        tier ? chip(tier.text, tier.tone) : null,
        button({ text: 'Take', style: 'tinted', small: true, onTap: () => { run.keep(id); a.onDone(); } }),
      ),
      el('p', { class: 'dr-card__line t-subhead', text: def.line }),
    );
  });

  return {
    id: 'draft',
    chrome: { scrim: 0.62 },
    body: el('div', 'dr',
      el('div', 'dr__scroll',
        el('h1', { class: 'dr__title t-title-1', text: 'Take one' }),
        el('p', { class: 'dr__sub t-subhead', text: 'It lasts until dawn.' }),
        el('div', 'dr__cards', ...cards),
        footnote('Perks vanish at dawn. Scrap does not.'),
      ),
      // Gray, and it pays: skipping is a choice with a price on it, not a
      // way out of the screen
      el('div', 'dr__foot', button({
        text: `Skip · ${CONFIG.night.pay.skip} scrap`,
        style: 'gray',
        role: 'secondary',
        onTap: () => { run.bank(); a.onDone(); },
      })),
    ),
  };
}

// ── W8 ────────────────────────────────────────────────────────────────────

/** the drops' words and shapes live in `CONFIG.drops.kinds`, read here and
 *  by the renderer alike, so the picker and the street can never disagree */
const DROPS = Object.keys(CONFIG.drops.kinds) as DropKind[];

export function theFind(run: Run, owned: readonly string[], a: FindActions): Screen {
  // THE PERMANENT HALF. A find hands over a row the player does not own yet
  // — a shield or a ball row marked `find` — and it enters the pool for good
  // with no choice in it, which is what "a find" means. When there is
  // nothing left to find it is the duplicate case the design already
  // specifies, and pays scrap instead. `Run.find` is stable for (run,
  // node), like the draft.
  const item = run.find(owned);
  const found = item ? foundRow(item) : null;
  const paid = CONFIG.night.pay.duplicate;
  let chosen: DropKind = 'pierce';

  // A Segmented, not a list of Navigation rows: these three SELECT, and a
  // chevron on each was promising they opened something. The kit already had
  // the right component — three choices, one picked — so this is one fewer
  // variant rather than one more.
  let pick = DROPS.indexOf(chosen);
  // the drop drawn AS ITSELF — the silhouette the street will show, not a
  // coloured dot, so the card teaches the shape before the board does
  const art = el('span', 'dr-drop__art');
  const line = el('p', { class: 'dr-drop__line t-subhead' });
  const show = (): void => {
    chosen = DROPS[pick];
    art.replaceChildren(dropArt(chosen));
    line.textContent = CONFIG.drops.kinds[chosen].line;
  };
  show();
  const picker = segmented({
    labels: DROPS.map((k) => CONFIG.drops.kinds[k].name),
    selected: pick,
    onPick: (i) => { pick = i; show(); },
  });

  return {
    id: 'find',
    chrome: { scrim: 0.72 },
    // the flourish: two soft rings, and that is the whole of it
    back: el('div', 'dr-halo', el('i', 'dr-halo__far'), el('i', 'dr-halo__near')),
    body: el('div', 'dr dr--find',
      el('div', 'dr__scroll',
        el('div', { class: 'dr__eyebrow t-section', text: found ? 'A find' : 'A cache' }),
        found
          ? el('div', 'dr-item', found.kind === 'paddle' ? paddleArt(found.def) : ballArt(found.id, true), el('div', 'dr-item__text',
            el('h1', { class: 'dr__title t-large-title', text: found.def.name }),
            chip(found.kind === 'paddle' ? 'Shield' : 'Ball', 'state'),
          ))
          : el('h1', { class: 'dr__title t-large-title', text: `${num(paid)} scrap` }),
        el('p', { class: 'dr__sub t-subhead', text: found ? `${found.def.line} It is yours for good.` : 'Banked. It outlives the night.' }),
        el('div', { class: 'dr__pick t-section', text: 'Carry one into the next board' }),
        picker,
        el('div', 'dr-drop__card', art, line),
      ),
      el('div', 'dr__foot', button({
        text: 'Take it into the night',
        style: 'filled',
        role: 'primary',
        onTap: () => {
          if (item) { run.keep(item); a.onKeep(item); } else run.bank();
          run.carryDrop(chosen);
          a.onDone();
        },
      })),
    ),
  };
}
