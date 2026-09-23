export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
}

/** IS THIS KEY BEING TYPED INTO SOMETHING (2026-09-23): the game's keys — a
 *  shove, a serve on Space or Enter, the pause, the dev keys — are the
 *  page's, and a text field is the one place on it where a key is a letter.
 *  Space and Enter were being cancelled on the whole window, so a name with
 *  a space in it could not be typed. */
export function typing(e: KeyboardEvent): boolean {
  const t = e.target;
  return t instanceof HTMLElement && (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t.isContentEditable);
}
