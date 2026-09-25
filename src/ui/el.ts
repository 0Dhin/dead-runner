// The view layer's machinery, with no framework on purpose: a screen builds
// its nodes once and updates them through handles it kept, so nothing diffs
// a tree every frame while the game draws a horde.

export type Kid = Node | string | number | false | null | undefined;

/** Attributes, in one bag. A function value whose key starts with `on` is a
 *  listener (`onclick`); `text` sets textContent; everything else is an
 *  attribute, and `false`/`null`/`undefined` removes it. */
export type Attrs = Record<string, string | number | boolean | null | undefined | EventListener>;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Attrs | string | null,
  ...kids: Kid[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (typeof attrs === 'string') node.className = attrs;
  else if (attrs) set(node, attrs);
  add(node, kids);
  return node;
}

/** the same bag, applied to a node that already exists */
export function set(node: Element, attrs: Attrs): void {
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === 'function') node.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'text') node.textContent = v == null || v === false ? '' : String(v);
    else if (v === false || v == null) node.removeAttribute(k);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
}

export function add(node: Element, kids: Kid[]): void {
  for (const kid of kids) {
    if (kid === false || kid == null) continue;
    node.append(kid instanceof Node ? kid : String(kid));
  }
}

/** replace a node's children; nothing else in the app touches innerHTML */
export function fill(node: Element, ...kids: Kid[]): void {
  node.replaceChildren();
  add(node, kids);
}

/** an inline SVG glyph (an icon font would be a binary, and `ASSETS.md` is the gate) */
export function svg(size: number, path: string, attrs: Attrs = {}): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = path;
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) s.setAttribute(k, String(v));
  return s;
}
