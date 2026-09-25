// v3 / Stepper — a count with a less and a more, 104 × 32 (Dread's). A row's
// detail, never a row: the row says what is counted. Each end greys out where
// it cannot go.

import { el } from '../el.ts';

export interface StepperOpts {
  value: number;
  /** the least and the most it may be stepped to */
  min?: number;
  max: number;
  /** what is being counted, for a screen reader */
  label: string;
  onStep(next: number): void;
}

export function stepper(o: StepperOpts): HTMLElement {
  const min = o.min ?? 0;
  const btn = (text: string, to: number, off: boolean, name: string): HTMLElement =>
    el('button', {
      class: 'k-step__btn', type: 'button', text, 'aria-label': name, disabled: off,
      onclick: (e: Event) => { e.stopPropagation(); o.onStep(to); },
    });
  return el('div', { class: 'k-step', role: 'group', 'aria-label': o.label },
    btn('−', o.value - 1, o.value <= min, `One less ${o.label}`),
    el('span', { class: 'k-step__n t-body', text: String(o.value), 'aria-live': 'polite' }),
    btn('+', o.value + 1, o.value >= o.max, `One more ${o.label}`),
  );
}
