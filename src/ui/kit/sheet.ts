// v3 / Sheet — the head pinned over a sheet's scroller, and the one layout
// every sheet's content takes. The shell draws both and moves them
// (`ui/sheet-drag.ts`); a screen says only what they say.

import { el, type Kid } from '../el.ts';
import { icon } from '../icon.ts';

export interface SheetHead {
  title: string;
  /** under the title: words, or a node the screen rewrites (a report's outcome) */
  line?: string | Node | undefined;
  /** before the title: a picture of what the sheet is about */
  art?: Node | null | undefined;
  /** after the title: a count, a chip */
  trail?: string | Node | null | undefined;
  /** pinned under the title with it: the pack's slots */
  pinned?: Node | null | undefined;
  /** the one control: × on a sheet that chooses or tells, Done on one that
   *  edits, none where its foot names the way back (a confirm, the pause) */
  control?: 'close' | 'done' | 'none' | undefined;
  /** the head's hairline in a tone: the hard road's danger */
  tone?: 'danger' | undefined;
}

/** The head: the grabber (a real control: a tap puts the sheet away, a drag
 *  carries it), the title row, and what is pinned under it. `close` is the
 *  sheet's own way away; `titleId` labels the dialog. */
export function sheetHead(o: SheetHead, close: () => void, titleId: string): HTMLElement {
  const control = o.control ?? 'close';
  const trail = o.trail == null ? null
    : typeof o.trail === 'string' ? el('div', { class: 'k-sheet__trail t-subhead', text: o.trail })
    : el('div', 'k-sheet__trail', o.trail);
  const line = o.line == null ? null
    : typeof o.line === 'string' ? el('div', { class: 'k-sheet__line t-footnote', text: o.line })
    : el('div', 'k-sheet__line t-footnote', o.line);
  return el('div', `k-sheet__head${o.tone ? ` k-sheet__head--${o.tone}` : ''}`,
    el('button', { class: 'k-sheet__grab', type: 'button', 'aria-label': 'Close', tabindex: -1, onclick: close }),
    el('div', 'k-sheet__bar',
      o.art ? el('div', 'k-sheet__art', o.art) : null,
      el('div', 'k-sheet__titles',
        el('h2', { class: 'k-sheet__title t-title-2', id: titleId, text: o.title }),
        line,
      ),
      trail,
      control === 'close'
        ? el('button', { class: 'k-sheet__x', type: 'button', 'aria-label': 'Close', onclick: close }, icon('close'))
        : control === 'done'
          ? el('button', { class: 'k-nav__action k-sheet__done t-headline', type: 'button', text: 'Done', onclick: close })
          : null,
    ),
    o.pinned ? el('div', 'k-sheet__pinned', o.pinned) : null,
  );
}

/** A sheet's content: one column, one gap, one inset for what does not carry
 *  its own, and the foot clear of the home indicator (the panel's). */
export function sheetBody(...kids: Kid[]): HTMLElement {
  return el('div', 'k-sheet__body', ...kids);
}
