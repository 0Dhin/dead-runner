// W7 Take one, and W8 The find — the two screens between boards (docs/screens/draft.md,
// plan §8 P5).
//
// W7 has NO FILLED BUTTON, and that is the design settling a fight for us:
// there is no default choice in a draft, so nothing on the screen may look
// like one. THE CARD IS THE ACTION (2026-09-21): a tap anywhere on a card
// takes it — it lifts, the other two fall back, and the run walks on. It
// carried a Small Tinted *Take* in its header until then, which made the
// choice a two-step on a target a few millimetres wide beside the thing
// being chosen; the whole card is what the eye has already picked. Skip is
// Gray at the foot, which is the neutral role banking scrap shares with
// leaving a run — and the one button left on the screen.
//
// W8 is the one permanent moment in a run, so it is the one with a flourish —
// a halo of two soft rings and nothing else. No effects: a screen that earns
// its weight by being still is worth more here than one that animates.
//
// On both, the action is pinned to the FOOT. It sat under the content, which
// put it at a different height on every screen of the night.

import { CONFIG, DROP_KINDS, type BallKind, type DropKind, type PerkTier } from '../../config.ts';
import { type Run, type Ware, foundRow } from '../../meta/run.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import { type Tone, button, chip, scrap, segmented } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballArt, dropArt, paddleArt, perkGlyph } from './loadout.ts';
import './draft.css';

export interface DraftActions {
  /** answered — the run walks on to the map */
  onDone(): void;
  /** the take's own cue, when the app has an instrument for it */
  sound?(key: 'equip'): void;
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
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let taken = false;
  const cards: HTMLButtonElement[] = run.draft().map((id) => {
    const def = CONFIG.perks[id];
    const tier = TIER_CHIP[def.tier];
    // the card leads with the perk's FOOTPRINT — the glyph every surface
    // that names a perk leads with, so a card met here is recognisable on
    // the collection's shelf and in the pause sheet. It is a BUTTON: the
    // whole card takes, and `data-quiet` keeps the shell's tap off it so
    // the take's own cue is the only thing heard.
    const card = el('button', { class: 'dr-card', type: 'button', 'data-perk': id, 'data-quiet': '' },
      el('div', 'dr-card__head',
        perkGlyph(def.slot),
        el('h3', { class: 'dr-card__name t-headline', text: def.name }),
        tier ? chip(tier.text, tier.tone) : null,
      ),
      el('p', { class: 'dr-card__line t-subhead', text: def.line }),
    );
    card.addEventListener('click', () => {
      if (taken) return;
      taken = true;
      a.sound?.('equip');
      // the chosen one lifts and the others fall back, then the run walks
      // on — the beat is the card being seen to go, not a wait
      for (const c of cards) { c.classList.toggle('is-taken', c === card); c.classList.toggle('is-passed', c !== card); c.disabled = true; }
      const go = (): void => { run.keep(id); a.onDone(); };
      if (reduce) go(); else window.setTimeout(go, 260);
    });
    return card;
  });

