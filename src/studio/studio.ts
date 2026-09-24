// THE STUDIO — the camera the collection's art is shot with (2026-09-18).
//
// The shelves and the bestiary draw their rows as CSS boxes, which is fine for
// a shield (a panel and a rim) and a lie for a body: a walker is a posed rig
// with a rot palette, lit eyes and a shamble, and six rectangles cannot say
// which body you are looking at. So a row's art is a PHOTOGRAPH of the row, in
// the game's own renderer, and this is the room it is taken in.
//
// WHAT MAKES IT A STUDIO rather than a screenshot: one frame, one light, one
// camera, for every sitter there will ever be. The subject table
// (`subjects.ts`) knows what a thing IS and how to stand it up; nothing in it
// touches the lens. So the day a ball or a shield wants a portrait, the
// picture already matches the ones taken today.
//
// IT REUSES THE GAME, DELIBERATELY. The stage, the view and a headless sim —
// so every rig (`puppet.ts`, `ball.ts`, `paddle.ts`) poses itself off the sim
// the way it does in the street, and the cel material, the tone map and the
// key's shadow are the shipped ones. A purpose-built portrait rig would have
// been fewer moving parts and would have drifted from the game's look by the
// second change to either. The only things authored here are the frame, the
// camera and the light (`CONFIG.studio`).
//
// WHAT IS IN THE SHOT is stated BY MESH NAME: everything in the scene is
// hidden and the subject's own meshes are shown. The set is never dressed at
// all — no `createScenery` — so the street does not exist to hide; what this
// hides is the stage's own furniture (the sill, the breach line, the backdrop)
// and the other rigs' meshes. A subject that names a mesh nobody has named
// throws, which is the loud failure: a silent one would be a portrait with
// something else's shadow in it.
//
// THE BACKGROUND IS NOTHING. The picture carries alpha and the plate behind it
// is the UI's, drawn from tokens (`.ld-portrait`) — bake a background in and the
// collection's one card colour would be living inside three hundred files. The
// format is WebP, lossy, and `studio.quality` carries the measurement that says
// why that is safe for a silhouette.
//
// Dev only. Nothing under `src/studio/` is imported by the app, so a build
// never sees it (`studio.html` is not an entry, the way `kit.html` is not).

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

/** THE TUNING LOOP. The frame, the angle and the stride are all judged by
 *  LOOKING — there is no test for "the legs read as two legs" — so the five
 *  numbers worth sweeping are overridable from the page's own query, the way
 *  `?pitch=` and `?far=` re-aim the game's camera: the stride (`frames`), the
 *  angle (`yaw`, `pitch`), the centring (`aim`) and where a head is looking
 *  (`gaze`). `npm run studio -- --q "yaw=34&frames=140" --dry` is the loop;
 *  what it settles on goes into `CONFIG.studio`, and nothing in the app ever
 *  passes one. */
const q = new URLSearchParams(location.search);
const knob = (name: string, fallback: number): number => {
  const v = Number(q.get(name));
  return q.has(name) && Number.isFinite(v) ? v : fallback;
};
/** frames of the walk-in: the stride is wherever distance has put it */
const WALK_FRAMES = knob('frames', S.walk.frames);

/** What a subject is handed: the board it stands on, and the shutter's own
 *  clock. Not the camera and not the light — those are the studio's, and one
 *  sitter reaching for them is how a table of portraits stops matching. */
