// The stage: renderer, the fixed camera, the lights, and the arena FURNITURE
// — sill, band, breach line — which is the game's and is the same in every
// scene. The place itself (ground, kerbs, lamps, what the horde walks out
// of) is render/set/scenery.ts, which recolours the lights and fog here per
// scene. Things that move each frame live in view.ts and fx.ts.
//
// Coordinates. Sim (x, y) → world (x − W/2, 0, H/2 − y): the arena floor is
// the XZ plane, sim "up the arena" is world −Z, and the camera sits on +Z
// looking down and away. It never rotates during play (plan §1) — the paddle
// stays a horizontal line on screen so a drag maps to it without any math.

import {
  ACESFilmicToneMapping, BoxGeometry, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial,
  OrthographicCamera, PlaneGeometry, PointLight, Scene, Vector3, WebGLRenderer,
} from 'three';
import { CONFIG } from '../config.ts';

const DEG = Math.PI / 180;

/**
 * WHAT SITS OVER WHAT on the ground. Everything down there is a transparent
 * quad a few millimetres above the road, so three's depth sort has nothing
 * useful to go on — and the order is not cosmetic. A light pool is ADDITIVE,
 * so a shadow drawn under one cannot cut it, and a shadow that cannot cut the
 * light is invisible exactly where there was light to lose. Shadows therefore
 * go over the pools, and the game's own marks over everything.
 */
export const LAYER = { pool: 1, shadow: 2, haze: 3, furniture: 4 };

