// The stage: renderer, the fixed camera, the lights, and the arena FURNITURE
// — sill and breach line — which is the game's and is the same in every
// scene. The place itself (ground, kerbs, lamps, what the horde walks out
// of) is render/set/scenery.ts, which recolours the lights and fog here per
// scene. Things that move each frame live in view.ts and fx.ts.
//
// Coordinates. Sim (x, y) → world (x − W/2, 0, H/2 − y): the arena floor is
// the XZ plane, sim "up the arena" is world −Z, and the camera sits on +Z
// looking down and up the lane. It never rotates during play (plan §1) — the
// paddle stays a horizontal line on screen so a drag maps to it without any
// math — but it does SLIDE: across with the paddle (`render.camera.follow`)
// and under the shake, both pure translations. Where it stands is
// `render/camera.ts`, solved from the screen's aspect.

import {
  BoxGeometry, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Scene, Vector3, WebGLRenderer } from 'three';
import { CONFIG } from '../config.ts';
import { approach, clamp } from '../math.ts';
import { type CameraSpec, type Eye, cameraAt, followMax, paddleRowZ, setCamera, solveEye } from './camera.ts';
import { fogFar, fogNear, setHaze } from './fog.ts';
import { starField } from './paint.ts';
import { keyDirection } from './sky.ts';


/**
 * WHAT SITS OVER WHAT on the ground. Everything down there is a transparent
 * quad a few millimetres above the road, so three's depth sort has nothing
 * useful to go on — and the order is not cosmetic. A light pool is ADDITIVE,
 * so a shadow drawn under one cannot cut it, and a shadow that cannot cut the
 * light is invisible exactly where there was light to lose. Shadows therefore
 * go over the pools, and the game's own marks over everything.
 */
export const LAYER = { pool: 1, shadow: 2, mist: 3, furniture: 4 };

const R = CONFIG.render;
const KS = R.keyShadow;
const W = CONFIG.arena.w;
/** the ball's ceiling, and the near end of the entry corridor */
const H = CONFIG.arena.h;

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  /** the quality tier this stage was built at (`render.perf.tiers`) */
  tier: Tier;
  /** perspective, looking up the lane; its position is the EYE, which the
   *  chrome's lift and every billboard read live (it slides with the paddle) */
  camera: PerspectiveCamera;
  /** the fill — a scene sets its colours and strength */
  fill: HemisphereLight;
  /** …and the key, which a scene also AIMS: elevation above the horizon and
   *  azimuth around it, in degrees. Low is what makes the long shadows. The
   *  hour also says how dark its cast shadow is and how soft its edge. */
  aimKey(color: number, intensity: number, elevation: number, azimuth: number, shadowStrength: number, shadowSoft: number): void;
  /** WHAT THE CORRIDOR FADES INTO, in two colours: the MURK (the air at
   *  road level), the HAZE (what the far end and everything high resolves
   *  to, and what the sky behind everything is painted), and how far up the
   *  lane it takes to close (`SkyDef.fogSpan`). Two and not one because one
   *  cannot be both the street's air and the sky without a seam between
   *  them — `render/fog.ts` has the argument. */
  atmosphere(murk: number, haze: number, span: number): void;
  resize(): void;
  wx(x: number): number;
  wz(y: number): number;
  /** WHERE A SIM POINT IS ON SCREEN, in CSS px of the canvas (`h` is height
   *  above the road) — for the one piece of chrome drawn AT a place in the
   *  lane, the HUD's multi-kill mark (2026-09-22). Read live off the camera
   *  as everything is; a fresh pair per call, since it is asked per event
   *  and never per frame. */
  screen(x: number, y: number, h: number): readonly [number, number];
  /** arena units per CSS pixel along x, at the current fit */
  unitsPerPixel(): number;
  /** the arena x under a client-space x */
  simXFromClient(clientX: number): number;
  /** kick the camera; decays on its own */
  shake(amount: number): void;
  /** the player's switch on the shake (`Settings.shake`); the OS's
   *  reduced-motion wish is honoured underneath it either way */
  allowShake(on: boolean): void;
  /** CHANGE THE QUALITY TIER LIVE (`Settings.quality`): the key's shadow
   *  map is rebuilt at the tier's size and the pixel ratio recapped */
  retier(next: Tier): void;
  /** THE FOLLOW: where the paddle is across the lane (world x), each frame.
   *  The camera takes a fraction of it, lerped tight (`render.camera.follow`) */
  follow(x: number): void;
  /** the camera this screen is using: the pitch (radians, from
   *  straight-down) and the convergence (`render.camera.farScale`) */
  spec(): CameraSpec;
  /** re-aim, pinning both for every aspect — the dev keys and `?pitch=`
   *  `?far=`. Refits on the spot. */
  view(pitch: number, farScale: number): void;
  /** THE PUNCH-IN (`render.camera.punch`): `k` 0..1 is how far in, and
   *  (x, z) is the bearer in world. Eases out on its own when `k` drops. */
  punch(k: number, x: number, z: number): void;
  /** THE MENU DOLLY (`render.camera.menu`): `k` 0..1 is how far down-lane
   *  the camera slides while Tonight's hero window frames the street.
   *  Eased both ways; a pure translation, like every camera move here. */
  menu(k: number): void;
  /** per-frame: breach-line pulse, the follow and the shake. `red` is how
   *  much of the breach line's red is left — 1 in play, eased to 0 once a
   *  board is CLEARED (`render.ceremony.redOut`): the threat is over and
   *  the red goes out. A loss keeps its red. */
  update(dt: number, pulse: number, red?: number): void;
  /** the breach line and its lamp: the board's chrome, off under a screen
   *  (see `View.chrome`) */
  chrome(on: boolean): void;
  /** STARS on the backdrop (2026-09-22, `SceneDef.stars`): the field
   *  baked at boot, shown for a place in space and hidden for the rest */
  stars(on: boolean): void;
  /** TRUE while the GPU has taken the context back. three re-uploads
   *  everything on its own when it comes back and `render()` is a no-op
   *  until then, so nothing here breaks — but the game must not keep
   *  PLAYING a board nobody can see (`onContext`). */
  lost(): boolean;
  /** the context went away, or came back. The canvas owns the events, so
   *  the stage is who hears them; what to do about a board in progress is
   *  the app's call (`main.ts`). */
  onContext(cb: (state: 'lost' | 'restored') => void): void;
}

