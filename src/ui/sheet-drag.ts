// A sheet dragged (docs/systems/shell-and-kit.md). It follows the finger down
// one to one and gives a little when pulled up; let go past `CLOSE_AT` of its
// height, or flicked down, it is put away (the sheet's own `onClose`, and the
// shell's exit from wherever the finger left it), and otherwise it springs
// back. The head takes a drag at once; the body hands one over only from its
// top and moving down, so the list still scrolls and a shelf still swipes.

/** let go past this share of its height, a sheet is put away */
export const CLOSE_AT = 0.3;
/** …or flicked down at least this fast, px per ms */
export const FLICK = 0.55;
/** travel before a press is a drag and not a tap, px */
export const SLOP = 6;
/** how far a sheet gives when pulled up, px at most */
export const GIVE = 24;
/** a velocity read over a pause longer than this is no flick, ms */
const STILL = 90;

/** where a sheet sits for a pull of `dy` px: the finger's, down; up, a give
 *  that stiffens toward `GIVE` and never passes it */
export function follow(dy: number): number {
  return dy >= 0 ? dy : -GIVE * (1 - Math.exp(dy / GIVE));
}

/** what a sheet let go does: at `offset` px down a sheet `height` px tall,
 *  moving at `v` px per ms (down is positive) */
export function letGo(offset: number, height: number, v: number): 'close' | 'stay' {
  if (offset <= 0 || v <= -FLICK) return 'stay';
  if (v >= FLICK) return 'close';
  return offset >= height * CLOSE_AT ? 'close' : 'stay';
}

/** the back into place a drag let go of, as the rise's own curve */
const SETTLE = { duration: 260, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' };

/** Make `panel` draggable by `head` and, from its top, by the scroller `body`;
 *  `ground` is the scrim, faded as the sheet goes. `close` is the sheet's own
 *  way away: if it leaves the sheet where it is (the shell did not take it,
 *  `sh-gone`), the sheet springs back. */
export function dragSheet(panel: HTMLElement, head: HTMLElement, body: HTMLElement, ground: HTMLElement, close: () => void): void {
  let from = 0;
  let offset = 0;
  let lastY = 0;
  let lastT = 0;
  let v = 0;
  let engaged = false;

  const place = (dy: number): void => {
    offset = follow(dy);
    panel.style.translate = `0 ${offset}px`;
    ground.style.opacity = String(1 - Math.min(1, Math.max(0, offset) / Math.max(1, panel.offsetHeight)));
  };
  const begin = (y: number, t: number): void => {
    // a drag caught mid-rise takes the sheet from where it is
    for (const a of panel.getAnimations()) a.cancel();
    engaged = true;
    from = y;
    lastY = y;
    lastT = t;
    v = 0;
  };
  const move = (y: number, t: number): void => {
    const dt = t - lastT;
    if (dt >= 12) {
      v = (y - lastY) / dt;
      lastY = y;
      lastT = t;
    }
    place(y - from);
  };
  const end = (t: number): void => {
    if (!engaged) return;
    engaged = false;
    const speed = t - lastT > STILL ? 0 : v;
    if (letGo(offset, panel.offsetHeight, speed) === 'close') {
      close();
      if (panel.closest('.sh-gone')) return;
    }
    settle();
  };
  const settle = (): void => {
    const at = `0 ${offset}px`;
    const fade = ground.style.opacity || '1';
    panel.style.translate = '';
    ground.style.opacity = '';
    offset = 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    panel.animate([{ translate: at }, { translate: '0 0' }], SETTLE);
    ground.animate([{ opacity: fade }, { opacity: 1 }], SETTLE);
  };

  // ── the head: any pointer, a drag once it has travelled past the slop. The
  //    pointer is captured only then, or a tap on the grabber or the close would
  //    click the head instead ──
  head.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    const id = down.pointerId;
    const y0 = down.clientY;
    const onMove = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      if (!engaged) {
        if (Math.abs(e.clientY - y0) < SLOP) return;
        begin(y0 + Math.sign(e.clientY - y0) * SLOP, e.timeStamp);
        head.setPointerCapture(id);
      }
      move(e.clientY, e.timeStamp);
    };
    const onUp = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      end(e.timeStamp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  // ── the body: a touch, and only from the top of the list moving down; a
  //    sideways move is a shelf's, an upward one the list's ──
  let tracking = false;
  let tx = 0;
  let ty = 0;
  body.addEventListener('touchstart', (e) => {
    tracking = e.touches.length === 1 && body.scrollTop <= 0;
    if (!tracking) return;
    tx = e.touches[0].clientX;
    ty = e.touches[0].clientY;
  }, { passive: true });
  body.addEventListener('touchmove', (e) => {
    if (!tracking) return;
    const t = e.touches[0];
    if (!engaged) {
      const dx = t.clientX - tx;
      const dy = t.clientY - ty;
      if (Math.abs(dx) > SLOP && Math.abs(dx) > Math.abs(dy)) { tracking = false; return; }
      if (dy < -SLOP) { tracking = false; return; }
      if (dy < SLOP || body.scrollTop > 0) return;
      begin(ty + SLOP, e.timeStamp);
    }
    e.preventDefault();
    move(t.clientY, e.timeStamp);
  }, { passive: false });
  const touchEnd = (e: TouchEvent): void => {
    tracking = false;
    end(e.timeStamp);
  };
  body.addEventListener('touchend', touchEnd);
  body.addEventListener('touchcancel', touchEnd);
}
