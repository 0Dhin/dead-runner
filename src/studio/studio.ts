// The studio: the room the collection's art is shot in, with the game's own
// stage, view and a headless sim, so every rig poses itself as it does in the
// street. One lens and one light for every sitter; `subjects.ts` only says how
// to stand a thing up. What is in the shot is named by mesh, and a missing
// name throws. The background is transparent; the plate is the UI's. Dev
// only: nothing under `src/studio/` is imported by the app.
// See docs/systems/studio-and-art.md.

import { DirectionalLight, HemisphereLight, type Object3D, Vector3 } from 'three';
import { CONFIG, mergeMorph, type Look, type PackKind } from '../config.ts';
import { Sim } from '../sim/sim.ts';
import { celLightOf, newCelLight, writeCelLight } from '../render/cel.ts';
import { createStage, type Stage } from '../render/stage.ts';
import { studioSky } from '../render/sky.ts';
import { createView, type View } from '../render/view.ts';
import { createSprites, type Sprites } from '../render/vfx.ts';
import { createCasters, createGlows, type SceneLight } from '../render/set/light.ts';
import { SUBJECTS, type Subject } from './subjects.ts';

const S = CONFIG.studio;
/** who a pack is shot on (`studio.bearer`): a Sentry in the masc body, as the
 *  tables state them and never drawn from a seed, so a re-shoot is the same
 *  picture whatever the people's tables draw */
const SENTRY = CONFIG.roles.sentry;
const [JACKET, TROUSERS, GLOVES] = SENTRY.palettes[0];
const BEARER: Look = {
  palette: [JACKET, TROUSERS, GLOVES],
  build: { height: S.bearer.height, girth: S.bearer.girth, bevel: SENTRY.garment.bevel },
  eyes: 0x0b0d10,
  gear: [],
  morph: mergeMorph(CONFIG.people.bodies.masc.morph, SENTRY.garment.morph),
  motion: SENTRY.motion,
};
const DEG = Math.PI / 180;

/** the page's query overrides five framing numbers for sweeping (`frames`,
 *  `yaw`, `pitch`, `aim`, `gaze`): `npm run studio -- --q "yaw=34" --dry`.
 *  What settles goes into `CONFIG.studio`. */
const q = new URLSearchParams(location.search);
const knob = (name: string, fallback: number): number => {
  const v = Number(q.get(name));
  return q.has(name) && Number.isFinite(v) ? v : fallback;
};
const WALK_FRAMES = knob('frames', S.walk.frames);

/** what a subject is handed; never the camera or the light, which are the
 *  studio's so every portrait matches */
export interface Studio {
  readonly sim: Sim;
  /** where a sitter stands, in sim units: the middle of the key's shadow box */
  readonly stand: { x: number; y: number };
  frame(dt: number): void;
  /** the shield without the bearer, facing the lens (`PaddleRig.alone`) */
  alone(on: boolean): void;
  /** which pack the bearer wears, or none */
  pack(kind: PackKind | null): void;
  /** the pack without the bearer (`PaddleRig.packOnly`) */
  packOnly(on: boolean): void;
  /** the x a head watches, put to the camera's side so a face turns to the lens */
  readonly gazeAt: number;
  /** frames a sitter gets to walk itself into its pose */
  readonly walkFrames: number;
}

/** a shot, measured off the drawing buffer: `ink` is the fraction the subject
 *  covers and the edges its bounding box in fractions of the frame (0 is the
 *  top-left). The harness fails an empty or cropped one. */
