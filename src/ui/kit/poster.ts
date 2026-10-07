// v3 / Poster — a place as a card with its picture (Tonight's deck). The
// photograph fills it; the type sits where the picture is dark, the name at
// the top and the one sentence at the foot, so the crowd in the middle is
// never under type. Never outlined, whatever it has earned (the pips and a
// gold fact say it). `shut` is drawn dark and drained.

import { el, svg } from '../el.ts';
import { face, initialOf, type Face } from './row.ts';

const CHEVRON = '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';

/** the eyebrow's tone: plain, waiting for the player (tint), or earned (gold) */
export type PosterTone = 'plain' | 'tint' | 'gold';

/** one place on a day's standings at the card's foot; a place more than one
 *  below the row before has a break drawn above it */
export interface PosterRank {
  rank: number;
  name: string;
  /** the score, as the screen writes numbers */
  score: string;
  /** the player's own: lifted, the way a list lifts it */
  you?: boolean;
  /** a name hidden by reports */
  dim?: boolean;
  /** their face beside the place, when the day has faces */
  face?: Face | undefined;
}

export interface PosterOpts {
  /** the photograph, a live card (`k-live`, the roster's), or null where
   *  there is no picture of it */
  art: string | HTMLElement | null;
  eyebrow: string;
  tone?: PosterTone;
  title: string;
  /** the top-right corner: the pips, or one chip */
  corner?: Node | null;
  /** the sentence at the foot, three lines at most */
  line?: string | undefined;
  /** …or in its place, a few places on a day's standings */
  ranks?: PosterRank[] | undefined;
  /** under it, small: a best, a way in — gold when it says something earned */
  fact?: string | undefined;
  factTone?: PosterTone;
  shut?: boolean;
  /** the card's own action, for the card in the middle; a chevron after the
   *  name says there is one */
  onTap?: (() => void) | undefined;
  /** what a screen reader calls the card's button */
  label?: string;
  /** the card as the head of a place's own page: not one of a deck, and its
   *  name the page's title */
  hero?: boolean;
}

export interface Poster {
  el: HTMLElement;
  /** rewrite the foot without touching the picture (a redrawn card flashes
   *  as its picture decodes). A key left out is left alone. */
  update(o: PosterFoot): void;
}

/** the foot of a card, as `Poster.update` rewrites it */
export interface PosterFoot {
  line?: string | undefined;
  ranks?: PosterRank[] | undefined;
  fact?: string | undefined;
  factTone?: PosterTone;
}

/** the standings at a card's foot, on a ground of their own */
function rankRows(ranks: PosterRank[] | undefined): HTMLElement[] {
  return (ranks ?? []).map((r, i, all) => el('li', {
    class: `k-poster__rank${r.you ? ' is-you' : ''}${r.dim ? ' is-dim' : ''}${i > 0 && r.rank > all[i - 1].rank + 1 ? ' is-after-gap' : ''}`,
  },
    el('span', { class: `k-poster__rank-n${r.rank <= 3 ? ' is-top' : ''}`, text: String(r.rank) }),
    ...(all.some((x) => x.face) ? [face(r.face ?? { src: null, initial: initialOf(r.name) }, 20)] : []),
    el('span', { class: 'k-poster__rank-name', text: r.name }),
    el('span', { class: 'k-poster__rank-score', text: r.score }),
  ));
}

export function poster(o: PosterOpts): Poster {
  const fact = el('div', { class: `k-poster__fact t-footnote k-poster__fact--${o.factTone ?? 'plain'}`, text: o.fact ?? '' });
  fact.hidden = !o.fact;
  const line = el('p', { class: 'k-poster__line t-subhead', text: o.line ?? '' });
  line.hidden = !o.line;
  const ranks = el('ol', { class: 'k-poster__ranks t-footnote', 'aria-label': 'Standings' }, ...rankRows(o.ranks));
  ranks.hidden = !o.ranks?.length;
  ranks.classList.toggle('k-poster__ranks--faced', !!o.ranks?.some((r) => r.face));
  const card = el('article', {
    class: `k-poster${o.shut ? ' is-shut' : ''}`,
    ...(o.hero ? {} : { role: 'listitem' }),
  },
    typeof o.art === 'string' ? el('img', {
      class: 'k-poster__art',
      src: o.art,
      alt: '',
      decoding: 'async',
      draggable: 'false',
    }) : o.art ? el('div', 'k-poster__art k-poster__art--live', o.art) : null,
    el('div', 'k-poster__scrim'),
    // the eyebrow shares its row with the corner, so the name has the whole
    // width (beside a chip it wrapped)
    el('div', 'k-poster__top',
      el('div', 'k-poster__bar',
        el('div', { class: `k-poster__eyebrow t-section k-poster__eyebrow--${o.tone ?? 'plain'}`, text: o.eyebrow }),
        el('div', 'k-poster__corner', o.corner ?? null),
      ),
      el(o.hero ? 'h1' : 'h3', `k-poster__title ${o.hero ? 't-large-title' : 't-title-1'}`,
        el('span', { text: o.title }),
        o.onTap ? svg(18, CHEVRON, { class: 'k-poster__chev' }) : null,
      ),
    ),
    el('div', 'k-poster__foot', line, ranks, fact),
    // the target is laid over the card, so the type keeps its own layout
    o.onTap ? el('button', {
      class: 'k-poster__hit', type: 'button', 'aria-label': o.label ?? o.title,
      onclick: () => o.onTap!(),
    }) : null,
  );
  return {
    el: card,
    update(u) {
      if ('line' in u) {
        line.textContent = u.line ?? '';
        line.hidden = !u.line;
      }
      if ('ranks' in u) {
        ranks.replaceChildren(...rankRows(u.ranks));
        ranks.hidden = !u.ranks?.length;
        ranks.classList.toggle('k-poster__ranks--faced', !!u.ranks?.some((r) => r.face));
      }
      if ('fact' in u) {
        fact.textContent = u.fact ?? '';
        fact.hidden = !u.fact;
      }
      if (u.factTone) fact.className = `k-poster__fact t-footnote k-poster__fact--${u.factTone}`;
    },
  };
}
