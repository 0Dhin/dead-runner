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
  BoxGeometry, type Camera, Color, DirectionalLight, Fog, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer } from 'three';
import { CONFIG } from '../config.ts';
import { approach, clamp } from '../math.ts';
import { type CameraSpec, type Eye, cameraAt, followMax, paddleRowZ, setCamera, solveEye } from './camera.ts';
import { fogFar, fogNear, setHaze } from './fog.ts';
import { breachGround } from './groundlight.ts';
// the key's shadow filter: a ShaderChunk patch, so it has to land before the
// first material compiles — which importing it here guarantees
import './shadowmap.ts';
import { createBeyond } from './beyond.ts';
import { createStars } from './stars.ts';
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
  /** THE SHADOW MAP IS LIVE in play and lazy under a screen
   *  (`render.perf.menuShadowEvery`): redrawn only while the camera moves,
   *  when asked (`refreshShadows`), and now and then. Called every frame. */
  shadowsLive(on: boolean): void;
  /** the board behind the page changed (a place re-dressed): redraw the
   *  shadow map on the next frame, whatever `shadowsLive` says */
  refreshShadows(): void;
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
  /** CAP THE PIXEL RATIO under the tier's own (`app/governor.ts`, which
   *  steps it with the frames); Infinity leaves the tier's. The canvas is
   *  reallocated only when the ratio it draws at actually changes. */
  resolution(cap: number): void;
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
   *  the camera slides while Tonight is over the street.
   *  Eased both ways; a pure translation, like every camera move here. */
  menu(k: number): void;
  /** per-frame: breach-line pulse, the follow and the shake. `red` is how
   *  much of the breach line's red is left — 1 in play, eased to 0 once a
   *  board is CLEARED (`render.ceremony.redOut`): the threat is over and
   *  the red goes out. A loss keeps its red. */
  update(dt: number, pulse: number, red?: number): void;
  /** the breach line and its light: the board's chrome, off under a screen
   *  (see `View.chrome`) */
  chrome(on: boolean): void;
  /** THE BREACH LINE'S LIGHT this frame (`render.breachLight`): its rest,
   *  more on a pulse, 0 while the line is out — what the bodies near it are
   *  lit red by (`Puppets`), now that it is no GPU light */
  breachLight(): number;
  /** THE LOWEST GROUND a place has (a height, world units; 0 is the road):
   *  the key's fitted box reaches down to it (`render.keyShadow.fit`). The
   *  scenery states it when it dresses a board — the Park's garden is 0.9
   *  down, the temple's void 6. */
  shadowFloor(y: number): void;
  /** STARS on the backdrop (2026-09-22, `SceneDef.stars`): the field
   *  baked at boot, shown for a place in space and hidden for the rest */
  stars(on: boolean): void;
  /** BEYOND THE PLATFORM (`SceneDef.beyond`, `render/beyond.ts`): the
   *  void's own furniture, shown for a place that asks for it */
  beyond(on: boolean): void;
  /** a body reclaimed by the void at world (x, y, z): the grid far below
   *  ripples where it meets it in the picture (nothing, where there is no
   *  grid) */
  ripple(x: number, y: number, z: number): void;
  /** how hard the siege presses on the void's rendered edge, 0..1 — the
   *  frontier past the rail creeps in as the waves climb */
  pressure(k: number): void;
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
  // would put the road itself in the depth pass. The PCF lookup itself is
  // ours (`render/shadowmap.ts`: fixed taps, no per-pixel noise), and its
  // softness is the hour's penumbra in the world, turned into texels by
  // the fitted box below.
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

  // ── lights: the key (the hour says what colour and from where) and a
  //    fill. Nothing else: a street lamp is not a GPU light (set/light.ts)
  //    and since 2026-09-22 neither is the breach line. ──
  const key = new DirectionalLight(0xffe6c8, 2.4);
  if (KS.on) {
    key.castShadow = true;
    key.shadow.mapSize.set(T.shadow, T.shadow);
    // The box is FITTED to what the camera sees, every frame (`fitShadow`
    // below); these are only its opening values and its depth. Its UP is
    // the lane, so the long thin strip a phone sees of the street lies
    // along one axis of the map instead of across its diagonal.
    const cam = key.shadow.camera;
    cam.up.set(0, 0, -1);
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
  // NO POINT LIGHT (2026-09-22). The breach's red was one, and the bearer
  // stood inside it — see `render.breachLight`; it is painted below.

  // ── THE SHADOW'S BOX, FITTED TO THE VIEW (2026-09-22) ──
  // It was one fixed square 56 units across, centred on the lane: every
  // shadow the set could throw at every hour on every screen, which a phone
  // spent at 5.5 cm a texel (1024 over 56) while seeing a strip of street
  // perhaps sixteen units wide. A directional light's shadow on a receiver
  // is found at that receiver's own place in the light's frame, so the map
  // only has to hold what the CAMERA can see — a caster outside the box
  // throws onto nothing inside it. So: the four corner rays of whatever
  // camera is about to render, met with the ground and with a plane
  // `fit.high` above it, taken into the light's frame, and a square round
  // them. Square because the map is, and a square texel is what lets one
  // radius mean one width in both directions. Its side is QUANTISED and its
  // centre SNAPPED to whole texels, so the camera's follow and dollies
  // slide the box by texels and a shadow's edge never crawls as they do.
  // Refitted from `scene.onBeforeRender`, which three calls after the
  // scene's matrices and before the shadow pass, with the camera being
  // rendered — the studio's re-aimed one included.
  const FIT = KS.fit;
  const lightBasis = new Matrix4();
  const lightX = new Vector3();
  const lightY = new Vector3();
  const fitEye = new Vector3();
  const fitRay = new Vector3();
  const fitAt = new Vector3();
  /** the view's corners in NDC, x then y, flat — an index loop over a
   *  typed array allocates nothing, where `for (const [x, y] of …)` builds
   *  an iterator and a pair every frame */
  const CORNERS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  /** the hour's penumbra, world units (`SkyDef.shadowSoft`) */
  let penumbra = 0.06;
  /** the lowest ground in the place (`shadowFloor`) — a void's floor is
   *  six units under the road, and islands stand on it */
  let fitLow: number = FIT.low;
  /** the box as last set, so an unchanged fit costs no projection */
  let fitCx = NaN;
  let fitCy = NaN;
  let fitSide = NaN;
  function fitShadow(view: Camera): void {
    const cam = key.shadow.camera;
    // the light's frame as three will build it for the shadow pass: the
    // camera at the light, looking at its target, `cam.up` its up
    lightBasis.lookAt(key.position, key.target.position, cam.up);
    lightX.setFromMatrixColumn(lightBasis, 0);
    lightY.setFromMatrixColumn(lightBasis, 1);
    fitEye.setFromMatrixPosition(view.matrixWorld);
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let c = 0; c < 8; c += 2) {
      fitRay.set(CORNERS[c], CORNERS[c + 1], 0.5).unproject(view).sub(fitEye).normalize();
      for (let k = 0; k < 2; k++) {
        const h = k === 0 ? fitLow : FIT.high;
        // a ray that never comes down to this plane (a studio lens looking
        // level, the sky above a wide window) is taken as far as `reach`;
        // one that does is taken all the way — capping it too stopped the
        // box short of the road Tonight's window shows (2026-09-22, review)
        const t = fitRay.y < -1e-4 ? Math.max(0, (h - fitEye.y) / fitRay.y) : FIT.reach;
        fitAt.copy(fitEye).addScaledVector(fitRay, t);
        // …never past the old fixed box across, and never up the lane past
        // where the murk has closed over the road (`fog.far`, with its
        // billow): a shadow out there is on ground nobody can see
        fitAt.x = clamp(fitAt.x, -KS.extent, KS.extent);
        fitAt.z = clamp(fitAt.z, H / 2 - fog.far - R.fog.billow, KS.extent);
        fitAt.sub(key.position);
        const a = fitAt.dot(lightX);
        const b = fitAt.dot(lightY);
        if (a < x0) x0 = a;
        if (a > x1) x1 = a;
        if (b < y0) y0 = b;
        if (b > y1) y1 = b;
      }
    }
    const pad = 2 * (FIT.margin + penumbra);
    const side = Math.ceil((Math.max(x1 - x0, y1 - y0) + pad) / FIT.step) * FIT.step;
    const texel = side / key.shadow.mapSize.x;
    const cx = Math.round((x0 + x1) / 2 / texel) * texel;
    const cy = Math.round((y0 + y1) / 2 / texel) * texel;
    if (cx !== fitCx || cy !== fitCy || side !== fitSide) {
      fitCx = cx;
      fitCy = cy;
      fitSide = side;
      cam.left = cx - side / 2;
      cam.right = cx + side / 2;
      cam.bottom = cy - side / 2;
      cam.top = cy + side / 2;
      cam.updateProjectionMatrix();
    }
    key.shadow.radius = penumbra / texel;
  }
  // …for the GAME's camera alone: the live hero (`render/hero.ts`) renders
  // the same scene through a lens of its own, and a box fitted to that lens
  // would be the wrong box for the frame drawn right after it
  if (KS.on) scene.onBeforeRender = (_r, _s, view) => { if (view === camera) fitShadow(view); };
  const fill = new HemisphereLight(0x6d86bd, 0x05060a, 0.7);
  scene.add(fill);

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
  // THE VOID (2026-09-22, `render/stars.ts`): a shell of points round the
  // set — the stars, a band of them, a nebula of soft points, a ringed
  // planet, meteors — additive, unfogged, depth-tested so the platform and
  // everything on it occlude them. On a phone the top edge of every frame
  // lands on the road (`camera.ts`), so what says space is the sky past
  // the platform's edges; a wide window sees it in its corners and over
  // the far end — WHICH IS WHY THE BACKDROP GOES when the stars are on: it stands across the whole sky past the corridor and is
  // painted a haze this place has none of (its sky's `haze` is 0, and a
  // raw-cleared black meets a tone-mapped black at the same value, which
  // is the one case the quad was never needed for). Shown only for a place
  // that asks (`SceneDef.stars`); two draws, and nothing else.
  const stars = createStars(R.stars);
  stars.group.visible = false;
  scene.add(stars.group);
  // …and between the platform and the stars, the void's own furniture
  // (`render/beyond.ts`): sacred geometry in lines, the simulation's grid
  // far below, Penrose's floors and his triangle — five draws, a place's
  // own, never in the depth pass
  const beyond = createBeyond(R.beyond, (x) => x - W / 2, (y) => H / 2 - y);
  beyond.group.visible = false;
  scene.add(beyond.group);
  let hazeSpan = 1;

  // the breach line
  let chromeOn = true;
  let redNow = 1;
  const breachColor = new Color(R.colors.breach);
  const breachMat = new MeshBasicMaterial({ color: breachColor });
  const breach = new Mesh(new BoxGeometry(W, 0.05, 0.08), breachMat);
  breach.position.set(0, 0.03, H / 2 - CONFIG.breach.y);
  scene.add(breach);
  // …and ITS LIGHT (`render.breachLight`), which is not a mesh: the road
  // lights itself with it (`render/groundlight.ts`), so the band along the
  // line is stepped by the rule every pool is and a sprite shadow still
  // falls across it
  const BL = R.breachLight;
  /** how strong the line's light is this frame — its rest, more on a
   *  pulse, 0 while it is out; the road's band and the red on the bodies
   *  near it are both this */
  let breathe: number = BL.road.rest;
  let pulseNow = 0;
  /** the line and its light, from the chrome, the red that is left and the
   *  pulse — one place, because both the frame and the chrome switch it */
  function paintLine(): void {
    const show = chromeOn && redNow > 0.02;
    breach.visible = show;
    breathe = show ? (BL.road.rest + pulseNow * BL.road.pulse) * redNow : 0;
    breachGround(breachColor, breathe);
  }

  // ── the lazy shadow map (`shadowsLive`) ────────────────────────────────
  let shadowLive = true;
  let shadowClock = 0;
  let shadowDirty = true;
  const shadowEye = new Vector3(NaN, NaN, NaN);
  function lazyShadows(dt: number): void {
    renderer.shadowMap.autoUpdate = shadowLive;
    if (shadowLive) { shadowDirty = false; return; }
    shadowClock += dt;
    // the camera moving (the menu dolly, a punch letting go) moves the fitted
    // box, and a map drawn for the old box would slide under its casters
    const moved = shadowEye.distanceToSquared(camera.position) > 1e-8;
    shadowEye.copy(camera.position);
    if (moved || shadowDirty || shadowClock >= R.perf.menuShadowEvery) {
      renderer.shadowMap.needsUpdate = true;
      shadowClock = 0;
      shadowDirty = false;
    }
  }

  // ── fit ───────────────────────────────────────────────────────────────
  let cssW = 1;
  /** the governor's cap on the pixel ratio (`resolution`) */
  let resCap = Infinity;
  const ratio = (): number => Math.min(window.devicePixelRatio || 1, T.pixelRatio, resCap);
  function resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    cssW = w;
    renderer.setPixelRatio(ratio());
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
      // a width in the WORLD, turned into texels by the fit — so a phone's
      // 1024 map and a desktop's 2048 draw the same shadow
      penumbra = shadowSoft;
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
      hazeSpan = span;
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
    stars(on) { if (on) stars.place(camera); stars.group.visible = on; backdrop.visible = !on; },
    beyond(on) { beyond.group.visible = on; },
    ripple(x, y, z) { if (beyond.group.visible) beyond.ripple(x, y, z); },
    pressure(k) { beyond.pressure(k); },
    shadowFloor(y) { fitLow = Math.min(FIT.low, y - 0.1); },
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
    shadowsLive(on) { shadowLive = on; },
    refreshShadows() { shadowDirty = true; },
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
    resolution(cap) {
      if (cap === resCap) return;
      const was = ratio();
      resCap = cap;
      // three's setPixelRatio reallocates the drawing buffer whatever the
      // value, so a cap that changes nothing must not reach it
      if (ratio() !== was) resize();
    },
    follow(x) { panWant = clamp(x * R.camera.follow.gain, -followMax(), followMax()); },
    punch(k, x, z) { punchWant = clamp(k, 0, 1); focus.set(x, 0.9, z); },
    menu(k) { menuWant = clamp(k, 0, 1); },
    spec: () => spec,
    view(pitch, farScale) { setCamera(pitch, farScale); fit(); },
    chrome(on) {
      chromeOn = on;
      paintLine();
    },
    breachLight: () => breathe,
    lost: () => contextLost,
    onContext(cb) { listeners.push(cb); },
    update(dt, pulse, red = 1) {
      // breach line: pulses on the windup, glows steady otherwise — and the
      // whole of it dies with `red` when the board is won (a black bar is
      // not "no line", so at the bottom of the fade it is hidden outright)
      redNow = red;
      pulseNow = pulse;
      breachMat.color.copy(breachColor).multiplyScalar((1 + pulse * 2.2) * red);
      paintLine();
      // the follow, lerped tight (see `render.camera.follow` for why tight);
      // the punch-in goes IN as told (main eases it over the ending's 900 ms)
      // and comes OUT on its own lerp
      pan += (panWant - pan) * approach(R.camera.follow.rate, dt);
      punch = punchWant > punch ? punchWant : punch + (punchWant - punch) * approach(R.camera.punch.rate, dt);
      menuK += (menuWant - menuK) * approach(menuWant > menuK ? R.camera.menu.in : R.camera.menu.out, dt);
      // the sky wheels, and now and then a meteor falls (`render/stars.ts`)
      if (stars.group.visible) stars.update(dt, camera);
      if (beyond.group.visible) beyond.update(dt, camera, hazeSpan);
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
      lazyShadows(dt);
    },
  };
}
