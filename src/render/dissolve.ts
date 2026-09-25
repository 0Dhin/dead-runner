// The board dissolves into the next one (`render.dissolve`): the picture as it
// stands is copied onto a 2D canvas over the scene, the board re-dressed under it,
// and the copy faded off on the compositor, so the re-dress's long task cannot
// stutter it. A copy, because once re-dressed the old place exists only in pixels.

import { CONFIG } from '../config.ts';
import type { Stage } from './stage.ts';

export interface Dissolve {
  /** hold the picture: whatever the board becomes before the next frame fades in under it */
  hold(): void;
}

export function createDissolve(stage: Stage): Dissolve {
  const scene = stage.renderer.domElement;
  // laid straight after the scene: over it, under everything else (`.dissolve` in styles.css)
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
      // CSS pixels, not the buffer's: under a scrim the difference is invisible
      const w = scene.clientWidth;
      const h = scene.clientHeight;
      if (w === 0 || h === 0) return;
      // how much of the last hold still shows, so a second hold copies what is on screen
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
      // two frames: the re-dress is in this task, and the next frame may be one the pace skips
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
