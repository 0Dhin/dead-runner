// The stage: the renderer, the camera, the key and the fill, and the arena's own
// furniture (the sill, the breach line); the place is `set/scenery.ts`. Sim (x, y)
// → world (x − W/2, 0, H/2 − y), up the arena being −Z. The camera never rotates
// in play, so the drag maps straight onto the paddle's row; it only slides.
// See docs/systems/render-stage-and-camera.md.

import {
  BoxGeometry, type Camera, Color, DirectionalLight, Fog, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer } from 'three';
import { CONFIG } from '../config.ts';
import { approach, clamp } from '../math.ts';
import { type CameraSpec, type Eye, type Lens, cameraAt, followMax, paddleRowZ, setCamera, solveEye } from './camera.ts';
import { fogFar, fogNear, setHaze } from './fog.ts';
import { breachGround } from './groundlight.ts';
// a ShaderChunk patch, so it must land before the first material compiles
import './shadowmap.ts';
import { createBeyond } from './beyond.ts';
import { createStars } from './stars.ts';
import { keyDirection, type SkyState } from './sky.ts';


/** what sits over what on the ground (transparent quads, so depth sorting has
 *  nothing to go on): an additive pool cannot be cut by a shadow under it, so
 *  shadows go over the pools and the game's marks over everything */
export const LAYER = { pool: 1, shadow: 2, mist: 3, furniture: 4 };

const R = CONFIG.render;
const KS = R.keyShadow;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  tier: Tier;
  /** the shadow map: live in play, lazy under a screen (redrawn while the camera
   *  moves, when asked, and every `menuShadowEvery`). Called every frame. */
  shadowsLive(on: boolean): void;
  /** the board behind the page was re-dressed: redraw the shadow map next frame */
  refreshShadows(): void;
  /** its position is the eye, which the lift and every billboard read live */
  camera: PerspectiveCamera;
  fill: HemisphereLight;
  /** …and the key: elevation and azimuth in degrees, and the hour's shadow darkness and softness */
  aimKey(color: number, intensity: number, elevation: number, azimuth: number, shadowStrength: number, shadowSoft: number): void;
  /** For one pass that is not the game's (the live hero, `render/hero.ts`): the
   *  key and fill lit as `sky` says, the key casting nothing, and the shadow
   *  map neither redrawn nor its redraw spent — until `lend(null)` puts back
   *  everything as the hour left it. */
  lend(sky: SkyState | null): void;
  /** what the corridor fades into: the murk (air at road level) and the haze (the
   *  far end, and the sky), closing over `span` (`SkyDef.fogSpan`) */
  atmosphere(murk: number, haze: number, span: number): void;
  resize(): void;
  wx(x: number): number;
  wz(y: number): number;
  /** a sim point on screen in CSS px (`h` above the road), for the multi-kill mark;
   *  a fresh pair per call, asked per event and never per frame */
  screen(x: number, y: number, h: number): readonly [number, number];
  /** arena units per CSS pixel along x, at the current fit */
  unitsPerPixel(): number;
  /** the arena x under a client-space x */
  simXFromClient(clientX: number): number;
  /** kick the camera; decays on its own */
  shake(amount: number): void;
  /** the player's shake switch; reduced motion is honoured under it either way */
  allowShake(on: boolean): void;
  /** change the tier live: the key's map rebuilt, the pixel ratio recapped */
  retier(next: Tier): void;
  /** cap the pixel ratio under the tier's (`app/governor.ts`); the canvas is
   *  reallocated only when the ratio actually changes */
  resolution(cap: number): void;
  /** the paddle's world x each frame; the camera takes a fraction (`render.camera.follow`) */
  follow(x: number): void;
  /** the pitch (radians from straight down) and the convergence in use */
  spec(): CameraSpec;
  /** re-aim, pinning both for every aspect (the dev keys, `?pitch=`, `?far=`) */
  view(pitch: number, farScale: number): void;
  /** a lens held in place of the solved camera until null, in sim units as a
   *  poster's (`CONFIG.studio.place.lens`): the harness's, for the store
   *  page's art, never play's */
  lens(l: Lens | null): void;
  /** the punch-in: `k` 0..1 how far in, (x, z) the bearer; eases out when `k` drops */
  punch(k: number, x: number, z: number): void;
  /** the menu dolly: `k` 0..1 how far down-lane the camera slides under Tonight */
  menu(k: number): void;
  /** per frame: the line's pulse, the follow, the shake; `red` is the line's red left,
   *  eased to 0 on a cleared board (a loss keeps it) */
  update(dt: number, pulse: number, red?: number): void;
  /** the breach line and its light, off under a screen */
  chrome(on: boolean): void;
  /** the breach line's light this frame, which the bodies near it are lit red by */
  breachLight(): number;
  /** the lowest ground a place has (0 the road), which the fitted box reaches down to */
  shadowFloor(y: number): void;
  stars(on: boolean): void;
  beyond(on: boolean): void;
  /** a body reclaimed by the void: the grid below ripples where it meets it in the picture */
  ripple(x: number, y: number, z: number): void;
  /** how hard the siege presses on the void's rendered edge, 0..1 */
  pressure(k: number): void;
  /** true while the context is lost: three restores itself, but the game must not
   *  keep playing a board nobody can see (`onContext`) */
  lost(): boolean;
  /** the context went away or came back; the board is the app's call (`main.ts`) */
  onContext(cb: (state: 'lost' | 'restored') => void): void;
}

