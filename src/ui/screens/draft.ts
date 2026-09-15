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

import { CONFIG, type DropKind } from '../../config.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { num } from '../format.ts';
import { button, footnote, segmented } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import './draft.css';

export interface DraftActions {
  /** answered — the run walks on to the map */
  onDone(): void;
}

// ── W7 ────────────────────────────────────────────────────────────────────

export function takeOne(run: Run, a: DraftActions): Screen {
  const cards = run.draft().map((id) => {
    const def = CONFIG.perks[id];
    return el('div', 'dr-card',
      el('div', 'dr-card__head',
        el('h3', { class: 'dr-card__name t-headline', text: def.name }),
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

const DROPS: { kind: DropKind; name: string; line: string }[] = [
  { kind: 'multi', name: 'Multi-ball', line: 'Splits every ball in play the moment you catch it.' },
  { kind: 'pierce', name: 'Pierce', line: 'Eight seconds of a ball that does not stop at the first body.' },
  { kind: 'blast', name: 'Blast', line: 'One charge. The next contact takes everything around it.' },
];

export function theFind(run: Run, a: DraftActions): Screen {
  // The permanent half of a find needs somewhere to keep it and something to
  // keep — P6's profile and P9's item rows. Until they land every find is the
  // duplicate case the design already specifies, which pays scrap, so the
  // screen is honest rather than a placeholder for a thing that does nothing.
  const paid = CONFIG.night.pay.duplicate;
  let chosen: DropKind = 'pierce';

  // A Segmented, not a list of Navigation rows: these three SELECT, and a
  // chevron on each was promising they opened something. The kit already had
  // the right component — three choices, one picked — so this is one fewer
  // variant rather than one more.
  let pick = DROPS.findIndex((d) => d.kind === chosen);
  const dot = el('span', 'dr-drop');
  const line = el('p', { class: 'dr-drop__line t-subhead' });
  const show = (): void => {
    const d = DROPS[pick];
    chosen = d.kind;
    dot.style.setProperty('--drop', `var(--drop-${d.kind})`);
    line.textContent = d.line;
  };
  show();
  const picker = segmented({
    labels: DROPS.map((d) => d.name),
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
        el('div', { class: 'dr__eyebrow t-section', text: 'A cache' }),
        el('h1', { class: 'dr__title t-large-title', text: `${num(paid)} scrap` }),
        el('p', { class: 'dr__sub t-subhead', text: 'Banked. It outlives the night.' }),
        el('div', { class: 'dr__pick t-section', text: 'Carry one into the next board' }),
        picker,
        el('div', 'dr-drop__card', dot, line),
      ),
      el('div', 'dr__foot', button({
        text: 'Take it into the night',
        style: 'filled',
        role: 'primary',
        onTap: () => { run.bank(); run.carryDrop(chosen); a.onDone(); },
      })),
    ),
  };
}