export interface Shot {
  /** a WebP data URL at `studio.size` (`studio.quality`) */
  url: string;
  ink: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface StudioRig {
  list(): { group: string; id: string; label: string }[];
  shoot(id: string): Shot;
  /** drop the context and the canvas. `npm run studio` calls it before the
   *  contact sheet: a screenshot over a live preserved-buffer context hangs. */
  close(): void;
}

/** the studio's room: the game's own stage (alpha on, for a shot's matte),
 *  view and a headless sim on an empty board, in the studio's light. The
 *  studio shoots in it; the line-up (`lineup.ts`) looks at people in it */
export interface Room {
  stage: Stage;
  sim: Sim;
  sprites: Sprites;
  view: View;
}

export function createRoom(canvas: HTMLCanvasElement): Room {
  // 'wide' whatever the window, for the better shadow map
  const stage = createStage(canvas, 'wide', { studio: true });
  // the clear is transparent, so the stage's painted sky goes too
  stage.scene.background = null;

  const sim = new Sim(1);
  // every slot on the board and empty, so a sitter's slot (`studio.slot`)
  // never depends on what the sim's board scheduled
  sim.zombieCount = CONFIG.pools.zombies;
  // a fireball's portrait has its flames: the ball rig spawns into this pool
  const sprites = createSprites(stage);
  const view = createView(stage, sprites);

  // ── the light ────────────────────────────────────────────────────────────
  // the calls `set/scenery.ts` makes for an hour, off the studio's own row
  // (the live hero is drawn in it too); `lamps` 0 keeps the sprite shadows away
  const sky = studioSky();
  stage.aimKey(sky.keyColor, sky.keyIntensity, sky.elevation, sky.azimuth, sky.shadowStrength, sky.shadowSoft);
  stage.fill.color.set(sky.fillSky);
  stage.fill.groundColor.set(sky.fillGround);
  stage.fill.intensity = sky.fillIntensity;
  stage.atmosphere(sky.fog, sky.haze, sky.fogSpan);
  stage.scene.background = null; // `atmosphere` painted it again
  // grounding off: it darkens toward a road there is none of, and reads as
  // blue paint up a body's shins
  writeCelLight(celLightOf(sky, newCelLight()));

  const light: SceneLight = { casters: createCasters(), sky, steady: 0, flicker: 0, glows: createGlows() };
  view.show(sim.encounter, light);
  return { stage, sim, sprites, view };
}

export function createStudio(canvas: HTMLCanvasElement): StudioRig {
  const { stage, sim, sprites, view } = createRoom(canvas);
  const { renderer, scene } = stage;

  // ── the lens ─────────────────────────────────────────────────────────────
  const stand = { x: CONFIG.arena.w / 2, y: CONFIG.arena.h / 2 };
  // the stage's own camera re-aimed, never a second one: the halo and the
  // lift read the live camera, and a stranger would draw them wrong
  const camera = stage.camera;
  /** one aim per family's frame (`studio.frame`); yaw, pitch and distance are
   *  shared, only the fov (solved from the box) and the target differ */
  const aims: Record<string, { eye: Vector3; at: Vector3; fov: number }> = {};
  for (const [key, frame] of Object.entries(S.frame)) {
    const pivot = new Vector3(stage.wx(stand.x), frame.h / 2 - frame.floor, stage.wz(stand.y));
    const yaw = knob('yaw', S.camera.yaw) * DEG;
    const pitch = knob('pitch', S.camera.pitch) * DEG;
    aims[key] = {
      eye: new Vector3(
        pivot.x + Math.sin(yaw) * Math.cos(pitch) * S.camera.dist,
        pivot.y + Math.sin(pitch) * S.camera.dist,
        pivot.z + Math.cos(yaw) * Math.cos(pitch) * S.camera.dist,
      ),
      // `aim` turns the camera rather than moving it, or the pivot moves too
      at: new Vector3(pivot.x + knob('aim', frame.aim), pivot.y, pivot.z),
      fov: 2 * Math.atan(frame.h / 2 / S.camera.dist) / DEG,
    };
  }
  /** aim before the sitter is posed: rigs read the camera while they settle */
  function aim(key: string): void {
    const a = aims[key];
    if (!a) throw new Error(`studio: no frame called "${key}" in CONFIG.studio.frame`);
    camera.position.copy(a.eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(a.at);
    camera.fov = a.fov;
    camera.aspect = S.size.w / S.size.h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // ── the board, between sitters ───────────────────────────────────────────
  /** an empty board and every rig reset, the paddle home on the Cordon, so
   *  the table's order never shows in the pictures (a head watches the paddle) */
  function clear(): void {
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      z.alive = false;
      z.pending = false;
    }
    for (const c of sim.corpses) c.used = false;
    for (const b of sim.balls) b.alive = false;
    sim.paddle.y = CONFIG.paddle.y;
    sim.paddleKind = 'cordon';
    view.wear(BEARER);
    view.drive(false);
    view.alone(false);
    view.packOnly(false);
    view.pack('backpack');
    view.reset();
    sprites.reset();
  }

  /** show only the named meshes, and the key and the fill */
  function only(names: string[]): void {
    for (const o of scene.children) o.visible = o instanceof DirectionalLight || o instanceof HemisphereLight;
    for (const n of names) {
      const m = scene.getObjectByName(n);
      if (!m) throw new Error(`studio: no mesh named "${n}" in the scene — name it where it is built`);
      // and every parent: visibility is inherited
      for (let o: Object3D | null = m; o && o !== scene; o = o.parent) o.visible = true;
    }
  }

  function measure(): Omit<Shot, 'url'> {
    const w = S.size.w;
    const h = S.size.h;
    const gl = renderer.getContext();
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let ink = 0;
    let x0 = w;
    let x1 = -1;
    let y0 = h;
    let y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (buf[(y * w + x) * 4 + 3] < 128) continue;
        ink++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return { ink: 0, left: 0, right: 0, top: 0, bottom: 0 };
    return { ink: ink / (w * h), left: x0 / w, right: (x1 + 1) / w, top: 1 - (y1 + 1) / h, bottom: 1 - y0 / h };
  }

  const studio: Studio = {
    sim,
    stand,
    gazeAt: stand.x + knob('gaze', S.gaze),
    walkFrames: WALK_FRAMES,
    frame(dt) { view.update(sim, 1, dt); sprites.update(dt); },
    alone(on) { view.alone(on); },
    pack(kind) { view.pack(kind); },
    packOnly(on) { view.packOnly(on); },
  };

  // ids come off different tables, so a collision throws rather than
  // silently shooting the wrong sitter
  const seen = new Set<string>();
  for (const s of SUBJECTS) {
    if (seen.has(s.id)) throw new Error(`studio: two sitters called "${s.id}" — an id is how a shot is asked for`);
    seen.add(s.id);
  }

  const find = (id: string): Subject => {
    const s = SUBJECTS.find((x) => x.id === id);
    if (!s) throw new Error(`studio: no sitter called "${id}"`);
    return s;
  };

  return {
    list: () => SUBJECTS.map((s) => ({ group: s.group, id: s.id, label: s.label })),
    shoot(id) {
      const s = find(id);
      clear();
      aim(s.frame);
      sim.paddle.x = sim.paddle.px = studio.gazeAt;
      s.pose(studio);
      only(s.meshes);
      renderer.setPixelRatio(1);
      renderer.setSize(S.size.w, S.size.h, false);
      renderer.render(scene, camera);
      // read in the render's task; the premultiplied canvas lets `toDataURL`
      // un-premultiply the antialiased edges instead of darkening them
      return { ...measure(), url: canvas.toDataURL('image/webp', S.quality) };
    },
    close() {
      renderer.forceContextLoss();
      renderer.dispose();
      canvas.remove();
    },
  };
}