export type Tier = keyof typeof CONFIG.render.perf.tiers;

/** the quality tier for the screen the game booted on (`render.perf`) */
export function tierFor(quality: string | null): Tier {
  if (quality === 'phone' || quality === 'wide') return quality;
  return Math.min(window.innerWidth, window.innerHeight) < R.perf.phoneUnder ? 'phone' : 'wide';
}

export interface StageOpts {
  /** the studio's alone: a transparent clear and a preserved buffer, so a portrait
   *  reads back with its alpha. The game leaves both off (a blend less, the driver's swap kept). */
  studio?: boolean;
}

export function createStage(canvas: HTMLCanvasElement, tier: Tier = tierFor(null), opts: StageOpts = {}): Stage {
  let T = R.perf.tiers[tier];
  const studio = opts.studio === true;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: studio, preserveDrawingBuffer: studio, powerPreference: 'high-performance' });
  if (studio) renderer.setClearAlpha(0);

  // a phone reclaims the GPU when backgrounded; three restores the picture, but
  // the loop would go on stepping a sim nobody can see, so the stage reports it
  let contextLost = false;
  const listeners: ((state: 'lost' | 'restored') => void)[] = [];
  const say = (state: 'lost' | 'restored'): void => { for (const cb of listeners) cb(state); };
  canvas.addEventListener('webglcontextlost', (e) => {
    // three's own listener does this too; saying it here keeps the promise local
    e.preventDefault();
    contextLost = true;
    say('lost');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    // …unless the canvas is gone: the studio forces the loss and removes the canvas,
    // and resizing a disposed renderer took the page down
    if (!canvas.isConnected) return;
    // the buffer comes back at the default size
    resize();
    say('restored');
  });
  // Neutral, not ACES: a filmic curve desaturates toward grey and turned every warm hour brown
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = R.exposure;
  renderer.shadowMap.enabled = KS.on;
  // PCF, not VSM: under VSM every receiver casts too, putting the road in the depth
  // pass. The lookup is ours (`shadowmap.ts`).
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const background = new Color(0x000000);
  scene.background = background;
  const hazeColor = new Color(0x000000);

  // ── camera ──
  // The eye is solved from the aspect (`camera.ts`); the follow, shake and dollies
  // slide it. `place` sets it every frame.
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
  /** the paddle's world x as `follow` last saw it, for a held lens's lean */
  let followX = 0;
  /** a lens held over the solved camera (the harness's), or none */
  let held: Lens | null = null;
  /** the punch-in: how far along the line to the bearer, where it wants, where he is */
  let punch = 0;
  let punchWant = 0;
  const focus = new Vector3();
  const dolly = new Vector3();
  function place(): void {
    const x = pan + shakeOff.x;
    // the menu dolly rides the shake's z, target carried with it, so nothing turns
    const mz = shakeOff.z + menuK * R.camera.menu.slide;
    camera.position.set(x, eye.y, eye.z + mz);
    target.set(x, eye.y - Math.cos(spec.pitch) * eye.depth, eye.z + mz - Math.sin(spec.pitch) * eye.depth);
    if (punch > 1e-4) {
      // a dolly toward the bearer, target carried, so he stays on his pixel
      dolly.copy(focus).sub(camera.position).multiplyScalar(punch * R.camera.punch.in);
      camera.position.add(dolly);
      target.add(dolly);
    }
    camera.lookAt(target);
    // a held lens stands where it was told, leaning with the paddle, and the
    // solve above is still done so letting go lands back where play was
    if (held) {
      const lean = followX * held.track;
      camera.position.set(held.eye[0] - W / 2 + lean, held.eye[2], H / 2 - held.eye[1]);
      camera.up.set(0, 1, 0);
      camera.lookAt(held.at[0] - W / 2 + lean, held.at[2], H / 2 - held.at[1]);
      if (camera.fov !== held.fov) {
        camera.fov = held.fov;
        camera.updateProjectionMatrix();
      }
    }
    // current before the render: the input maps the thumb through it between frames
    camera.updateMatrixWorld();
  }
  function fit(): void {
    solveEye(cameraAt(aspect, spec), aspect, eye);
    camera.fov = eye.vfov * 2 * 180 / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    place();
  }
  // the paddle row's two ends on screen, which the thumb's pixels map through: under
  // a converging camera every row has its own scale
  const rowA = new Vector3();
  const rowB = new Vector3();
  const at = new Vector3();
  function rowOnScreen(): void {
    const z = paddleRowZ();
    rowA.set(-W / 2, 0, z).project(camera);
    rowB.set(W / 2, 0, z).project(camera);
  }

  // ── lights: the key and a fill, nothing else ──
  // A lamp is not a GPU light, nor is the breach line, and the set of lights never
  // changes: a change recompiles every lit material.
  const key = new DirectionalLight(0xffe6c8, 2.4);
  if (KS.on) {
    key.castShadow = true;
    key.shadow.mapSize.set(T.shadow, T.shadow);
    // fitted to the view every frame (`fitShadow`); these are its opening values. Its
    // up is the lane, so a phone's thin strip of street lies along one axis of the map.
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

  // ── the shadow's box, fitted to the view ──
  // A receiver's shadow is found at the receiver, so the map need only hold what the
  // camera sees: the corner rays met with the ground and a plane `fit.high` above,
  // squared in the light's frame. The side is quantised and the centre snapped to
  // whole texels, so the follow never makes an edge crawl.
  const FIT = KS.fit;
  const lightBasis = new Matrix4();
  const lightX = new Vector3();
  const lightY = new Vector3();
  const fitEye = new Vector3();
  const fitRay = new Vector3();
  const fitAt = new Vector3();
  /** the view's corners in NDC, flat, so the loop allocates nothing */
  const CORNERS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  /** the hour's penumbra, world units (`SkyDef.shadowSoft`) */
  let penumbra = 0.06;
  /** the lowest ground in the place (`shadowFloor`) */
  let fitLow: number = FIT.low;
  /** the box as last set, so an unchanged fit costs no projection */
  let fitCx = NaN;
  let fitCy = NaN;
  let fitSide = NaN;
  function fitShadow(view: Camera): void {
    const cam = key.shadow.camera;
    // the light's frame as three builds it for the shadow pass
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
        // a ray that never comes down to this plane (a level lens, a wide sky) goes `reach`
        const t = fitRay.y < -1e-4 ? Math.max(0, (h - fitEye.y) / fitRay.y) : FIT.reach;
        fitAt.copy(fitEye).addScaledVector(fitRay, t);
        // …never past the old fixed box across, nor up the lane past the closed murk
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
  // the game's camera alone: a box fitted to the hero's lens would be wrong for the next frame
  if (KS.on) scene.onBeforeRender = (_r, _s, view) => { if (view === camera) fitShadow(view); };
  const fill = new HemisphereLight(0x6d86bd, 0x05060a, 0.7);
  scene.add(fill);

  // ── the furniture: the game's own marks, the same in every scene ──
  // The sill is the ball's ceiling, drawn flat: the ball bounces off it and the horde
  // steps over it.
  const sill = new Mesh(
    new PlaneGeometry(W, 0.09),
    new MeshBasicMaterial({ color: R.colors.sill, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  sill.rotation.x = -Math.PI / 2;
  sill.position.set(0, 0.006, H / 2 - H);
  sill.renderOrder = LAYER.furniture;
  scene.add(sill);

  // The backdrop: a quad past the junction in the hour's haze. The background is
  // cleared raw while fragments are tone-mapped and fogged, so on its own it drew a
  // line at the corridor's end; the quad is fogged like the road.
  const backdropMat = new MeshBasicMaterial({ color: 0x000000 });
  const backdrop = new Mesh(new PlaneGeometry(400, 160), backdropMat);
  backdrop.position.set(0, 79, -H / 2 - R.corridor - 14);
  scene.add(backdrop);
  // the void's sky, for a place that asks; the backdrop goes while it shows (that
  // place's haze is 0, and a raw black meets a tone-mapped one)
  const stars = createStars(R.stars);
  stars.group.visible = false;
  scene.add(stars.group);
  // …and the void's own furniture (`beyond.ts`)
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
  // …and its light, which the road lights itself with (`groundlight.ts`)
  const BL = R.breachLight;
  /** the line's light this frame: rest, more on a pulse, 0 when out — the road's
   *  band and the bodies' red both */
  let breathe: number = BL.road.rest;
  let pulseNow = 0;
  /** the line and its light in one place, since the frame and the chrome both switch it */
  function paintLine(): void {
    const show = chromeOn && redNow > 0.02;
    breach.visible = show;
    breathe = show ? (BL.road.rest + pulseNow * BL.road.pulse) * redNow : 0;
    breachGround(breachColor, breathe);
  }

  /** the hour's key, fill and shadow map while another pass has them (`lend`) */
  const lent = {
    on: false, key: new Color(), keyIntensity: 0, keyAt: new Vector3(), shadow: 0,
    sky: new Color(), ground: new Color(), fillIntensity: 0, auto: true, needs: false,
  };

  // ── the lazy shadow map ──
  let shadowLive = true;
  let shadowClock = 0;
  let shadowDirty = true;
  const shadowEye = new Vector3(NaN, NaN, NaN);
  function lazyShadows(dt: number): void {
    renderer.shadowMap.autoUpdate = shadowLive;
    if (shadowLive) { shadowDirty = false; return; }
    shadowClock += dt;
    // the camera moving moves the fitted box, and an old map would slide under its casters
    const moved = shadowEye.distanceToSquared(camera.position) > 1e-8;
    shadowEye.copy(camera.position);
    if (moved || shadowDirty || shadowClock >= R.perf.menuShadowEvery) {
      renderer.shadowMap.needsUpdate = true;
      shadowClock = 0;
      shadowDirty = false;
    }
  }

  // ── fit ──
  let cssW = 1;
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

  // ── the murk ──
  // `near` and `far` are arena units up the lane (`fog.ts` reinterprets them).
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
      // a width in the world, into texels by the fit, so every map size draws the same shadow
      penumbra = shadowSoft;
      // the direction toward the light at half the far plane, so every caster lies
      // between the shadow camera's near and far
      keyDirection(elevation, azimuth, key.position);
      key.position.multiplyScalar(KS.far / 2);
    },
    atmosphere(murk, haze, span) {
      hazeSpan = span;
      // the background is painted the haze too, so the far end meets it without an edge
      fog.color.set(murk);
      setHaze(hazeColor.set(haze));
      background.set(haze);
      backdropMat.color.set(haze);
      // both ends: a special may move where the murk begins (`setMurk`)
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
    lend(sky) {
      const map = renderer.shadowMap;
      if (sky) {
        if (lent.on) return;
        lent.on = true;
        lent.key.copy(key.color);
        lent.keyIntensity = key.intensity;
        lent.keyAt.copy(key.position);
        lent.shadow = key.shadow.intensity;
        lent.sky.copy(fill.color);
        lent.ground.copy(fill.groundColor);
        lent.fillIntensity = fill.intensity;
        lent.auto = map.autoUpdate;
        lent.needs = map.needsUpdate;
        // a redraw here would hold only what this pass's camera sees
        map.autoUpdate = false;
        map.needsUpdate = false;
        key.color.set(sky.keyColor);
        key.intensity = sky.keyIntensity;
        keyDirection(sky.elevation, sky.azimuth, key.position);
        key.position.multiplyScalar(KS.far / 2);
        key.shadow.intensity = 0;
        fill.color.set(sky.fillSky);
        fill.groundColor.set(sky.fillGround);
        fill.intensity = sky.fillIntensity;
      } else if (lent.on) {
        lent.on = false;
        key.color.copy(lent.key);
        key.intensity = lent.keyIntensity;
        key.position.copy(lent.keyAt);
        key.shadow.intensity = lent.shadow;
        fill.color.copy(lent.sky);
        fill.groundColor.copy(lent.ground);
        fill.intensity = lent.fillIntensity;
        map.autoUpdate = lent.auto;
        map.needsUpdate = lent.needs;
      }
    },
    retier(next) {
      if (next === tier) return;
      tier = next;
      T = R.perf.tiers[next];
      if (KS.on) {
        key.shadow.mapSize.set(T.shadow, T.shadow);
        // the map is allocated on first use: drop it and the next frame builds one at the new size
        key.shadow.map?.dispose();
        key.shadow.map = null;
      }
      resize();
    },
    resolution(cap) {
      if (cap === resCap) return;
      const was = ratio();
      resCap = cap;
      // three's setPixelRatio reallocates the buffer whatever the value
      if (ratio() !== was) resize();
    },
    follow(x) { followX = x; panWant = clamp(x * R.camera.follow.gain, -followMax(), followMax()); },
    punch(k, x, z) { punchWant = clamp(k, 0, 1); focus.set(x, 0.9, z); },
    menu(k) { menuWant = clamp(k, 0, 1); },
    spec: () => spec,
    view(pitch, farScale) { setCamera(pitch, farScale); fit(); },
    lens(l) {
      held = l;
      // the solved field back the moment the lens is let go
      if (!l) fit(); else place();
    },
    chrome(on) {
      chromeOn = on;
      paintLine();
    },
    breachLight: () => breathe,
    lost: () => contextLost,
    onContext(cb) { listeners.push(cb); },
    update(dt, pulse, red = 1) {
      // the line pulses on the windup and dies with `red`, hidden at the bottom (a black
      // bar is not no line)
      redNow = red;
      pulseNow = pulse;
      breachMat.color.copy(breachColor).multiplyScalar((1 + pulse * 2.2) * red);
      paintLine();
      // the follow, lerped tight; the punch-in goes in as told and out on its own lerp
      pan += (panWant - pan) * approach(R.camera.follow.rate, dt);
      punch = punchWant > punch ? punchWant : punch + (punchWant - punch) * approach(R.camera.punch.rate, dt);
      menuK += (menuWant - menuK) * approach(menuWant > menuK ? R.camera.menu.in : R.camera.menu.out, dt);
      if (stars.group.visible) stars.update(dt, camera);
      if (beyond.group.visible) beyond.update(dt, camera, hazeSpan);
      // the shake: a decaying jitter, translation only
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
