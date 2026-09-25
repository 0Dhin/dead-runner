/** The live hero: the bearer as equipped, drawn into a page's plate — the one place
 *  the shell gets a renderer, since a portrait cannot show what is equipped
 *  (docs/systems/studio-and-art.md). The studio's lens on a camera that sees only
 *  `HERO_LAYER`, rendered into a scissored corner of the game's canvas and copied
 *  to the plate in the same task, before the frame's own render paints over it (an
 *  unpreserved buffer is intact until the task ends). The caller shows the rig for
 *  the pass (`View.hero`) in its display pose (`View.showcase`); the pass borrows
 *  the studio's light and gives the hour's back; `Stage`'s shadow fit skips this camera. */
import { Color, PerspectiveCamera, Vector2, Vector3, type Light, type Object3D } from 'three';
import { CONFIG } from '../config.ts';
import { celLightOf, newCelLight, readCelLight, writeCelLight } from './cel.ts';
import { studioSky } from './sky.ts';
import type { Stage } from './stage.ts';

/** the one layer the hero camera sees: the rig, the balls, the lights */
export const HERO_LAYER = 3;

const DEG = Math.PI / 180;

export interface Hero {
  /** draw the rig at the paddle's sim (px, py) onto `plate`, standing on CSS colour
   *  `card`, with a shield beside him or bare-handed; false when nothing could be drawn */
  render(plate: HTMLCanvasElement, px: number, py: number, card: string, shield: boolean): boolean;
}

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
  // the studio's light, lent for the pass: grounding off and no lamps, as the studio shoots
  const sky = studioSky();
  const studioCel = celLightOf(sky, newCelLight());
  const hourCel = newCelLight();

  /** enable the hero layer on what it sees; the rig is built at boot, so once is enough */
  function arm(): void {
    stage.scene.traverse((o) => { if (isHeroes(o)) o.layers.enable(HERO_LAYER); });
    armed = true;
  }

  return {
    render(plate, px, py, card, shield) {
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

      // the studio's lens on the bearer, framed for a wide plate or a tall poster
      const look = h > w ? CONFIG.render.hero.tall : CONFIG.render.hero;
      // on the survivor, turned to the lens: up the lane from the paddle's centre,
      // and room made for his shield on the lens's left
      const pivotX = stage.wx(px) - (shield ? CONFIG.render.hero.across : 0);
      const pivotY = frame.h / 2 - frame.floor + look.lift;
      const pivotZ = stage.wz(py) - CONFIG.render.paddle.shield.rest.standOff;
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
      // in CSS px at the renderer's ratio, scissored so the clear touches nothing else
      const cw = Math.min(w, size.x);
      const ch = Math.min(h, size.y);
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, cw, ch);
      renderer.setViewport(0, 0, cw, ch);
      renderer.setClearColor(colour, 1);
      readCelLight(hourCel);
      writeCelLight(studioCel);
      stage.lend(sky);
      renderer.render(stage.scene, camera);
      stage.lend(null);
      writeCelLight(hourCel);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
      renderer.setClearColor(prevClear, prevAlpha);
      // …copied before the frame's render; GL's origin is bottom-left, the 2D canvas's top-left
      const gl = renderer.domElement;
      const sw = Math.round(cw * pr);
      const sh = Math.round(ch * pr);
      ctx.drawImage(gl, 0, gl.height - sh, sw, sh, 0, 0, pw, ph);
      return true;
    },
  };
}
