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
  tabs?: { active: TabId; onPick(id: TabId): void; dots?: TabId[] | undefined };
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
  /** A WINDOW ONTO THE BOARD. The page goes opaque and this one element,
   *  wherever it lands in the body, shows the live street through it —
   *  App Store Today's hero card, drawn on the game rather than a capture.
   *  The shell measures it and cuts the hole; the screen only names it. */
  window?: HTMLElement;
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
  /** REDRAW THE WHOLE STACK with new state, in place and without motion: the
   *  same screens, bottom to top, remade. What a change of state from a
   *  pushed page needs — equipping a shield on its page has to redraw the
   *  shelf and the hub beneath it, or backing out shows yesterday. */
  rebuild(makes: ScreenFactory[]): void;
}

/** the window's rounded corners, which the mask has to draw itself: a CSS
 *  mask layer is a gradient or an image, and only an image has corners */
const WINDOW_RADIUS = 12;

/**
 * THE WINDOW IS TWO HOLES, AND NEITHER MOVES ON SCROLL (2026-09-21). Tonight's
 * hero is a window: the ground is black everywhere but the card's rectangle,
 * and the live street shows through there. The first cut punched one hole in
 * the layer's ground and re-measured it on every `scroll` event — which is
 * one frame behind the compositor, and on a phone's momentum scroll the hole
 * lagged the card and the street showed beside it. A scroll event can never
 * be early enough: the content has already moved when it fires.
 *
 * So the hole that follows the card IS CONTENT. A second ground sits inside
 * the scroller, as tall as what scrolls, with the card's hole cut at the
 * card's offset within it — a number that does not change on scroll — and
 * the compositor moves the two together. The layer's own ground keeps a
 * hole the size of the scroller's viewport, which is static too, so the
 * street shows only where both holes overlap: the card, where it is now.
 * Both are measured by ResizeObservers alone; there is no scroll listener.
 */
