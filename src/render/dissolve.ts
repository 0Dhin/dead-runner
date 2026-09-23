// THE BOARD DISSOLVES INTO THE NEXT ONE (`render.dissolve`, 2026-09-23).
//
// Tonight's deck re-dresses the board behind the page as a card comes to
// rest (`onChoose`), and a re-dress is a CUT: one frame the Street, the next
// the Park — its set, its sky and its hour all at once — under a scrim that
// lets a fifth of it through. The one thing on the page meant to be felt
// rather than looked at jumped every time a card landed. So the picture as
// it stands is copied onto a plain 2D canvas laid over the scene, the board
// is changed under it, and the copy fades off the new one.
//
// WHY A COPY, and not the two boards blended in the renderer: the dresser
// rebuilds the new set into the same meshes, so the moment the board is
// re-dressed the old place exists nowhere but in the pixels. The copy costs
// one render and one `drawImage`, once, on a page at rest — and the fade is
// opacity on a layer of its own, run by the compositor, so the re-dress's
// long task (58–91 ms at a 4× CPU throttle) cannot stutter it.
//
// A SECOND CHOICE INSIDE THE FIRST'S FADE copies what is ON SCREEN — the
// board blended into the held picture at the held picture's opacity — so the
// street never jumps back to a place the eye had half let go of.

import { CONFIG } from '../config.ts';
import type { Stage } from './stage.ts';

export interface Dissolve {
  /** hold the picture as it stands over the scene: whatever the board
   *  becomes before the next frame, the held picture fades off it */
  hold(): void;
}

export function createDissolve(stage: Stage): Dissolve {
  const scene = stage.renderer.domElement;
  // laid straight after the scene, so it paints over it and under
  // everything else (`.dissolve` in styles.css)
  const veil = document.createElement('canvas');
  veil.className = 'dissolve';
  veil.hidden = true;
  scene.after(veil);
  const ctx = veil.getContext('2d', { alpha: false });
  let fade: Animation | null = null;
  /** which hold a scheduled fade belongs to: only the latest one starts */
  let holds = 0;

  return {
    hold() {
      if (!ctx || stage.lost()) return;
      // CSS pixels, not the drawing buffer's: under the page's scrim the
      // copy is a fifth of the picture, and a phone's 2× buffer would be
      // four times the copy for nothing anyone could see
      const w = scene.clientWidth;
      const h = scene.clientHeight;
      if (w === 0 || h === 0) return;
      // how much of the last held picture is still showing, read before its
      // fade is cancelled — a fresh canvas has none of it to keep
      let kept = veil.hidden ? 0 : Number(getComputedStyle(veil).opacity);
      fade?.cancel();
      fade = null;
      if (veil.width !== w || veil.height !== h) {
        veil.width = w;
        veil.height = h;
        kept = 0;
      }
      // the drawing buffer is only readable in the task that drew it
      stage.renderer.render(stage.scene, stage.camera);
      ctx.globalAlpha = 1 - kept;
      ctx.drawImage(scene, 0, 0, w, h);
      veil.hidden = false;
      // TWO frames before it lets go: the board is re-dressed in this same
      // task, and the first frame after it may be one the pace skips
      // (`app/pace.ts`), which would fade the veil off a board not yet drawn
      const mine = ++holds;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (mine !== holds) return;
        fade = veil.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: CONFIG.render.dissolve.seconds * 1000,
          easing: 'ease-in-out',
        });
        fade.onfinish = () => {
          veil.hidden = true;
          fade = null;
        };
      }));
    },
  };
}
