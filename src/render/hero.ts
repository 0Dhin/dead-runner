/**
 * THE LIVE HERO (2026-09-24) — the bearer, as equipped, drawn live into a
 * page.
 *
 * A survivor's page is a character sheet now (docs/screens/item-survivor.md), and its plate
 * is not a portrait but the rig itself: the row in the look it wears, the
 * pack on its back, the shield in its hands and the waiting ball held up,
 * breathing — as the bearer stands on the board under the page, which the
 * page's black base is covering. This is the renderer-in-the-shell the
 * portraits exist to avoid (`docs/systems/studio-and-art.md`), allowed
 * for ONE plate on purpose: a portrait cannot show what is equipped, since
 * the equipment is the player's, and the thing a character sheet is for is
 * seeing your build on your character.
 *
 * HOW: the studio's own lens (`CONFIG.studio.frame.body` and `.camera`,
 * `src/studio/studio.ts`) on a camera of its own, seeing ONE LAYER — the
 * rig's meshes and the scene's lights are enabled on `HERO_LAYER`, nothing
 * else is — rendered into a scissored corner of the game's canvas and copied
 * onto the page's 2D canvas in the same task, before the frame's own render
 * paints over it (the dissolve's trick, `render/dissolve.ts`: a drawing
 * buffer that is not preserved is still intact until the task ends). Under
 * a pushed page the street is not rendered at all (`screens.covered()`), so
 * the pass is the frame's whole cost: three draws. The key's shadow fit
 * (`Stage`'s `fitShadow`) is the game camera's alone and skips this one.
 *
 * The plate is painted the page's own card colour, read off the canvas's
 * computed style once per string, so the hero stands on the same plate a
 * portrait does. The chrome is hidden under a screen (`View.chrome`), so
 * the caller shows the rig for the pass and hides it again (`View.hero`).
 */
import { Color, PerspectiveCamera, Vector2, Vector3, type Light, type Object3D } from 'three';
import { CONFIG } from '../config.ts';
import type { Stage } from './stage.ts';

/** the one layer the hero camera sees: the rig, the balls, the lights */
export const HERO_LAYER = 3;

const DEG = Math.PI / 180;

export interface Hero {
  /** draw the rig at the paddle's sim position (px, py) onto `plate`, a 2D
   *  canvas whose CSS size is its frame; `card` is the CSS colour it stands
   *  on. False when nothing could be drawn (no context, no size). */
  render(plate: HTMLCanvasElement, px: number, py: number, card: string): boolean;
}

/** is this object the rig's, or a light — the things the hero sees */
function isHeroes(o: Object3D): boolean {
  if ((o as Light).isLight) return true;
  const n = o.name;
  return n === 'paddle' || n === 'paddleLights' || n === 'ballHalo' || n.startsWith('ball-');
}

export function createHero(stage: Stage): Hero {
  const S = CONFIG.studio;
  const frame = S.frame.body;
  const camera = new PerspectiveCamera(40, 1, 0.1, 200);
  camera.layers.set(HERO_LAYER);
  const eye = new Vector3();
  const at = new Vector3();
  const prevClear = new Color();
  const size = new Vector2();
  const cards = new Map<string, Color>();
  let armed = false;

  /** enable the hero layer on what it sees — once, and again if the scene
   *  grew (a mesh added after boot would be missed; the rig is built at
   *  boot, so once is the case) */
  function arm(): void {
    stage.scene.traverse((o) => { if (isHeroes(o)) o.layers.enable(HERO_LAYER); });
    armed = true;
  }

  return {
    render(plate, px, py, card) {
      if (stage.lost()) return false;
      const w = plate.clientWidth;
      const h = plate.clientHeight;
      if (w < 8 || h < 8) return false;
      if (!armed) arm();
      const ctx = plate.getContext('2d');
      if (!ctx) return false;
      const dpr = window.devicePixelRatio || 1;
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (plate.width !== pw || plate.height !== ph) { plate.width = pw; plate.height = ph; }

      // the studio's lens, aimed at the bearer where he stands
      // the framing: a wide plate's, or a tall one's (a poster, with type
      // over the top of the picture)
      const look = h > w ? CONFIG.render.hero.tall : CONFIG.render.hero;
      const pivotX = stage.wx(px);
      const pivotY = frame.h / 2 - frame.floor + look.lift;
      const pivotZ = stage.wz(py);
      const yaw = S.camera.yaw * DEG;
      const pitch = S.camera.pitch * DEG;
      eye.set(
        pivotX + Math.sin(yaw) * Math.cos(pitch) * S.camera.dist,
        pivotY + Math.sin(pitch) * S.camera.dist,
        pivotZ + Math.cos(yaw) * Math.cos(pitch) * S.camera.dist,
      );
      at.set(pivotX + frame.aim, pivotY, pivotZ);
      camera.position.copy(eye);
      camera.lookAt(at);
      camera.fov = 2 * Math.atan(frame.h * look.zoom / 2 / S.camera.dist) / DEG;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      let colour = cards.get(card);
      if (!colour) { colour = new Color().setStyle(card); cards.set(card, colour); }

      const renderer = stage.renderer;
      renderer.getSize(size);
      renderer.getClearColor(prevClear);
      const prevAlpha = renderer.getClearAlpha();
      const pr = renderer.getPixelRatio();
      // the corner: the pass draws in CSS px at the renderer's own ratio,
      // scissored so the clear touches nothing else
      const cw = Math.min(w, size.x);
      const ch = Math.min(h, size.y);
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, cw, ch);
      renderer.setViewport(0, 0, cw, ch);
      renderer.setClearColor(colour, 1);
      renderer.render(stage.scene, camera);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
      renderer.setClearColor(prevClear, prevAlpha);
      // …copied up before the frame's own render, GL's origin being the
      // bottom-left corner and the 2D canvas's the top-left
      const gl = renderer.domElement;
      const sw = Math.round(cw * pr);
      const sh = Math.round(ch * pr);
      ctx.drawImage(gl, 0, gl.height - sh, sw, sh, 0, 0, pw, ph);
      return true;
    },
  };
}
