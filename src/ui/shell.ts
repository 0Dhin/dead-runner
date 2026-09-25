// The screen stack. A screen never paints its own chrome: it declares a nav
// bar, a tab bar or a sheet and the shell draws them. Nothing here knows what
// a board, a night or a run is (docs/systems/shell-and-kit.md).

import './shell.css';
import { el } from './el.ts';
import { navBar, tabBar, type NavOpts, type TabId } from './kit/index.ts';

export interface Chrome {
  nav?: NavOpts;
  tabs?: { active: TabId; onPick(id: TabId): void; dots?: TabId[] | undefined };
  /** a sheet: translucent material over what is behind, bottom-anchored.
   *  Without it the screen is a page. */
  sheet?: boolean;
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
  /** a tap on the ground behind the content, for a screen that wants one */
  onGround?(): void;
  /** anything the screen has to let go of when it leaves */
  release?(): void;
}

export type ScreenFactory = () => Screen;

export interface Shell {
  push(make: ScreenFactory): void;
  /** swap the top of the stack — the same screen redrawn with new state */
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

/** how a screen arrives, or null for a swap with no animation at all */
type Enter = 'fade' | 'push' | 'rise' | null;

/** A sheet rises, a page pushed over another slides in, a page over the board fades. */
function enterOf(screen: Screen, prev: Screen | null, over: boolean): Enter {
  if (screen.chrome?.sheet) return 'rise';
  if (over) return 'push';
  // A replacement is not an arrival: the fade is on the layer that carries the
  // scrim, so fading one screen in for another flashes the street at full
  // brightness.
  if (prev) return null;
  return 'fade';
}

/** A screen arriving (and how) and one popped off. A replacement and a
 *  rebuild arrive silently. */
export interface ShellHooks {
  enter?(how: 'fade' | 'push' | 'rise'): void;
  leave?(): void;
}

export function createShell(host: HTMLElement = document.body, hooks: ShellHooks = {}): Shell {
  const root = el('div', { class: 'sh-root', id: 'shell' });
  host.append(root);
  const stack: { screen: Screen; layer: HTMLElement }[] = [];
  /** The screen that just left, until the end of this turn (a microtask). A
   *  caller that clears and then mounts is a replacement too, and must not
   *  fade (see `enterOf`). */
  let leaving: Screen | null = null;

  function draw(screen: Screen, over: boolean, prev: Screen | null, still = false): HTMLElement {
    const c = screen.chrome ?? {};
    const body = el('div', 'sh-body', screen.body);
    // scrolled, the page's top edge fades rather than cutting a line under the title
    body.addEventListener('scroll', () => body.classList.toggle('is-scrolled', body.scrollTop > 0), { passive: true });
    const panel = el('div', `sh-panel${c.sheet ? ' sh-panel--sheet' : ' sh-panel--page'}`,
      c.sheet ? el('div', { class: 'sh-grabber', 'aria-hidden': true }) : null,
      c.nav ? navBar(c.nav) : null,
      body,
      c.tabs ? tabBar(c.tabs.active, c.tabs.onPick, c.tabs.dots) : null,
    );
    const ground = el('div', {
      class: 'sh-ground',
      style: c.scrim ? `background: rgba(0,0,0,${c.scrim})` : '',
    });
    const enter = still ? null : enterOf(screen, prev, over);
    if (enter) hooks.enter?.(enter);
    const layer = el('div', { class: `sh-layer${enter ? ` sh-layer--${enter}` : ''}`, 'data-screen': screen.id }, ground, screen.back ?? null, panel);
    // "tap anywhere" is the whole layer: a page panel covers the scrim entirely.
    if (screen.onGround) {
      layer.addEventListener('click', (e) => {
        if ((e.target as Element).closest('button, a, input, [role="switch"]')) return;
        screen.onGround!();
      });
    }
    return layer;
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

  function mount(make: ScreenFactory, prev: Screen | null = null, still = false): void {
    const screen = make();
    const layer = draw(screen, stack.length > 0, prev ?? leaving, still);
    root.append(layer);
    stack.push({ screen, layer });
    announce();
  }

  function unmount(): void {
    const top = stack.pop();
    if (!top) return;
    // the first to go is the one the player was looking at
    if (!leaving) {
      leaving = top.screen;
      queueMicrotask(() => { leaving = null; });
    }
    top.screen.release?.();
    top.layer.remove();
    announce();
  }

  return {
    push: mount,
    replace(make) {
      const prev = stack.length ? stack[stack.length - 1].screen : null;
      if (prev) unmount();
      mount(make, prev);
    },
    pop() {
      const had = stack.length > 0;
      unmount();
      if (had) hooks.leave?.();
    },
    clear() { while (stack.length) unmount(); announce(); },
    top: () => (stack.length ? stack[stack.length - 1].screen.id : null),
    covered: () => stack.some((s) => s.screen.chrome?.opaque === true),
    depth: () => stack.length,
    rebuild(makes) {
      // A layer drawn again as the same screen at the same depth keeps its
      // scroll, or a switch at a page's foot jumps it to the top.
      const was = stack.map((s) => ({ id: s.screen.id, top: s.layer.querySelector('.sh-body')?.scrollTop ?? 0 }));
      // unmount and mount in one synchronous block, so nothing paints between
      while (stack.length) unmount();
      makes.forEach((make, i) => {
        mount(make, null, true);
        const now = stack[stack.length - 1];
        const body = now.layer.querySelector('.sh-body');
        if (body && was[i]?.id === now.screen.id && was[i].top > 0) body.scrollTop = was[i].top;
      });
    },
  };
}