const R = CONFIG.render;
const W = CONFIG.arena.w;
/** the ball's ceiling, and the near end of the entry corridor */
const H = CONFIG.arena.h;
/** the tallest body, for fitting the pitched view */
const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: OrthographicCamera;
  /** the fill — a scene sets its colours and strength */
  fill: HemisphereLight;
  /** …and the key, which a scene also AIMS: elevation above the horizon and
   *  azimuth around it, in degrees. Low is what makes the long shadows. */
  aimKey(color: number, intensity: number, elevation: number, azimuth: number): void;
  /** what the corridor fades into: fog, background and clear colour together */
  atmosphere(color: number): void;
  resize(): void;
  wx(x: number): number;
  wz(y: number): number;
  /** arena units per CSS pixel along x, at the current fit */
  unitsPerPixel(): number;
  /** the arena x under a client-space x */
  simXFromClient(clientX: number): number;
  /** kick the camera; decays on its own */
  shake(amount: number): void;
  /** per-frame: breach-line pulse and shake decay */
  update(dt: number, pulse: number): void;
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = R.exposure;
  renderer.shadowMap.enabled = false; // budget rule: no real-time shadows (plan §3)

  const scene = new Scene();
  const background = new Color(0x000000);
  scene.background = background;

  // ── camera ────────────────────────────────────────────────────────────
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const DIST = 60;
  // the target sits up the arena (−Z) by half the visible entry corridor plus
  // the margin imbalance, so the corridor is what the HUD sits over and the
  // paddle keeps its room at the bottom
  const target = new Vector3(0, 0, -(R.lead + R.marginTop - R.marginBottom) / 2);
  const basePos = new Vector3(0, Math.cos(R.pitch) * DIST, Math.sin(R.pitch) * DIST).add(target);
  const shakeOff = new Vector3();
  let shakeAmt = 0;
  camera.position.copy(basePos);
  camera.lookAt(target);

  // ── lights: the key (a scene says what colour and from where), a fill,
  //    and one red lamp on the breach line. ──
  const key = new DirectionalLight(0xffe6c8, 2.4);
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

  // the control band: the thumb's territory, faintly lit. Faint — on a real
  // road at 0.22 it read as a sheet of blue film.
  const band = new Mesh(
    new PlaneGeometry(W, CONFIG.band.top),
    new MeshBasicMaterial({ color: R.colors.band, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  band.rotation.x = -Math.PI / 2;
  band.position.set(0, 0.006, H / 2 - CONFIG.band.top / 2);
  band.renderOrder = LAYER.furniture;
  scene.add(band);

  // the breach line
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, R.maxPixelRatio));
    renderer.setSize(w, h, false);
    // the play area projects to H·cos(pitch) tall, plus the slice of entry
    // corridor the camera shows; the far bodies add their height·sin(pitch)
    const viewH = (H + R.lead) * Math.cos(R.pitch) + TALLEST * Math.sin(R.pitch) + R.marginTop + R.marginBottom;
    const viewW = W + 2 * R.margin;
    const aspect = w / h;
    let hw: number;
    let hh: number;
    if (aspect > viewW / viewH) { hh = viewH / 2; hw = hh * aspect; } else { hw = viewW / 2; hh = hw / aspect; }
    camera.left = -hw;
    camera.right = hw;
    camera.top = hh;
    camera.bottom = -hh;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ── fog: the corridor goes black, so bodies walk out of the dark ──────
  //
  // Derived from the live camera, not authored: fog is stated in depth, and
  // how deep a given row of the arena is depends on the pitch. Two hand-typed
  // numbers would be silently wrong the first time the pitch moved.
  //
  // It must be VIEW depth — what the shader uses — and not distance from the
  // camera's position. Those are different under an orthographic camera, and
  // the first cut of this used the radial distance: it put `near` about 0.6
  // past where the play area actually ends and the whole corridor rendered
  // unfogged, which is why bodies were arriving at full brightness.
  //
  // The two anchors are chosen so the fade lands where it belongs: the FLOOR
  // at the sill is where the darkness starts, and a standing BODY at the top
  // of the visible corridor is where it finishes. A body therefore walks in
  // out of pure black and is fully lit by the time it is in play, while the
  // ground under it dims a little sooner — which reads as haze down the alley
  // rather than as a line.
  camera.updateMatrixWorld();
  const probe = new Vector3();
  const viewDepth = (y: number, height: number): number => {
    probe.set(0, height, H / 2 - y).applyMatrix4(camera.matrixWorldInverse);
    return -probe.z;
  };
  /** roughly a walker's middle — what "a body is at this depth" means here */
  const BODY_REF = 0.8;
  const near = viewDepth(H, 0);
  const far = viewDepth(H + R.lead, BODY_REF);
  const fog = new Fog(0x000000, near, near + (far - near) * R.fogSpan);
  scene.fog = fog;

  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shakeT = 0;

  return {
    renderer,
    scene,
    camera,
    fill,
    aimKey(color, intensity, elevation, azimuth) {
      key.color.set(color);
      key.intensity = intensity;
      const el = elevation * DEG;
      const az = azimuth * DEG;
      // the horizontal direction from the scene TOWARD the light; a
      // directional light only has a direction, so the distance is arbitrary
      const D = 40;
      const flat = D * Math.cos(el);
      key.position.set(Math.sin(az) * flat, D * Math.sin(el), -Math.cos(az) * flat);
    },
    atmosphere(c) {
      // the scene background is what is actually drawn behind everything, so
      // there is no clear colour to keep in step with it
      fog.color.set(c);
      background.set(c);
    },
    resize,
    wx: (x) => x - W / 2,
    wz: (y) => H / 2 - y,
    unitsPerPixel: () => (camera.right - camera.left) / cssW,
    simXFromClient: (clientX) => camera.left + (clientX / cssW) * (camera.right - camera.left) + W / 2,
    shake(amount) {
      if (reduceMotion) return;
      shakeAmt = Math.min(0.6, shakeAmt + amount);
    },
    update(dt, pulse) {
      // breach line: pulses on the windup, glows steady otherwise
      const k = 1 + pulse * 2.2;
      breachMat.color.copy(breachColor).multiplyScalar(k);
      breachGlow.material.opacity = 0.12 + pulse * 0.3;
      lamp.intensity = 18 + pulse * 40;
      // camera shake: a decaying jitter, pan only, so the read never rotates
      if (shakeAmt > 0.001) {
        shakeT += dt * 60;
        shakeOff.set(Math.sin(shakeT * 1.7) * shakeAmt, 0, Math.cos(shakeT * 2.3) * shakeAmt * 0.6);
        shakeAmt *= Math.max(0, 1 - dt * 9);
      } else {
        shakeOff.set(0, 0, 0);
        shakeAmt = 0;
      }
      camera.position.copy(basePos).add(shakeOff);
      camera.lookAt(target.x + shakeOff.x, target.y, target.z + shakeOff.z);
    },
  };
}
