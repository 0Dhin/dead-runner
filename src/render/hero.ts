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
import { studioSky, type SkyState } from './sky.ts';
import type { Stage } from './stage.ts';

/** the one layer the hero camera sees: the rig, the balls, the lights */
export const HERO_LAYER = 3;

const DEG = Math.PI / 180;

/** the lens turned, closed in and the light changed, for a page that looks
 *  at people (the line-up): `yaw` degrees round the survivor past the
 *  studio's, a framing in place of `render.hero`'s (a face's close-up), and
 *  a sky to light them by in place of the studio's */
export interface HeroLens {
  yaw?: number;
  frame?: { zoom: number; lift: number };
  sky?: SkyState;
}

const NO_LENS: HeroLens = {};

export interface Hero {
  /** draw the rig at the paddle's sim (px, py) onto `plate`, standing on CSS colour
   *  `card`; false when nothing could be drawn */
  render(plate: HTMLCanvasElement, px: number, py: number, card: string, lens?: HeroLens): boolean;
  /** A still of the rig at (px, py) with its alpha, at the studio's master size
   *  (`studio.size`), for a portrait nobody shot (a person is generated). The
   *  game's buffer has no alpha, so the rig is drawn twice, on black and on
   *  white, and the difference is its coverage. Null when nothing could be drawn. */
  still(px: number, py: number, lens?: HeroLens): HTMLCanvasElement | null;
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
  const BLACK = new Color(0x000000);
  const WHITE = new Color(0xffffff);
  let armed = false;
  // the studio's light, lent for the pass: grounding off and no lamps, as the studio shoots
  const sky = studioSky();
  const studioCel = celLightOf(sky, newCelLight());
  const hourCel = newCelLight();
  const lentCel = newCelLight();

  /** enable the hero layer on what it sees; the rig is built at boot, so once is enough */
  function arm(): void {
    stage.scene.traverse((o) => { if (isHeroes(o)) o.layers.enable(HERO_LAYER); });
    armed = true;
  }

  /** The studio's lens on the rig at (px, py), `w`×`h` CSS px, into the
   *  corner of the game's buffer on `clear`: the source rectangle to copy, in
   *  the buffer's pixels, before the frame's own render paints over it. */
  function pass(w: number, h: number, px: number, py: number, clear: Color, look: { zoom: number; lift: number }, lens: HeroLens = NO_LENS): { sx: number; sy: number; sw: number; sh: number } {
    if (!armed) arm();
    // on the survivor, turned to the lens: up the lane from the paddle's centre,
    // his shield centred behind him
    const pivotX = stage.wx(px);
    const pivotY = frame.h / 2 - frame.floor + look.lift;
    const pivotZ = stage.wz(py) - CONFIG.render.paddle.shield.rest.standOff;
    const yaw = (S.camera.yaw + (lens.yaw ?? 0)) * DEG;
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
    renderer.setClearColor(clear, 1);
    readCelLight(hourCel);
    writeCelLight(lens.sky ? celLightOf(lens.sky, lentCel) : studioCel);
    stage.lend(lens.sky ?? sky);
    renderer.render(stage.scene, camera);
    stage.lend(null);
    writeCelLight(hourCel);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.setClearColor(prevClear, prevAlpha);
    // GL's origin is bottom-left, the 2D canvas's top-left
    const gl = renderer.domElement;
    const sw = Math.round(cw * pr);
    const sh = Math.round(ch * pr);
    return { sx: 0, sy: gl.height - sh, sw, sh };
  }

  // the still's two grounds, and the canvas the matte is written to
  const onBlack = document.createElement('canvas');
  const onWhite = document.createElement('canvas');

  return {
    render(plate, px, py, card, lens) {
      if (stage.lost()) return false;
      const w = plate.clientWidth;
      const h = plate.clientHeight;
      if (w < 8 || h < 8) return false;
      const ctx = plate.getContext('2d');
      if (!ctx) return false;
      const dpr = window.devicePixelRatio || 1;
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (plate.width !== pw || plate.height !== ph) { plate.width = pw; plate.height = ph; }
      let colour = cards.get(card);
      if (!colour) { colour = new Color().setStyle(card); cards.set(card, colour); }
      // framed for a wide plate or a tall poster
      const r = pass(w, h, px, py, colour, lens?.frame ?? (h > w ? CONFIG.render.hero.tall : CONFIG.render.hero), lens);
      // …copied before the frame's render
      ctx.drawImage(stage.renderer.domElement, r.sx, r.sy, r.sw, r.sh, 0, 0, pw, ph);
      return true;
    },

    still(px, py, lens) {
      if (stage.lost()) return null;
      const { w: W, h: H } = CONFIG.studio.size;
      const pr = stage.renderer.getPixelRatio();
      /** one ground's picture, checked. The copy waits for the GPU to finish:
       *  a canvas copy can race the pass's last draws (seen on ANGLE: a lens
       *  left unlit, or the bare clear). And each must hold a figure — a
       *  hundredth of the frame not the ground — or it is drawn again */
      const ground = (c: HTMLCanvasElement, clear: Color, bare: (d: Uint8ClampedArray, i: number) => boolean): Uint8ClampedArray | null => {
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        for (let tries = 0; tries < 3; tries++) {
          const r = pass(W / pr, H / pr, px, py, clear, lens?.frame ?? CONFIG.render.hero, lens);
          stage.renderer.getContext().finish();
          ctx.drawImage(stage.renderer.domElement, r.sx, r.sy, r.sw, r.sh, 0, 0, W, H);
          const d = ctx.getImageData(0, 0, W, H).data;
          let figure = 0;
          // every fourth pixel is plenty to tell a figure from nothing
          for (let i = 0; i < d.length; i += 16) if (!bare(d, i)) figure++;
          if (figure * 4 * 100 > W * H) return d;
        }
        return null;
      };
      // the hour's haze is the scene's background, which paints over any
      // clear: taken away for the two grounds, so the clear is the ground
      const haze = stage.scene.background;
      stage.scene.background = null;
      let b: Uint8ClampedArray | null;
      let w: Uint8ClampedArray | null;
      try {
        b = ground(onBlack, BLACK, (d, i) => d[i] < 6 && d[i + 1] < 6 && d[i + 2] < 6);
        w = ground(onWhite, WHITE, (d, i) => d[i] > 249 && d[i + 1] > 249 && d[i + 2] > 249);
      } finally {
        stage.scene.background = haze;
      }
      if (!b || !w) return null;
      // coverage is one less the difference the ground made; the colour is
      // what was drawn on black, unmultiplied by it
      const out = document.createElement('canvas');
      out.width = W;
      out.height = H;
      const octx = out.getContext('2d');
      if (!octx) return null;
      const img = octx.createImageData(W, H);
      const o = img.data;
      for (let i = 0; i < o.length; i += 4) {
        const d = (w[i] - b[i] + w[i + 1] - b[i + 1] + w[i + 2] - b[i + 2]) / 3;
        const a = Math.max(0, Math.min(255, 255 - d));
        if (a < 2) continue;
        const k = 255 / a;
        o[i] = Math.min(255, b[i] * k);
        o[i + 1] = Math.min(255, b[i + 1] * k);
        o[i + 2] = Math.min(255, b[i + 2] * k);
        o[i + 3] = a;
      }
      octx.putImageData(img, 0, 0);
      return out;
    },
  };
}
