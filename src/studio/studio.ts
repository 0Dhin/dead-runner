// The studio: the room the collection's art is shot in, with the game's own
// stage, view and a headless sim, so every rig poses itself as it does in the
// street. One lens and one light for every sitter; `subjects.ts` only says how
// to stand a thing up. What is in the shot is named by mesh, and a missing
// name throws. The background is transparent; the plate is the UI's. Dev
// only: nothing under `src/studio/` is imported by the app.
// See docs/systems/studio-and-art.md.

import { Color, DirectionalLight, HemisphereLight, type Object3D, Vector3 } from 'three';
import { CONFIG, type PackKind, type SurvivorDef } from '../config.ts';
import { Sim } from '../sim/sim.ts';
import { setCelShade, setCharacterHue, setGrounding, setLampTint, setRim, setShadeHue } from '../render/cel.ts';
import { createStage } from '../render/stage.ts';
import { createSkyState } from '../render/sky.ts';
import { createView } from '../render/view.ts';
import { createSprites } from '../render/vfx.ts';
import { createCasters, createGlows, type SceneLight } from '../render/set/light.ts';
import { SUBJECTS, type Subject } from './subjects.ts';

const S = CONFIG.studio;
const SET = CONFIG.set;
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
  /** dress the bearer (`View.wear`) and say who drives (`View.drive`, the visor) */
  wear(def: SurvivorDef, unit: boolean): void;
  /** the bearer without the shield: a survivor's portrait is the person */
  bare(on: boolean): void;
  /** the shield without the bearer, facing the lens (`PaddleRig.alone`) */
  alone(on: boolean): void;
  /** which pack the bearer wears, or none (survivors are shot without one) */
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

export function createStudio(canvas: HTMLCanvasElement): StudioRig {
  // 'wide' whatever the window, for the better shadow map
  const stage = createStage(canvas, 'wide', { studio: true });
  const { renderer, scene } = stage;
  // the clear is transparent, so the stage's painted sky goes too
  scene.background = null;

  const sim = new Sim(1);
  // every slot on the board and empty, so a sitter's slot (`studio.slot`)
  // never depends on what the sim's board scheduled
  sim.zombieCount = CONFIG.pools.zombies;
  // a fireball's portrait has its flames: the ball rig spawns into this pool
  const sprites = createSprites(stage);
  const view = createView(stage, sprites);

  // ── the light ────────────────────────────────────────────────────────────
  // the calls `set/scenery.ts` makes for an hour, off an authored row; `lamps`
  // 0 keeps the sprite shadows away
  const sky = createSkyState();
  sky.keyColor = S.sky.key.color;
  sky.keyIntensity = S.sky.key.intensity;
  sky.elevation = S.sky.key.elevation;
  sky.azimuth = S.sky.key.azimuth;
  sky.fillSky = S.sky.fill.sky;
  sky.fillGround = S.sky.fill.ground;
  sky.fillIntensity = S.sky.fill.intensity;
  sky.shade = S.sky.shade;
  sky.shadow = S.sky.shadow;
  sky.bodyTint = S.sky.bodies.tint;
  sky.bodyGain = S.sky.bodies.gain;
  sky.shadowStrength = S.sky.shadowStrength;
  sky.shadowSoft = S.sky.shadowSoft;
  sky.lamps = 0;
  sky.night = 0;
  sky.mist = 0;
  sky.fog = 0x000000;
  sky.haze = 0x000000;
  sky.fogSpan = 1;

  const color = new Color();
  stage.aimKey(sky.keyColor, sky.keyIntensity, sky.elevation, sky.azimuth, sky.shadowStrength, sky.shadowSoft);
  stage.fill.color.set(sky.fillSky);
  stage.fill.groundColor.set(sky.fillGround);
  stage.fill.intensity = sky.fillIntensity;
  stage.atmosphere(sky.fog, sky.haze, sky.fogSpan);
  scene.background = null; // `atmosphere` painted it again
  setCelShade(sky.shade);
  setShadeHue(color.set(sky.shadow));
  // grounding off: it darkens toward a road there is none of, and reads as
  // blue paint up a body's shins
  setGrounding(0, SET.grounding.h);
  setRim(color.set(sky.fillSky).multiplyScalar(SET.rim.gain), SET.rim.power);
  setCharacterHue(CONFIG.render.character.hue.keep * sky.night);
  setLampTint(color.setScalar(0));

  const light: SceneLight = { casters: createCasters(), sky, steady: 0, flicker: 0, glows: createGlows() };
  view.show(sim.encounter, light);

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
    view.wear(CONFIG.survivors.sentry);
    view.drive(false);
    view.bare(false);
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
    wear(def, unit) { view.wear(def); view.drive(unit); },
    bare(on) { view.bare(on); },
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
