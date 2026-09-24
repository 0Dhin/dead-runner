// Controls → SimInput. One-thumb drag anywhere on the canvas moves the paddle
// RELATIVELY (the paddle tracks the finger's motion, never jumps under it,
// so the thumb can rest in the band and never covers the horde). A mouse
// gets absolute tracking because it can't cover anything — but only once it
// has been clicked, and a touch switches it off again: a laptop with a
// touchscreen (or a test rig with a stray cursor) must not have the two
// fighting over the paddle. A short press is a tap: launch. Keyboard:
// arrows/A-D, space to launch, P/Esc to pause.

import { CONFIG } from '../config.ts';
import type { SimInput } from '../sim/types.ts';
import type { Stage } from '../render/stage.ts';
import { typing } from '../app/dom.ts';

export interface Input {
  /** fill `out` with the input in force right now; `launch` is one-shot */
  poll(out: SimInput): void;
  /** THE HAND IS ON THE SHIELD — what outranks the Relief (`main.ts`): a
   *  finger down or a key held, or either within `input.reliefGrace` of
   *  lifting; and a MOUSE that steers (clicked in), while it is over the
   *  board and has moved within the grace — park it or take it off the
   *  board and the hand is off. `now` is `performance.now()`. */
  driving(now: number): boolean;
  reset(): void;
}

export function createInput(canvas: HTMLElement, stage: Stage, getPaddleX: () => number, onPause: () => void, dragFeel: () => number = () => 1): Input {
  let target = NaN;
  let launchQueued = false;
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
    // THE TOP EDGE IS THE PAUSE (docs/screens/pause.md): the design took the button off
    // the HUD so nothing competes with the ball. It is safe to spend the top
    // of the screen on it because the paddle lives at the bottom and the
    // horde walks in from beyond the ceiling — a thumb is never up here
    // mid-rally, and a drag that starts here would be a drag from the worst
    // possible place to start one.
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
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': left = true; target = NaN; break;
      case 'ArrowRight': case 'KeyD': right = true; target = NaN; break;
      case 'Space': case 'ArrowUp': case 'KeyW': case 'Enter': launchQueued = true; e.preventDefault(); break;
      case 'KeyP': case 'Escape': onPause(); break;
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
    },
    driving(now) {
      const grace = CONFIG.input.reliefGrace * 1000;
      if (dragging || left || right || now - lastHeld < grace) return true;
      return mouseSteers && overCanvas && now - lastMouseMove < grace;
    },
    reset() {
      target = NaN;
      launchQueued = false;
      dragging = false;
      pointerId = -1;
      mouseSteers = false;
      lastHeld = -Infinity;
      lastMouseMove = -Infinity;
    },
  };
}
