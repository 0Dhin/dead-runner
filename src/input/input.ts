// Controls → SimInput. A one-thumb drag anywhere moves the paddle relatively
// (it tracks the finger's motion and never jumps under it, so the thumb never
// covers the horde). A mouse tracks absolutely, but only once clicked, and a
// touch switches it off, so the two never fight. A short press is a launch.
// Keys: arrows/A-D, space to launch, S or down to switch the ball, P/Esc to
// pause; the game's keys are taken only while a board is played.

import { CONFIG } from '../config.ts';
import type { SimInput } from '../sim/types.ts';
import type { Stage } from '../render/stage.ts';
import { typing } from '../app/dom.ts';

export interface Input {
  /** fill `out` with the input in force right now; `launch` and `swap` are
   *  one-shot */
  poll(out: SimInput): void;
  /** switch the waiting ball (the HUD's ball, or S / down), taken on the next poll */
  swap(): void;
  /** the hand is on the shield, which outranks the Relief: a finger down or a
   *  key held, or either within `input.reliefGrace` of lifting; or a clicked-in
   *  mouse over the board that moved within the grace. */
  driving(now: number): boolean;
  reset(): void;
}

export function createInput(canvas: HTMLElement, stage: Stage, getPaddleX: () => number, onPause: () => void, dragFeel: () => number = () => 1, live: () => boolean = () => true): Input {
  let target = NaN;
  let launchQueued = false;
  let swapQueued = false;
  let left = false;
  let right = false;
  let dragging = false;
  let pointerId = -1;
  let startX = 0;
  let startY = 0;
  let startT = 0;
  let startPaddle = 0;
  let moved = false;
  let mouseSteers = false;
  /** when the last touch, drag or key let go — the grace runs from here */
  let lastHeld = -Infinity;
  /** a steering mouse: over the board, and when it last moved */
  let overCanvas = false;
  let lastMouseMove = -Infinity;

  canvas.addEventListener('pointerdown', (e) => {
    if (pointerId !== -1) return; // one thumb; a second finger is ignored
    // the top edge is the pause (docs/screens/pause.md): a thumb is never up
    // here mid-rally
    if (e.clientY - canvas.getBoundingClientRect().top < CONFIG.input.topEdge) {
      onPause();
      return;
    }
    pointerId = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    startT = performance.now();
    if (e.pointerType === 'mouse') {
      mouseSteers = true;
      target = stage.simXFromClient(e.clientX);
    } else {
      mouseSteers = false;
      startPaddle = getPaddleX();
      target = startPaddle;
    }
  });

  canvas.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') overCanvas = true; });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') overCanvas = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      overCanvas = true;
      lastMouseMove = performance.now();
      if (!mouseSteers) return;
      target = stage.simXFromClient(e.clientX);
      if (dragging && Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > CONFIG.input.tapSlop) moved = true;
      return;
    }
    if (!dragging || e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) + Math.abs(e.clientY - startY) > CONFIG.input.tapSlop) moved = true;
    // the drag's gain, and the player's hand on top of it (`Settings.drag`)
    target = startPaddle + dx * stage.unitsPerPixel() * CONFIG.input.dragGain * dragFeel();
  });

  const release = (e: PointerEvent, cancelled: boolean): void => {
    if (e.pointerId !== pointerId) return;
    if (!cancelled && !moved && performance.now() - startT < CONFIG.input.tapMs) launchQueued = true;
    dragging = false;
    pointerId = -1;
    lastHeld = performance.now();
  };
  canvas.addEventListener('pointerup', (e) => release(e, false));
  canvas.addEventListener('pointercancel', (e) => release(e, true));
  // iOS: block the page from scrolling/zooming under the thumb (a synthetic
  // or mid-scroll touch can arrive non-cancelable; cancelling it only logs)
  canvas.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || typing(e)) return;
    if (e.code === 'KeyP' || e.code === 'Escape') { onPause(); return; }
    // under a screen the keys are the page's: nothing queues for the board
    // to take when it resumes, and an arrow still scrolls
    if (!live()) return;
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': left = true; target = NaN; break;
      case 'ArrowRight': case 'KeyD': right = true; target = NaN; break;
      case 'Space': case 'ArrowUp': case 'KeyW': case 'Enter': launchQueued = true; e.preventDefault(); break;
      case 'ArrowDown': case 'KeyS': swapQueued = true; e.preventDefault(); break;
      default: return;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') right = false;
    lastHeld = performance.now();
  });

  return {
    poll(out) {
      out.move = (right ? 1 : 0) - (left ? 1 : 0);
      out.target = out.move !== 0 ? NaN : target;
      out.launch = launchQueued;
      launchQueued = false;
      out.swap = swapQueued;
      swapQueued = false;
    },
    swap() {
      swapQueued = true;
    },
    driving(now) {
      const grace = CONFIG.input.reliefGrace * 1000;
      if (dragging || left || right || now - lastHeld < grace) return true;
      return mouseSteers && overCanvas && now - lastMouseMove < grace;
    },
    reset() {
      target = NaN;
      launchQueued = false;
      swapQueued = false;
      dragging = false;
      pointerId = -1;
      mouseSteers = false;
      lastHeld = -Infinity;
      lastMouseMove = -Infinity;
    },
  };
}
