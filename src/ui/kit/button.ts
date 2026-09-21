// v3 / Button — Style = Filled · Tinted · Gray · Plain · Destructive,
// Size = Large (361 × 50) · Small (hugs × 34).
//
// The rule that comes with it: ONE primary action per screen. Never two
// Filled buttons. A card with its own action uses a Small Tinted; a screen
// with no default choice — the draft — has no Filled button at all. Gray is
// the neutral role, which is what banking scrap, leaving a run and skipping a
// draft all use: visible, never the easiest thing to press.

import { el } from '../el.ts';

export type ButtonStyle = 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive';

export interface ButtonOpts {
  text: string;
  /** a label that is DRAWN — a price with its glyph — in place of the text
   *  (which stays the accessible name) */
  label?: Node | undefined;
  style?: ButtonStyle;
  small?: boolean;
  disabled?: boolean;
  /** the screen's one primary action, or its neutral alternative. Written on
   *  the element as `data-act`, so a harness can click by ROLE rather than by
   *  copy — and so the rule that there is only ever one is visible in code. */
  role?: 'primary' | 'secondary';
  onTap?: () => void;
}

export function button(o: ButtonOpts): HTMLButtonElement {
  return el('button', {
    class: `k-btn k-btn--${o.style ?? 'gray'}${o.small ? ' k-btn--sm' : ''}`,
    type: 'button',
    disabled: o.disabled ?? false,
    ...(o.label ? { 'aria-label': o.text } : { text: o.text }),
    ...(o.role ? { 'data-act': o.role } : {}),
    ...(o.onTap ? { onclick: () => o.onTap!() } : {}),
  }, o.label ?? null);
}
