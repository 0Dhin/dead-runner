// v3 / Toggle — 51 × 31. The iOS switch, and the only thing that is ever
// `--switch-on` green. The game's settings are three of these and nothing
// else: there is no settings screen.

import { el } from '../el.ts';

export function toggle(on: boolean, onChange?: (on: boolean) => void): HTMLButtonElement {
  const node = el('button', {
    class: 'k-switch',
    type: 'button',
    role: 'switch',
    'aria-checked': String(on),
    onclick: () => {
      const next = node.getAttribute('aria-checked') !== 'true';
      setToggle(node, next);
      onChange?.(next);
    },
  }, el('span', 'k-switch__knob'));
  return node;
}

/** the component's own machinery, not the kit's vocabulary */
function setToggle(node: HTMLElement, on: boolean): void {
  node.setAttribute('aria-checked', String(on));
}
