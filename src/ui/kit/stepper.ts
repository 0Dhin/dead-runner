// v3 / Stepper (2026-09-24) — a count with a less and a more, 104 × 32: the
// pack's. It is a ROW'S DETAIL, never a row of its own, so the row still says
// what is being counted and the stepper only how many. Each end greys out
// where it cannot go, and says why in nothing but that — a pack that is full
// has every more greyed, and the header above it already says four of four.

import { el } from '../el.ts';

export interface StepperOpts {
  value: number;
  /** the least and the most it may be stepped to */
  min?: number;
  max: number;
  /** what is being counted, for a screen reader: "Wildfire in the pack" */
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
