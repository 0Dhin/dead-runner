// v3 / Poster — a place, as a card with its picture (2026-09-23).
//
// Tonight's deck is made of these, App Store Today's card read for a game:
// the photograph fills it edge to edge (`npm run studio` shoots one per
// place, in the game's own renderer), the eyebrow and the name sit at the
// top where the far end of the street is dark, and the one sentence that
// says what is different there sits at the foot over the road — so the
// middle of the picture, the crowd walking at the bearer, is never under
// type.
//
// A POSTER IS NEVER OUTLINED, whatever it has earned: a place beaten on
// every difficulty says so in its pips and its gold fact line, the chip rule
// applied to a card (`chip.ts` — rarity is a label, never a border).
//
// Two ways to be unavailable, both SHOWN: `shut` is a place you cannot play
// yet — its picture drawn dark and drained, still itself — and `empty` is a
// place not built at all, which has no picture to drain and gets the murk.

import { el, svg } from '../el.ts';

const CHEVRON = '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';

/** what the eyebrow is saying: nothing in particular, something waiting for
 *  the player (the tint), or something earned (gold) */
export type PosterTone = 'plain' | 'tint' | 'gold';

/** ONE PLACE ON A DAY'S STANDINGS, at the card's foot (2026-09-24): the
 *  Lodge's card shows three of them in place of its sentence. A place more
 *  than one below the row before it has places skipped above it, and the
 *  card draws the break */
export interface PosterRank {
  rank: number;
  name: string;
  /** the score, as the screen writes numbers */
  score: string;
  /** the player's own: lifted, the way a list lifts it */
  you?: boolean;
  /** a name hidden by reports */
  dim?: boolean;
}

export interface PosterOpts {
  /** the photograph, or null for a place not built */
  /** …or a LIVE card (`k-live`, the roster's survivor drawn by the app
   *  every frame) in place of a photograph's URL */
  art: string | HTMLElement | null;
  eyebrow: string;
  tone?: PosterTone;
  title: string;
  /** the top-right corner: the pips, or one chip */
  corner?: Node | null;
  /** what stands in the middle of a card with no picture (`empty`) */
  middle?: Node | null;
  /** the sentence at the foot, three lines at most */
  line?: string | undefined;
  /** …or in its place, a few places on a day's standings */
  ranks?: PosterRank[] | undefined;
  /** under it, small: a best, a way in — gold when it says something earned */
  fact?: string | undefined;
  factTone?: PosterTone;
  shut?: boolean;
  empty?: boolean;
  /** THE CARD'S OWN ACTION, for the card in the middle (a deck brings a
   *  neighbour in instead): a chevron after the name says there is one */
  onTap?: (() => void) | undefined;
  /** what a screen reader calls the card's button */
  label?: string;
}

export interface Poster {
  el: HTMLElement;
  /** rewrite the foot — the fact, which follows the difficulty chosen under
   *  the card, and on the Lodge the sentence or the standings, which follow
   *  the server's answer — without touching the picture: a card redrawn
   *  would flash as its picture decoded again. A key left out is left alone */
  update(o: PosterFoot): void;
}

/** the foot of a card, as `Poster.update` rewrites it */
export interface PosterFoot {
  line?: string | undefined;
  ranks?: PosterRank[] | undefined;
  fact?: string | undefined;
  factTone?: PosterTone;
}

/** the standings at a card's foot, on a ground of their own so they read
 *  over any picture — or nothing, for none */
function rankRows(ranks: PosterRank[] | undefined): HTMLElement[] {
  return (ranks ?? []).map((r, i, all) => el('li', {
    class: `k-poster__rank${r.you ? ' is-you' : ''}${r.dim ? ' is-dim' : ''}${i > 0 && r.rank > all[i - 1].rank + 1 ? ' is-after-gap' : ''}`,
  },
    el('span', { class: `k-poster__rank-n${r.rank <= 3 ? ' is-top' : ''}`, text: String(r.rank) }),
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
  const card = el('article', {
    class: `k-poster${o.shut ? ' is-shut' : ''}${o.empty ? ' is-empty' : ''}`,
    role: 'listitem',
  },
    typeof o.art === 'string' ? el('img', {
      class: 'k-poster__art',
      src: o.art,
      alt: '',
      decoding: 'async',
      draggable: 'false',
    }) : o.art ? el('div', 'k-poster__art k-poster__art--live', o.art) : null,
    el('div', 'k-poster__scrim'),
    // the eyebrow shares its row with the corner, and the name has the
    // card's whole width under them: beside a chip, "Halloway Street"
    // wrapped onto two lines on a 307-wide card
    el('div', 'k-poster__top',
      el('div', 'k-poster__bar',
        el('div', { class: `k-poster__eyebrow t-section k-poster__eyebrow--${o.tone ?? 'plain'}`, text: o.eyebrow }),
        el('div', 'k-poster__corner', o.corner ?? null),
      ),
      el('h3', 'k-poster__title t-title-1',
        el('span', { text: o.title }),
        o.onTap ? svg(18, CHEVRON, { class: 'k-poster__chev' }) : null,
      ),
    ),
    o.middle ? el('div', 'k-poster__middle', o.middle) : null,
    el('div', 'k-poster__foot', line, ranks, fact),
    // the whole card is the target, laid over it rather than wrapping it,
    // so the type keeps its own layout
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
      }
      if ('fact' in u) {
        fact.textContent = u.fact ?? '';
        fact.hidden = !u.fact;
      }
      if (u.factTone) fact.className = `k-poster__fact t-footnote k-poster__fact--${u.factTone}`;
    },
  };
}