export interface Studio {
  readonly sim: Sim;
  /** the middle of the floor, in sim units: where a sitter stands, and the
   *  middle of the key's shadow box, so a body self-shadows as it does in
   *  the street */
  readonly stand: { x: number; y: number };
  /** drive one frame of presentation at `dt` — every rig reads the sim */
  frame(dt: number): void;
  /** DRESS THE BEARER, and say who is driving. The bearer is the one rig
   *  that is not posed off the sim alone: who stands behind the shield is
   *  pushed in (`View.wear`, as `main.ts` does at a board's opening), and a
   *  row with a visor lights it for the unit and dims it for the thumb
   *  (`View.drive`). Both are the SITTER's business — how to stand the thing
   *  up — which is why they are here and the camera is not. */
  wear(def: SurvivorDef, unit: boolean): void;
  /** …and WITHOUT THE SHIELD: a survivor row is the person, and the shield
   *  is a row of its own with its own art. `render/paddle.ts` says why a
   *  portrait cannot carry one. */
  bare(on: boolean): void;
  /** …and WITHOUT THE BEARER, facing the lens: a shield row is the object
   *  (2026-09-22, `PaddleRig.alone`) */
  alone(on: boolean): void;
  /** WHICH PACK the bearer wears, or none (2026-09-24, `View.pack`): a
   *  survivor is shot without one, since the pack has a portrait of its own */
  pack(kind: PackKind | null): void;
  /** …and THE PACK WITHOUT THE BEARER (`PaddleRig.packOnly`) */
  packOnly(on: boolean): void;
  /** where the sitter's head should look, in sim units off the stand: the
   *  studio puts the thing a head watches to the camera's side */
  readonly gazeAt: number;
  /** how many frames a sitter gets to walk itself into its pose
   *  (`studio.walk`, and the page's own `?frames=`) */
  readonly walkFrames: number;
}

/** A SHOT, and what was in it. The frame is MEASURED off the drawing buffer
 *  rather than eyeballed: `ink` is the fraction of the image the subject
 *  covers and the four edges are its bounding box in fractions of the frame
 *  (0 is the top-left corner), which is how the harness knows a portrait was
 *  drawn at all, and that the frame did not crop it. Reasoning about framing
 *  from the numbers in `CONFIG.studio` is exactly how a clipped head ships. */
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
  /** every sitter, in the order the sheet shows them */
  list(): { group: string; id: string; label: string }[];
  /** photograph one */
  shoot(id: string): Shot;
  /** GIVE THE GPU BACK, once every shot is taken: the context goes, the
   *  canvas goes, and what is left is a page of plain DOM and its pictures.
   *  `npm run studio` calls it before capturing the contact sheet, because a
   *  screenshot over a live WebGL context with a preserved drawing buffer
   *  hung — intermittently, and for as long as it was given (2026-09-18).
   *  Nothing calls it under `npm run dev`; a person looking at the page
   *  wants the studio still loaded. */
  close(): void;
}

