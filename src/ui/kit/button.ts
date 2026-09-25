// v3 / Button — Style = Filled · Tinted · Gray · Plain · Destructive,
// Size = Large (361 × 50) · Small (hugs × 34).
//
// One primary action per screen, never two Filled buttons. A card with its
// own action uses a Small Tinted; a screen with no default (the draft) has no
// Filled button. Gray is the neutral role: visible, never the easiest press.

import { el } from '../el.ts';

export type ButtonStyle = 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive';

export interface ButtonOpts {
  text: string;
  /** a drawn label (a price with its glyph) in place of the text, which stays
   *  the accessible name */
  label?: Node | undefined;
  style?: ButtonStyle;
  small?: boolean;
  disabled?: boolean;
  /** the screen's one primary action, or its neutral alternative, written as
   *  `data-act` so a harness clicks by role rather than by copy */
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