  return {
    id: 'draft',
    chrome: { scrim: 0.62 },
    body: el('div', 'dr',
      el('div', 'dr__scroll',
        el('h1', { class: 'dr__title t-title-1', text: 'Take one' }),
        el('p', { class: 'dr__sub t-subhead', text: 'Tap a card. It lasts until dawn.' }),
        el('div', 'dr__cards', ...cards),
      ),
      // Gray, and it pays: skipping is a choice with a price on it, not a
      // way out of the screen
      el('div', 'dr__foot', button({
        text: `Skip · ${CONFIG.night.pay.skip} scrap`,
        label: el('span', null, 'Skip · ', scrap(CONFIG.night.pay.skip)),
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

export function theFind(run: Run, owned: readonly string[], mine: readonly BallKind[], a: FindActions): Screen {
  // THE PERMANENT HALF. A find hands over a row the player does not own yet
  // — a shield or a ball row marked `find` — and it enters the pool for good
  // with no choice in it, which is what "a find" means. When there is
  // nothing left to find it is the duplicate case the design already
  // specifies, and pays scrap instead. `Run.find` is stable for (run,
  // node), like the draft.
  const item = run.find(owned);
  const found = item ? foundRow(item) : null;
  // …AND WITH NOTHING LEFT TO FIND, A CACHE OF BALLS for the pack
  // (2026-09-24), where it paid a flat handful of scrap; the scrap is left
  // only for a player with no ball but the Standard
  const cache = found ? null : run.cache(mine);
  const paid = CONFIG.night.pay.duplicate;
  let chosen: DropKind = 'pierce';

  // A Segmented, not a list of Navigation rows: these three SELECT, and a
  // chevron on each was promising they opened something. The kit already had
  // the right component — three choices, one picked — so this is one fewer
  // variant rather than one more.
  let pick = DROP_KINDS.indexOf(chosen);
  // the drop drawn AS ITSELF — the silhouette the street will show, not a
  // coloured dot, so the card teaches the shape before the board does
  const art = el('span', 'dr-drop__art');
  const line = el('p', { class: 'dr-drop__line t-subhead' });
  const show = (): void => {
    chosen = DROP_KINDS[pick];
    art.replaceChildren(dropArt(chosen));
    line.textContent = CONFIG.drops.kinds[chosen].line;
  };
  show();
  const picker = segmented({
    labels: DROP_KINDS.map((k) => CONFIG.drops.kinds[k].name),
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
          ? el('div', 'dr-item', found.kind === 'paddle' ? paddleArt(found.id, true) : ballArt(found.id, true), el('div', 'dr-item__text',
            el('h1', { class: 'dr__title t-large-title', text: found.def.name }),
            chip(found.kind === 'paddle' ? 'Shield' : 'Ball', 'state'),
          ))
          : cache
            ? el('div', 'dr-item', ballArt(cache.ball, true), el('div', 'dr-item__text',
              el('h1', { class: 'dr__title t-large-title', text: `${CONFIG.balls[cache.ball].name} ×${cache.n}` }),
              chip('Into the pack', 'tint'),
            ))
            : el('h1', { class: 'dr__title t-large-title' }, scrap(paid)),
        el('p', {
          class: 'dr__sub t-subhead',
          text: found ? `${found.def.hook} Yours for good.` : cache ? `${CONFIG.balls[cache.ball].hook} Home with you at dawn.` : 'Banked. Scrap outlives the night.',
        }),
        el('div', { class: 'dr__pick t-section', text: 'Carry one into the next board' }),
        picker,
        el('div', 'dr-drop__card', art, line),
      ),
      el('div', 'dr__foot', button({
        text: 'Take it into the night',
        style: 'filled',
        role: 'primary',
        onTap: () => {
          if (item) { run.keep(item); a.onKeep(item); } else if (cache) run.takeCache(cache); else run.bank();
          run.carryDrop(chosen);
          a.onDone();
        },
      })),
    ),
  };
}

// ── the trader (2026-09-24) ───────────────────────────────────────────────

export interface TraderActions extends DraftActions {
  /** a ware bought: the stall is redrawn with it */
  onBuy(): void;
}

/** A WARE AS A ROW: what it is, drawn as itself where it has a shape, what
 *  it does, and the one button that buys it — or why it cannot be */
function wareRow(run: Run, w: Ware, i: number, a: TraderActions): HTMLElement {
  const bought = run.bought.includes(i);
  const art = w.kind === 'balls' ? ballArt(w.ball) : w.kind === 'drop' ? dropArt(w.drop) : el('span', 'dr-ware__pips', ...Array.from({ length: w.n }, () => el('i')));
  const title = w.kind === 'balls' ? `${CONFIG.balls[w.ball].name} ×${w.n}` : w.kind === 'pips' ? `${w.n} shield pips` : CONFIG.drops.kinds[w.drop].name;
  const line = w.kind === 'balls' ? `Into the pack. ${CONFIG.balls[w.ball].hook}` : w.kind === 'pips' ? 'Back on the shield, now.' : 'Falls at the next board’s opening.';
  const why = run.canBuy(w, i) ? null
    : bought ? 'Bought'
      : w.price > run.scrap ? `${num(w.price - run.scrap)} short`
        : w.kind === 'pips' ? 'The shield is whole' : 'Already carrying one';
  return el('div', `dr-ware${bought ? ' dr-ware--bought' : ''}`,
    el('div', 'dr-ware__art', art),
    el('div', 'dr-ware__text',
      el('div', { class: 'dr-ware__name t-body', text: title }),
      el('div', { class: 'dr-ware__line t-footnote', text: line }),
    ),
    why
      ? el('div', { class: 'dr-ware__why t-footnote', text: why })
      : button({
        text: `${num(w.price)} scrap`, label: scrap(w.price), style: 'tinted', small: true,
        onTap: () => { if (run.buy(w, i)) { a.sound?.('equip'); a.onBuy(); } },
      }),
  );
}

/** THE TRADER: a stall at the end of a trader board, selling for what the
 *  night has earned — which lands as each board clears. Walking on answers
 *  it; nothing is owed for leaving empty-handed. */
export function theTrader(run: Run, mine: readonly BallKind[], a: TraderActions): Screen {
  const wares = run.wares(mine);
  return {
    id: 'trader',
    chrome: { scrim: 0.72 },
    back: el('div', 'dr-halo', el('i', 'dr-halo__far'), el('i', 'dr-halo__near')),
    body: el('div', 'dr dr--find',
      el('div', 'dr__scroll',
        el('div', { class: 'dr__eyebrow t-section', text: 'A trader' }),
        el('h1', { class: 'dr__title t-large-title' }, scrap(run.scrap)),
        el('p', { class: 'dr__sub t-subhead', text: 'What the night has earned. Spend it here, or carry it on.' }),
        el('div', 'dr-wares', ...wares.map((w, i) => wareRow(run, w, i, a))),
      ),
      el('div', 'dr__foot', button({
        text: 'Walk on', style: 'filled', role: 'primary',
        onTap: () => { run.bank(); a.onDone(); },
      })),
    ),
  };
}
