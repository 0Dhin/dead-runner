// The screen stack. A screen never paints its own chrome: it declares a nav
// bar, a tab bar or a sheet and the shell draws them. Nothing here knows what
// a board, a night or a run is (docs/systems/shell-and-kit.md).

import './shell.css';
import { el } from './el.ts';
import { navBar, sheetHead, tabBar, type NavOpts, type SheetHead, type TabId } from './kit/index.ts';
import { dragSheet } from './sheet-drag.ts';

/** A sheet: translucent material over what is behind, bottom-anchored, its
 *  head pinned. Every sheet is put away the same ways — a drag down, its
 *  grabber, its head's control, a tap outside, Escape, the system's back —
 *  and every one of them is `onClose`, what putting it away means. */
export interface SheetChrome extends SheetHead {
  onClose(): void;
  /** a tap outside puts it away; not on the pause, where a thumb meant for
   *  the board would */
  ground?: boolean;
}

export interface Chrome {
  nav?: NavOpts;
  tabs?: { active: TabId; onPick(id: TabId): void; dots?: TabId[] | undefined };
  /** a sheet; without it the screen is a page */
  sheet?: SheetChrome;
  /** how black the ground behind goes, 0..1 — stated against the board. */
  scrim?: number;
  /** this screen covers the board completely, so the renderer may rest. */
  opaque?: boolean;
}

export interface Screen {
  /** what `top()` reports. The game's own policy keys off this. */
  id: string;
  chrome?: Chrome;
  body: Node;
  /** full-bleed behind the panel (the start menu's murk) */
  back?: Node;
  /** anything the screen has to let go of when it leaves */
  release?(): void;
}

export type ScreenFactory = () => Screen;

export interface Shell {
  push(make: ScreenFactory): void;
  /** swap the top of the stack — the same screen redrawn with new state keeps
   *  its scroll and arrives silently */
  replace(make: ScreenFactory): void;
  pop(): void;
  /** back to the board */
  clear(): void;
  /** the id on top, or null when nothing covers the game */
  top(): string | null;
  /** is anything on the stack hiding the board entirely? */
  covered(): boolean;
  /** how many screens are stacked — 1 is a tab, more is pushed over one */
  depth(): number;
  /** redraw the whole stack with new state, in place and without motion —
   *  a change on a pushed page must redraw what is beneath it too. */
  rebuild(makes: ScreenFactory[]): void;
}

/** how a screen comes and goes: a sheet rises, a page pushed over another
 *  slides, a page over the bare board fades */
type Kind = 'rise' | 'push' | 'fade';

const kindOf = (screen: Screen, over: boolean): Kind => (screen.chrome?.sheet ? 'rise' : over ? 'push' : 'fade');

/** how a screen arrives, or null for none. The same screen redrawn is not an
 *  arrival; nor is a page replacing another, whose fade would take the scrim
 *  with it and flash the street. */
function enterOf(screen: Screen, prev: Screen | null, over: boolean): Kind | null {
  if (prev && prev.id === screen.id) return null;
  const kind = kindOf(screen, over);
  if (kind !== 'rise' && prev) return null;
  return kind;
}

/** A screen arriving (and how) and one popped off. A replacement and a
 *  rebuild arrive silently. */
export interface ShellHooks {
  enter?(how: Kind): void;
  leave?(): void;
}

interface Layer {
  screen: Screen;
  layer: HTMLElement;
  kind: Kind;
  /** what had focus when a sheet arrived, given it back when it goes */
  opener: HTMLElement | null;
}

/** a layer on its way out: the depth it left, and its end */
interface Departure { depth: number; layer: HTMLElement; anims: Animation[] }

const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** a sheet leaves at the rise's pace over its whole height, less for what a
 *  drag already took, never so quick it snaps */
const SHEET_OUT = 240;
const SHEET_OUT_MIN = 120;
/** the way out: a sheet falls away, gathering speed; a page eases off */
const OUT = 'cubic-bezier(0.4, 0, 1, 1)';

