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
  style?: ButtonStyle;
  small?: boolean;
  disabled?: boolean;
  onTap?: () => void;
}

export function button(o: ButtonOpts): HTMLButtonElement {
  return el('button', {
    class: `k-btn k-btn--${o.style ?? 'gray'}${o.small ? ' k-btn--sm' : ''}`,
    type: 'button',
    disabled: o.disabled ?? false,
    text: o.text,
    ...(o.onTap ? { onclick: () => o.onTap!() } : {}),
  });
}
