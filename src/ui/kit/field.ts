// v3 / Field — a text field in a grouped list: the Row's shape, with the
// title's place taken by what is typed (2026-09-23). The first thing in the
// game a player types into — a name on the standings — so it is the one
// field, and it is built to iOS's manners: 17 px so Safari does not zoom
// onto it, the caret as the focus (a ring round a field in a list is not
// what iOS draws), and a keyboard that says Done and does not autocorrect a
// name into a word.

import { el } from '../el.ts';

export interface FieldOpts {
  value: string;
  /** what the empty field shows */
  placeholder?: string | undefined;
  /** what a screen reader calls it — there is no visible label on a field
   *  in a list; the section header above says what it is */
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