export type Tier = keyof typeof CONFIG.render.perf.tiers;

/** the quality tier for the screen the game booted on (`render.perf`) */
export function tierFor(quality: string | null): Tier {
  if (quality === 'phone' || quality === 'wide') return quality;
  return Math.min(window.innerWidth, window.innerHeight) < R.perf.phoneUnder ? 'phone' : 'wide';
}

export interface StageOpts {
  /** THE STUDIO's, and only the studio's (`src/studio/`): a TRANSPARENT clear
   *  and a preserved drawing buffer, so a portrait carries its own alpha and
   *  can be read straight back off the canvas. The game leaves both off — an
   *  opaque clear is one less blend on every phone frame, and a preserved
   *  buffer denies the driver the swap it would rather do. */
  studio?: boolean;
}

export function createStage(canvas: HTMLCanvasElement, tier: Tier = tierFor(null), opts: StageOpts = {}): Stage {
  let T = R.perf.tiers[tier];
  const studio = opts.studio === true;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: studio, preserveDrawingBuffer: studio, powerPreference: 'high-performance' });
  if (studio) renderer.setClearAlpha(0);

  // THE CONTEXT CAN BE TAKEN AWAY, and on a phone it is: the OS reclaims the
  // GPU when the app is backgrounded, when memory runs short, or when
  // another tab wants it. three already calls `preventDefault()` on the loss
  // (which is what lets the context come BACK at all) and re-uploads every
  // geometry, texture and program on the restore, so the picture heals
  // itself — `render()` is a no-op in between. What three cannot know is
  // that this is a GAME: ungated, the loop goes on stepping the sim against
  // a canvas that draws nothing, so a loss of a few seconds is a few seconds
  // of horde walking into a breach line the player cannot see. That is the
  // app's to decide, so the stage only reports it.
  let contextLost = false;
  const listeners: ((state: 'lost' | 'restored') => void)[] = [];
  const say = (state: 'lost' | 'restored'): void => { for (const cb of listeners) cb(state); };
  canvas.addEventListener('webglcontextlost', (e) => {
    // three's own listener calls this too; saying it here as well keeps the
    // promise local to the line that depends on it
    e.preventDefault();
    contextLost = true;
    say('lost');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    // …UNLESS THE CANVAS IS GONE. `preventDefault` above asks the browser to
    // restore, and it obliges even when the loss was deliberate: the studio
    // ends every session by forcing the loss, disposing the renderer and
    // taking the canvas out of the document (`StudioRig.close`), and sizing
    // a disposed renderer from that handler took the whole page down with it
    // — "execution context was destroyed", mid-harness (2026-09-20).
    if (!canvas.isConnected) return;
    // the drawing buffer comes back at the default size, so the tier's pixel
    // ratio and the canvas's own dimensions have to be re-stated
    resize();
    say('restored');
  });
  // NEUTRAL, NOT ACES. The sibling kit this cel material came from says why
  // in one line — a filmic curve desaturates toward grey, which is the exact
  // opposite of a painted look — and this game shipped the material without
  // the tone map that goes with it. What it cost was every warm hour: a
  // 0xffb474 sunrise key at 3.6 came out of ACES as brown, the sodium pools
  // came out as mud, and the horde's rot greens went grey against them. The
  // road's darks are also where ACES has its steepest toe, so the night
  // frames were losing their shadow separation to the curve as well.
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = R.exposure;
  // THE KEY'S SHADOW, and nothing else's — see `render.keyShadow` for why
  // this one is inside plan §3's budget and eight street lamps are not.
  renderer.shadowMap.enabled = KS.on;
  // PCF, not VSM. `PCFSoftShadowMap` is deprecated in r186 and silently
  // becomes this anyway; VSM is the other real option and is wrong here,
  // because under it every shadow RECEIVER also becomes a caster — which
  // would put the road itself in the depth pass. The softness this picture
  // wants comes from `shadow.radius` and from the cel bands, not the filter.
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const background = new Color(0x000000);
  scene.background = background;
  /** scratch for the haze handed to `fog.ts`, so `atmosphere` allocates none */
  const hazeColor = new Color(0x000000);

  // ── camera ────────────────────────────────────────────────────────────
  // Perspective, looking straight up the lane at the pitch, never yawed or
  // rolled. The EYE is solved from the screen's aspect (`render/camera.ts`
  // has the fit: bottom edge pinned below the arena, the lane spanning the
  // width at the paddle's row); the follow slides it across with the paddle
  // and the shake jitters it, both translations. `place` sets it from those
  // three every frame.
  const camera = new PerspectiveCamera(50, 1, 0.5, 400);
  const spec: CameraSpec = { pitch: 0, farScale: 0 };
  const eye: Eye = { y: 0, z: 0, vfov: 0, depth: 0 };
  const target = new Vector3();
  const shakeOff = new Vector3();
  let shakeAmt = 0;
  let menuK = 0;
  let menuWant = 0;
  let aspect = 1;
  /** the follow: where the camera is across the lane, and where it wants to be */
  let pan = 0;
  let panWant = 0;
  /** the punch-in: how far along the line to the bearer the eye has gone,
   *  where it wants to be, and where the bearer is */
  let punch = 0;
  let punchWant = 0;
  const focus = new Vector3();
  const dolly = new Vector3();
  function place(): void {
    const x = pan + shakeOff.x;
    // the menu dolly rides the same z as the shake: a slide down-lane,
    // target carried with it, so nothing on screen turns
    const mz = shakeOff.z + menuK * R.camera.menu.slide;
    camera.position.set(x, eye.y, eye.z + mz);
    target.set(x, eye.y - Math.cos(spec.pitch) * eye.depth, eye.z + mz - Math.sin(spec.pitch) * eye.depth);
    if (punch > 1e-4) {
      // a dolly along the line to the bearer, the target carried with it, so
      // the move is a translation and he stays on his pixel
      dolly.copy(focus).sub(camera.position).multiplyScalar(punch * R.camera.punch.in);
      camera.position.add(dolly);
      target.add(dolly);
    }
    camera.lookAt(target);
    // current before the render, because the input maps the thumb through
    // this camera between frames
    camera.updateMatrixWorld();
  }
  function fit(): void {
    solveEye(cameraAt(aspect, spec), aspect, eye);
    camera.fov = eye.vfov * 2 * 180 / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    place();
  }
  // the paddle row's two ends on screen (NDC), which is what the thumb's
  // pixels are mapped through: the drag steers on that row, and under a
  // converging camera every row has its own scale
  const rowA = new Vector3();
  const rowB = new Vector3();
  const at = new Vector3();
  function rowOnScreen(): void {
    const z = paddleRowZ();
    rowA.set(-W / 2, 0, z).project(camera);
    rowB.set(W / 2, 0, z).project(camera);
  }

  // ── lights: the key (the hour says what colour and from where), a fill,
  //    and one red lamp on the breach line — the only point light in the
  //    scene. A street lamp is not one (see set/light.ts). ──
  const key = new DirectionalLight(0xffe6c8, 2.4);
  if (KS.on) {
    key.castShadow = true;
    key.shadow.mapSize.set(T.shadow, T.shadow);
    // The box never moves and never needs to: the camera is fixed and the
    // set is 9 × 20 plus its corridor, so one ortho frustum covers every
    // shadow the game can draw. No cascade, no per-frame refit — the two
    // things that make a shadow map expensive in an open world are the two
    // things this arena does not have.
    const cam = key.shadow.camera;
    cam.left = -KS.extent;
    cam.right = KS.extent;
    cam.top = KS.extent;
    cam.bottom = -KS.extent;
    cam.near = 0.5;
    cam.far = KS.far;
    cam.updateProjectionMatrix();
    key.shadow.bias = KS.bias;
    key.shadow.normalBias = KS.normalBias;
  }
  scene.add(key, key.target);
  const fill = new HemisphereLight(0x6d86bd, 0x05060a, 0.7);
  scene.add(fill);
  const lamp = new PointLight(R.colors.breach, 18, 9, 2);
  lamp.position.set(0, 0.9, H / 2 - CONFIG.breach.y);
  scene.add(lamp);

  // ── the furniture: the game's own marks on the ground, same in every scene ──
  // THE SILL — the ball's ceiling, drawn flat on the ground rather than as a
  // wall. The ball bounces off it; the horde steps over it. A wall there
  // would be a lie in one direction or the other, and this is the arcade's
  // own answer (the shots stop at the top of the screen, the enemies do not).
  const sill = new Mesh(
    new PlaneGeometry(W, 0.09),
    new MeshBasicMaterial({ color: R.colors.sill, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  sill.rotation.x = -Math.PI / 2;
  sill.position.set(0, 0.006, H / 2 - H);
  sill.renderOrder = LAYER.furniture;
  scene.add(sill);

  // The control band's quad is GONE (2026-09-17). It was the thumb's
  // territory faintly lit — 0.22 read as a sheet of blue film, 0.12 read as
  // a hard edge slicing the lamp pools where it ended, and the drag is
  // relative from anywhere so nothing on screen needs to say where a thumb
  // may rest. `CONFIG.band.top` stays: the sim spawns a carried drop off it.

  // THE BACKDROP: the sky the corridor ends in. A quad across the far end
  // of the set in the hour's haze — the colour the road, the facades and the
  // murk all resolve to out there — so the set's end meets the same value
  // above it and there is nothing to draw an edge against. It exists
  // because the far end is ON SCREEN since the camera came down
  // (2026-09-16): under the old one the corridor's end sat above the top of
  // the frame and `scene.background` could stand in for the sky. It cannot
  // now: the background is cleared raw, while every fragment goes through
  // the tone map and the fog, so a road fogged to the haze met a background
  // painted the haze at a different value — a line across the picture at
  // the corridor's end, with the sky black above it. A quad is a material
  // like everything else, so the fog resolves it the same way it resolves
  // the road. The background stays painted the haze for whatever the quad
  // does not cover on a wide window.
  // It stands well past the corridor's end — behind the junction the street
  // runs into and the backlight burning over it — so it is behind
  // everything, and a billboard at the far end can lean back into nothing.
  const backdropMat = new MeshBasicMaterial({ color: 0x000000 });
  const backdrop = new Mesh(new PlaneGeometry(400, 160), backdropMat);
  backdrop.position.set(0, 79, -H / 2 - R.corridor - 14);
  scene.add(backdrop);
  // THE STARS (2026-09-22): POINTS on a shell round the set, at a constant
  // pixel size — additive, unfogged, depth-tested so the platform and
  // everything on it occlude them. A textured quad was tried first and
  // measured as a grey smear: a texel stretched over six hundred units at
  // a grazing angle is a smudge, and a star is a point of light or it is
  // nothing; a floor of points was tried second and read as a dozen stars
  // on a wide window (`render.stars` has the count). On a phone the top
  // edge of every frame lands on the road (`camera.ts`), so what says space
  // is the stars past the platform's edges; a wide window sees them in its
  // corners and over the far end — WHICH IS WHY THE BACKDROP GOES when the
  // stars are on: it stands across the whole sky past the corridor and is
  // painted a haze this place has none of (its sky's `haze` is 0, and a
  // raw-cleared black meets a tone-mapped black at the same value, which
  // is the one case the quad was never needed for). Shown only for a place
  // that asks (`SceneDef.stars`); two draws, and nothing else.
  const stars = starField(R.stars.radius, R.stars.faint, R.stars.bright);
  stars.visible = false;
  scene.add(stars);

  // the breach line
  let chromeOn = true;
  let redNow = 1;
  const breachColor = new Color(R.colors.breach);
  const breachMat = new MeshBasicMaterial({ color: breachColor });
  const breach = new Mesh(new BoxGeometry(W, 0.05, 0.08), breachMat);
  breach.position.set(0, 0.03, H / 2 - CONFIG.breach.y);
  scene.add(breach);
  const breachGlow = new Mesh(
    new PlaneGeometry(W, 0.5),
    new MeshBasicMaterial({ color: R.colors.breach, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  breachGlow.rotation.x = -Math.PI / 2;
  breachGlow.position.set(0, 0.005, H / 2 - CONFIG.breach.y + 0.25);
  breachGlow.renderOrder = LAYER.furniture;
  scene.add(breachGlow);

  // ── fit ───────────────────────────────────────────────────────────────
  let cssW = 1;
  function resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    cssW = w;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, T.pixelRatio));
    renderer.setSize(w, h, false);
    aspect = w / h;
    fit();
  }
  window.addEventListener('resize', resize);
  resize();

  // ── the murk the corridor ends in, so bodies walk out of it ──────────
  // Stated up the lane and applied with a height — `render/fog.ts` is both
  // the maths and the reason three's own fog could not do it. `near` and
  // `far` here are arena units up the lane, which is that file's
  // reinterpretation of three's two fog uniforms.
  const fog = new Fog(0x000000, fogNear(), fogFar(1));
  scene.fog = fog;

  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shakeOn = true;
  let shakeT = 0;

  return {
    renderer,
    scene,
    get tier() { return tier; },
    camera,
    fill,
    aimKey(color, intensity, elevation, azimuth, shadowStrength, shadowSoft) {
      key.color.set(color);
      key.intensity = intensity;
      key.shadow.intensity = shadowStrength;
      key.shadow.radius = shadowSoft;
      // The direction from the scene TOWARD the light (`keyDirection`, which
      // also holds the shadow map's elevation floor). A directional light
      // only has a direction — but the shadow camera is a real camera AT
      // this position, so the distance is not arbitrary once one is on: it
      // has to put every caster between the shadow camera's near and far.
      // Half the far plane leaves the whole `extent` box either side of the
      // set with room to spare.
      keyDirection(elevation, azimuth, key.position);
      key.position.multiplyScalar(KS.far / 2);
    },
    atmosphere(murk, haze, span) {
      // The MURK is what the air in the street is; the HAZE is what the far
      // end resolves to, and the background is painted the same colour so
      // that the two meet with nothing between them to make an edge of.
      // They were one colour until 2026-09-14 and the seam was the cost.
      fog.color.set(murk);
      setHaze(hazeColor.set(haze));
      background.set(haze);
      backdropMat.color.set(haze);
      // BOTH ENDS, because a special may move where the murk begins as well
      // as how deep it closes (`setMurk`); `fog.near` was a constant while
      // only the hour could stretch it
      fog.near = fogNear();
      fog.far = fogFar(span);
    },
    resize,
    stars(on) { stars.visible = on; backdrop.visible = !on; },
    wx: (x) => x - W / 2,
    wz: (y) => H / 2 - y,
    screen(x, y, h) {
      at.set(x - W / 2, h, H / 2 - y).project(camera);
      return [(at.x + 1) / 2 * canvas.clientWidth, (1 - at.y) / 2 * canvas.clientHeight];
    },
    unitsPerPixel: () => { rowOnScreen(); return W / (((rowB.x - rowA.x) / 2) * cssW); },
    simXFromClient: (clientX) => { rowOnScreen(); return (((clientX / cssW) * 2 - 1 - rowA.x) / (rowB.x - rowA.x)) * W; },
    shake(amount) {
      if (reduceMotion || !shakeOn) return;
      shakeAmt = Math.min(0.6, shakeAmt + amount);
    },
    allowShake(on) { shakeOn = on; },
    retier(next) {
      if (next === tier) return;
      tier = next;
      T = R.perf.tiers[next];
      if (KS.on) {
        key.shadow.mapSize.set(T.shadow, T.shadow);
        // the map is allocated at its size on first use: drop it and the
        // next frame builds one at the new size
        key.shadow.map?.dispose();
        key.shadow.map = null;
      }
      resize();
    },
    follow(x) { panWant = clamp(x * R.camera.follow.gain, -followMax(), followMax()); },
    punch(k, x, z) { punchWant = clamp(k, 0, 1); focus.set(x, 0.9, z); },
    menu(k) { menuWant = clamp(k, 0, 1); },
    spec: () => spec,
    view(pitch, farScale) { setCamera(pitch, farScale); fit(); },
    chrome(on) {
      chromeOn = on;
      breach.visible = on && redNow > 0.02;
      breachGlow.visible = on && redNow > 0.02;
      lamp.visible = on && redNow > 0.02;
    },
    lost: () => contextLost,
    onContext(cb) { listeners.push(cb); },
    update(dt, pulse, red = 1) {
      // breach line: pulses on the windup, glows steady otherwise — and the
      // whole of it dies with `red` when the board is won (a black bar is
      // not "no line", so at the bottom of the fade it is hidden outright)
      redNow = red;
      const k = 1 + pulse * 2.2;
      breachMat.color.copy(breachColor).multiplyScalar(k * red);
      breachGlow.material.opacity = (0.12 + pulse * 0.3) * red;
      lamp.intensity = (18 + pulse * 40) * red;
      const show = chromeOn && red > 0.02;
      breach.visible = show;
      breachGlow.visible = show;
      lamp.visible = show;
      // the follow, lerped tight (see `render.camera.follow` for why tight);
      // the punch-in goes IN as told (main eases it over the ending's 900 ms)
      // and comes OUT on its own lerp
      pan += (panWant - pan) * approach(R.camera.follow.rate, dt);
      punch = punchWant > punch ? punchWant : punch + (punchWant - punch) * approach(R.camera.punch.rate, dt);
      menuK += (menuWant - menuK) * approach(menuWant > menuK ? R.camera.menu.in : R.camera.menu.out, dt);
      // the stars wheel, slowly enough to be felt and never seen
      if (stars.visible) stars.rotation.y += dt * R.stars.drift;
      // camera shake: a decaying jitter, pan only, so the read never rotates
      if (shakeAmt > 0.001) {
        shakeT += dt * 60;
        shakeOff.set(Math.sin(shakeT * 1.7) * shakeAmt, 0, Math.cos(shakeT * 2.3) * shakeAmt * 0.6);
        shakeAmt *= Math.max(0, 1 - dt * 9);
      } else {
        shakeOff.set(0, 0, 0);
        shakeAmt = 0;
      }
      place();
    },
  };
}