export function createStudio(canvas: HTMLCanvasElement): StudioRig {
  // 'wide' and not the screen's tier: the art is shot at the better shadow
  // map whatever window the studio happens to be open in.
  const stage = createStage(canvas, 'wide', { studio: true });
  const { renderer, scene } = stage;
  // the clear is transparent (`StageOpts.studio`), so the sky the stage paints
  // behind everything has to go with it
  scene.background = null;

  const sim = new Sim(1);
  // THE STUDIO OWNS THE BOARD, so every slot is on it and every slot is empty.
  // The rigs only walk as far as `zombieCount`, and which slot a sitter stands
  // in is the studio's choice (`studio.slot`) — it must not depend on how many
  // bodies the board the sim opened with happened to schedule.
  sim.zombieCount = CONFIG.pools.zombies;
  // the sprites too: a fireball's portrait is a ball WITH its flames, and
  // the wake is spawned by the ball rig into this pool
  const sprites = createSprites(stage);
  const view = createView(stage, sprites);

  // ── the light ────────────────────────────────────────────────────────────
  // Applied through the six calls `set/scenery.ts` makes for an hour, off an
  // authored row rather than the clock. `lamps` 0 is what keeps the sprite
  // shadows away: their darkness is the sum of the lamps' proximity, and this
  // room has no lamps to be near.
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
  // and no night for a ball's or a fire's light to show in (`SkyState.night`)
  sky.night = 0;
  sky.mist = 0;
  // The murk never reaches a sitter — it is stated UP THE LANE and starts
  // past the ceiling (`render/fog.ts`), and the stand is at the middle of the
  // arena — so these two colours are only here to keep the uniforms honest.
  sky.fog = 0x000000;
  sky.haze = 0x000000;
  sky.fogSpan = 1;

  const color = new Color();
  stage.aimKey(sky.keyColor, sky.keyIntensity, sky.elevation, sky.azimuth, sky.shadowStrength, sky.shadowSoft);
  stage.fill.color.set(sky.fillSky);
  stage.fill.groundColor.set(sky.fillGround);
  stage.fill.intensity = sky.fillIntensity;
  stage.atmosphere(sky.fog, sky.haze, sky.fogSpan);
  scene.background = null; // …which `atmosphere` paints, so say it again after
  setCelShade(sky.shade);
  setShadeHue(color.set(sky.shadow));
  // THE GROUNDING IS OFF, and it is the one call that does not take the
  // scenery's number. It darkens everything cel-lit toward the shade hue over
  // its last half-unit above the ROAD — painted contact occlusion, and there
  // is no road in here: at the set's 0.32 it came out as blue paint up a
  // body's shins, which on an icon reads as wet trousers rather than as
  // contact. The plate's stand is what grounds a portrait.
  setGrounding(0, SET.grounding.h);
  setRim(color.set(sky.fillSky).multiplyScalar(SET.rim.gain), SET.rim.power);
  setCharacterHue(CONFIG.render.character.hue.keep * sky.night);
  setLampTint(color.setScalar(0));

  const light: SceneLight = { casters: createCasters(), sky, steady: 0, flicker: 0, glows: createGlows() };
  view.show(sim.encounter, light);

  // ── the lens ─────────────────────────────────────────────────────────────
  // The stand is the arena's middle, which puts the sitter at the world
  // origin and in the middle of the key's one fixed shadow box.
  const stand = { x: CONFIG.arena.w / 2, y: CONFIG.arena.h / 2 };
  // IT IS THE STAGE'S OWN CAMERA, re-aimed — not a second one beside it.
  // Everything that reads the camera reads it LIVE (`render/stage.ts`): the
  // ball's halo turns to face it, its lift rides the ray to it, a drop's
  // does too. A studio camera the rigs had never heard of would have drawn
  // every halo edge-on and every lift down the wrong ray, and the render
  // would still have come out — just wrong, in a way only a picture shows.
  const camera = stage.camera;
  /** ONE AIM PER FRAME, and the frames are one per FAMILY (`studio.frame`):
   *  the bodies' box would draw a ball as a dot. What is shared is what makes
   *  the pictures a set — the yaw, the pitch and the distance. Only the fov
   *  (solved from the box) and what the lens is aimed at differ, so two
   *  sitters in different boxes are still lit the same and seen from the same
   *  side; a picture never says "this was taken somewhere else". */
  const aims: Record<string, { eye: Vector3; at: Vector3; fov: number }> = {};
  for (const [key, frame] of Object.entries(S.frame)) {
    // The PIVOT the camera stands around: the sitter's own axis, at the
    // frame's middle above the floor — so the floor lands `frame.floor` up
    // from the bottom edge for every sitter in that box alike.
    const pivot = new Vector3(stage.wx(stand.x), frame.h / 2 - frame.floor, stage.wz(stand.y));
    const yaw = knob('yaw', S.camera.yaw) * DEG;
    const pitch = knob('pitch', S.camera.pitch) * DEG;
    aims[key] = {
      eye: new Vector3(
        pivot.x + Math.sin(yaw) * Math.cos(pitch) * S.camera.dist,
        pivot.y + Math.sin(pitch) * S.camera.dist,
        pivot.z + Math.cos(yaw) * Math.cos(pitch) * S.camera.dist,
      ),
      // …and what it looks AT is that axis nudged across the frame (the
      // frame's `aim`). The nudge turns the camera rather than moving it:
      // moving it would carry the pivot along and nothing would shift at all.
      at: new Vector3(pivot.x + knob('aim', frame.aim), pivot.y, pivot.z),
      // the fov that makes `frame.h` exactly the image's height at the
      // target's depth — the frame is the authored number and the angle is
      // derived, the way the game's eye is solved from its convergence
      fov: 2 * Math.atan(frame.h / 2 / S.camera.dist) / DEG,
    };
  }
  /** Aim the lens for a family, BEFORE the sitter is posed: a rig that reads
   *  the camera reads it on the frames it is given to settle, not just on the
   *  one that is captured. */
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
  /** Nothing alive, nothing down, nothing in flight: a sitter arrives on an
   *  empty board and every rig's own state goes with it (`View.reset`).
   *
   *  THE PADDLE GOES HOME TOO. It is the subject of one family of sitters
   *  (the survivors, which stand it on the mark) and the thing a body's head
   *  WATCHES for every other, so a paddle left up-lane by the sitter before
   *  would turn the next one's head somewhere else — the order of the table
   *  would be in the pictures. Its row is the Cordon for the same reason a
   *  body stands in slot 6: the baseline, not whatever was held last. */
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

  /** WHAT IS IN THE SHOT, by name. Only the two lights survive — the key and
   *  the fill, which are what the sitter is lit by. (The breach line's red
   *  point light went with the rest until 2026-09-22, when it stopped being a
   *  light; its red on a body reaches only `breachLight.bodies.reach` from
   *  the line, and the stand is mid-arena, far past it.) */
  function only(names: string[]): void {
    for (const o of scene.children) o.visible = o instanceof DirectionalLight || o instanceof HemisphereLight;
    for (const n of names) {
      const m = scene.getObjectByName(n);
      if (!m) throw new Error(`studio: no mesh named "${n}" in the scene — name it where it is built`);
      // …AND EVERY PARENT UP TO THE SCENE. Visibility in three is inherited,
      // so showing a mesh whose group was just hidden shows nothing: the
      // horde's two meshes hang straight off the scene, the bearer's hang off
      // the rig's own group, and the first survivor portrait came back empty
      // for exactly that (measured — 0.0 % ink, which is what the harness is
      // for). Walking up is right for whatever rig names a mesh next.
      for (let o: Object3D | null = m; o && o !== scene; o = o.parent) o.visible = true;
    }
  }

  /** What is actually on the film: the alpha channel's coverage and its
   *  bounding box. Read off the default framebuffer, bottom-up as GL hands it
   *  over and reported top-down as an image is read. */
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

  // A SITTER IS FOUND BY ITS ID, so two of them cannot share one: the second
  // would be shot as the first and written to its own file, which is a wrong
  // picture nobody would look twice at. Ids are row keys off different tables
  // (`CONFIG.zombies`, one day `CONFIG.balls`), so a collision is a matter of
  // time rather than a mistake — and this is where it stops being silent.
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
      // the head watches the thing the sim calls the paddle; the studio parks
      // it to the camera's side (`studio.gaze`) so a face turns toward the lens
      sim.paddle.x = sim.paddle.px = studio.gazeAt;
      s.pose(studio);
      only(s.meshes);
      // exactly `studio.size`, whatever the window or its pixel ratio is
      renderer.setPixelRatio(1);
      renderer.setSize(S.size.w, S.size.h, false);
      renderer.render(scene, camera);
      // both reads are in the same task as the render — the drawing buffer is
      // preserved for exactly this (`StageOpts.studio`), and the canvas is
      // premultiplied, which is what makes `toDataURL` un-premultiply the
      // antialiased edges instead of darkening them against nothing. WebP
      // rather than PNG, and lossy: `studio.quality` carries the measurement.
      return { ...measure(), url: canvas.toDataURL('image/webp', S.quality) };
    },
    close() {
      renderer.forceContextLoss();
      renderer.dispose();
      canvas.remove();
    },
  };
}