export function createShell(host: HTMLElement = document.body, hooks: ShellHooks = {}): Shell {
  const root = el('div', { class: 'sh-root', id: 'shell' });
  // A leaving layer plays its exit here, above the stack and outside it, so
  // `.sh-layer:last-child` is always the live top and never a layer going.
  const exits = el('div', { class: 'sh-exits', 'aria-hidden': true });
  host.append(root, exits);
  const stack: Layer[] = [];
  /** The screen that just left, until the end of this turn (a microtask). A
   *  caller that clears and then mounts is a replacement too (`enterOf`). */
  let leaving: Screen | null = null;
  let departing: Departure | null = null;
  let titles = 0;

  function draw(screen: Screen, over: boolean, prev: Screen | null, still: boolean): { layer: HTMLElement; kind: Kind } {
    const c = screen.chrome ?? {};
    const sheet = c.sheet ?? null;
    const body = el('div', 'sh-body', screen.body);
    // scrolled, the page's top edge fades rather than cutting a line under the title
    body.addEventListener('scroll', () => body.classList.toggle('is-scrolled', body.scrollTop > 0), { passive: true });
    const titleId = `sh-title-${++titles}`;
    const close = (): void => sheet?.onClose();
    const head = sheet ? sheetHead(sheet, close, titleId) : null;
    const panel = el('div', sheet
      ? { class: 'sh-panel sh-panel--sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: -1 }
      : 'sh-panel sh-panel--page',
    head,
    c.nav ? navBar(c.nav) : null,
    body,
    c.tabs ? tabBar(c.tabs.active, c.tabs.onPick, c.tabs.dots) : null,
    );
    const ground = el('div', {
      class: 'sh-ground',
      style: c.scrim ? `background: rgba(0,0,0,${c.scrim})` : '',
    });
    // outside the sheet is only ever the ground: a tap on the sheet itself is its own
    if (sheet && sheet.ground !== false) ground.addEventListener('click', close);
    if (sheet && head) dragSheet(panel, head, body, ground, close);
    const kind = kindOf(screen, over);
    const enter = still ? null : enterOf(screen, prev, over);
    if (enter) hooks.enter?.(enter);
    const layer = el('div', { class: `sh-layer${enter ? ` sh-layer--${enter}` : ''}`, 'data-screen': screen.id }, ground, screen.back ?? null, panel);
    return { layer, kind };
  }

  /** After every push and pop. The top's id goes on the document, where CSS
   *  hides the board's HUD. Every layer below the top goes inert: it stays in
   *  the DOM, and a button under another screen is otherwise still focusable
   *  and still the first thing a selector finds. */
  function announce(): void {
    const top = stack.length ? stack[stack.length - 1] : null;
    if (top) document.documentElement.dataset.screen = top.screen.id;
    else delete document.documentElement.dataset.screen;
    stack.forEach((s, i) => {
      s.layer.inert = i < stack.length - 1;
      // a sheet over a tabbed page ends its content above the bar beneath
      s.layer.classList.toggle('sh-layer--overtabs',
        !!s.screen.chrome?.sheet && stack.slice(0, i).some((b) => !!b.screen.chrome?.tabs));
      // A scrim is stated against the board, so a page above the bottom gets
      // the base black behind it; a sheet stays see-through over what is beneath.
      s.layer.classList.toggle('sh-layer--over', i > 0 && !s.screen.chrome?.sheet);
    });
  }

  /** a departure finished at once: its layer gone, its motion stopped */
  function land(): void {
    if (!departing) return;
    for (const a of departing.anims) a.cancel();
    departing.layer.remove();
    departing = null;
  }

  function mount(make: ScreenFactory, prev: Screen | null = null, still = false): void {
    // a layer mounted, in the same turn, at the depth one just left is its
    // replacement: the one leaving goes at once rather than under it
    if (departing && leaving && departing.depth === stack.length) land();
    const screen = make();
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const { layer, kind } = draw(screen, stack.length > 0, prev ?? leaving, still);
    root.append(layer);
    stack.push({ screen, layer, kind, opener: screen.chrome?.sheet ? opener : null });
    announce();
    // a sheet takes focus as it arrives, so a key or a reader starts in it
    if (screen.chrome?.sheet && !still && !prev) layer.querySelector<HTMLElement>('.sh-panel')?.focus({ preventScroll: true });
  }

  /** Take the top off: at once, or (`go`) the way it came, from wherever it
   *  is — a sheet from where a drag left it. */
  function unmount(go: boolean): Layer | null {
    const top = stack.pop();
    if (!top) return null;
    // the first to go is the one the player was looking at
    if (!leaving) {
      leaving = top.screen;
      queueMicrotask(() => { leaving = null; });
    }
    top.screen.release?.();
    if (go && !reduced()) depart(top, stack.length);
    else top.layer.remove();
    // the layer under it leaves `inert` in `announce`, and an inert opener
    // cannot take the focus back
    announce();
    if (top.opener?.isConnected) top.opener.focus({ preventScroll: true });
    return top;
  }

  function depart(top: Layer, depth: number): void {
    land();
    const { layer, kind } = top;
    const panel = layer.querySelector<HTMLElement>('.sh-panel')!;
    const ground = layer.querySelector<HTMLElement>('.sh-ground')!;
    // read where it is before it moves: a drag's offset, or a rise under way
    const at = getComputedStyle(panel).translate;
    const fade = getComputedStyle(ground).opacity;
    // out of the stack: no selector for the top, no taps, no arrival replayed
    layer.inert = true;
    layer.removeAttribute('data-screen');
    layer.classList.remove('sh-layer', 'sh-layer--rise', 'sh-layer--push', 'sh-layer--fade');
    layer.classList.add('sh-gone');
    exits.append(layer);
    let anims: Animation[];
    if (kind === 'rise') {
      const h = Math.max(1, panel.offsetHeight);
      const y = at === 'none' ? 0 : parseFloat(at.split(' ')[1] ?? '0') || 0;
      const t = Math.max(SHEET_OUT_MIN, SHEET_OUT * (1 - Math.max(0, y) / h));
      const o = { duration: t, easing: OUT, fill: 'forwards' as const };
      anims = [
        panel.animate([{ translate: `0 ${y}px` }, { translate: '0 100%' }], o),
        ground.animate([{ opacity: fade }, { opacity: 0 }], o),
      ];
    } else if (kind === 'push') {
      const o = { duration: 200, easing: OUT, fill: 'forwards' as const };
      anims = [panel.animate([{ translate: '0 0', opacity: 1 }, { translate: '28px 0', opacity: 0 }], o)];
    } else {
      anims = [layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: OUT, fill: 'forwards' })];
    }
    const me: Departure = { depth, layer, anims };
    departing = me;
    void Promise.all(anims.map((a) => a.finished)).then(() => {
      if (departing === me) land();
    }, () => { /* cancelled: landed already */ });
  }

  /** the scroll a redrawn screen had, given back to it */
  function keepScroll(id: string, top: number): void {
    const now = stack[stack.length - 1];
    const body = now?.layer.querySelector('.sh-body');
    if (body && now.screen.id === id && top > 0) body.scrollTop = top;
  }
  const scrollOf = (s: Layer | undefined): number => s?.layer.querySelector('.sh-body')?.scrollTop ?? 0;

  /** The system's back — Android's, a browser's, a swipe from the edge —
   *  puts away the sheet on top. Each sheet on the stack owns one history
   *  entry; a sheet put away another way gives its entry back. */
  const backs = (() => {
    let owned = 0;
    let quiet = 0;
    const sheets = (): number => stack.reduce((n, s) => n + (s.screen.chrome?.sheet ? 1 : 0), 0);
    window.addEventListener('popstate', () => {
      if (quiet > 0) { quiet--; return; }
      owned = Math.max(0, owned - 1);
      const top = stack[stack.length - 1];
      if (top?.screen.chrome?.sheet) top.screen.chrome.sheet.onClose();
      backs.match();
    });
    return {
      match(): void {
        const want = sheets();
        while (owned < want) { history.pushState({ sheet: ++owned }, ''); }
        if (owned > want) {
          const n = owned - want;
          owned = want;
          quiet++;
          history.go(-n);
        }
      },
    };
  })();

  // Escape puts away the sheet on top, as its own control would, and only it:
  // heard first and kept, or the board's own Escape (a pause's toggle) would
  // undo what putting the pause away just did
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing || e.repeat) return;
    const sheet = stack[stack.length - 1]?.screen.chrome?.sheet;
    if (!sheet) return;
    e.preventDefault();
    e.stopPropagation();
    sheet.onClose();
  }, true);

  // every change to the stack settles the history entries once, at its end
  const settled = <A extends unknown[]>(f: (...a: A) => void) => (...a: A): void => { f(...a); backs.match(); };

  return {
    push: settled((make: ScreenFactory) => mount(make)),
    replace: settled((make: ScreenFactory) => {
      const prev = stack.length ? stack[stack.length - 1] : undefined;
      const top = scrollOf(prev);
      if (prev) unmount(false);
      mount(make, prev?.screen ?? null);
      if (!prev) return;
      keepScroll(prev.screen.id, top);
      // the same sheet redrawn still gives focus back to what opened it
      const now = stack[stack.length - 1];
      if (now.screen.id === prev.screen.id) now.opener = prev.opener;
    }),
    pop: settled(() => {
      const had = unmount(true) !== null;
      if (had) hooks.leave?.();
    }),
    clear: settled(() => {
      // the top goes the way it came; what was under it is uncovered with it
      if (stack.length) unmount(true);
      while (stack.length) unmount(false);
      announce();
    }),
    top: () => (stack.length ? stack[stack.length - 1].screen.id : null),
    covered: () => stack.some((s) => s.screen.chrome?.opaque === true),
    depth: () => stack.length,
    rebuild: settled((makes: ScreenFactory[]) => {
      // A layer drawn again as the same screen at the same depth keeps its
      // scroll, or a switch at a page's foot jumps it to the top.
      const was = stack.map((s) => ({ id: s.screen.id, top: scrollOf(s) }));
      // unmount and mount in one synchronous block, so nothing paints between
      while (stack.length) unmount(false);
      makes.forEach((make, i) => {
        mount(make, null, true);
        if (was[i]) keepScroll(was[i].id, was[i].top);
      });
    }),
  };
}
