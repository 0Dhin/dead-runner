// v3 / Field — a text field in a grouped list, the Row's shape with the title
// replaced by what is typed. iOS's manners: 17 px so Safari does not zoom, the
// caret as the focus (no ring), Done on the keyboard, no autocorrect.

import { el } from '../el.ts';

export interface FieldOpts {
  value: string;
  /** what the empty field shows */
  placeholder?: string | undefined;
  /** what a screen reader calls it; the section header above is the visible label */
  label: string;
  maxLength?: number | undefined;
  onInput?: ((value: string) => void) | undefined;
  /** Return on the keyboard */
  onDone?: ((value: string) => void) | undefined;
}

export function field(o: FieldOpts): { node: HTMLElement; input: HTMLInputElement } {
  const input = el('input', {
    class: 'k-field__input t-body',
    type: 'text',
    value: o.value,
    'aria-label': o.label,
    autocomplete: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: 'done',
    ...(o.placeholder ? { placeholder: o.placeholder } : {}),
    ...(o.maxLength ? { maxlength: String(o.maxLength) } : {}),
  });
  input.addEventListener('input', () => o.onInput?.(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); o.onDone?.(input.value); }
  });
  return { node: el('div', 'k-field', input), input };
}
