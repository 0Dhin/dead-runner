// The screen stack. Everything the player sees that is not the board goes
// through here, and a screen never paints its own chrome: it DECLARES a nav
// bar, a tab bar, a sheet, and the shell draws them (docs/ui.md).
//
// A stack rather than a single slot, because the v3 flow is a stack: the map
// presents a node preview over itself, the loadout presents a ball picker,
// and both dismiss back to what was underneath. Nothing here knows what a
// board, a night or a run is — that is `screens/`.

import './shell.css';
import { el } from './el.ts';
import { navBar, tabBar, type NavOpts, type TabId } from './kit/index.ts';

export interface Chrome {
  nav?: NavOpts;
  tabs?: { active: TabId; onPick(id: TabId): void };
  /** a sheet: translucent material over what is behind, bottom-anchored.
   *  Without it the screen is a page and covers everything. */
  sheet?: boolean;
  /** how black the ground behind goes, 0..1. The board must stay visible
   *  through it — the game is never gone. */
  scrim?: number;
  /** this screen covers the board completely, so the renderer may rest. The
   *  start menu is its own art (the murk), not a scrim over the diorama, and
   *  drawing a street nobody can see is the kind of thing a phone's battery
   *  notices. */
  opaque?: boolean;
}

export interface Screen {
  /** what `top()` reports. The game's own policy keys off this. */
  id: string;
  chrome?: Chrome;
  body: Node;
  /** full-bleed behind the panel: the start menu's murk, and later the
   *  captures W10 and W11 put their results on top of */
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
}

export function createShell(host: HTMLElement = document.body): Shell {
  const root = el('div', { class: 'sh-root', id: 'shell' });
  host.append(root);
  const stack: { screen: Screen; layer: HTMLElement }[] = [];

  function draw(screen: Screen): HTMLElement {
    const c = screen.chrome ?? {};
    const panel = el('div', `sh-panel${c.sheet ? ' sh-panel--sheet' : ' sh-panel--page'}`,
      c.nav ? navBar(c.nav) : null,
      el('div', 'sh-body', screen.body),
      c.tabs ? tabBar(c.tabs.active, c.tabs.onPick) : null,
    );
    const ground = el('div', {
      class: 'sh-ground',
      style: c.scrim ? `background: rgba(0,0,0,${c.scrim})` : '',
    });
    const layer = el('div', { class: 'sh-layer', 'data-screen': screen.id }, ground, screen.back ?? null, panel);
    // "tap anywhere" is the whole LAYER, not the scrim behind the content: a
    // page panel covers the scrim entirely, so a handler on it never fires.
    // A control handles its own tap; everything else is the ground.
    if (screen.onGround) {
      layer.addEventListener('click', (e) => {
        if ((e.target as Element).closest('button, a, input, [role="switch"]')) return;
        screen.onGround!();
      });
    }
    return layer;
  }

  /**
   * After every push and pop: who is on top, and everybody else standing down.
   *
   * The id goes where CSS can see it, because the in-play HUD is the BOARD's
   * chrome rather than a screen's — it is the one thing outside the stack that
   * has to know the stack is occupied, and a screen must not have to remember
   * to hide it.
   *
   * And every layer below the top goes INERT. A stack keeps what is underneath
   * in the DOM on purpose, so the map is still there behind its own sheet —
   * but a button under another screen is still focusable, still in the
   * accessibility tree, and still the first thing a selector finds. Two
   * screens in a row with a primary action called the same thing is all it
   * takes; the loadout over Tonight was exactly that.
   */
  function announce(): void {
    const top = stack.length ? stack[stack.length - 1] : null;
    if (top) document.documentElement.dataset.screen = top.screen.id;
    else delete document.documentElement.dataset.screen;
    stack.forEach((s, i) => {
      s.layer.inert = i < stack.length - 1;
      // A screen's scrim is stated against THE BOARD — the game is never gone.
      // Over another screen the same scrim shows that screen's text through
      // the gaps between its groups, which reads as a rendering fault rather
      // than as depth. So anything but the bottom layer gets the base black
      // behind it, and the scrim composites over that instead.
      s.layer.classList.toggle('sh-layer--over', i > 0);
    });
  }

  function mount(make: ScreenFactory): void {
    const screen = make();
    const layer = draw(screen);
    root.append(layer);
    stack.push({ screen, layer });
    announce();
  }

  function unmount(): void {
    const top = stack.pop();
    if (!top) return;
    top.screen.release?.();
    top.layer.remove();
    announce();
  }

  return {
    push: mount,
    replace(make) { if (stack.length) unmount(); mount(make); },
    pop: unmount,
    clear() { while (stack.length) unmount(); announce(); },
    top: () => (stack.length ? stack[stack.length - 1].screen.id : null),
    covered: () => stack.some((s) => s.screen.chrome?.opaque === true),
  };
}