function cutWindow(layer: HTMLElement, outer: HTMLElement, body: HTMLElement, scroll: HTMLElement, inner: HTMLElement, win: HTMLElement): () => void {
  const set = (ground: HTMLElement, x: number, y: number, w: number, h: number, radius: number): void => {
    ground.style.setProperty('--win-x', `${x.toFixed(1)}px`);
    ground.style.setProperty('--win-y', `${y.toFixed(1)}px`);
    ground.style.setProperty('--win-w', `${w.toFixed(1)}px`);
    ground.style.setProperty('--win-h', `${h.toFixed(1)}px`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${radius}" fill="#000"/></svg>`;
    ground.style.setProperty('--win-img', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  };
  const measure = (): void => {
    const l = layer.getBoundingClientRect();
    const b = body.getBoundingClientRect();
    set(outer, b.left - l.left, b.top - l.top, b.width, b.height, 0);
    // the card's place within what scrolls: both rects move together
    const sc = scroll.getBoundingClientRect();
    const r = win.getBoundingClientRect();
    set(inner, r.left - sc.left, r.top - sc.top, r.width, r.height, WINDOW_RADIUS);
  };
  const ro = new ResizeObserver(measure);
  ro.observe(win);
  ro.observe(layer);
  ro.observe(body);
  ro.observe(scroll);
  measure();
  return () => ro.disconnect();
}

/** how a screen arrives, or null for a swap with no animation at all */
type Enter = 'fade' | 'push' | 'rise' | null;

/**
 * HOW IT ARRIVES. A sheet rises; a page pushed over another slides in from
 * the right; a page arriving over the board fades. Apple's feel is
 * mostly motion, and these are all the shell has.
 *
 * A SCREEN THAT REPLACES ANOTHER arrives with none of them. The fade is on
 * the whole LAYER, and the layer carries the ground the scrim is painted on —
 * so fading one in fades its scrim in with it, and the board behind comes up
 * to full brightness for the length of the animation and then goes back down.
 * That is a flash of the street on every tap of the tab bar, on every redraw
 * after a contract is claimed, and (2026-09-20) on both of Tonight's pickers
 * and every way out of an ending. It is NOT a gap: `replace` unmounts and
 * mounts in one synchronous block, so nothing paints between the two. A
 * native tab bar does not animate between tabs either — a tab is a place you
 * are already in (2026-09-15).
 */
function enterOf(screen: Screen, prev: Screen | null, over: boolean): Enter {
  if (screen.chrome?.sheet) return 'rise';
  if (over) return 'push';
  // A REPLACEMENT IS NOT AN ARRIVAL (2026-09-20). These animations exist for
  // a screen coming over the BOARD; where one screen is exchanged for
  // another the board was never uncovered, and animating the new one in is
  // the only thing that uncovers it. Opacity from zero lets the street
  // through at full brightness for the length of the fade — and fading the
  // panel alone does not save it, because Tonight's scrim is INSIDE its hero
  // card rather than on the shell's ground, so the window is a hole in a
  // page that has not arrived yet. It was written for the tab bar first
  // ("a tab is a place you are already in, and a native tab bar does not
  // animate between tabs either"); the rule was always the wider one.
  if (prev) return null;
  return 'fade';
}

/** what the app hears of the stack: a screen ARRIVING (how — a sheet
 *  rising, a page sliding in, a screen fading over the board) and one
 *  popped off. A replacement and a rebuild arrive silently, as they draw. */
export interface ShellHooks {
  enter?(how: 'fade' | 'push' | 'rise'): void;
  leave?(): void;
}

export function createShell(host: HTMLElement = document.body, hooks: ShellHooks = {}): Shell {
  const root = el('div', { class: 'sh-root', id: 'shell' });
  host.append(root);
  const stack: { screen: Screen; layer: HTMLElement; dispose?: (() => void) | undefined }[] = [];
  /**
   * THE SCREEN THAT JUST LEFT, for as long as "just" means this turn.
   *
   * `replace` hands the outgoing screen to the incoming one, which is how
   * "a tab replaced by a tab does not animate" knows it is a move along the
   * bar. A caller that CLEARS and then mounts does exactly the same thing in
   * two steps, and the second step had no idea it was a replacement — so it
   * fell through to the fade, and the fade took the scrim with it and
   * flashed the street. That is every path that re-dresses the board under a
   * screen it is about to put back: Tonight's two pickers (the board is
   * remade for the place and difficulty chosen), the endings' *Home* and
   * *Another go*, and *Play* into a fresh night.
   *
   * Cleared on the next MICROTASK, which is the end of the turn and before
   * anything paints: whatever a handler does synchronously is one arrival,
   * and a mount any later is a real gap that should animate like one.
   */
  let leaving: Screen | null = null;

  function draw(screen: Screen, over: boolean, prev: Screen | null, still = false): { layer: HTMLElement; dispose?: (() => void) | undefined } {
    const c = screen.chrome ?? {};
    // a window page scrolls its own ground (`cutWindow`): the hole that
    // follows the card is content, so it moves with the card and not after
    const inner = screen.window ? el('div', 'sh-ground sh-ground--window sh-ground--inner') : null;
    const scroll = screen.window ? el('div', 'sh-scroll', inner, screen.body) : null;
    const body = el('div', 'sh-body', scroll ?? screen.body);
    const panel = el('div', `sh-panel${c.sheet ? ' sh-panel--sheet' : ' sh-panel--page'}`,
      // a sheet carries a grabber: it is the one piece of chrome that says
      // "this sits over something, and it goes away"
      c.sheet ? el('div', { class: 'sh-grabber', 'aria-hidden': true }) : null,
      c.nav ? navBar(c.nav) : null,
      body,
      c.tabs ? tabBar(c.tabs.active, c.tabs.onPick, c.tabs.dots) : null,
    );
    // a page with a window is black everywhere the window is not, and the
    // BLACK IS THE GROUND'S: the panel stays clear, or it would cover the hole
    // it is asking for. The screen's scrim means nothing on such a page.
    const ground = el('div', {
      class: `sh-ground${screen.window ? ' sh-ground--window' : ''}`,
      style: screen.window ? '' : c.scrim ? `background: rgba(0,0,0,${c.scrim})` : '',
    });
    const enter = still ? null : enterOf(screen, prev, over);
    if (enter) hooks.enter?.(enter);
    const layer = el('div', { class: `sh-layer${enter ? ` sh-layer--${enter}` : ''}`, 'data-screen': screen.id }, ground, screen.back ?? null, panel);
    // "tap anywhere" is the whole LAYER, not the scrim behind the content: a
    // page panel covers the scrim entirely, so a handler on it never fires.
    // A control handles its own tap; everything else is the ground.
    if (screen.onGround) {
      layer.addEventListener('click', (e) => {
        if ((e.target as Element).closest('button, a, input, [role="switch"]')) return;
        screen.onGround!();
      });
    }
    const dispose = screen.window ? cutWindow(layer, ground, body, scroll!, inner!, screen.window) : undefined;
    return { layer, dispose };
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
      // a SHEET over a tabbed page ends its content above the bar beneath —
      // the material shows the bar through itself, and a button sitting on
      // a bar it cannot reach read as blocked (2026-09-17)
      s.layer.classList.toggle('sh-layer--overtabs',
        !!s.screen.chrome?.sheet && stack.slice(0, i).some((b) => !!b.screen.chrome?.tabs));
      // A screen's scrim is stated against THE BOARD — the game is never gone.
      // A PAGE over another screen would show that screen's text through the
      // gaps between its groups, which reads as a rendering fault rather than
      // as depth, so a page above the bottom gets the base black behind it. A
      // SHEET is the opposite case: it is felt over what is beneath, and the
      // node preview's whole point is the map still visible above it.
      s.layer.classList.toggle('sh-layer--over', i > 0 && !s.screen.chrome?.sheet);
    });
  }

  function mount(make: ScreenFactory, prev: Screen | null = null, still = false): void {
    const screen = make();
    const { layer, dispose } = draw(screen, stack.length > 0, prev ?? leaving, still);
    root.append(layer);
    stack.push({ screen, layer, dispose });
    announce();
  }

  function unmount(): void {
    const top = stack.pop();
    if (!top) return;
    // the FIRST to go is the one that was on screen — `clear()` pops from the
    // top down, and it is the top the player was looking at
    if (!leaving) {
      leaving = top.screen;
      queueMicrotask(() => { leaving = null; });
    }
    top.dispose?.();
    top.screen.release?.();
    top.layer.remove();
    announce();
  }

  return {
    push: mount,
    replace(make) {
      // what is going holds the answer to how what comes next arrives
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
      // unmount and mount in one synchronous block, so nothing paints between
      while (stack.length) unmount();
      for (const make of makes) mount(make, null, true);
    },
  };
}
